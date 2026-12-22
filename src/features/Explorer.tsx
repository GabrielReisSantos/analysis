import { candidate } from '../engines/url'
import { useMemo, useState } from 'react'
import { defang, type Evidence, type Indicator } from '../engines/indicators'
import { hex } from '../engines/binary'
import { limits } from '../security/policy'
import { Copy, Save, Pager, download } from '../components/common'
import { EvidenceLinks } from '../components/EvidenceLinks'
import { overlaps, same, type Workspace } from '../app/model'
import { Icon } from '../components/Icon'

type Row = Evidence & Partial<Pick<Indicator, 'context' | 'count'>>
const columns = ['offset', 'encoding', 'category', 'length', 'value', 'count'] as const
const id = (r: Row) => r.encoding + ':' + r.offset
export function Explorer({ w, ioc }: { w: Workspace; ioc: boolean }) {
  const { strings, minimum } = w.data
  const source: Row[] = ioc ? strings.indicators : strings.rows
  const [related, relate] = useState(w.related)
  const [query, search] = useState(''),
    [category, filter] = useState(''),
    [encoding, encode] = useState('')
  const [sensitive, matchCase] = useState(false),
    [safe, defanged] = useState(true),
    [group, combine] = useState(false)
  const [min, setMin] = useState(String(minimum)),
    [display, show] = useState('160')
  const [page, set] = useState(0),
    [sort, order] = useState<(typeof columns)[number]>('offset'),
    [desc, reverse] = useState(false)
  const [selection, choose] = useState(new Set<string>())
  const [focus, inspect] = useState<Row | undefined>(() =>
    source.find((row) => w.related && same(row, w.related)),
  )
  const rows = useMemo(() => {
    const term = sensitive ? query : query.toLowerCase()
    let result = source.filter(
      (r) =>
        (!related || overlaps(r, related)) &&
        (!encoding || r.encoding === encoding) &&
        (!category || r.category === category) &&
        (sensitive ? r.value : r.value.toLowerCase()).includes(term),
    )
    if (group) {
      const map = new Map<string, Row>()
      for (const row of result) {
        const key = row.encoding + '\0' + row.value
        const old = map.get(key)
        if (old) old.count = (old.count ?? 1) + 1
        else map.set(key, { ...row, count: 1 })
      }
      result = [...map.values()]
    }
    return result.sort((a, b) => {
      const x = a[sort] ?? 0,
        y = b[sort] ?? 0
      return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1)
    })
  }, [source, related, query, encoding, category, group, sensitive, sort, desc])
  const active = Math.min(page, Math.max(0, Math.ceil(rows.length / limits.page) - 1))
  const visible = rows.slice(active * limits.page, (active + 1) * limits.page)
  const selected = source.filter((r) => selection.has(id(r)))
  const val = (s: string) => (ioc && safe ? defang(s) : s)
  const max = Math.min(limits.characters, Math.max(1, Number(display) || 1))
  const current =
    focus && source.some((r) => r === focus || (id(r) === id(focus) && r.value === focus.value))
      ? focus
      : undefined
  const mark = current && w.bookmark(current)
  return (
    <>
      <h1>{ioc ? 'IOC Explorer' : 'Strings'}</h1>
      {ioc && (
        <p>
          Candidate indicators only. Counts are per encoding. Offsets and context show the first
          occurrence. No external lookups.
        </p>
      )}
      {w.learning && (
        <p className="hint">
          {ioc
            ? 'Defanging breaks address syntax for safer sharing. Check surrounding bytes before assigning meaning.'
            : 'Strings are readable runs in the file. UTF-16 uses two or four bytes per character. Shorter minimums often increase noise.'}
        </p>
      )}
      {(strings.limited || strings.clipped || strings.indicatorLimit) && (
        <p className="warn">
          {strings.limited && 'Extraction budget reached. '}
          {strings.clipped && 'Long strings clipped at 1,024 characters. '}
          {strings.indicatorLimit && 'Indicator limit reached. '}Results may be incomplete.
        </p>
      )}
      <div className="tools" onChange={() => set(0)}>
        {related && <button onClick={() => relate(undefined)}>Show all ranges</button>}
        <input
          type="search"
          aria-label="Search results"
          placeholder={ioc ? 'Search indicators' : 'Search strings'}
          value={query}
          maxLength={limits.query}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Encoding filter" value={encoding} onChange={(e) => encode(e.target.value)}>
          <option value="">All encodings</option>
          {['ASCII', 'UTF-8', 'UTF-16LE', 'UTF-16BE'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select aria-label="Category filter" value={category} onChange={(e) => filter(e.target.value)}>
          <option value="">All categories</option>
          {[...new Set(source.map((r) => r.category))].sort().map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={sensitive} onChange={(e) => matchCase(e.target.checked)} />{' '}
          Match case
        </label>
        {ioc ? (
          <label>
            <input type="checkbox" checked={safe} onChange={(e) => defanged(e.target.checked)} /> Defang
          </label>
        ) : (
          <label>
            <input type="checkbox" checked={group} onChange={(e) => combine(e.target.checked)} /> Group
            duplicates
          </label>
        )}
      </div>
      <div className="tools">
        {!ioc && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              choose(new Set())
              inspect(undefined)
              set(0)
              w.run({ kind: 'extract', minimum: Number(min) })
            }}
          >
            <label>
              Minimum{' '}
              <input
                type="number"
                required
                min={1}
                max={limits.minimum}
                value={min}
                onChange={(e) => setMin(e.target.value)}
              />
            </label>
            <button>Rescan</button>
          </form>
        )}
        <label>
          Display limit{' '}
          <input
            type="number"
            min={1}
            max={limits.characters}
            value={display}
            onChange={(e) => show(e.target.value)}
          />
        </label>
        <span>
          {rows.length.toLocaleString()} results · min {minimum}
        </span>
        {!!selected.length && (
          <>
            <Copy
              label={'Copy selected (' + selected.length + ')'}
              value={selected.map((r) => val(r.value)).join('\n')}
            />
            <button onClick={() => choose(new Set())}>Deselect</button>
          </>
        )}
        <button
          disabled={!rows.length && !selected.length}
          onClick={() =>
            download(
              (selected.length ? selected : rows).map((r) => ({
                ...r,
                value: val(r.value),
                context: r.context && val(r.context),
              })),
              ioc ? 'indicators' : 'strings',
            )
          }
        >
          Export {selected.length ? 'selected' : 'results'} JSON
        </button>
      </div>
      {current && (
        <aside className="panel evidence">
          <div className="tools">
            <strong>
              {current.category} · {current.encoding}
            </strong>
            <button className="bare" onClick={() => inspect(undefined)} aria-label="Close evidence">
              <Icon name="close" />
            </button>
          </div>
          <code>
            {val(current.value)}
            {current.truncated ? '…' : ''}
          </code>
          {current.context && (
            <p>
              Context · <bdi>{val(current.context)}</bdi>
            </p>
          )}
          <div className="tools">
            <button onClick={() => w.jump(current)}>Open in Hex</button>
            <button onClick={() => w.decode(current, current.value)}>Send to Decoder</button>
            {candidate(current.value) && (
              <button onClick={() => w.inspectUrl(current, candidate(current.value))}>
                Investigate URL
              </button>
            )}
            <Copy value={current.value} label="Copy original" />
            {ioc && <Copy value={defang(current.value)} label="Copy defanged" />}
            <Save w={w} span={current} label={val(current.value)} />
          </div>
          <EvidenceLinks w={w} span={current} />
          {mark && (
            <textarea
              placeholder="Analyst note"
              aria-label="Analyst note"
              value={mark.note}
              maxLength={limits.note}
              onChange={(e) => w.save(mark, mark.label, e.target.value)}
            />
          )}
        </aside>
      )}
      <div className="tablebox">
        <table className="results">
          <thead>
            <tr>
              <th>Pick</th>
              {columns
                .filter((c) => c !== 'count' || ioc || group)
                .map((c) => (
                  <th key={c}>
                    <button
                      className="bare"
                      onClick={() => {
                        reverse(sort === c ? !desc : false)
                        order(c)
                        set(0)
                      }}
                    >
                      {c}
                      {sort === c ? (desc ? ' ↓' : ' ↑') : ''}
                    </button>
                  </th>
                ))}
              <th>Evidence</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const chars = Array.from(val(r.value))
              return (
                <tr key={id(r)}>
                  <td>
                    <input
                      aria-label={'Select ' + hex(r.offset)}
                      type="checkbox"
                      checked={selection.has(id(r))}
                      onChange={(e) => {
                        const s = new Set(selection)
                        if (e.target.checked) s.add(id(r))
                        else s.delete(id(r))
                        choose(s)
                      }}
                    />
                  </td>
                  <td>
                    <button className="bare link mono" onClick={() => w.jump(r)}>
                      0x{hex(r.offset)}
                    </button>
                    <small>{r.offset}</small>
                  </td>
                  <td>{r.encoding}</td>
                  <td>{r.category}</td>
                  <td>{r.length}</td>
                  <td>
                    <button className="bare value mono" onClick={() => inspect(r)}>
                      <bdi>
                        {chars.slice(0, max).join('')}
                        {chars.length > max || r.truncated ? '…' : ''}
                      </bdi>
                    </button>
                  </td>
                  {(ioc || group) && <td>{r.count}</td>}
                  <td>
                    <Save w={w} span={r} label={val(r.value)} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {!visible.length && <p>No results for this selection.</p>}
      <Pager page={active} total={rows.length} set={set} />
      <small>
        Click a value for context and copy options. Open an offset to inspect the bytes. Exports include
        retained values and any displayed defanging.
      </small>
    </>
  )
}
