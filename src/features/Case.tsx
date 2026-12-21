import { useLayoutEffect, useRef, useState } from 'react'
import {
  hash,
  matches,
  parseCase,
  serializeCase,
  states,
  type Investigation,
  type Reference,
} from '../engines/case'
import type { Studio } from '../app/useInvestigation'
import type { Workspace } from '../app/model'
import { limits } from '../security/policy'
import { human } from '../engines/binary'
import { saveText } from '../components/common'
import type { Pair } from '../engines/compare'

export function Pick({
  label,
  choose,
  disabled = false,
  accept,
}: {
  label: string
  choose: (file: File) => void
  disabled?: boolean
  accept?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        type="file"
        hidden
        ref={ref}
        aria-label={label}
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) choose(f)
        }}
      />
      <button disabled={disabled} onClick={() => ref.current?.click()}>
        {label}
      </button>
    </>
  )
}
export function Case({
  s,
  w,
  pair,
  open,
  replace,
  busy,
}: {
  s: Studio
  w?: Workspace
  pair?: Pair
  open: (f: File, expected?: Reference) => void
  replace: (c?: Investigation) => void
  busy: boolean
}) {
  const { c } = s
  const [archive, preview] = useState<string>()
  const token = useRef(0)
  const [reading, read] = useState(false)
  // An import can finish after the analyst starts editing. Confirm against the latest committed state.
  const currentReplace = useRef(replace)
  useLayoutEffect(() => {
    currentReplace.current = replace
  }, [replace])
  useLayoutEffect(
    () => () => {
      token.current++
    },
    [],
  )
  async function load(f: File) {
    const key = ++token.current
    read(true)
    try {
      if (f.size > limits.caseBytes) throw Error('Case exceeds 8 MiB.')
      const value = parseCase(new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer()))
      if (token.current === key) currentReplace.current(value)
    } catch (e) {
      if (token.current === key)
        s.notice(
          e instanceof Error && e.constructor === Error
            ? e.message
            : 'Cannot read this case. Check UTF-8 encoding and file access.',
        )
    } finally {
      if (token.current === key) read(false)
    }
  }
  function change(patch: Partial<Investigation>) {
    preview(undefined)
    s.activate(true)
    s.edit(patch)
  }
  return (
    <>
      <div className="tools">
        <h1>Investigation</h1>
        <div className="spacer" />
        {s.active ? (
          <button onClick={() => replace()}>New case</button>
        ) : (
          <button
            className="primary"
            onClick={() => {
              s.activate(true)
              s.record('Case created')
            }}
          >
            Create case
          </button>
        )}
        <Pick label="Import case" choose={load} accept=".json" disabled={reading || busy} />
        <button
          className="primary"
          onClick={() => {
            try {
              preview(serializeCase(c))
            } catch {
              s.notice('Case cannot be exported. Check its fields and size.')
            }
          }}
        >
          Review case export
        </button>
      </div>
      {archive && (
        <section className="panel review">
          <h2>Full case backup · sensitive data</h2>
          <p>
            This frozen JSON includes all file names, findings, observations, notes and analyst details.
            It excludes original buffers. For selective disclosure use <a href="#reports">Reports</a>.
            Confirm only after reviewing the contents.
          </p>
          <pre>{archive}</pre>
          <div className="tools">
            <button onClick={() => preview(undefined)}>Cancel export</button>
            <button
              className="primary"
              onClick={() => {
                saveText(archive, 'investigation.json', 'application/json')
                s.record('Case exported')
                preview(undefined)
              }}
            >
              Export case
            </button>
          </div>
        </section>
      )}
      <div className="tools">
        <span className="chip">{s.active ? 'In memory' : 'Quick inspection'}</span>
        <code>{c.id}</code>
        <span>Created {new Date(c.created).toLocaleString()}</span>
        <span>Updated {new Date(c.updated).toLocaleString()}</span>
      </div>
      {!s.active && (
        <p className="hint">
          Create a case or edit its details to keep evidence across file changes. Current results stay
          attached.
        </p>
      )}
      {s.imported && (
        <p className="warn">
          Imported statements are untrusted. Reselect each source to verify its SHA-256. A match
          verifies the file only.
        </p>
      )}
      <div className="casegrid">
        <section className="panel formgrid">
          <h2>Case details</h2>
          <label>
            Case title
            <input
              maxLength={160}
              value={c.title}
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
          <div className="split">
            <label>
              Analyst name
              <input
                placeholder="Optional"
                maxLength={128}
                value={c.analyst}
                onChange={(e) => change({ analyst: e.target.value })}
              />
            </label>
            <label>
              Status
              <select
                value={c.status}
                onChange={(e) => change({ status: e.target.value as Investigation['status'] })}
              >
                {states.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          {(['description', 'notes', 'conclusions'] as const).map((field, i) => (
            <label key={field}>
              {['Description', 'Analyst notes', 'Conclusions'][i]}
              <textarea
                maxLength={limits.caseText}
                value={c[field]}
                onChange={(e) => {
                  if (!c[field] && e.target.value && field === 'notes') s.record('Note added')
                  change({ [field]: e.target.value })
                }}
              />
            </label>
          ))}
        </section>
        <div className="stack">
          <section className="panel">
            <div className="tools">
              <h2>File references · {c.files.length}</h2>
              <div className="spacer" />
              <Pick
                label="Add file"
                disabled={busy || reading}
                choose={(f) => {
                  s.activate(true)
                  open(f)
                }}
              />
            </div>
            <p>
              Original files stay on this device. Reopen a reference by selecting a matching file, even
              if it has been renamed.
            </p>
            {!c.files.length && <small>No file references yet. Add a baseline to begin.</small>}
            {c.files.map((f) => {
              const live = w && matches(f, w.data),
                other = pair && matches(f, pair.data)
              return (
                <section className="ref" key={f.sha256}>
                  <strong>
                    <bdi>{f.name}</bdi>
                  </strong>
                  <p>
                    {f.format} · {human(f.size)} ·{' '}
                    {live ? 'Verified · A' : other ? 'Verified · B' : 'Detached'}
                  </p>
                  <code>{f.sha256}</code>
                  <div className="tools">
                    {live ? (
                      <a href="#overview">Open analysis →</a>
                    ) : (
                      <Pick
                        label="Reselect file"
                        disabled={busy || reading}
                        choose={(file) => open(file, f)}
                      />
                    )}
                    <details>
                      <summary>Automatic findings · {f.findingCount}</summary>
                      <small>
                        Snapshot of up to {limits.snapshot} rules with evidence prefixes. Imported
                        records require independent review.
                      </small>
                      {f.findings.map((x, i) => (
                        <p key={i}>
                          {x.rule} v{x.version} · {x.title} · {x.observed}
                        </p>
                      ))}
                    </details>
                  </div>
                </section>
              )
            })}
          </section>
          <section className="panel">
            <h2>Investigation record</h2>
            <div className="tools">
              <a href="#notebook">{c.evidence.length} evidence items →</a>
              <a href="#timeline">Analyst timeline →</a>
              <a href="#reports">Prepare report →</a>
            </div>
            <p>
              Case JSON contains references, finding summaries, bookmarked values and notes. It excludes
              original buffers, decoder history and the current session timeline. Treat exports as
              sensitive.
            </p>
          </section>
        </div>
      </div>
    </>
  )
}
export function Timeline({ s, w }: { s: Studio; w?: Workspace }) {
  const [category, filter] = useState(''),
    [file, byFile] = useState(''),
    [remark, set] = useState('')
  const rows = s.events.filter(
    (x) => (!category || category === x.category) && (!file || file === x.file),
  )
  return (
    <>
      <h1>Analyst timeline</h1>
      <p>
        Local session activity in reverse order. Times are recorded by this browser and describe analyst
        actions only. The latest {limits.events} actions are retained.
      </p>
      <div className="tools">
        <select aria-label="Event type" value={category} onChange={(e) => filter(e.target.value)}>
          <option value="">All events</option>
          {[...new Set(s.events.map((x) => x.category))].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <FileFilter s={s} file={file} set={byFile} />
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (remark.trim()) {
              s.record('Analyst remark', file || (w ? hash(w.data) : ''), '', remark)
              set('')
            }
          }}
        >
          <input
            aria-label="Analyst remark"
            placeholder="Add an activity remark"
            maxLength={512}
            value={remark}
            onChange={(e) => set(e.target.value)}
          />
          <button disabled={!remark.trim()}>Add remark</button>
        </form>
      </div>
      {!rows.length ? (
        <p>No matching activity in this session.</p>
      ) : (
        <div className="tablebox">
          <table className="records">
            <thead>
              <tr>
                {['Time (UTC)', 'Action', 'File / SHA-256', 'Evidence', 'Remarks'].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td>{e.time}</td>
                  <td>{e.category}</td>
                  <td>
                    {s.c.files.find((f) => f.sha256 === e.file)?.name}
                    <code>{e.file.slice(0, 12)}</code>
                  </td>
                  <td>
                    {e.evidence && (
                      <a href="#notebook" title={e.evidence}>
                        {e.evidence.slice(0, 8)}
                      </a>
                    )}
                  </td>
                  <td>{e.remarks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
export function FileFilter({ s, file, set }: { s: Studio; file: string; set: (v: string) => void }) {
  return (
    <select value={file} onChange={(e) => set(e.target.value)} aria-label="Filter by file">
      <option value="">All files</option>
      {s.c.files.map((f) => (
        <option key={f.sha256} value={f.sha256}>
          {f.name} · {f.sha256.slice(0, 8)}
        </option>
      ))}
    </select>
  )
}
