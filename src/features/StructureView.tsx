import { useState } from 'react'
import { overlaps, type Workspace } from '../app/model'
import { hex, bytesHex } from '../engines/binary'
import type { Field, Section } from '../engines/structure'
import { Save, Pager } from '../components/common'
import { limits } from '../security/policy'
import { EvidenceLinks } from '../components/EvidenceLinks'

function raw(w: Workspace, f: Field) {
  return (
    bytesHex(w.data.bytes.subarray(f.offset, f.offset + Math.min(f.size, 16))) +
    (f.size > 16 ? ' …' : '')
  )
}
function FieldRow({ w, f }: { w: Workspace; f: Field }) {
  const section = 'permissions' in f ? (f as Section) : undefined
  return (
    <tr>
      <td>
        <bdi>{f.label}</bdi>
        {section && (
          <code>
            {section.permissions} ·{' '}
            {section.entropy === undefined
              ? 'No measured bytes'
              : section.entropy.toFixed(4) + ' bits/B'}
          </code>
        )}
      </td>
      <td>
        <code>{f.value}</code>
        <details>
          <summary>Inspect field</summary>
          <p>{f.explanation}</p>
          <code>{raw(w, f)}</code>
          {section?.details.map((item) => (
            <div key={item.offset} className="subfield">
              <strong>{item.label}</strong> · {item.value}
              <code>{raw(w, item)}</code>
              <p>{item.explanation}</p>
              <button className="link mono" onClick={() => w.jump(item)}>
                0x{hex(item.offset)} · {item.size} B
              </button>
              {item.target && (
                <button className="link mono" onClick={() => w.jump(item.target!)}>
                  Reference 0x{hex(item.target.offset)} · {item.target.size} B
                </button>
              )}
            </div>
          ))}
          <EvidenceLinks w={w} span={f} />
        </details>
        {section?.raw && (
          <button className="link mono" onClick={() => w.jump(section.raw!)}>
            Data 0x{hex(section.raw.offset)} · {section.raw.size} B
          </button>
        )}
        {f.target && (
          <button className="link mono" onClick={() => w.jump(f.target!)}>
            Reference 0x{hex(f.target.offset)} · {f.target.size} B
          </button>
        )}
      </td>
      <td>
        <button className="link mono" onClick={() => w.jump(f)}>
          0x{hex(f.offset)}
        </button>
        <small>{f.size} B</small>
      </td>
      <td>
        <Save w={w} span={f} label={f.label} />
      </td>
    </tr>
  )
}

export function StructureView({ w }: { w: Workspace }) {
  const s = w.data.structure,
    format = w.data.identity.format
  const [query, search] = useState(''),
    [page, set] = useState(0),
    [related, filter] = useState(w.related)
  const pe = format === 'Windows PE'
  const groups: [string, Field[]][] = [
    ['Headers', s.fields],
    ['Sections', s.sections],
    ['Programs', s.programs],
    ['Directories', s.directories],
    [pe ? 'Imports & exports' : 'Symbols', s.symbols],
  ]
  const visible = groups.filter(([, rows]) => rows.length)
  const matches = (f: Field) =>
    !related ||
    overlaps(f, related) ||
    (!!f.target && overlaps(f.target, related)) ||
    ('raw' in f && !!(f as Section).raw && overlaps((f as Section).raw!, related))
  const [group, change] = useState(
    () => visible.find(([, rows]) => rows.some(matches))?.[0] ?? 'Headers',
  )
  const rows = (groups.find(([name]) => name === group)?.[1] ?? []).filter(
    (f) => matches(f) && (f.label + ' ' + f.value).toLowerCase().includes(query.toLowerCase()),
  )
  const index = Math.min(page, Math.max(0, Math.ceil(rows.length / limits.page) - 1))
  return (
    <>
      <h1>{pe ? 'PE Inspector' : format === 'ELF' ? 'ELF Inspector' : 'File Structure'}</h1>
      <p>
        {pe || format === 'ELF'
          ? w.data.identity.arch +
            ' · ' +
            w.data.identity.endian +
            '-endian · File offsets open the original bytes.'
          : 'Only leading bytes are available for this format.'}
      </p>
      {pe && (
        <p>
          Certificate table · {s.certificate ?? 'undetermined'}. Signature validity and trust have not
          been checked.
        </p>
      )}
      {s.warnings.length > 0 && (
        <details className="panel warn">
          <summary>{s.warnings.length} parser warnings</summary>
          {s.warnings.map((issue, i) => (
            <p key={i}>
              {issue.code} · {issue.message}{' '}
              {issue.source && (
                <button onClick={() => w.jump(issue.source!)}>0x{hex(issue.source.offset)}</button>
              )}
            </p>
          ))}
        </details>
      )}
      <div className="tools tabs">
        {visible.map(([key, list]) => (
          <button
            key={key}
            aria-pressed={group === key}
            onClick={() => {
              change(key)
              set(0)
              search('')
            }}
          >
            {key} · {list.length}
          </button>
        ))}
      </div>
      <div className="tools">
        <input
          type="search"
          aria-label="Search fields"
          placeholder="Search this table"
          value={query}
          maxLength={limits.query}
          onChange={(e) => {
            search(e.target.value)
            set(0)
          }}
        />
        {related && <button onClick={() => filter(undefined)}>Show all ranges</button>}
        <span>
          {rows.length} {rows.length === 1 ? 'record' : 'records'}
        </span>
        {(pe || format === 'ELF') && <a href="#reverse">Open Reverse Engineering</a>}
        <a href="#findings">Review findings →</a>
      </div>
      {group === 'Sections' && (
        <p>
          {pe ? 'R means readable.' : 'A means allocated.'} W means writable and X means executable.
          Entropy uses file bytes.
        </p>
      )}
      {rows.length ? (
        <div className="tablebox">
          <table className="fields">
            <thead>
              <tr>
                <th>Field</th>
                <th>Interpretation</th>
                <th>File offset</th>
                <th>Evidence</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(index * limits.page, (index + 1) * limits.page).map((f, i) => (
                <FieldRow key={group + '-' + f.offset + '-' + i} w={w} f={f} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>No records available for this selection.</p>
      )}
      {rows.length > limits.page && <Pager page={index} set={set} total={rows.length} />}
      <small>
        Inspect a field to see its meaning and first 16 raw bytes. Open the offset for the full
        selection.
      </small>
    </>
  )
}
