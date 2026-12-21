import { StructureView } from '../features/StructureView'
import { findings } from '../engines/findings'
import { Findings } from '../features/Findings'
import { useMemo, useEffect, useRef, useState } from 'react'
import { Controller } from '../workers/controller'
import type { Analysis, Job } from '../workers/protocol'
import { checkSize, limits } from '../security/policy'
import { hex, human, Reader, type Span } from '../engines/binary'
import { groups, titles, current, same, type Page, type Bookmark, type Workspace } from './model'
import { sample } from './sample'
import { Icon } from '../components/Icon'
import { Welcome, Resources } from '../features/Welcome'
import { Overview, FileInfo, Notebook } from '../features/Overview'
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
  const [selected, select] = useState<Span>({ offset: 0, size: 0 })
  const pending = useRef<{ to: Page; span: Span } | undefined>(undefined)
  const [related, relate] = useState<Span>()
  const observations = useMemo(
    () =>
      data && file
        ? findings({
            size: file.size,
            mime: file.type,
            date: data.date,
            identity: data.identity,
            global: data.distribution.global,
            structure: data.structure,
            strings: data.strings,
          })
        : [],
    [data, file],
  )
  const [bookmarks, update] = useState<Bookmark[]>([])
  const [since] = useState(Date.now)
  const input = useRef<HTMLInputElement>(null),
    main = useRef<HTMLElement>(null)
  useEffect(() => {
    function change() {
      relate(pending.current?.to === current() ? pending.current.span : undefined)
      pending.current = undefined
      navigate(current())
      drawer(false)
      notice('')
      main.current?.scrollTo(0, 0)
      main.current?.focus()
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') drawer(false)
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('keydown', escape)
    return () => {
      controller.cancel()
      window.removeEventListener('hashchange', change)
      window.removeEventListener('keydown', escape)
    }
  }, [controller])
  function jump(span: Span) {
    if (data && span.size > 0 && new Reader(data.bytes).has(span.offset, span.size)) {
      select({ offset: span.offset, size: span.size })
      location.hash = 'hex'
    }
  }
  function run(job: Job, source = file) {
    if (!source) return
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
          case 'analysis':
            setData(r.data)
            time(Math.round(performance.now() - start))
            select({ offset: 0, size: source.size ? 1 : 0 })
            break
          case 'strings':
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
  function open(f: File) {
    try {
      checkSize(f.size)
    } catch {
      notice('File exceeds the 32 MiB limit.')
      return
    }
    controller.cancel()
    relate(undefined)
    pending.current = undefined
    setFile(f)
    setData(undefined)
    update([])
    time(0)
    select({ offset: 0, size: 0 })
    drawer(false)
    if (file || ['learning', 'docs', 'privacy', 'settings', 'about'].includes(page))
      location.hash = 'overview'
    run({ kind: 'analyze' }, f)
  }
  const choose = () => input.current?.click(),
    demo = () => open(sample())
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
          learning,
          notice,
          save: (s, label, note) => {
            if (!s.size || !new Reader(data.bytes).has(s.offset, s.size)) return
            const old = bookmarks.find((b) => same(b, s))
            if (!old && bookmarks.length >= limits.notes) {
              notice('Notebook full. Remove a bookmark first.')
              return
            }
            const item = {
              offset: s.offset,
              size: s.size,
              label: label.slice(0, limits.characters),
              note: (note ?? old?.note ?? '').slice(0, limits.note),
            }
            update(old ? bookmarks.map((b) => (b === old ? item : b)) : [...bookmarks, item])
          },
          remove: (s) => update(bookmarks.filter((b) => !same(b, s))),
        }
      : undefined
  function view() {
    if (['learning', 'docs', 'privacy', 'settings', 'about'].includes(page))
      return (
        <Resources
          {...{ page, learning, learn, demo, clear, since, busy: !!busy, loaded: !!data, version }}
        />
      )
    if (!w) return busy ? null : <Welcome {...{ choose, demo, page }} />
    switch (page) {
      case 'overview':
        return <Overview w={w} />
      case 'file':
        return <FileInfo w={w} />
      case 'findings':
        return <Findings w={w} version={version} />
      case 'notebook':
        return <Notebook w={w} />
      case 'strings':
      case 'ioc':
        return <Explorer key={page} w={w} ioc={page === 'ioc'} />
      case 'hex':
        return <Hex w={w} />
      case 'structure':
        return <StructureView w={w} />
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
          if (f) open(f)
          e.target.value = ''
        }}
      />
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
        <a href="#privacy" className="local">
          <Icon name="privacy" size={16} />
          Local Only
        </a>
        <a href="#settings" className="bare" aria-label="Application settings">
          <Icon name="settings" size={19} />
        </a>
        <button
          className="clear"
          onClick={() => {
            controller.cancel()
            clear()
          }}
          aria-label="Clear Session"
        >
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
            {items.map((id) => (
              <a
                key={id}
                href={'#' + id}
                title={titles[id]}
                aria-label={titles[id]}
                aria-current={page === id ? 'page' : undefined}
                onClick={() => drawer(false)}
              >
                <Icon name={id} />
                <span>{titles[id]}</span>
                {data && ['strings', 'ioc', 'notebook', 'findings'].includes(id) && (
                  <small>
                    {id === 'strings'
                      ? data.strings.rows.length
                      : id === 'ioc'
                        ? data.strings.indicators.length
                        : id === 'findings'
                          ? observations.length
                          : bookmarks.length}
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
        <div className={w || group === 'Resources' || group === 'System' ? 'content' : 'entry'}>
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
          {busy ? 1 : 0} workers
        </span>
        <span>External AI off</span>
        <span className="green">
          <Icon name="lock" size={14} />
          Local Only
        </span>
      </footer>
      {dragging && <div className="drop">Drop one file to inspect locally</div>}
    </div>
  )
}
