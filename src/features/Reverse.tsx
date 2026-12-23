import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { candidate, type ListingPosition, type ReverseOrigin } from '../engines/url'
import type { FunctionRecord } from '../engines/re/functions'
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
import { Copy, Pager } from '../components/common'
import { bytesHex, type Span } from '../engines/binary'
import {
  address,
  codeMap,
  parseAddress,
  resolve,
  vaAt,
  type Image,
  type Space,
} from '../engines/re/mapping'
import { instructionLimit, byteLimit, type Listing, type Row } from '../engines/re/decoder'
import { Disassembly } from '../workers/disassembly'
import { limits } from '../security/policy'
import { manifest, type Start } from '../app/library'
import { Examples } from './Library'
import { guide } from '../engines/re/guide'
import { Guided } from './Guided'
import { Syntax, FullScreen } from './AssemblyTools'
import '../styles/reverse.css'
import { Workbench, InstructionMenu } from './Workbench'
import { AssemblyExplorer } from './AssemblyExplorer'
import { AssemblyHex } from './AssemblyHex'
import { AssemblyDock } from './AssemblyDock'
import { pinLocation, type LocationTab, type View } from '../engines/re/workspace'
import type { Command } from './Palette'

export type Resume = ListingPosition & Partial<Pick<ReverseOrigin, 'view' | 'routine'>>
export type UrlAction = (span: Span, instruction: Span, routine?: FunctionRecord) => React.ReactNode
type Props = {
  w: Workspace
  activity: (running: boolean) => void
  start: Start
  resume?: Resume
  savePosition: (state: Resume) => void
}
const text = (row: Row) => [row.mnemonic, row.operands].filter(Boolean).join(' ')
const raw = (bytes: Uint8Array, s: Span) => bytesHex(bytes.subarray(s.offset, s.offset + s.size))
const pageSize = 32
const countLabel = (n: number, name: string) => n + ' ' + name + (n === 1 ? '' : 's')

export function Reverse(props: Props) {
  const { w, start } = props
  const { bytes, structure } = w.data
  const image = useMemo(() => codeMap(bytes, structure), [bytes, structure])
  return (
    <>
      <div className="tools re-title">
        <h1>Reverse Engineering</h1>
        {typeof image !== 'string' && (
          <code>
            {image.format} · {image.bits === 64 ? 'x64' : 'x86'} · Intel
          </code>
        )}
        <div className="spacer" />
        {typeof image !== 'string' && image.sections.length > 0 && (
          <>
            <a href="#structure">File Structure</a>
            <a href="#emulator">Educational Emulator</a>
            <FullScreen />
          </>
        )}
      </div>
      {typeof image === 'string' ? (
        <Examples start={start} reason={image} />
      ) : (
        <Assembly {...props} image={image} />
      )}
    </>
  )
}

function Assembly({ w, activity, image, start, resume, savePosition }: Props & { image: Image }) {
  const { bytes } = w.data
  const working = useRef(new Set<string>())
  const decoderActivity = useCallback(
    (value: boolean) => {
      if (value) working.current.add('decoder')
      else working.current.delete('decoder')
      activity(working.current.size > 0)
    },
    [activity],
  )
  const educationalActivity = useCallback(
    (value: boolean) => {
      if (value) working.current.add('educational')
      else working.current.delete('educational')
      activity(working.current.size > 0)
    },
    [activity],
  )
  const mentorActivity = useCallback(
    (value: boolean) => {
      if (value) working.current.add('mentor')
      else working.current.delete('mentor')
      activity(working.current.size > 0)
    },
    [activity],
  )
  const entry = image.entry === undefined ? undefined : resolve(image, 'VA', image.entry)
  const [history, remember] = useState(() => {
    if (resume) return resume.history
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
  const [query, filter] = useState(resume?.query ?? '')
  const [page, show] = useState(resume?.page ?? 0)
  const [selected, select] = useState(0)
  const [anchor, setAnchor] = useState<number>()

  const [retry, restart] = useState(0)
  const [view, setView] = useState<View>(resume?.view ?? 'Disassembly')
  const index = useMemo(
    () => functions(image, w.data.structure, result?.rows ?? [], w.data.strings.rows),
    [image, w.data.structure, result, w.data.strings.rows],
  )
  const edges = useMemo(
    () => references(image, result?.rows ?? [], index, w.data.strings.rows, w.findings),
    [image, result, index, w.data.strings.rows, w.findings],
  )
  const [pins, setPins] = useState<LocationTab[]>([])
  const [menu, showMenu] = useState(false)
  const menuReturn = useRef<HTMLButtonElement | null>(null)
  const [left, toggleLeft] = useState(true)
  const [right, toggleRight] = useState(true)
  const scroll = useRef(resume?.scroll ?? 0)
  const revealOnReturn = useRef(false)
  const listing = useRef<HTMLDivElement>(null)
  const restore = useRef(resume)
  const tabs = useRef<HTMLDivElement>(null)
  const positions = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const main = tabs.current?.closest('main')
    if (!main) return
    main.scrollTop = positions.current.get(view) ?? 0
    if (listing.current) {
      listing.current.scrollTop = scroll.current
      if (revealOnReturn.current) {
        listing.current.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
        revealOnReturn.current = false
      }
    }
    return () => {
      positions.current.set(view, main.scrollTop)
    }
  }, [view, result])
  useEffect(() => {
    const revealSelection = () => {
      const area = listing.current
      const row = area?.querySelector('[aria-pressed=true]')
      if (!area || !row) return
      const rect = row.getBoundingClientRect()
      const bounds = area.getBoundingClientRect()
      if (rect.top < bounds.top + 32 || rect.bottom > bounds.bottom)
        area.scrollTop += rect.top - bounds.top - area.clientHeight / 2
    }
    window.addEventListener('resize', revealSelection)
    return () => window.removeEventListener('resize', revealSelection)
  }, [])
  const inspector = useRef<HTMLDivElement>(null)
  const drafts = useRef(new Map<number, string>())
  const focusRow = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    focusRow.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
    focusRow.current = null
  }, [selected, page])
  function move(items: number[], index: number) {
    setView('Disassembly')
    warn('')
    setAnchor(undefined)
    scroll.current = 0
    positions.current.clear()
    restore.current = undefined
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
    decoderActivity(true)
    setStatus('Decoding')
    engine.start(
      { bits: image.bits, va: vaAt(section, offset), offset, bytes: bytes.slice(offset, end) },
      (listing) => {
        decoderActivity(false)
        setStatus(listing ? '' : 'Decoder unavailable. Check WebAssembly support and worker policy.')
        if (listing) {
          setResult(listing)
          const row =
            listing.rows.find((r) => r.offset === restore.current?.selected) ?? listing.rows[0]
          restore.current = undefined
          select(row?.offset ?? offset)
          sync({ offset: row?.offset ?? offset, size: row?.size ?? 1 })
        }
      },
    )
    return () => {
      engine.cancel()
      decoderActivity(false)
    }
  }, [decoderActivity, bytes, engine, image.bits, offset, retry, section, sync])
  const rows = result?.rows ?? []
  const term = query.trim().toLowerCase()
  const matches = term
    ? rows.filter((row) =>
        (text(row) + ' ' + raw(bytes, row) + ' ' + address(row.va)).toLowerCase().includes(term),
      )
    : rows
  const active = rows.find((row) => row.offset === selected)
  const range =
    anchor === undefined
      ? []
      : matches.filter(
          (r) => r.offset >= Math.min(anchor, selected) && r.offset <= Math.max(anchor, selected),
        )
  const copyText = (range.length ? range : active ? [active] : [])
    .map((row) => address(row.va) + '  ' + raw(bytes, row) + '  ' + text(row))
    .join('\n')
  const lesson = useMemo(
    () => guide(w.data.digests['SHA-256'], result?.rows ?? []),
    [result, w.data.digests],
  )
  const routine = active && lesson?.starts.findLast((f) => f.va <= active.va)
  const [guided, enableGuide] = useState(false)
  const owner =
    active &&
    index.find((f) => f.va !== undefined && f.extent && f.va <= active.va && active.va < f.extent.end)
  const retained = useMemo(
    () => new Map(w.data.strings.rows.map((s) => [s.offset, s])),
    [w.data.strings.rows],
  )
  const urlAction: UrlAction = (span, instruction, routine) => {
    const evidence = retained.get(span.offset)
    if (
      !evidence ||
      evidence.size !== span.size ||
      evidence.truncated ||
      (view !== 'Functions' && view !== 'Disassembly' && view !== 'Cross-References')
    )
      return null
    const value = candidate(evidence.value)
    if (!value) return null
    const fn =
      routine ??
      index.find(
        (f) =>
          f.offset !== undefined &&
          f.extent &&
          f.offset <= instruction.offset &&
          instruction.offset < f.offset + f.extent.size,
      )
    return (
      <button
        onClick={() =>
          w.inspectUrl(evidence, value, {
            view,
            history,
            selected: instruction.offset,
            page,
            query,
            scroll: scroll.current,
            instruction: { offset: instruction.offset, size: instruction.size },
            routine: fn?.offset === undefined ? undefined : { name: fn.name, offset: fn.offset },
          })
        }
      >
        Investigate URL
      </button>
    )
  }
  const memory = active?.effects?.ipRelative
  const destination = memory === undefined ? undefined : resolve(image, 'VA', memory, true)
  const referenced = destination && retained.get(destination.offset)
  const unresolved = useMemo(() => {
    const starts = new Set(result?.rows.map((r) => r.va))
    return (
      result?.rows.filter((r) =>
        r.target !== undefined
          ? !starts.has(r.target)
          : [
              'IndirectBranch',
              'IndirectCall',
              'Call',
              'UnconditionalBranch',
              'ConditionalBranch',
            ].includes(r.effects?.flow ?? ''),
      ).length ?? 0
    )
  }, [result])
  function choose(row: Row, extend = false) {
    if (view !== 'Disassembly' && row.offset !== selected) {
      const inFilter = matches.indexOf(row)
      if (inFilter < 0) filter('')
      show(Math.floor((inFilter < 0 ? rows.indexOf(row) : inFilter) / pageSize))
      revealOnReturn.current = true
    }
    setAnchor(extend ? (anchor ?? selected) : undefined)
    select(row.offset)
    sync({ offset: row.offset, size: row.size })
  }
  function locate(at: number, open = false) {
    const row = rows.find((r) => r.offset === at)
    if (row) {
      if (open) openInstruction(row)
      else choose(row)
    } else if (open) visit(at)
  }
  function openInstruction(row: Row) {
    choose(row)
    scroll.current = 0
    filter('')
    show(Math.floor(Math.max(0, rows.indexOf(row)) / pageSize))
    setView('Disassembly')
    revealOnReturn.current = true
  }
  function pin() {
    if (active)
      setPins((old) =>
        pinLocation(old, { offset: active.offset, view, label: address(active.va) + ' · ' + view }),
      )
  }
  function selectByte(at: number) {
    const row = rows.find((r) => r.offset <= at && r.offset + r.size > at)
    if (row) choose(row)
    else {
      select(at)
      setAnchor(undefined)
      sync({ offset: at, size: 1 })
    }
  }
  useLayoutEffect(() => {
    if (!menu && menuReturn.current) {
      menuReturn.current.focus()
      menuReturn.current = null
    }
  }, [menu])
  function closeMenu() {
    showMenu(false)
  }
  const commands: Command[] = [
    ...(
      [
        'Disassembly',
        'Hex',
        'Functions',
        'Cross-References',
        'Control Flow',
        'Call Graph',
        'Pseudocode',
        'Analysis Mentor',
      ] as View[]
    ).map((name) => ({ id: name, label: 'Show ' + name, run: () => setView(name) })),
    {
      id: 'address',
      label: 'Go to address · Ctrl+G',
      run: () =>
        tabs.current
          ?.closest('main')
          ?.querySelector<HTMLInputElement>('[aria-label="Hexadecimal address"]')
          ?.focus(),
    },
    {
      id: 'explorer',
      label: left ? 'Collapse explorer' : 'Expand explorer',
      run: () => toggleLeft(!left),
    },
    {
      id: 'inspector',
      label: right ? 'Collapse inspector' : 'Expand inspector',
      run: () => toggleRight(!right),
    },
    ...(entry ? [{ id: 'entry', label: 'Go to image entry', run: () => visit(entry.offset) }] : []),
    ...(active ? [{ id: 'pin', label: 'Pin selected location', run: pin }] : []),
  ]
  const instructionCommands: Command[] = active
    ? [
        {
          id: 'inspect',
          label: 'Inspect instruction',
          run: () => {
            toggleRight(true)
            requestAnimationFrame(() => inspector.current?.focus())
          },
        },
        { id: 'refs', label: 'Show instruction references', run: () => setView('Cross-References') },
        { id: 'explain', label: 'Explain selected instruction', run: () => setView('Analysis Mentor') },
        { id: 'pin', label: 'Pin selected location', run: pin },
        {
          id: 'bookmark',
          label: 'Bookmark selected instruction',
          run: () =>
            w.save(active, address(active.va) + ' · ' + text(active), w.bookmark(active)?.note),
        },
        { id: 'hex', label: 'Open instruction in Hex', run: () => setView('Hex') },
      ]
    : []
  const end = section ? section.offset + section.size : 0
  return (
    <>
      <div
        className="tools tabs re-tabs"
        ref={tabs}
        aria-label="Reverse engineering views"
        role="group"
        onKeyDown={(e) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
          e.preventDefault()
          const buttons = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'),
          )
          const i = buttons.indexOf(e.target as HTMLButtonElement)
          const next =
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? buttons.length - 1
                : (i + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length
          buttons[next]?.focus()
        }}
      >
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
        <button aria-pressed={view === 'Hex'} onClick={() => setView('Hex')}>
          Hex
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
        {lesson && (
          <button
            aria-pressed={view === 'Guided Mode'}
            onClick={() => {
              enableGuide(true)
              setView('Guided Mode')
            }}
          >
            Guided Mode
          </button>
        )}
      </div>
      <div className="tools re-translate">
        <>
          <button aria-pressed={left} onClick={() => toggleLeft(!left)}>
            Sections
          </button>
          <button aria-pressed={right} onClick={() => toggleRight(!right)}>
            Details
          </button>
        </>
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
        {active && (
          <button
            className="re-open-hex"
            onClick={() => {
              savePosition({ history, selected, page, query, scroll: scroll.current })
              w.jump(active)
            }}
          >
            Open in Hex Explorer
          </button>
        )}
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
            placeholder="Address"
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
        <Examples
          start={start}
          reason="No unambiguous file-backed executable sections. Review declarations under Functions or File Structure."
        />
      )}
      {result &&
        !lesson &&
        image.sections[0] &&
        manifest.some(
          (s) => s.workspaces.includes('reverse') && s.sha256[0] === w.data.digests['SHA-256'],
        ) && (
          <button onClick={() => visit(image.sections[0].offset)}>
            Restore full section for Guided Mode
          </button>
        )}
      {w.learning && (
        <p className="hint">
          The file offset counts bytes from the start of the file. A virtual address (VA) describes the
          image layout. PE adds its image base to a relative virtual address (RVA). A loader may
          relocate it.
        </p>
      )}
      <Workbench
        left={left}
        right={right}
        back={() => {
          if (history.index > 0) move(history.items, history.index - 1)
        }}
        forward={() => {
          if (history.index + 1 < history.items.length) move(history.items, history.index + 1)
        }}
        commands={commands}
        explorer={
          <AssemblyExplorer
            w={w}
            image={image}
            section={section}
            records={index}
            visit={visit}
            locate={(span, code) => {
              if (code) locate(span.offset, true)
              else {
                select(span.offset)
                setAnchor(undefined)
                sync(span)
                setView('Hex')
              }
            }}
          />
        }
        inspector={
          <div className="panel re-side re-details" ref={inspector} tabIndex={-1}>
            <h2>Instruction inspector</h2>
            {active ? (
              <>
                {destination &&
                  referenced &&
                  referenced.offset + referenced.size <=
                    destination.section.offset + destination.section.size && (
                    <div className="tools">
                      <button onClick={() => w.follow('strings', referenced)}>
                        String · {address(referenced.offset)}
                      </button>
                      {urlAction(referenced, active, owner)}
                    </div>
                  )}
                <InstructionDetails
                  drafts={drafts.current}
                  key={active.offset}
                  w={w}
                  image={image}
                  row={active}
                  visit={visit}
                />
                <details className="inspector-context">
                  <summary>Function and evidence</summary>
                  {owner ? (
                    <>
                      <p>
                        <bdi>
                          {w.bookmarks.find(
                            (b) =>
                              b.module === 'Function Explorer' &&
                              b.offset === owner.source.offset &&
                              b.size === owner.source.size,
                          )?.label ?? owner.name}
                        </bdi>{' '}
                        · {owner.kind}
                      </p>
                      <p>{owner.provenance}</p>
                      <p>
                        Estimated span {owner.extent?.size ?? 'Unknown'} B · {owner.extent?.count ?? 0}{' '}
                        instructions · {owner.extent?.reason ?? 'No extent'}
                      </p>
                    </>
                  ) : (
                    <p>Function identity unknown in this window.</p>
                  )}
                  <p>
                    {
                      edges.links.filter(
                        (e) => e.from.offset === active.offset || e.to?.offset === active.offset,
                      ).length
                    }{' '}
                    retained references to or from this instruction.
                  </p>
                  <button onClick={() => setView('Cross-References')}>
                    Review instruction evidence
                  </button>
                </details>
              </>
            ) : (
              <p>No instruction selected.</p>
            )}
          </div>
        }
        split={<AssemblyHex w={w} choose={selectByte} />}
        dock={
          <AssemblyDock
            w={w}
            links={edges.links}
            active={active}
            rows={rows}
            matches={matches}
            listing={result}
            status={status}
            locate={locate}
            activity={educationalActivity}
          />
        }
      >
        <div className="tools location-tabs" role="group" aria-label="Pinned investigation locations">
          <button disabled={!active} onClick={pin}>
            Pin location
          </button>
          {pins.map((t) => (
            <span className="location-tab" key={t.offset + t.view}>
              <button
                aria-pressed={t.offset === active?.offset && view === t.view}
                onClick={() => {
                  locate(t.offset, true)
                  setView(t.view)
                }}
              >
                {t.label}
              </button>
              <button
                aria-label={'Close location ' + t.label}
                onClick={() => setPins((old) => old.filter((p) => p !== t))}
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <div className="workbench-breadcrumb" aria-label="Analysis location">
          <bdi>{w.file.name}</bdi> / {section?.name ?? 'Unmapped'} /{' '}
          {active ? address(active.va) : 'No instruction'} / {view}
        </div>
        {menu && <InstructionMenu commands={instructionCommands} close={closeMenu} />}
        {guided && lesson && active && (
          <div hidden={view !== 'Guided Mode'}>
            <Guided
              lesson={lesson}
              bytes={bytes}
              rows={rows}
              active={active}
              choose={choose}
              open={openInstruction}
            />
          </div>
        )}
        {view === 'Hex' ? (
          <AssemblyHex w={w} choose={selectByte} />
        ) : view === 'Guided Mode' ? null : view === 'Overview' ? (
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
            activity={mentorActivity}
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
          <CallGraph w={w} records={index} {...edges} locate={locate} />
        ) : view === 'Control Flow' ? (
          <ControlFlow
            teaching={lesson?.starts}
            records={index}
            rows={rows}
            active={active}
            choose={choose}
            open={openInstruction}
          />
        ) : view === 'Cross-References' ? (
          <References
            urlAction={urlAction}
            initialOffset={resume?.view === 'Cross-References' ? resume.selected : undefined}
            w={{
              ...w,
              select: (span) => {
                const row = rows.find((r) => r.offset === span.offset && r.size === span.size)
                if (row) choose(row)
                else sync(span)
              },
            }}
            {...edges}
            visit={visit}
          />
        ) : view === 'Functions' ? (
          <Functions
            urlAction={urlAction}
            initialOffset={resume?.routine?.offset}
            w={w}
            records={index}
            locate={locate}
          />
        ) : (
          <>
            <div className="re-layout re-center-layout">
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
                        setAnchor(undefined)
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
                          decoderActivity(false)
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
                    <p className="re-context">
                      {routine ? (
                        routine.name + ' · verified source'
                      ) : owner ? (
                        <>
                          <bdi>{owner.name}</bdi> · {owner.kind} · estimated range
                        </>
                      ) : (
                        'Function unknown in this window'
                      )}
                    </p>
                    <p>
                      {result.decoder} · {matches.length} of {rows.length} instructions · Linear sweep
                      from {address(vaAt(section!, offset))}
                    </p>
                    <div
                      className="re-scroll"
                      ref={listing}
                      onScroll={(e) => {
                        scroll.current = e.currentTarget.scrollTop
                      }}
                    >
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
                            data-range={range.includes(row)}
                            onClick={(e) => choose(row, e.shiftKey)}
                            onKeyDown={(e) => {
                              if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                                e.preventDefault()
                                menuReturn.current = e.currentTarget
                                choose(row)
                                showMenu(true)
                                return
                              }
                              if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
                              e.preventDefault()
                              const index =
                                e.key === 'Home'
                                  ? 0
                                  : e.key === 'End'
                                    ? matches.length - 1
                                    : page * pageSize + i + (e.key === 'ArrowDown' ? 1 : -1)
                              if (!matches[index]) return
                              focusRow.current = e.currentTarget.parentElement
                              show(Math.floor(index / pageSize))
                              choose(matches[index], e.shiftKey)
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault()
                              choose(row)
                              menuReturn.current = e.currentTarget
                              showMenu(true)
                            }}
                          >
                            <span>{address(row.va)}</span>
                            <span>{raw(bytes, row)}</span>
                            <span>
                              <Syntax row={row} />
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
                      <div className="tools">
                        <button onClick={() => visit(result.next)}>Next window</button>
                        <span>
                          Partial listing · {end - result.next} B remain after file offset{' '}
                          {address(result.next - 1)}
                        </span>
                      </div>
                    )}
                    <p>
                      {result.next - offset} of {section!.size} section bytes in this window ·{' '}
                      {instructionLimit.toLocaleString('en-US')} instruction limit · {unresolved}{' '}
                      transfers without a decoded target
                    </p>
                    <p>Assumed start boundary · Execution and reachability unknown.</p>
                  </>
                )}
              </section>
            </div>
            {active && (
              <div className="tools workbench-copy">
                {copyText.length <= limits.copy ? (
                  <Copy
                    label={
                      range.length > 1 ? 'Copy ' + range.length + ' instructions' : 'Copy instruction'
                    }
                    value={copyText}
                  />
                ) : (
                  <small>Shorten the selection to copy up to 64 KiB.</small>
                )}
                <small>Shift + arrows extends the copy range.</small>
              </div>
            )}
          </>
        )}
      </Workbench>
    </>
  )
}

function InstructionDetails({
  drafts,
  w,
  image,
  row,
  visit,
}: {
  w: Workspace
  image: Image
  row: Row
  drafts: Map<number, string>
  visit: (offset: number) => void
}) {
  const saved = w.bookmark(row)
  const [note, edit] = useState(drafts.get(row.offset) ?? saved?.note ?? '')
  const destination = row.target === undefined ? undefined : resolve(image, 'VA', row.target)
  return (
    <>
      <code>
        <Syntax row={row} />
      </code>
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
          onChange={(e) => {
            if (!drafts.has(row.offset) && drafts.size >= 128) {
              for (const [offset, note] of drafts) {
                if (
                  w.bookmarks.some(
                    (b) => b.module === 'Reverse Engineering' && b.offset === offset && b.note === note,
                  )
                )
                  drafts.delete(offset)
              }
              if (drafts.size >= 128) {
                w.notice(
                  'Save an existing instruction draft before adding another. This workspace retains at most 128 unsaved drafts.',
                )
                return
              }
            }
            drafts.set(row.offset, e.target.value)
            edit(e.target.value)
          }}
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
