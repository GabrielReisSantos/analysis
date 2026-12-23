import { useState } from 'react'
import {
  buildReport,
  formats,
  metadata,
  sections,
  serialize,
  type Format,
  type Section,
  type Report,
} from '../engines/reports'
import { categories, initialReview, redact } from '../engines/redaction'
import { now } from '../engines/case'
import type { Pair, Comparison } from '../engines/compare'
import type { Studio } from '../app/useInvestigation'
import type { Workspace } from '../app/model'
import { saveText } from '../components/common'
import { Include } from './Notebook'

export function Reports({
  s,
  w,
  pair,
  comparison,
  version,
  diffOnly,
}: {
  s: Studio
  w?: Workspace
  pair?: Pair
  comparison?: Comparison
  version: string
  diffOnly: boolean
}) {
  const [enabled, toggle] = useState<Section[]>(
    diffOnly
      ? ['Binary comparison', 'Limitations']
      : [
          'Cover information',
          'Scope and methodology',
          'File identification',
          'File hashes',
          ...(w?.data.formatAnalysis?.pdf ? (['PDF analysis', 'Format findings'] as Section[]) : []),
          'Selected evidence',
          'Limitations',
        ],
  )
  const [format, select] = useState<Format>('JSON'),
    [branded, brand] = useState(true),
    [q, search] = useState('')
  const [review, change] = useState(initialReview)
  const [confirmed, confirmReview] = useState(false)
  const [preview, set] = useState<{ r: Report; text: string; count: number }>()
  const visible = s.c.evidence.filter((e) =>
    [e.module, e.observed, e.tags, e.id].join(' ').toLowerCase().includes(q.toLowerCase()),
  )
  const selected = visible.filter((e) => s.included.includes(e.id)).map((e) => e.id)
  function prepare() {
    try {
      const raw = buildReport({
        review,
        c: s.c,
        w,
        pair,
        events: s.events,
        comparison,
        enabled,
        selected,
        branded,
        version,
        generated: now(),
      })
      const { report: r, count } = redact(raw, s.c, review, [w?.file.name ?? '', pair?.file.name ?? ''])
      if (!r.sections.length) {
        s.notice('Nothing to export. Review the sections and exclusions.')
        return
      }
      confirmReview(false)
      s.notice('')
      set({ r, text: serialize(r, format), count })
    } catch (error) {
      s.notice(error instanceof Error ? error.message : 'Review report limits.')
    }
  }
  function exportFile() {
    if (!preview || !confirmed) return
    if (format === 'Print / PDF') window.print()
    else {
      const [suffix, mime] = {
        JSON: ['json', 'application/json'],
        Markdown: ['md', 'text/markdown'],
        HTML: ['html', 'text/html'],
        CSV: ['csv', 'text/csv'],
      }[format]
      saveText(preview.text, 'investigation-report.' + suffix, mime + ';charset=utf-8')
    }
    s.record('Report generated', w?.data.digests['SHA-256'], '', format)
  }
  if (preview) {
    const { r } = preview
    return (
      <>
        <div className="tools">
          <h1>Report preview</h1>
          <span>Frozen selection · {format}</span>
          <div className="spacer" />
          <button onClick={() => set(undefined)}>Edit selection</button>
          <button className="primary" disabled={!confirmed} onClick={exportFile}>
            {format === 'Print / PDF' ? 'Print / Save PDF' : 'Download ' + format}
          </button>
        </div>
        <p>
          Review every section before sharing. Common credential patterns are withheld. Other sensitive
          information may remain.
        </p>
        <div className="panel review">
          <h2>Sensitive information review</h2>
          <p>Included sections · {r.sections.map((g) => g.title).join(' · ')}</p>
          <p>
            Exclusions · {review.exclude.join(' · ') || 'None'} · {preview.count} matching cells
            withheld. Entire excluded sections and records are omitted separately.
          </p>
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => confirmReview(e.target.checked)}
            />{' '}
            I reviewed the preview and approve this export
          </label>
        </div>
        {format !== 'Print / PDF' && (
          <details>
            <summary>Exact export text</summary>
            <pre className="sourceText">{preview.text}</pre>
          </details>
        )}
        <article className="paper">
          {[{ title: r.title, rows: metadata(r) }, ...r.sections].map((g, i) => (
            <section key={g.title}>
              {i ? <h2>{g.title}</h2> : <h1>{g.title}</h1>}
              <table>
                <tbody>
                  {g.rows.map(([a, b], j) => (
                    <tr key={j}>
                      <th>{a}</th>
                      <td>{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </article>
      </>
    )
  }
  return (
    <>
      <h1>Reports</h1>
      <p>
        File sections use the active analysis. Comparison includes both files. The timeline covers this
        session. Select only the sections and evidence appropriate for the recipient.
      </p>
      <div className="tools">
        <label>
          Format
          <select value={format} onChange={(e) => select(e.target.value as Format)}>
            {formats.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={branded} onChange={(e) => brand(e.target.checked)} />
          Application branding
        </label>
        <div className="spacer" />
        <button disabled={!enabled.length} className="primary" onClick={prepare}>
          Preview report
        </button>
      </div>
      <details className="panel review">
        <summary>Sensitive information · {review.exclude.length} exclusions</summary>
        <p>
          Exclude categories from this report only. Detection in free text is approximate. Use literal
          exclusions for specific indicators, usernames or other values. Review the complete preview
          before sharing.
        </p>
        <div className="sectionList">
          {categories.map((x) => (
            <label key={x}>
              <input
                type="checkbox"
                checked={review.exclude.includes(x)}
                onChange={(e) =>
                  change({
                    ...review,
                    exclude: e.target.checked
                      ? [...review.exclude, x]
                      : review.exclude.filter((y) => y !== x),
                  })
                }
              />{' '}
              Exclude {x.toLowerCase()}
            </label>
          ))}
        </div>
        <label>
          Literal exclusions · one per line, up to 32
          <textarea
            className="wide"
            spellCheck={false}
            autoComplete="off"
            maxLength={2048}
            value={review.literals}
            onChange={(e) => change({ ...review, literals: e.target.value })}
          />
        </label>
      </details>
      <div className="casegrid">
        <section className="panel">
          <div className="tools">
            <h2>Sections · {enabled.length}</h2>
            <div className="spacer" />
            <button onClick={() => toggle([])}>Deselect all</button>
            <button onClick={() => toggle([...sections])}>Select all</button>
          </div>
          <div className="sectionList">
            {sections
              .filter((x) =>
                w?.data.formatAnalysis?.pdf
                  ? x !== 'PE and ELF findings'
                  : x !== 'PDF analysis' && x !== 'Format findings',
              )
              .map((x, i) => (
                <label key={x}>
                  <input
                    type="checkbox"
                    checked={enabled.includes(x)}
                    onChange={(e) =>
                      toggle(e.target.checked ? [...enabled, x] : enabled.filter((v) => v !== x))
                    }
                  />
                  <small>{String(i + 1).padStart(2, '0')}</small>
                  {x}
                </label>
              ))}
          </div>
        </section>
        <section className="panel">
          <h2>Evidence · {enabled.includes('Selected evidence') ? selected.length : 0} included</h2>
          <p>
            Only checked items matching this search are included when Selected evidence is enabled.
            Notes require Analyst notes. Each section shows up to 200 rows.
          </p>
          <input
            className="wide"
            type="search"
            aria-label="Filter report evidence"
            placeholder="Filter values, IDs or tags"
            maxLength={256}
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          {!visible.length && (
            <p>
              No matching evidence. <a href="#notebook">Review Notebook →</a>
            </p>
          )}
          {visible.map((e) => (
            <section className="ref" key={e.id}>
              <Include s={s} e={e} />
              <small>
                {' '}
                · {e.module} · {e.id.slice(0, 8)}
              </small>
              <code>{e.observed}</code>
            </section>
          ))}
        </section>
      </div>
      <small>
        Reports identify the case, version, generation time and scope. Analyst identity is excluded by
        default. Check the preview for sensitive values before export.
      </small>
    </>
  )
}
