import { PdfFindings } from './PdfFindings'
import { candidate } from '../engines/url'
import { useState } from 'react'
import { levels, report, type Finding } from '../engines/findings'
import { overlaps, type Workspace } from '../app/model'
import { limits } from '../security/policy'
import { download, Pager, Save } from '../components/common'
import { EvidenceLinks } from '../components/EvidenceLinks'

function Observation({ w, f }: { w: Workspace; f: Finding }) {
  const s = f.source
  const url = s && f.ruleId === 'BAS-006' ? candidate(f.evidence.split(' · ')[1] ?? '') : ''
  const bookmark = s && w.bookmark(s)
  return (
    <details
      className="finding"
      onToggle={(e) => {
        if (e.currentTarget.open) w.review(f.ruleId)
      }}
    >
      <summary>
        <span className={'level ' + f.severity}>{f.severity}</span>
        <strong>{f.title}</strong>
        <small>{f.category}</small>
        <code>{f.ruleId}</code>
      </summary>
      <div>
        <h3>Observed evidence</h3>
        <code>{f.evidence}</code>
        {s && <EvidenceLinks w={w} span={s} />}
        <dl>
          <div>
            <dt>Explanation</dt>
            <dd>{f.explanation}</dd>
          </div>
          <div>
            <dt>Benign possibility</dt>
            <dd>{f.alternative}</dd>
          </div>
          <div>
            <dt>Next check</dt>
            <dd>{f.next}</dd>
          </div>
        </dl>
        <div className="tools">
          <span>Confidence · {f.confidence}</span>
          <span>
            {f.ruleId} v{f.ruleVersion}
          </span>
          {s && url && <button onClick={() => w.inspectUrl(s, url)}>Inspect URL</button>}
          {s && <Save w={w} span={s} label={f.ruleId + ' · ' + f.title} />}
        </div>
        {bookmark && (
          <textarea
            value={bookmark.note}
            placeholder="Investigation note"
            aria-label="Investigation note"
            maxLength={limits.note}
            onChange={(e) => w.save(bookmark, bookmark.label, e.target.value)}
          />
        )}
        {!s && <small>No specific byte range is available for this observation.</small>}
      </div>
    </details>
  )
}
export function Findings({ w, version }: { w: Workspace; version: string }) {
  const [category, cat] = useState(''),
    [severity, level] = useState(''),
    [query, search] = useState(''),
    [sort, order] = useState('Severity'),
    [page, set] = useState(0),
    [related, filter] = useState(w.related)
  const rows = w.findings.filter(
    (f) =>
      (!related || (f.source && overlaps(f.source, related))) &&
      (!category || category === f.category) &&
      (!severity || severity === f.severity) &&
      [f.evidence, f.title, f.ruleId, f.category, f.explanation].some((x) =>
        x.toLowerCase().includes(query.toLowerCase()),
      ),
  )
  rows.sort((a, b) =>
    sort === 'Severity'
      ? levels.indexOf(b.severity) - levels.indexOf(a.severity)
      : sort === 'Offset'
        ? (a.source?.offset ?? Infinity) - (b.source?.offset ?? Infinity)
        : a.ruleId.localeCompare(b.ruleId),
  )
  const index = Math.min(page, Math.max(0, Math.ceil(rows.length / limits.page) - 1))
  return (
    <>
      <h1>Findings</h1>
      <p>
        These observations describe the current scan. Severity helps prioritize review. Confidence
        describes how directly the evidence supports each observation.
      </p>
      {w.data.formatAnalysis?.pdf && <PdfFindings w={w} />}
      {w.data.formatAnalysis?.pdf && <h2>General static observations</h2>}
      <div className="tools" onChange={() => set(0)}>
        <input
          type="search"
          aria-label="Search findings"
          placeholder="Search evidence or rule"
          maxLength={limits.query}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Severity" value={severity} onChange={(e) => level(e.target.value)}>
          <option value="">All severities</option>
          {levels.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <select aria-label="Category" value={category} onChange={(e) => cat(e.target.value)}>
          <option value="">All categories</option>
          {[...new Set(w.findings.map((f) => f.category))].map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <label>
          Sort{' '}
          <select value={sort} onChange={(e) => order(e.target.value)}>
            <option>Severity</option>
            <option>Offset</option>
            <option>Rule ID</option>
          </select>
        </label>
        {related && <button onClick={() => filter(undefined)}>Show all ranges</button>}
        <span>
          {rows.length} of {w.findings.length}
        </span>
        <button disabled={!rows.length} onClick={() => download(report(rows, version), 'findings')}>
          Export filtered JSON
        </button>
      </div>
      <div className="findings">
        {rows.slice(index * limits.page, (index + 1) * limits.page).map((f, i) => (
          <Observation key={w.findings.indexOf(f) + '-' + i} f={f} w={w} />
        ))}
      </div>
      {!rows.length && (
        <p>
          {w.findings.length
            ? 'No findings match these filters.'
            : 'No rules matched. This does not establish file safety.'}
        </p>
      )}
      {rows.length > limits.page && <Pager page={index} set={set} total={rows.length} />}
      <small>
        Expand a row for source bytes, possible interpretations and next checks. Bookmark evidence to
        add a note. Exports include all matching observations and omit notebook text.
      </small>
    </>
  )
}
