import type { UrlAction } from './Reverse'
import { useMemo, useState } from 'react'
import { same, type Workspace } from '../app/model'
import { limits } from '../security/policy'
import { address } from '../engines/re/mapping'
import type { FunctionRecord } from '../engines/re/functions'
import { defang } from '../engines/indicators'
import { Pager } from '../components/common'

export function Functions({
  w,
  records,
  urlAction,
  initialOffset,
  locate,
}: {
  w: Workspace
  records: FunctionRecord[]
  urlAction: UrlAction
  initialOffset?: number
  locate: (offset: number, open?: boolean) => void
}) {
  const [query, search] = useState(''),
    [kind, filter] = useState('All'),
    [sort, order] = useState('Address')
  const [page, show] = useState<number>(),
    [choice, pick] = useState<FunctionRecord | undefined>(() =>
      records.find(
        (f) =>
          f.offset !== undefined &&
          f.extent &&
          f.offset <= w.selected.offset &&
          w.selected.offset < f.offset + f.extent.size,
      ),
    )
  const notes = useMemo(
    () =>
      new Map(w.bookmarks.filter((b) => b.module === 'Function Explorer').map((b) => [b.offset, b])),
    [w.bookmarks],
  )
  const values = useMemo(() => {
    const term = query.trim().toLowerCase()
    return records
      .filter(
        (f) =>
          (kind === 'All' || f.kind === kind) &&
          (!term ||
            [
              f.name,
              notes.get(f.source.offset)?.label,
              f.section,
              f.va !== undefined ? address(f.va) : '',
            ].some((s) => s?.toLowerCase().includes(term))),
      )
      .sort((a, b) => {
        if (sort === 'Name') return a.name.localeCompare(b.name)
        if (sort === 'Size') return (b.extent?.size ?? 0) - (a.extent?.size ?? 0)
        if (a.va === b.va) return 0
        return a.va === undefined ? 1 : b.va === undefined ? -1 : a.va < b.va ? -1 : 1
      })
  }, [records, kind, query, sort, notes])
  const restored =
    initialOffset === undefined ? undefined : values.find((f) => f.offset === initialOffset && f.extent)
  const currentPage = page ?? (restored ? Math.floor(values.indexOf(restored) / 20) : 0)
  const visible = values.slice(currentPage * 20, currentPage * 20 + 20)
  const active =
    choice && visible.includes(choice)
      ? choice
      : restored && visible.includes(restored)
        ? restored
        : visible[0]
  return (
    <section className="panel re-functions">
      <div className="tools">
        <h2>Function Explorer · {values.length}</h2>
        <div className="spacer" />
        <input
          aria-label="Search functions"
          type="search"
          placeholder="Name, VA or section"
          value={query}
          maxLength={limits.query}
          onChange={(e) => {
            search(e.target.value)
            show(0)
          }}
        />
        <select
          aria-label="Function source"
          value={kind}
          onChange={(e) => {
            filter(e.target.value)
            show(0)
          }}
        >
          {['All', 'Entry', 'Symbol', 'Import', 'Export', 'Candidate'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          aria-label="Sort functions"
          value={sort}
          onChange={(e) => {
            order(e.target.value)
            show(0)
          }}
        >
          <option>Address</option>
          <option>Name</option>
          <option>Size</option>
        </select>
      </div>
      <p>
        Declarations come from the file. Call candidates and linear estimates use only the decoded
        window. They may miss branches, aliases and other starts.
      </p>
      <div className="re-columns">
        <div>
          {visible.map((f) => {
            const mark = notes.get(f.source.offset)
            return (
              <button
                className="re-function"
                key={f.kind + '-' + f.source.offset + '-' + records.indexOf(f)}
                aria-pressed={active === f}
                onClick={() => {
                  pick(f)
                  if (f.offset !== undefined) locate(f.offset)
                }}
              >
                <span>{f.kind}</span>
                <bdi>{mark && same(mark, f.source) ? mark.label : f.name}</bdi>
                <code>{f.va === undefined ? 'Unknown' : address(f.va)}</code>
              </button>
            )
          })}
          {!visible.length && <p>No matching declarations or candidates.</p>}
          {values.length > 20 && (
            <Pager page={currentPage} size={20} total={values.length} set={show} />
          )}
        </div>
        {active && (
          <FunctionDetails
            key={records.indexOf(active)}
            w={w}
            f={active}
            urlAction={urlAction}
            visit={(at) => locate(at, true)}
          />
        )}
      </div>
    </section>
  )
}

function FunctionDetails({
  w,
  f,
  urlAction,
  visit,
}: {
  w: Workspace
  f: FunctionRecord
  urlAction: UrlAction
  visit: (offset: number) => void
}) {
  const saved = w.bookmarks.find((b) => b.module === 'Function Explorer' && same(b, f.source))
  const [name, rename] = useState(saved?.label ?? ''),
    [note, edit] = useState(saved?.note ?? '')
  return (
    <div className="panel">
      <h2>
        <bdi>{f.name}</bdi>
      </h2>
      <p>{f.provenance}</p>
      <p>
        Confidence ·{' '}
        {f.kind === 'Candidate'
          ? 'low, inferred from one direct call'
          : 'declaration only, execution unverified'}
      </p>
      <p>
        Address {f.va === undefined ? 'unknown' : address(f.va)} · Section{' '}
        <bdi>{f.section ?? 'unknown'}</bdi>
      </p>
      {f.slot !== undefined && <p>Import slot {address(f.slot)} · external address unknown</p>}
      {f.declared !== undefined && <p>Declared size {String(f.declared)} B</p>}
      {f.extent ? (
        <p>
          Estimated span {f.extent.size} B · {f.extent.count} instructions · end {address(f.extent.end)}{' '}
          exclusive ({f.extent.reason})
        </p>
      ) : (
        <p>Estimated span and instruction count unknown</p>
      )}
      <div className="tools">
        {f.offset !== undefined && (
          <button className="primary" onClick={() => visit(f.offset!)}>
            Open disassembly
          </button>
        )}
        <button onClick={() => w.jump(f.source)}>Source {address(f.source.offset)}</button>
      </div>
      {!!f.extent?.strings.length && (
        <>
          <h3>IP-relative strings · up to 16</h3>
          {f.extent.strings.map((s) => (
            <div className="tools" key={s.offset}>
              <button className="re-string" onClick={() => w.follow('strings', s)}>
                <bdi>{defang(s.value.slice(0, 100))}</bdi>
              </button>
              {urlAction(s, s.instruction, f)}
            </div>
          ))}
        </>
      )}
      <label>
        Analyst name
        <input
          value={name}
          maxLength={128}
          placeholder="Optional alias"
          onChange={(e) => rename(e.target.value)}
        />
      </label>
      <label>
        Function note
        <textarea
          rows={3}
          value={note}
          maxLength={limits.note}
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      <div className="tools">
        <button
          onClick={() =>
            w.annotateFunction(
              f.source,
              name.trim() || f.name,
              note,
              f.name + ' · ' + f.provenance + (f.va === undefined ? '' : ' · ' + address(f.va)),
            )
          }
        >
          {saved ? 'Update annotation' : 'Bookmark function'}
        </button>
        {saved && <a href="#notebook">Notebook</a>}
      </div>
    </div>
  )
}
