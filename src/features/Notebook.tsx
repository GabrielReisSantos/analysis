import { candidate } from '../engines/url'
import { useState } from 'react'
import { overlaps, type Workspace } from '../app/model'
import type { Studio } from '../app/useInvestigation'
import { confidence, hash, type Evidence } from '../engines/case'
import { hex } from '../engines/binary'
import { limits } from '../security/policy'
import { download } from '../components/common'
import { EvidenceLinks } from '../components/EvidenceLinks'
import { FileFilter } from './Case'

export function Include({ s, e }: { s: Studio; e: Evidence }) {
  return (
    <label>
      <input
        type="checkbox"
        checked={s.included.includes(e.id)}
        onChange={(ev) =>
          s.include(ev.target.checked ? [...s.included, e.id] : s.included.filter((id) => id !== e.id))
        }
      />
      Include in report
    </label>
  )
}
export function Notebook({
  w,
  s,
  returnTo,
  notebookId,
}: {
  notebookId?: string
  w?: Workspace
  s: Studio
  returnTo: (e: Evidence) => void
}) {
  const [related, relate] = useState(w?.related),
    [q, search] = useState(notebookId ?? ''),
    [file, filter] = useState(''),
    [category, choose] = useState(''),
    [group, groupBy] = useState(''),
    [sort, order] = useState('Oldest')
  const refs = new Map(s.c.files.map((f) => [f.sha256, f.name]))
  const active = w ? hash(w.data) : ''
  const shown = s.c.evidence.filter(
    (b) =>
      (!related || (b.sha256 === active && overlaps(b, related))) &&
      (!file || b.sha256 === file) &&
      (!category || b.category === category) &&
      [b.label, b.tags, b.note, b.id, b.module, b.observed, b.sha256, refs.get(b.sha256), ...b.rules]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase()),
  )
  const heading = (b: Evidence) =>
    group === 'File'
      ? b.sha256
        ? refs.get(b.sha256) + ' · ' + b.sha256.slice(0, 12)
        : 'Manual input'
      : group === 'Category'
        ? b.category
        : ''
  shown.sort(
    (a, b) =>
      heading(a).localeCompare(heading(b)) ||
      (sort === 'Offset'
        ? a.offset - b.offset
        : sort === 'Newest'
          ? b.time.localeCompare(a.time)
          : a.time.localeCompare(b.time)),
  )
  return (
    <>
      <div className="tools">
        <h1>Notebook</h1>
        <span>
          {shown.length} of {s.c.evidence.length}
        </span>
        <div className="spacer" />
        <a href="#reports">Report selection · {s.included.length} →</a>
        {!!shown.length && (
          <button
            onClick={() =>
              download(
                shown.map(({ id, sha256, offset, size, label, note }) =>
                  s.active || s.c.files.length > 1
                    ? { id, sha256, offset, size, label, note }
                    : { offset, size, label, note },
                ),
                'bookmarks',
              )
            }
          >
            {related || q || file || category
              ? 'Export matching bookmarks JSON'
              : 'Export notebook JSON'}
          </button>
        )}
      </div>
      <p>
        {s.active
          ? 'Case evidence stays in memory across file changes.'
          : 'Quick inspection · create a case to retain evidence across file changes.'}{' '}
        Use case export to keep provenance. Bookmarks JSON includes matching ranges, labels and notes,
        with source IDs in case mode.
      </p>
      {s.imported && (
        <p className="warn">
          Imported notebook values are analyst-supplied. Verify them against the original bytes.
        </p>
      )}
      <div className="tools">
        <input
          type="search"
          aria-label="Search evidence"
          placeholder="Search values, tags, notes"
          maxLength={256}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <FileFilter s={s} file={file} set={filter} />
        <select
          aria-label="Evidence category"
          value={category}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All categories</option>
          {[...new Set(s.c.evidence.map((b) => b.category))].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <label>
          Group
          <select value={group} onChange={(e) => groupBy(e.target.value)}>
            <option value="">None</option>
            <option>File</option>
            <option>Category</option>
          </select>
        </label>
        <label>
          Sort
          <select value={sort} onChange={(e) => order(e.target.value)}>
            <option>Oldest</option>
            <option>Newest</option>
            <option>Offset</option>
          </select>
        </label>
        {related && <button onClick={() => relate(undefined)}>Show all ranges</button>}
      </div>
      {!shown.length && (
        <p>
          {s.c.evidence.length
            ? 'No evidence matches these filters.'
            : 'Bookmark a string, indicator or byte range to add a note.'}
        </p>
      )}
      {shown.map((b, i) => (
        <section key={b.id}>
          {group && (!i || heading(shown[i - 1]) !== heading(b)) && (
            <h2 className="groupTitle">{heading(b)}</h2>
          )}
          <div className="panel evidenceItem">
            <div className="tools">
              <strong>{b.module}</strong>
              <span>{b.category}</span>
              <span>{b.time}</span>
              <div className="spacer" />
              {candidate(b.observed) && (
                <button
                  onClick={() =>
                    s.inspect(candidate(b.observed), {
                      notebookId: b.id,
                      page: 'notebook',
                      fileSize: s.c.files.find((f) => f.sha256 === b.sha256)?.size,
                      sha256: b.sha256,
                      path: 'Notebook · ' + b.module,
                      offset: b.offset,
                      size: b.size,
                    })
                  }
                >
                  Investigate URL
                </button>
              )}
              <Include s={s} e={b} />
              <button onClick={() => s.remove(b)}>Remove</button>
            </div>
            <h3>Observed value</h3>
            <code>{b.observed}</code>
            {b.sha256 && (
              <div className="tools">
                <bdi>{refs.get(b.sha256)}</bdi>
                <button onClick={() => returnTo(b)}>
                  {active === b.sha256 ? '' : 'Reselect · '}0x{hex(b.offset)} · {b.size} B
                </button>
              </div>
            )}
            {w && b.sha256 === active && <EvidenceLinks w={w} span={b} />}
            <details>
              <summary>Provenance · {b.id.slice(0, 8)}</summary>
              <code>{b.id}</code>
              <code>{b.sha256 || 'Manual input'}</code>
              <p>
                {b.label} · {b.rules.join(', ') || 'No linked rule'}
              </p>
              <p>{b.limitations}</p>
            </details>
            <div className="tools">
              <label>
                Tags
                <input
                  placeholder="Comma-separated"
                  value={b.tags}
                  maxLength={256}
                  onChange={(e) => s.update(b.id, { tags: e.target.value })}
                />
              </label>
              <label>
                Confidence
                <select
                  value={b.confidence}
                  onChange={(e) =>
                    s.update(b.id, { confidence: e.target.value as Evidence['confidence'] })
                  }
                >
                  {confidence.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <textarea
              placeholder="Analyst note"
              aria-label="Analyst note"
              maxLength={limits.note}
              value={b.note}
              onChange={(e) => s.update(b.id, { note: e.target.value })}
            />
          </div>
        </section>
      ))}
    </>
  )
}
