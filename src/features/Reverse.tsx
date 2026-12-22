import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Workspace } from '../app/model'
import { References } from './References'
import { references } from '../engines/re/references'
import { Mentor } from './Mentor'
import { Pseudocode } from './Pseudocode'
import { CallGraph } from './CallGraph'
import { ControlFlow } from './ControlFlow'
import { Functions } from './Functions'
import { functions } from '../engines/re/functions'
import { EffectsPanel } from './EffectsPanel'
import { Pager } from '../components/common'
import { bytesHex, hex, type Span } from '../engines/binary'
import {
  address,
  codeMap,
  parseAddress,
  resolve,
  vaAt,
  type Image,
  type Space,
} from '../engines/re/mapping'
import { byteLimit, type Listing, type Row } from '../engines/re/decoder'
import { Disassembly } from '../workers/disassembly'
import { limits } from '../security/policy'
import '../styles/reverse.css'

type Props = { w: Workspace; activity: (running: boolean) => void }
const text = (row: Row) => [row.mnemonic, row.operands].filter(Boolean).join(' ')
const raw = (bytes: Uint8Array, s: Span) => bytesHex(bytes.subarray(s.offset, s.offset + s.size))
const pageSize = 32
const countLabel = (n: number, name: string) => n + ' ' + name + (n === 1 ? '' : 's')

export function Reverse({ w, activity }: Props) {
  const { bytes, structure } = w.data
  const image = useMemo(() => codeMap(bytes, structure), [bytes, structure])
  return (
    <>
      <div className="tools">
        <h1>Reverse Engineering</h1>
        {typeof image !== 'string' && (
          <code>
            {image.format} · {image.bits === 64 ? 'x64' : 'x86'} · Intel
          </code>
        )}
        <div className="spacer" />
        <a href="#emulator">Educational Emulator</a>
        <a href="#structure">File Structure</a>
      </div>
      {typeof image === 'string' ? (
        <p className="hint">{image}</p>
      ) : (
        <Assembly w={w} activity={activity} image={image} />
      )}
    </>
  )
}

function Assembly({ w, activity, image }: Props & { image: Image }) {
  const { bytes } = w.data
  const entry = image.entry === undefined ? undefined : resolve(image, 'VA', image.entry)
  const [history, remember] = useState(() => {
    const fromHex = resolve(image, 'File', BigInt(w.selected.offset))
    const first =
      fromHex?.offset ?? (w.related ? undefined : (entry?.offset ?? image.sections[0]?.offset))
    return { items: first === undefined ? [] : [first], index: first === undefined ? -1 : 0 }
  })
  const offset = history.items[history.index]
  const section = offset === undefined ? undefined : resolve(image, 'File', BigInt(offset))?.section
  const [engine] = useState(() => new Disassembly())
  const [result, setResult] = useState<Listing>()
  const [status, setStatus] = useState('')
  const [space, setSpace] = useState<Space>('VA')
  const [target, setTarget] = useState('')
  const [error, warn] = useState('')
  const [query, filter] = useState('')
  const [page, show] = useState(0)
  const [selected, select] = useState(0)
  const [retry, restart] = useState(0)
  const [view, setView] = useState<
    | 'Overview'
    | 'Disassembly'
    | 'Functions'
    | 'Cross-References'
    | 'Control Flow'
    | 'Call Graph'
    | 'Pseudocode'
    | 'Analysis Mentor'
  >('Disassembly')
  const index = useMemo(
    () => functions(image, w.data.structure, result?.rows ?? [], w.data.strings.rows),
    [image, w.data.structure, result, w.data.strings.rows],
  )
  const edges = useMemo(
    () =>
      view === 'Cross-References' || view === 'Call Graph' || view === 'Analysis Mentor'
        ? references(image, result?.rows ?? [], index, w.data.strings.rows, w.findings)
        : undefined,
    [view, image, result, index, w.data.strings.rows, w.findings],
  )
  const [left, toggleLeft] = useState(true)
  const [right, toggleRight] = useState(true)
  const inspector = useRef<HTMLDivElement>(null)
  const focusRow = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    focusRow.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
    focusRow.current = null
  }, [selected, page])
  function move(items: number[], index: number) {
    setView('Disassembly')
    warn('')
    remember({ items, index })
    setResult(undefined)
    filter('')
    show(0)
    restart((t) => t + 1)
  }
  function visit(next: number) {
    const items = [...history.items.slice(0, history.index + 1), next].slice(-limits.history)
    move(items, items.length - 1)
  }
  const sync = w.select
  useEffect(() => {
    if (!section) return
    const end = Math.min(section.offset + section.size, offset + byteLimit)
    activity(true)
    setStatus('Decoding')
    engine.start(
      { bits: image.bits, va: vaAt(section, offset), offset, bytes: bytes.slice(offset, end) },
      (listing) => {
        activity(false)
        setStatus(listing ? '' : 'Decoder unavailable. Check WebAssembly support and worker policy.')
        if (listing) {
          setResult(listing)
          select(offset)
          sync({ offset, size: listing.rows[0]?.size ?? 1 })
        }
      },
    )
    return () => {
      engine.cancel()
      activity(false)
    }
  }, [activity, bytes, engine, image.bits, offset, retry, section, sync])
  const rows = result?.rows ?? []
  const term = query.trim().toLowerCase()
  const matches = term
    ? rows.filter((row) =>
        (text(row) + ' ' + raw(bytes, row) + ' ' + address(row.va)).toLowerCase().includes(term),
      )
    : rows
  const active = rows.find((row) => row.offset === selected)
  function choose(row: Row) {
    select(row.offset)
    sync({ offset: row.offset, size: row.size })
  }
  function openInstruction(row: Row) {
    choose(row)
    filter('')
    show(Math.floor(Math.max(0, rows.indexOf(row)) / pageSize))
    setView('Disassembly')
  }
  const end = section ? section.offset + section.size : 0
  return (
    <>
      <div className="tools tabs">
        <button aria-pressed={view === 'Overview'} onClick={() => setView('Overview')}>
          Overview
        </button>
        <button aria-pressed={view === 'Disassembly'} onClick={() => setView('Disassembly')}>
          Disassembly
        </button>
        <button
          aria-pressed={view === 'Functions'}
          onClick={() => setView('Functions')}
          disabled={status === 'Decoding'}
        >
          Functions
        </button>
        <button
          aria-pressed={view === 'Cross-References'}
          onClick={() => setView('Cross-References')}
          disabled={status === 'Decoding'}
        >
          Cross-References
        </button>
        <button
          aria-pressed={view === 'Control Flow'}
          disabled={!rows.length}
          onClick={() => setView('Control Flow')}
        >
          Control Flow
        </button>
        <button
          aria-pressed={view === 'Call Graph'}
          disabled={status === 'Decoding'}
          onClick={() => setView('Call Graph')}
        >
          Call Graph
        </button>
        <button
          aria-pressed={view === 'Pseudocode'}
          disabled={status === 'Decoding'}
          onClick={() => setView('Pseudocode')}
        >
          Pseudocode
        </button>
        <button
          aria-pressed={view === 'Analysis Mentor'}
          disabled={!active}
          onClick={() => setView('Analysis Mentor')}
        >
          Analysis Mentor
        </button>
        {view === 'Disassembly' && (
          <>
            <button aria-pressed={left} onClick={() => toggleLeft(!left)}>
              Sections
            </button>
            <button aria-pressed={right} onClick={() => toggleRight(!right)}>
              Details
            </button>
          </>
        )}
        <button disabled={history.index < 1} onClick={() => move(history.items, history.index - 1)}>
          Back
        </button>
        <button
          disabled={history.index + 1 >= history.items.length}
          onClick={() => move(history.items, history.index + 1)}
        >
          Forward
        </button>
        {entry && <button onClick={() => visit(entry.offset)}>Entry point</button>}
        <div className="spacer" />
        <form
          className="re-address"
          onSubmit={(e) => {
            e.preventDefault()
            const n = parseAddress(target)
            const found = n === undefined ? undefined : resolve(image, space, n)
            if (!found) warn('Enter a hexadecimal address in a mapped executable section.')
            else visit(found.offset)
          }}
        >
          <select
            aria-label="Address space"
            value={space}
            onChange={(e) => setSpace(e.target.value as Space)}
          >
            <option>VA</option>
            {image.base !== undefined && <option>RVA</option>}
            <option value="File">File offset</option>
          </select>
          <input
            aria-label="Hexadecimal address"
            placeholder="Hex address"
            maxLength={18}
            size={16}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
          <button>Go</button>
        </form>
      </div>
      {error && <p role="alert">{error}</p>}
      {!image.sections.length && (
        <p className="hint">
          No unambiguous file-backed executable sections. Review declarations under Functions or File
          Structure.
        </p>
      )}
      {w.learning && (
        <p className="hint">
          The file offset counts bytes from the start of the file. A virtual address (VA) describes the
          image layout. PE adds its image base to a relative virtual address (RVA). A loader may
          relocate it.
        </p>
      )}
      {view === 'Overview' ? (
        <section className="panel re-overview">
          <h2>Image overview</h2>
          <p>
            {image.format} · {image.bits}-bit ·{' '}
            {countLabel(image.sections.length, 'eligible code section')} · {image.excluded} excluded
          </p>
          <p>
            Entry VA ·{' '}
            {image.entry === undefined
              ? 'Unspecified'
              : address(image.entry) + (entry ? '' : ' (unmapped)')}
          </p>
          <p>
            {countLabel(rows.length, 'decoded instruction')} in this window ·{' '}
            {countLabel(index.filter((f) => f.kind === 'Candidate').length, 'inferred call target')} ·{' '}
            {countLabel(index.filter((f) => f.kind === 'Import').length, 'import record')}
          </p>
          <h3>Mapped sections</h3>
          <p>
            Choose an executable section to start a new linear sweep. Other mapped ranges provide data
            context. Declarations do not establish which bytes run.
          </p>
          {image.mapped.map((s) => (
            <div className="tools" key={s.offset}>
              <bdi>{s.name}</bdi>
              <code>
                File {address(s.offset)} · VA {address(s.va)} · {s.size.toLocaleString()} B
              </code>
              {image.sections.includes(s) ? (
                <button onClick={() => visit(s.offset)}>Disassemble at {address(s.va)}</button>
              ) : (
                <button onClick={() => w.jump(s)}>Inspect bytes at {address(s.offset)}</button>
              )}
            </div>
          ))}
        </section>
      ) : view === 'Analysis Mentor' && active && edges ? (
        <Mentor
          key={active.offset}
          activity={activity}
          open={() => openInstruction(active)}
          learning={w.learning}
          context={{ bytes, active, rows, records: index, ...edges }}
        />
      ) : view === 'Pseudocode' ? (
        <Pseudocode
          bytes={w.data.bytes}
          rows={rows}
          active={active}
          choose={choose}
          open={openInstruction}
        />
      ) : view === 'Call Graph' && edges ? (
        <CallGraph w={w} records={index} {...edges} visit={visit} />
      ) : view === 'Control Flow' ? (
        <ControlFlow
          records={index}
          rows={rows}
          active={active}
          choose={choose}
          open={openInstruction}
        />
      ) : edges ? (
        <References w={w} {...edges} visit={visit} />
      ) : view === 'Functions' ? (
        <Functions w={w} records={index} visit={visit} />
      ) : (
        <>
          <div className="re-layout">
            {left && (
              <section className="panel re-side">
                <h2>Sections · {image.sections.length}</h2>
                <div className="re-sections">
                  {image.sections.map((s) => (
                    <button key={s.offset} aria-pressed={s === section} onClick={() => visit(s.offset)}>
                      <bdi>{s.name}</bdi>
                      <code>{address(s.va)}</code>
                      <small>{s.size.toLocaleString()} B</small>
                    </button>
                  ))}
                </div>
                {!!image.excluded && (
                  <p className="warn">
                    {image.excluded} executable ranges omitted. Review headers and overlaps.
                  </p>
                )}
                <p>File-backed executable bytes only. Data and padding can occur here.</p>
                {image.base !== undefined && (
                  <p>
                    Image base <code>{address(image.base)}</code>
                  </p>
                )}
                <p>
                  Entry <code>{image.entry === undefined ? 'Unspecified' : address(image.entry)}</code>
                  {image.entry !== undefined && !entry && ' · unmapped'}
                </p>
              </section>
            )}
            <section className="panel re-listing">
              <div className="tools">
                <h2>Disassembly</h2>
                <div className="spacer" />
                {result && (
                  <input
                    type="search"
                    aria-label="Search instructions"
                    placeholder="Search this window"
                    maxLength={limits.query}
                    value={query}
                    onChange={(e) => {
                      filter(e.target.value)
                      show(0)
                    }}
                  />
                )}
              </div>
              {!section && image.sections.length > 0 && (
                <p className="warn">
                  The selected byte is outside mapped code. Choose a section to begin.
                </p>
              )}
              {section && status && (
                <div className="tools" role="status">
                  {status}
                  {status === 'Decoding' ? (
                    <button
                      onClick={() => {
                        engine.cancel()
                        activity(false)
                        setStatus('Cancelled')
                      }}
                    >
                      Cancel decoding
                    </button>
                  ) : (
                    <button onClick={() => visit(offset)}>Retry</button>
                  )}
                </div>
              )}
              {result && (
                <>
                  <p>
                    {result.decoder} · {matches.length} of {rows.length} instructions · Linear sweep
                    from {address(vaAt(section!, offset))}
                  </p>
                  <div className="re-scroll">
                    <div className="re-lines">
                      <div className="re-line">
                        <span>VA</span>
                        <span>Bytes</span>
                        <span>Intel syntax</span>
                      </div>
                      {matches.slice(page * pageSize, (page + 1) * pageSize).map((row, i) => (
                        <button
                          key={row.offset}
                          className="re-line"
                          aria-pressed={active === row}
                          onClick={() => choose(row)}
                          onKeyDown={(e) => {
                            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
                            e.preventDefault()
                            const index = page * pageSize + i + (e.key === 'ArrowDown' ? 1 : -1)
                            if (!matches[index]) return
                            focusRow.current = e.currentTarget.parentElement
                            show(Math.floor(index / pageSize))
                            choose(matches[index])
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault()
                            choose(row)
                            toggleRight(true)
                            requestAnimationFrame(() => inspector.current?.focus())
                          }}
                        >
                          <span>{address(row.va)}</span>
                          <span>{raw(bytes, row)}</span>
                          <span>
                            <strong>{row.mnemonic}</strong> {row.operands}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                  {!matches.length && term && <p>No matches in this window.</p>}
                  {matches.length > pageSize && (
                    <Pager
                      page={page}
                      size={pageSize}
                      total={matches.length}
                      set={(n) => {
                        show(n)
                        choose(matches[n * pageSize])
                      }}
                    />
                  )}
                  {result.stop && (
                    <p className="warn">
                      {result.stop} at file offset {address(result.next)}. Decoding stopped.{' '}
                      <button onClick={() => w.jump({ offset: result.next, size: 1 })}>
                        Inspect byte
                      </button>
                    </p>
                  )}
                  {!result.stop && result.next < end && (
                    <button onClick={() => visit(result.next)}>Next window</button>
                  )}
                  <p>
                    Static decoding assumes an instruction boundary at the start. Execution and
                    reachability are unknown.
                  </p>
                </>
              )}
            </section>
            {right && (
              <div className="panel re-side re-details" ref={inspector} tabIndex={-1}>
                <h2>Instruction inspector</h2>
                {active ? (
                  <InstructionDetails
                    key={active.offset}
                    w={w}
                    image={image}
                    row={active}
                    visit={visit}
                  />
                ) : (
                  <p>No instruction selected.</p>
                )}
              </div>
            )}
          </div>
          {active && (
            <section className="panel re-hex">
              <div className="tools">
                <h2>Hex preview</h2>
                <code>
                  File {address(active.offset)} · {active.size} B
                </code>
                <button onClick={() => w.jump(active)}>Open in Hex Explorer</button>
              </div>
              <div>
                {Array.from(
                  bytes.subarray(Math.max(0, active.offset - 8), active.offset + active.size + 8),
                  (b, i) => {
                    const pos = Math.max(0, active.offset - 8) + i
                    return (
                      <span
                        key={pos}
                        className={
                          pos >= active.offset && pos < active.offset + active.size ? 're-mark' : ''
                        }
                      >
                        {hex(b, 2)}
                      </span>
                    )
                  },
                )}
              </div>
            </section>
          )}
        </>
      )}
    </>
  )
}

function InstructionDetails({
  w,
  image,
  row,
  visit,
}: {
  w: Workspace
  image: Image
  row: Row
  visit: (offset: number) => void
}) {
  const saved = w.bookmark(row)
  const [note, edit] = useState(saved?.note ?? '')
  const destination = row.target === undefined ? undefined : resolve(image, 'VA', row.target)
  return (
    <>
      <code>{text(row)}</code>
      <p>
        VA <code>{address(row.va)}</code>
      </p>
      {image.base !== undefined && (
        <p>
          RVA <code>{address(row.va - image.base)}</code>
        </p>
      )}
      <p>
        File <code>{address(row.offset)}</code> · {row.size} B
      </p>
      <code>{raw(w.data.bytes, row)}</code>
      {row.target !== undefined &&
        (destination ? (
          <button onClick={() => visit(destination.offset)}>Go to {address(row.target)}</button>
        ) : (
          <p>Unmapped target {address(row.target)}</p>
        ))}
      {row.effects && <EffectsPanel effects={row.effects} learning={w.learning} />}
      <label>
        Analyst comment
        <textarea
          rows={3}
          value={note}
          maxLength={limits.note}
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      <div className="tools">
        <button
          className="primary"
          onClick={() =>
            w.save(row, address(row.va) + ' · ' + text(row) + ' · ' + raw(w.data.bytes, row), note)
          }
          disabled={!!saved && saved.note === note}
        >
          {saved ? 'Update comment' : 'Bookmark'}
        </button>
        {saved && <a href="#notebook">Notebook</a>}
      </div>
    </>
  )
}
