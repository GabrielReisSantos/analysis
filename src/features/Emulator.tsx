import { useEffect, useRef, useState } from 'react'
import { exercises, initial, stackLimit, stepLimit, type Snapshot } from '../engines/teaching'
import { TeachingSession, ended, type CpuStatus } from '../workers/teaching'
import { hex } from '../engines/binary'
import '../styles/teaching.css'

type Props = { embedded?: boolean; activity: (active: boolean) => void; learning: boolean }

export function Emulator({ activity, learning, embedded = false }: Props) {
  const [id, choose] = useState(0)
  const [epoch, reset] = useState(0)
  return (
    <>
      <div className="tools">
        {embedded ? <h2>Educational Emulator · isolated exercises</h2> : <h1>Educational Emulator</h1>}
        <div className="spacer" />
        <a href="#reverse">Reverse Engineering</a>
      </div>
      <p>Virtual 8-bit CPU · Built-in exercises only · No file access or native execution</p>
      <Lab
        choose={choose}
        reset={() => reset((n) => n + 1)}
        key={id + '-' + epoch}
        id={id}
        activity={activity}
        learning={learning}
      />
    </>
  )
}

function Lab({
  id,
  activity,
  learning,
  choose,
  reset,
}: Props & { id: number; choose: (id: number) => void; reset: () => void }) {
  const ex = exercises[id]
  const [frames, append] = useState<Snapshot[]>(() => [initial()])
  const [focus, inspect] = useState<number>()
  const [stops, toggle] = useState<number[]>([])
  const [status, set] = useState<CpuStatus>('Ready')
  const [pending, wait] = useState(false)
  const session = useRef<TeachingSession | null>(null)
  useEffect(
    () => () => {
      session.current?.dispose()
      session.current = null
      activity(false)
    },
    [activity],
  )
  const running = status === 'Running'
  const locked = pending || running
  const live = frames.at(-1)!
  const s = frames[focus ?? live.steps]
  const before = frames[Math.max(s.steps - 1, 0)]
  const stopped = ended(status)
  const breakpoint = stops.includes(live.IP)
  function advance(run: boolean) {
    if (locked || stopped) return
    inspect(undefined)
    wait(true)
    activity(true)
    session.current ??= new TeachingSession(id, (next, frame) => {
      set(next)
      if (frame) append((history) => [...history, frame])
      if (next !== 'Running') wait(false)
      if (ended(next)) activity(false)
    })
    session.current.start(run, stops)
  }
  return (
    <>
      <div className="tools">
        <label>
          Guided exercise{' '}
          <select
            aria-label="Guided exercise"
            value={id}
            onChange={(e) => choose(Number(e.target.value))}
          >
            {exercises.map((ex, i) => (
              <option key={i} value={i}>
                {ex.title}
              </option>
            ))}
          </select>
        </label>
        <button onClick={reset}>Reset exercise</button>
        <div className="spacer" />
        <button className="primary" disabled={locked || stopped} onClick={() => advance(false)}>
          Step
        </button>
        <button disabled={locked || stopped || breakpoint} onClick={() => advance(true)}>
          Run
        </button>
        <button disabled={!running} onClick={() => session.current?.pause()}>
          Pause
        </button>
        <strong role="status">
          {status} · {live.steps} / {stepLimit} steps
        </strong>
        {focus !== undefined && <button onClick={() => inspect(undefined)}>Return to latest</button>}
      </div>
      {status === 'Unavailable' || status === 'Time limit' ? (
        <p role="alert">Worker stopped. Reset the exercise to start again.</p>
      ) : (
        <p className="hint">{stopped ? ex.result : ex.guide}</p>
      )}

      <div className="cpu-grid">
        <section className="panel">
          <h2>Program</h2>
          <p>
            {breakpoint && !stopped
              ? 'Step past the breakpoint or clear it to run.'
              : 'Check a line to break before it runs.'}
          </p>
          <div className="cpu-program">
            {ex.code.map(([op], i) => (
              <label key={i} aria-current={i === s.IP ? 'step' : undefined}>
                <input
                  type="checkbox"
                  disabled={locked || stopped}
                  aria-label={'Breakpoint at ' + i}
                  checked={stops.includes(i)}
                  onChange={() =>
                    toggle((prev) => (prev.includes(i) ? prev.filter((n) => n !== i) : [...prev, i]))
                  }
                />
                <code>{i}</code>
                <code>{op.join(' ')}</code>
                {i === s.IP && <strong>{s.halted ? 'End' : 'IP'}</strong>}
              </label>
            ))}
          </div>
          <p>{s.halted ? 'Stopped at HALT.' : ex.code[s.IP][1]}</p>
          {learning && (
            <p>
              IP selects the next instruction. SP counts stack entries. This teaching instruction set is
              independent of x86.
            </p>
          )}
        </section>
        <section className="panel">
          <h2>
            {focus === undefined ? 'CPU state' : 'History snapshot'} · Step {s.steps}
          </h2>
          <div className="cpu-values">
            {(['A', 'B', 'IP', 'SP'] as const).map((name) => (
              <div key={name}>
                <span>{name}</span>
                <code>
                  {before[name]} → <strong>{s[name]}</strong>
                </code>
              </div>
            ))}
          </div>
          <p>Before → after · Decimal registers</p>
          <h3>Flags</h3>
          <div className="tools">
            {(['Z', 'C', 'N'] as const).map((flag, i) => (
              <code key={flag} className={s[flag] ? 'cpu-on' : ''}>
                {['Zero', 'Carry', 'Negative'][i]} {Number(s[flag])}
              </code>
            ))}
          </div>
          {learning && (
            <p>
              ADD and DEC update flags. Z means zero, C indicates carry or borrow, and N reflects the
              high bit.
            </p>
          )}
          <h3>
            Virtual stack · {s.SP} / {stackLimit}
          </h3>
          <code>{s.SP ? s.stack.join(' → ') + ' ← top' : 'Empty'}</code>
          <h3>Virtual memory · Hex bytes</h3>
          <div className="cpu-memory">
            {s.memory.map((n, i) => (
              <code key={i} className={n !== before.memory[i] ? 'cpu-on' : ''}>
                <small>{i}</small>
                {hex(n, 2)}
              </code>
            ))}
          </div>
        </section>
        <section className="panel">
          <h2>Execution history</h2>
          <p>
            Inspect a step without changing the live CPU. Step and Run continue from the latest state.
          </p>
          {!live.steps ? (
            <p>No instructions yet.</p>
          ) : (
            <div className="cpu-history">
              {frames
                .slice(1)
                .reverse()
                .map((f) => (
                  <button
                    key={f.steps}
                    disabled={locked}
                    aria-pressed={s === f}
                    onClick={() => inspect(f.steps)}
                  >
                    <span>Step {f.steps}</span>
                    <code>{ex.code[frames[f.steps - 1].IP][0].join(' ')}</code>
                  </button>
                ))}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
