import { build, resetDiagnostics } from '../security/network'
import { Emulator } from '../features/Emulator'
import { Reverse, type Resume } from '../features/Reverse'
import { Library } from '../features/Library'
import { files } from './fixtures'
import { lessonOffset } from '../engines/re/exercise'
import { sampleById, type Start, type Sample } from './library'
import { PdfInspector } from '../features/PdfInspector'
import { StructureView } from '../features/StructureView'
import { Case, Timeline } from '../features/Case'
import { Notebook } from '../features/Notebook'
import { Comparison } from '../features/Comparison'
import { UrlIntelligence } from '../features/UrlIntelligence'
import { Decoder } from '../features/Decoder'
import { Reports } from '../features/Reports'
import { Palette } from '../features/Palette'
import { useInvestigation } from './useInvestigation'
import {
  hash,
  reference,
  observations as derive,
  item,
  matches,
  type Source,
  type Reference,
  type Investigation,
  type Evidence,
} from '../engines/case'
import { checkPair, compare, type Pair } from '../engines/compare'
import { bytesHex } from '../engines/binary'
import { Findings } from '../features/Findings'
import { useMemo, useEffect, useRef, useState } from 'react'
import { Controller } from '../workers/controller'
import type { Analysis, Job } from '../workers/protocol'
import { checkSize, limits } from '../security/policy'
import { hex, human, Reader, type Span } from '../engines/binary'
import { groups, titles, current, same, type Page, type Workspace } from './model'
import { Icon } from '../components/Icon'
import { Welcome, Resources } from '../features/Welcome'
import { Overview, FileInfo } from '../features/Overview'
import { Explorer } from '../features/Explorer'
import { Hex } from '../features/Hex'
import { Entropy } from '../features/Entropy'
declare const __VERSION__: string
export const version = __VERSION__

export function App() {
  const [session, set] = useState(0)
  return (
    <Session
      key={session}
      clear={() => {
        location.hash = 'overview'
        set((s) => s + 1)
      }}
    />
  )
}
function Session({ clear }: { clear: () => void }) {
  const [controller] = useState(() => new Controller())
  const [page, navigate] = useState(current)
  const [small, collapse] = useState(false),
    [mobile, drawer] = useState(false)
  const [learning, learn] = useState(false),
    [dragging, drag] = useState(false)
  const [file, setFile] = useState<File>(),
    [data, setData] = useState<Analysis>()
  const [busy, progress] = useState<{ label: string; progress: number }>()
  const [message, notice] = useState(''),
    [elapsed, time] = useState(0)
  const [resume, savePosition] = useState<Resume>()
  const [selected, select] = useState<Span>({ offset: 0, size: 0 })
  const pending = useRef<{ to: Page; span: Span } | undefined>(undefined)
  const [notebookId, focusEvidence] = useState<string>()
  const [related, relate] = useState<Span>()
  const s = useInvestigation(notice)
  const [second] = useState(() => new Controller())
  const [pair, pairSet] = useState<Pair>(),
    [comparing, setComparing] = useState('')
  const [palette, showPalette] = useState(false),
    [diffOnly, diffReport] = useState(false)
  const [epoch, renew] = useState(0)
  const wanted = useRef<{ ref: Reference; span?: Span } | undefined>(undefined)
  const observations = useMemo(() => (data && file ? derive(file, data) : []), [data, file])
  const result = useMemo(
    () => (file && data && pair ? compare(file, data, pair) : undefined),
    [file, data, pair],
  )
  const bookmarks = data ? s.c.evidence.filter((b) => b.sha256 === hash(data)) : []
  const source: Source =
    page === 'structure'
      ? data?.identity.format === 'Windows PE'
        ? 'PE Inspector'
        : data?.identity.format === 'ELF'
          ? 'ELF Inspector'
          : 'File Structure'
      : page === 'overview'
        ? 'Entropy'
        : (titles[page] as Source)
  const bookmark = (span: Span) => bookmarks.find((b) => b.module === source && same(b, span))
  const [workspaceWorker, setWorkspaceWorker] = useState(false)
  const workers = Number(!!busy) + Number(!!comparing) + Number(workspaceWorker)
  const [since] = useState(Date.now)
  const input = useRef<HTMLInputElement>(null),
    main = useRef<HTMLElement>(null)
  useEffect(() => {
    function change() {
      relate(pending.current?.to === current() ? pending.current.span : undefined)
      pending.current = undefined
      if (current() !== 'notebook') focusEvidence(undefined)
      navigate(current())
      if (current() !== 'reports') diffReport(false)
      showPalette(false)
      drawer(false)
      notice('')
      main.current?.scrollTo(0, 0)
      main.current?.focus()
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        drawer(false)
        showPalette(false)
        main.current?.querySelector<HTMLButtonElement>('[aria-label="Close evidence"]')?.click()
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !e.altKey) {
        e.preventDefault()
        showPalette(true)
      }
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('keydown', escape)
    return () => {
      controller.cancel()
      second.cancel()
      window.removeEventListener('hashchange', change)
      window.removeEventListener('keydown', escape)
    }
  }, [controller, second])
  function jump(span: Span) {
    if (data && span.size > 0 && new Reader(data.bytes).has(span.offset, span.size)) {
      select({ offset: span.offset, size: span.size })
      location.hash = 'hex'
    }
  }
  function run(
    job: Job,
    source = file,
    expected?: Reference,
    dest?: Span,
    selectionId?: string,
    lesson?: Sample,
  ) {
    if (!source) return
    if (comparing && job.kind !== 'analyze') {
      notice('Wait for comparison or cancel it before starting a secondary scan.')
      return
    }
    const start = performance.now()
    notice('')
    progress({ label: 'Starting worker', progress: 0 })
    controller.start(
      source,
      job,
      (r) => {
        if (r.kind === 'progress') {
          progress(r)
          return
        }
        progress(undefined)
        switch (r.kind) {
          case 'error':
            notice(r.message)
            if (job.kind === 'analyze') setFile(undefined)
            break
          case 'analysis': {
            if (lesson && hash(r.data) !== lesson.sha256[0]) {
              setFile(undefined)
              notice('Sample integrity mismatch. Analysis stopped.')
              return
            }
            const ref = reference(source, r.data)
            const known = s.c.files.find((f) => f.sha256 === ref.sha256)
            if ((expected && !matches(expected, r.data)) || (known && !matches(known, r.data))) {
              setFile(undefined)
              notice(
                'File identity mismatch. SHA-256 or byte length differs from the case reference. No file attached.',
              )
              return
            }
            if (s.active && !known && s.c.files.length >= limits.references) {
              setFile(undefined)
              notice('Case reference limit reached.')
              return
            }
            s.attach(ref, selectionId)
            setData(r.data)
            time(Math.round(performance.now() - start))
            select(
              dest
                ? { offset: dest.offset, size: dest.size }
                : { offset: 0, size: source.size ? 1 : 0 },
            )
            if (lesson?.id === 'linux') select({ offset: lessonOffset, size: 1 })
            if (lesson?.id === 'comparison') autoPair.current = true
            if (dest) location.hash = 'hex'
            else if (expected) location.hash = 'overview'
            break
          }
          case 'strings':
            if (data) s.attach(reference(source, { ...data, strings: r.data, minimum: r.minimum }))
            setData((d) => d && { ...d, strings: r.data, minimum: r.minimum })
            break
          case 'distribution':
            setData((d) => d && { ...d, distribution: r.data })
            break
          case 'match':
            if (r.offset < 0) notice('No matching bytes.')
            else select({ offset: r.offset, size: r.size })
        }
      },
      job.kind === 'analyze' ? undefined : data?.digests['SHA-256'],
    )
  }
  const autoPair = useRef(false)
  function clearPair() {
    autoPair.current = false
    second.cancel()
    setComparing('')
    pairSet(undefined)
    diffReport(false)
  }
  function clearFile() {
    controller.cancel()
    progress(undefined)
    clearPair()
    setFile(undefined)
    setData(undefined)
    savePosition(undefined)
    relate(undefined)
    pending.current = undefined
    wanted.current = undefined
    select({ offset: 0, size: 0 })
    time(0)
    notice('')
    renew((v) => v + 1)
  }
  function replace(value?: Investigation) {
    if (
      !s.allow(
        value ? 'Import this case and replace the current investigation?' : 'Clear this investigation?',
      )
    )
      return
    clearFile()
    s.reset(value)
    if (!value) s.activate(true)
    location.hash = 'case'
  }
  function clearAll() {
    if (s.allow('Clear the entire session?')) {
      controller.cancel()
      second.cancel()
      resetDiagnostics()
      clear()
    }
  }
  function open(
    f: File,
    expected?: Reference,
    dest?: Span,
    keep = false,
    lesson?: Sample,
    destination?: Page,
  ) {
    try {
      checkSize(f.size)
    } catch {
      notice('File exceeds the 32 MiB limit.')
      return
    }
    const scratch = !s.active && !keep && !expected && !!(file || s.c.files.length)
    if (scratch && !s.allow('Replace quick inspection? Create a case first to keep its evidence.'))
      return
    clearFile()
    if (scratch) s.reset()
    const selectedId = s.record('File selected', '', '', f.name.slice(0, 512))
    setFile(f)
    drawer(false)
    if (lesson) {
      const target = destination ?? lesson.workspaces[0]
      navigate(target)
      location.hash = target
      main.current?.scrollTo(0, 0)
    } else if (
      !expected &&
      page !== 'comparison' &&
      (file ||
        [
          'learning',
          'samples',
          'emulator',
          'docs',
          'privacy',
          'settings',
          'about',
          'case',
          'notebook',
          'reports',
          'timeline',
          'url',
          'decoder',
        ].includes(page))
    ) {
      navigate('overview')
      location.hash = 'overview'
    }
    run({ kind: 'analyze' }, f, expected, dest, selectedId, lesson)
  }
  const start: Start = (id, destination) => {
    if (id === 'emulator') {
      location.hash = 'emulator'
      return
    }
    open(files[id]()[0], undefined, undefined, false, sampleById(id), destination)
  }
  useEffect(() => {
    if (autoPair.current && data && file && !busy) {
      autoPair.current = false
      compareFile(files.comparison()[1], sampleById('comparison').sha256[1])
    }
  }, [data, file, busy])
  function compareFile(f: File, digest?: string) {
    if (!file || !data || busy) return
    try {
      checkPair(file.size, f.size)
    } catch {
      notice('Choose two files of at most 32 MiB each.')
      return
    }
    clearPair()
    notice('')
    setComparing('Starting comparison')
    const selectedId = s.record('File selected', '', '', 'B · ' + f.name.slice(0, 512))
    second.start(f, { kind: 'analyze', baseline: { file, sha256: hash(data) } }, (r) => {
      if (r.kind === 'progress') {
        setComparing(r.label)
        return
      }
      setComparing('')
      if (r.kind !== 'analysis' || !r.delta) {
        notice(r.kind === 'error' ? r.message : 'Comparison unavailable.')
        return
      }
      if (digest && hash(r.data) !== digest) {
        notice('Comparison sample integrity mismatch.')
        return
      }
      const ref = reference(f, r.data),
        known = s.c.files.find((x) => x.sha256 === ref.sha256)
      if (known && !matches(known, r.data)) {
        notice('File identity mismatch.')
        return
      }
      if (!known && s.c.files.length >= limits.references) {
        notice('Case reference limit reached.')
        return
      }
      if (!known) s.attach(ref, selectedId)
      else s.bind(selectedId, ref.sha256)
      pairSet({ file: f, data: r.data, delta: r.delta })
      s.record('Comparison completed', ref.sha256, '', 'Baseline · ' + hash(data))
    })
  }
  function returnTo(e: Evidence) {
    const ref = s.c.files.find((x) => x.sha256 === e.sha256)
    if (!ref) return
    if (data && matches(ref, data)) jump(e)
    else if (pair && matches(ref, pair.data)) open(pair.file, ref, e)
    else {
      wanted.current = { ref, span: e }
      input.current?.click()
    }
  }
  const choose = () => {
      wanted.current = undefined
      input.current?.click()
    },
    demo = () => start('invoice')
  const w: Workspace | undefined =
    file && data
      ? {
          file,
          data,
          selected,
          findings: observations,
          related,
          follow: (to, span) => {
            const range = { offset: span.offset, size: span.size }
            select(range)
            pending.current = { to, span: range }
            location.hash = to
          },
          select,
          jump,
          run,
          bookmarks,
          bookmark,
          learning,
          notice,
          saveLink: (span, label, observed) => {
            if (!span.size || !new Reader(data.bytes).has(span.offset, span.size)) return
            s.add(
              item(
                'Cross-References',
                hash(data),
                span,
                label,
                observed,
                'Relationship from static analysis. File offsets refer to the original bytes. Runtime behavior unknown.',
              ),
            )
          },
          annotateFunction: (span, name, note, observation) => {
            if (!span.size || !new Reader(data.bytes).has(span.offset, span.size)) return
            const old = bookmarks.find((b) => b.module === 'Function Explorer' && same(b, span))
            const patch = {
              label: name.trim().slice(0, 128) || 'Unnamed function',
              note: note.slice(0, limits.note),
            }
            if (old) s.update(old.id, patch)
            else
              s.add({
                ...item(
                  'Function Explorer',
                  hash(data),
                  span,
                  patch.label,
                  observation,
                  'Analyst annotation on a static reference. Function identity and boundaries may be uncertain.',
                ),
                ...patch,
              })
          },
          save: (span, label, note) => {
            if (!span.size || !new Reader(data.bytes).has(span.offset, span.size)) return
            const old = bookmark(span)
            if (old) {
              if (note !== undefined) s.update(old.id, { note: note.slice(0, limits.note) })
              return
            }

            const linked = observations.filter((f) => f.source && same(f.source, span))
            const rule = linked.find((f) => label.startsWith(f.ruleId))
            const value =
              rule?.evidence ??
              (source === 'Entropy'
                ? data.distribution.blocks[
                    Math.floor(span.offset / data.distribution.blockSize)
                  ].toFixed(4) + ' bits/B'
                : label)
            const evidence = item(
              source,
              hash(data),
              span,
              label,
              value,
              'Static observation · retained text may be clipped. Verify against original bytes.',
            )
            evidence.rules = [...new Set(linked.map((f) => f.ruleId))]
            if (rule) {
              evidence.confidence = rule.confidence
              evidence.category = rule.category
            }
            if ('category' in span && typeof span.category === 'string')
              evidence.category = span.category
            if ('value' in span && typeof span.value === 'string')
              evidence.observed = span.value.slice(0, 1024)
            if (source === 'Hex Explorer')
              evidence.observed =
                'Selected ' +
                span.size +
                ' bytes starting at 0x' +
                hex(span.offset) +
                ' · first byte 0x' +
                hex(data.bytes[span.offset], 2)
            if (source === 'Reverse Engineering') {
              evidence.note = (note ?? '').slice(0, limits.note)
              evidence.limitations =
                'Static decoding at a selected boundary. Executable flags do not establish execution.'
            }
            s.add(evidence)
          },
          review: (id) => s.record('Finding reviewed', hash(data), '', id),
          inspectUrl: (span, value, reverse) => {
            if (!span.size || !new Reader(data.bytes).has(span.offset, span.size)) return
            s.inspect(value, {
              page:
                page === 'strings' || page === 'ioc' || page === 'findings' || page === 'reverse'
                  ? page
                  : undefined,
              fileSize: data.bytes.length,
              reverse,
              sha256: hash(data),
              offset: span.offset,
              size: span.size,
              path: reverse?.view ?? titles[page],
            })
          },
          decode: (span, value) => {
            if (value === undefined && span.size * 3 - 1 > limits.decoder) {
              notice('Selection exceeds Decoder input limit. Select up to 21,845 bytes.')
              return
            }
            if (s.decoder.input && !confirm('Replace the current decoder input and output?')) return
            s.setDecoder({
              ...s.decoder,
              input: value ?? bytesHex(data.bytes.subarray(span.offset, span.offset + span.size)),
              method: value === undefined ? 'UTF-8' : 'Base64 decode',
              output: '',
              done: false,
              error: '',
              origin: {
                offset: span.offset,
                size: span.size,
                sha256: hash(data),
                path: titles[page] + (value === undefined ? ' · original bytes' : ' · retained text'),
              },
            })
            location.hash = 'decoder'
          },
        }
      : undefined
  function view() {
    if (page === 'samples') return <Library start={start} />
    if (page === 'emulator') return <Emulator activity={setWorkspaceWorker} learning={learning} />
    if (page === 'case')
      return (
        <Case
          s={s}
          w={w}
          pair={pair}
          open={(f, ref) => open(f, ref, undefined, true)}
          busy={!!workers}
          replace={replace}
        />
      )
    if (page === 'notebook' && (w || s.active || s.c.evidence.length))
      return <Notebook notebookId={notebookId} s={s} w={w} returnTo={returnTo} />
    if (page === 'url') {
      const origin = s.url?.origin
      const back = () => {
        if (!origin?.page) return
        if (origin.page === 'notebook') {
          focusEvidence(origin.notebookId)
          location.hash = 'notebook'
          return
        }
        if (
          !w ||
          origin.sha256 !== hash(w.data) ||
          origin.fileSize !== w.data.bytes.length ||
          !new Reader(w.data.bytes).has(origin.offset, origin.size)
        ) {
          notice('Reopen the original file with matching SHA-256 and length to return to this range.')
          return
        }
        if (origin.reverse) {
          const { instruction } = origin.reverse
          if (!new Reader(w.data.bytes).has(instruction.offset, instruction.size)) return
          savePosition(origin.reverse)
          select(instruction)
          location.hash = 'reverse'
        } else w.follow(origin.page, origin)
      }
      return <UrlIntelligence key={epoch} s={s} back={back} />
    }
    if (page === 'decoder') return <Decoder s={s} />
    if (page === 'timeline') return <Timeline s={s} w={w} />
    if (page === 'comparison')
      return (
        <>
          {!w && !busy && <button onClick={() => start('comparison')}>Load comparison example</button>}
          <Comparison
            s={s}
            w={w}
            b={pair}
            result={result}
            open={open}
            compare={compareFile}
            clear={clearPair}
            report={() => {
              diffReport(true)
              location.hash = 'reports'
            }}
            busy={!!busy}
          />
        </>
      )
    if (page === 'reports')
      return (
        <Reports s={s} w={w} pair={pair} comparison={result} version={version} diffOnly={diffOnly} />
      )
    if (['learning', 'docs', 'privacy', 'settings', 'about'].includes(page))
      return (
        <Resources
          {...{
            page,
            learning,
            learn,
            demo,
            clear: clearAll,
            since,
            busy: !!workers,
            loaded: !!data,
            version,
            s,
            workers,
            comparing,
            pair,
            clearFile,
            clearPair,
            clearCase: () => {
              if (s.allow('Clear this investigation and its files?')) {
                clearFile()
                s.reset()
              }
            },
          }}
        />
      )
    if (!w) return busy ? null : <Welcome {...{ choose, start, page }} />
    switch (page) {
      case 'overview':
        return <Overview w={w} />
      case 'file':
        return <FileInfo w={w} />
      case 'findings':
        return <Findings w={w} version={version} />
      case 'strings':
      case 'ioc':
        if (page === 'ioc' && w.data.formatAnalysis?.pdf)
          return <PdfInspector key={'pdf-ioc-' + hash(w.data)} w={w} initial="Indicators" />
        return <Explorer key={page} w={w} ioc={page === 'ioc'} />
      case 'hex':
        return <Hex w={w} resume={resume?.selected} />
      case 'reverse':
        return (
          <Reverse
            resume={!related && resume?.selected === selected.offset ? resume : undefined}
            savePosition={savePosition}
            start={start}
            key={hash(w.data)}
            w={w}
            activity={setWorkspaceWorker}
          />
        )
      case 'structure':
        if (w.data.formatAnalysis?.pdf) return <PdfInspector key={'pdf-' + hash(w.data)} w={w} />
        return (
          <>
            <StructureView w={w} />
            {!['Windows PE', 'ELF'].includes(w.data.identity.format) && (
              <button onClick={() => start('pe64')}>Inspect a PE64 example</button>
            )}
          </>
        )
      case 'entropy':
        return <Entropy w={w} />
    }
  }
  const status = busy ? 'Processing' : data ? 'Complete' : 'Ready'
  const group = groups.find((g) => g.some((v) => v === page))![0]
  return (
    <div
      className={'shell' + (small ? ' compact' : '') + (mobile ? ' opened' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        if (e.dataTransfer.types.includes('Files')) drag(true)
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) drag(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        drag(false)
        const files = e.dataTransfer.files
        if (files.length === 1) open(files[0])
        else notice('Drop one file at a time.')
      }}
    >
      <input
        type="file"
        aria-label="Open local file"
        hidden
        ref={input}
        onChange={(e) => {
          const f = e.target.files?.[0]
          const target = wanted.current
          wanted.current = undefined
          if (f) open(f, target?.ref, target?.span)
          e.target.value = ''
        }}
      />
      {palette && <Palette close={() => showPalette(false)} />}
      <header>
        <button
          className="bare hamburger"
          aria-label="Toggle navigation"
          aria-expanded={mobile}
          onClick={() => drawer(!mobile)}
        >
          <Icon name="menu" />
        </button>
        <a className="brand" href="#overview">
          <img src="/mark.svg" alt="" />
          Binary Analysis Studio
        </a>
        <span className="version">v{version}</span>
        {file && (
          <div className="filename">
            <Icon name="file" size={16} />
            <bdi>{file.name}</bdi>
            <small>{status}</small>
          </div>
        )}
        <div className="spacer" />
        <button
          className="bare paletteKey"
          aria-label="Command palette"
          onClick={() => showPalette(true)}
        >
          <Icon name="search" size={16} /> <span>Ctrl K</span>
        </button>
        <a href="#privacy" className="local">
          <Icon name="privacy" size={16} />
          {build.edition === 'Offline'
            ? 'Offline Edition'
            : __ENRICHMENT__
              ? 'Online opt-in'
              : 'Local Only'}
        </a>
        <a href="#settings" className="bare" aria-label="Application settings">
          <Icon name="settings" size={19} />
        </a>
        <button className="clear" onClick={clearAll} aria-label="Clear Session">
          <Icon name="clear" size={16} />
          <span>Clear Session</span>
        </button>
      </header>
      {mobile && (
        <button className="scrim" aria-label="Close navigation" onClick={() => drawer(false)} />
      )}
      <nav aria-label="Workspace navigation">
        {groups.map(([group, ...items]) => (
          <section key={group}>
            <h3>{group}</h3>
            {items
              .filter((id) => !(data?.identity.format === 'PDF' && id === 'reverse'))
              .map((id) => (
                <a
                  key={id}
                  href={'#' + id}
                  title={id === 'structure' && data?.formatAnalysis?.pdf ? 'PDF Inspector' : titles[id]}
                  aria-label={
                    id === 'structure' && data?.formatAnalysis?.pdf ? 'PDF Inspector' : titles[id]
                  }
                  aria-current={page === id ? 'page' : undefined}
                  onClick={() => drawer(false)}
                >
                  <Icon name={id} />
                  <span>
                    {id === 'structure' && data?.formatAnalysis?.pdf ? 'PDF Inspector' : titles[id]}
                  </span>
                  {(id === 'notebook' || (data && ['strings', 'ioc', 'findings'].includes(id))) && (
                    <small>
                      {id === 'strings'
                        ? data!.strings.rows.length
                        : id === 'ioc'
                          ? data!.formatAnalysis?.pdf
                            ? (data!.formatAnalysis.indicators?.length ?? 0)
                            : data!.strings.indicators.length
                          : id === 'findings'
                            ? observations.length + (data?.formatAnalysis?.pdfFindings?.length ?? 0)
                            : s.c.evidence.length}
                    </small>
                  )}
                </a>
              ))}
          </section>
        ))}
        <button
          className="collapse bare"
          aria-label={small ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => collapse(!small)}
        >
          <Icon name="panel" />
          <span>Collapse sidebar</span>
        </button>
      </nav>
      <div className="crumb">
        <span>{group}</span>
        <Icon name="right" size={13} />
        <strong>{titles[page]}</strong>
        <a href="#case" className={'caseContext' + (s.active ? ' managed' : '')} title={s.c.id}>
          {s.active ? (s.c.title || 'Untitled') + ' · ' + s.c.status : 'Quick inspection'}
        </a>
        <div className="spacer" />
        {file && (
          <button onClick={choose}>
            <Icon name="folder" size={16} />
            Open file
          </button>
        )}
        <button
          className="mode bare"
          aria-pressed={learning}
          title="Toggle learning mode"
          onClick={() => learn(!learning)}
        >
          <Icon name="learning" />
          {learning ? 'Learning mode' : 'Analyst mode'}
        </button>
      </div>
      <main ref={main} tabIndex={-1}>
        {message && (
          <div role="alert">
            {message}
            <button className="bare" aria-label="Dismiss" onClick={() => notice('')}>
              <Icon name="close" />
            </button>
          </div>
        )}
        {comparing && (
          <div className="processing panel" role="status">
            {comparing}
            <button
              onClick={() => {
                clearPair()
                notice('Comparison cancelled.')
              }}
            >
              Cancel comparison
            </button>
          </div>
        )}
        {busy && (
          <div className="processing panel" role="status">
            <strong>{busy.label}</strong>
            <progress value={busy.progress} max={100} />
            <button
              onClick={() => {
                controller.cancel()
                progress(undefined)
                if (!data) setFile(undefined)
                notice('Operation cancelled.')
              }}
            >
              Cancel
            </button>
          </div>
        )}
        <div
          key={epoch}
          className={
            w ||
            page === 'samples' ||
            group === 'Casework' ||
            page === 'url' ||
            page === 'decoder' ||
            group === 'Resources' ||
            group === 'System'
              ? 'content'
              : 'entry'
          }
        >
          {view()}
        </div>
      </main>
      <footer>
        <span>
          <i />
          {status}
        </span>
        <span>{file ? human(file.size) : 'No file loaded'}</span>
        <span>Offset {selected.size ? '0x' + hex(selected.offset) : '—'}</span>
        <span>{selected.size} B selected</span>
        <span>
          <Icon name="clock" size={14} />
          {data ? elapsed + ' ms' : '—'}
        </span>
        <div className="spacer" />
        <span>
          <Icon name="cpu" size={15} />
          {workers} {workers === 1 ? 'worker' : 'workers'}
        </span>
        <span>External AI off</span>
        <span className="green">
          <Icon name="lock" size={14} />
          {build.edition === 'Offline'
            ? 'Offline Edition'
            : __ENRICHMENT__
              ? 'Online opt-in'
              : 'Local Only'}
        </span>
      </footer>
      {dragging && <div className="drop">Drop one file to inspect locally</div>}
    </div>
  )
}
