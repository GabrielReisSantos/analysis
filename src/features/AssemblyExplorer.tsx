import { useMemo, useState } from 'react'
import type { Workspace } from '../app/model'
import { same } from '../app/model'
import { address, resolve, type Image, type CodeSection } from '../engines/re/mapping'
import type { FunctionRecord } from '../engines/re/functions'
import { defang } from '../engines/indicators'
import type { Span } from '../engines/binary'
import { Sections } from './AssemblyTools'
import { Pager } from '../components/common'

export function AssemblyExplorer({
  w,
  image,
  records,
  section,
  visit,
  locate,
}: {
  w: Workspace
  image: Image
  records: FunctionRecord[]
  section?: CodeSection
  visit: (offset: number) => void
  locate: (span: Span, code: boolean) => void
}) {
  const [category, choose] = useState('Sections')
  const [query, search] = useState('')
  const [page, show] = useState(0)
  const entries = useMemo(() => {
    if (category === 'Strings')
      return w.data.strings.rows.map((s) => ({
        label: defang(s.value.slice(0, 160)),
        detail: 'Extracted string · ' + s.encoding,
        span: s,
        code: false,
      }))
    if (category === 'Bookmarks')
      return w.bookmarks.map((b) => {
        const routine =
          b.module === 'Function Explorer' ? records.find((f) => same(b, f.source)) : undefined
        const offset = routine?.offset
        return {
          label: b.label,
          detail: b.module,
          span: offset === undefined ? b : { offset, size: 1 },
          code:
            offset !== undefined ||
            (b.module === 'Reverse Engineering' && !!resolve(image, 'File', BigInt(b.offset))),
        }
      })
    return records
      .filter((f) =>
        category === 'Functions'
          ? f.kind !== 'Import'
          : f.kind ===
            (category === 'Imports' ? 'Import' : category === 'Exports' ? 'Export' : 'Symbol'),
      )
      .map((f) => {
        const mark = w.bookmarks.find((b) => b.module === 'Function Explorer' && same(b, f.source))
        return {
          label: mark?.label ?? f.name,
          detail: f.kind + ' · ' + (f.va === undefined ? 'External / unresolved' : address(f.va)),
          span: f.offset === undefined ? f.source : { offset: f.offset, size: 1 },
          code: f.offset !== undefined,
        }
      })
  }, [category, records, w.bookmarks, w.data.strings.rows, image])
  const term = query.trim().toLowerCase()
  const shown = entries.filter((e) =>
    (e.label + ' ' + e.detail + ' ' + address(e.span.offset)).toLowerCase().includes(term),
  )
  return (
    <>
      <label className="explorer-category">
        Explorer{' '}
        <select
          aria-label="Explorer category"
          value={category}
          onChange={(e) => {
            choose(e.target.value)
            search('')
            show(0)
          }}
        >
          {['Sections', 'Functions', 'Imports', 'Exports', 'Symbols', 'Strings', 'Bookmarks'].map(
            (c) => (
              <option key={c}>{c}</option>
            ),
          )}
        </select>
      </label>
      {category === 'Sections' ? (
        <Sections
          image={image}
          section={section}
          query={query}
          search={search}
          visit={visit}
          jump={(span) => locate(span, false)}
        />
      ) : (
        <>
          <h2>
            {category} · {shown.length}
          </h2>
          <input
            type="search"
            aria-label="Search explorer"
            value={query}
            maxLength={100}
            placeholder="Name, text or file offset"
            onChange={(e) => {
              search(e.target.value)
              show(0)
            }}
          />
          <div className="explorer-entries">
            {shown.slice(page * 40, page * 40 + 40).map((e, i) => (
              <button
                key={page * 40 + i}
                className="explorer-entry"
                aria-pressed={e.span.offset === w.selected.offset}
                onClick={() => locate(e.span, e.code)}
              >
                <bdi>{e.label}</bdi>
                <small>
                  {e.detail} · File {address(e.span.offset)}
                </small>
              </button>
            ))}
          </div>
          {!shown.length && <p>No matching retained records.</p>}
          {shown.length > 40 && <Pager page={page} size={40} total={shown.length} set={show} />}
        </>
      )}
      <p>
        {image.excluded} excluded code ranges · declarations and inferred functions remain unverified.
      </p>
    </>
  )
}
