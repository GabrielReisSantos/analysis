import { useState } from 'react'
import { statuses, type Comparison as Result, type Pair } from '../engines/compare'
import { bytesHex, hex, human } from '../engines/binary'
import { hash, item } from '../engines/case'
import type { Studio } from '../app/useInvestigation'
import type { Workspace } from '../app/model'
import { limits } from '../security/policy'
import { Copy, Pager } from '../components/common'
import { Pick } from './Case'

function ByteView({ s, w, b }: { s: Studio; w: Workspace; b: Pair }) {
  const { ranges, count, changed } = b.delta
  const [index, select] = useState(0),
    [start, page] = useState(0)
  const r = ranges[index],
    base = Math.floor((r?.offset ?? 0) / 64) * 64 + start * 64
  const a = w.data.bytes,
    other = b.data.bytes,
    length = Math.max(a.length, other.length)
  function go(i: number) {
    select(i)
    page(0)
  }
  function bookmark() {
    const end = r.offset + r.size
    const d = end <= a.length ? w.data : b.data
    const e = item(
      'Binary Comparison',
      hash(d),
      r,
      'Changed range at 0x' + hex(r.offset),
      r.size + ' changed byte positions · A ' + hash(w.data) + ' · B ' + hash(b.data),
      'Offset comparison including unmatched tails. Insertions can shift subsequent positions.',
    )
    e.category = 'Byte difference'
    s.add(e)
  }
  const text = (bytes: Uint8Array) => bytesHex(bytes.subarray(r.offset, r.offset + r.size)) || '—'
  const origin = Math.floor((r?.offset ?? 0) / 64) * 64
  return (
    <>
      <div className="tools">
        <h2>Aligned bytes</h2>
        <span>
          {changed.toLocaleString()} changed · {count.toLocaleString()} ranges
        </span>
        <div className="spacer" />
        {r && (
          <>
            <button disabled={!index} onClick={() => go(index - 1)}>
              Previous difference
            </button>
            <label>
              Jump to range
              <input
                type="number"
                min={1}
                max={ranges.length}
                value={index + 1}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  if (Number.isInteger(n) && n >= 1 && n <= ranges.length) go(n - 1)
                }}
              />
            </label>
            <button disabled={index >= ranges.length - 1} onClick={() => go(index + 1)}>
              Next difference
            </button>
          </>
        )}
      </div>
      {count > ranges.length && (
        <p className="warn">Exact totals. Navigation retains the first {ranges.length} ranges.</p>
      )}
      {r ? (
        <div className="tools">
          <code>
            0x{hex(r.offset)} – 0x{hex(r.offset + r.size - 1)} · {r.size} B
          </code>
          {r.size <= limits.copy ? (
            <Copy
              label="Copy selected differences"
              value={'0x' + hex(r.offset) + '\nA ' + text(a) + '\nB ' + text(other)}
            />
          ) : (
            <small>Copy limited to ranges up to 64 KiB.</small>
          )}
          <button onClick={bookmark}>Bookmark difference</button>
        </div>
      ) : (
        <p className="green">The file bytes are identical.</p>
      )}
      {length > 0 && (
        <>
          <div className="aligned">
            {[a, other].map((bytes, i) => (
              <div key={i}>
                <h3>{i ? 'B · Comparison' : 'A · Baseline'}</h3>
                {Array.from({ length: Math.min(8, Math.ceil((length - base) / 8)) }, (_, j) => {
                  const pos = base + j * 8
                  return (
                    <div className="diffRow" key={pos}>
                      <span>{hex(pos)}</span>
                      {Array.from({ length: 8 }, (_, k) => {
                        const p = pos + k,
                          changed = a[p] !== other[p]
                        return (
                          <b
                            key={p}
                            className={
                              changed
                                ? r && p >= r.offset && p < r.offset + r.size
                                  ? 'selectedDiff'
                                  : 'changed'
                                : ''
                            }
                          >
                            {p >= length ? '' : p >= bytes.length ? '–' : hex(bytes[p], 2)}
                          </b>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
          <Pager page={base / 64} set={(p) => page(p - origin / 64)} total={length} size={64} />
        </>
      )}
      <small>
        Both panes move together. Amber marks the selected range, rose marks other changes and a dash
        indicates a missing byte.
      </small>
    </>
  )
}
function Table({ result }: { result: Result }) {
  const [group, select] = useState<string>('File metadata'),
    [filter, status] = useState(''),
    [page, set] = useState(0),
    [q, search] = useState('')
  const rows = result.rows.filter(
    (x) =>
      x.group === group &&
      (!filter || x.status === filter) &&
      [x.key, x.a, x.b].join(' ').toLowerCase().includes(q.toLowerCase()),
  )
  const index = Math.min(page, Math.max(0, Math.ceil(rows.length / limits.page) - 1))
  return (
    <>
      <div className="tools" onChange={() => set(0)}>
        <h2>Record comparison</h2>
        <select aria-label="Comparison category" value={group} onChange={(e) => select(e.target.value)}>
          {result.groups.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select aria-label="Change type" value={filter} onChange={(e) => status(e.target.value)}>
          <option value="">All changes</option>
          {statuses.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <input
          type="search"
          value={q}
          aria-label="Search comparison"
          maxLength={256}
          placeholder="Search both files"
          onChange={(e) => search(e.target.value)}
        />
        <span>{rows.length} records</span>
      </div>
      {rows.length ? (
        <div className="tablebox">
          <table className="records">
            <thead>
              <tr>
                <th>Observation</th>
                <th>A · Baseline</th>
                <th>B · Comparison</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(index * limits.page, (index + 1) * limits.page).map((x, i) => (
                <tr key={i}>
                  <td>{x.key}</td>
                  <td>{x.a || '—'}</td>
                  <td>{x.b || '—'}</td>
                  <td className={x.status === 'Unchanged' ? '' : 'warn'}>{x.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>No matching records.</p>
      )}
      <Pager page={index} set={set} total={rows.length} />
    </>
  )
}
export function Comparison({
  s,
  w,
  b,
  result,
  open,
  compare,
  clear,
  report,
  busy,
}: {
  s: Studio
  w?: Workspace
  b?: Pair
  result?: Result
  open: (f: File) => void
  compare: (f: File) => void
  clear: () => void
  report: () => void
  busy: boolean
}) {
  return (
    <>
      <div className="tools">
        <h1>Comparison</h1>
        <div className="spacer" />
        {b && (
          <>
            <button onClick={clear}>Clear comparison</button>
            <button className="primary" onClick={report}>
              Export comparison report
            </button>
          </>
        )}
      </div>
      <div className="split">
        {[w, b].map((x, i) => (
          <section className="panel" key={i}>
            <div className="tools">
              <h3>{i ? 'File B · Comparison' : 'File A · Baseline'}</h3>
              <div className="spacer" />
              <Pick
                label={i ? 'Choose File B' : 'Choose File A'}
                disabled={i === 1 && (!w || busy)}
                choose={i ? compare : open}
              />
            </div>
            {x ? (
              <>
                <strong>
                  <bdi>{x.file.name}</bdi>
                </strong>
                <p>
                  {human(x.file.size)} · {x.data.identity.format} ·{' '}
                  {x.data.distribution.global.toFixed(4)} bits/B
                </p>
                <code>{hash(x.data)}</code>
              </>
            ) : (
              <p>
                {i
                  ? 'Choose a second local file for comparison.'
                  : 'Choose a baseline or use the current analysis.'}
              </p>
            )}
          </section>
        ))}
      </div>
      <p>
        Changes are measured from A to B at equal offsets, including unmatched tails. Insertions can
        shift later bytes. Metadata and byte differences alone cannot establish behavior or intent.
      </p>
      {result && w && b && (
        <>
          <div className="compareStats">
            {Object.entries(result.summary).map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          {result.rows.some((x) => x.status === 'Incomplete') && (
            <p className="warn">
              Some collections are incomplete. Counts describe retained records only.
            </p>
          )}
          <ByteView key={hash(b.data)} s={s} w={w} b={b} />
          <Table result={result} />
          <p>
            String and indicator counts compare distinct retained values per encoding. Record changes
            include frequency differences. Sections compare parsed attributes and entropy.
          </p>
        </>
      )}
    </>
  )
}
