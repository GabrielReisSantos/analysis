import { candidate } from '../engines/url'
import type { Studio } from '../app/useInvestigation'
import { blank, methods, transform, type Method } from '../engines/decoder'
import { item, now } from '../engines/case'
import { limits } from '../security/policy'
import { Copy } from '../components/common'
export function Decoder({ s }: { s: Studio }) {
  const d = s.decoder,
    set = s.setDecoder
  const origin = d.origin
  const source = origin
    ? origin.sha256.slice(0, 12) + ' · ' + origin.offset + ' + ' + origin.size + ' B · ' + origin.path
    : 'Manual input'
  function run() {
    try {
      const output = transform(d.method, d.input)
      set({
        ...d,
        done: true,
        error: '',
        output,
        history: [
          { time: now(), method: d.method, source, length: d.input.length, result: output.length },
          ...d.history,
        ].slice(0, limits.history),
      })
      s.record('Transformation performed', origin?.sha256, '', d.method)
    } catch (e) {
      set({ ...d, error: (e as Error).message, done: false, output: '' })
    }
  }
  function bookmark() {
    const e = item(
      'Decoder',
      origin?.sha256 ?? '',
      origin ?? { offset: 0, size: 0 },
      d.method,
      d.output,
      'Derived text · ' + source + ' → ' + d.method + (d.output.length > 1024 ? ' · Prefix only' : ''),
    )
    e.category = 'Derived text'
    s.add(e)
  }
  return (
    <>
      <h1>Decoder</h1>
      <p>
        Transform inert text or byte pairs locally. Editing the input detaches its original file
        reference. Input and output lengths count UTF-16 code units.
      </p>
      <div className="tools">
        <label>
          Transformation
          <select
            value={d.method}
            onChange={(e) =>
              set({ ...d, method: e.target.value as Method, done: false, output: '', error: '' })
            }
          >
            {Object.keys(methods).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {candidate(d.done ? d.output : d.input) && (
          <button
            onClick={() =>
              s.inspect(
                candidate(d.done ? d.output : d.input),
                origin && { ...origin, path: 'Decoder · ' + (d.done ? d.method : 'input') },
              )
            }
          >
            Inspect URL
          </button>
        )}
        <button className="primary" onClick={run}>
          Transform
        </button>
        <button
          disabled={!d.done || !d.output || d.output.length > limits.decoder}
          onClick={() =>
            set({
              ...d,
              input: d.output,
              output: d.input,
              done: false,
              origin: origin && { ...origin, path: (origin.path + ' → ' + d.method).slice(-360) },
            })
          }
        >
          Swap
        </button>
        <button
          onClick={() => {
            if (!(d.input || d.history.length) || confirm('Clear decoder input, output and history?'))
              set(blank())
          }}
        >
          Clear
        </button>
      </div>
      <p className="hint">{methods[d.method]}</p>
      <div className="split decoder">
        {(['input', 'output'] as const).map((field, i) => (
          <section className="panel" key={field}>
            <div className="tools">
              <h2>{i ? 'Output' : 'Input'}</h2>
              <span>
                {d[field].length.toLocaleString()} /{' '}
                {(i ? limits.output : limits.decoder).toLocaleString()}
              </span>
              <div className="spacer" />
              <Copy label={'Copy ' + field} value={d[field]} />
            </div>
            <textarea
              className="mono"
              aria-label={'Decoder ' + field}
              readOnly={!!i}
              spellCheck={false}
              placeholder={
                i ? 'Results appear here' : 'Paste text or send a selection from Strings or Hex'
              }
              value={d[field]}
              onChange={(e) => {
                const input = e.target.value
                if (input.length > limits.decoder) {
                  set({
                    ...d,
                    error: 'Input exceeds 65,536 characters. Paste a smaller value.',
                    done: false,
                    output: '',
                  })
                  return
                }
                set({ ...d, input, output: '', origin: undefined, done: false, error: '' })
              }}
            />
            {i ? (
              <button disabled={!d.done} onClick={bookmark}>
                Bookmark output
              </button>
            ) : (
              <p>{source}</p>
            )}
          </section>
        ))}
      </div>
      {d.error ? (
        <p role="alert">{d.error}</p>
      ) : (
        <p role="status">
          {d.done ? 'Valid transformation · output is inert text.' : 'Ready for input.'}
        </p>
      )}
      <h2>Session history</h2>
      {!d.history.length ? (
        <p>No transformations yet. History records method and provenance only.</p>
      ) : (
        <div className="tablebox">
          <table className="records">
            <thead>
              <tr>
                <th>UTC</th>
                <th>Transformation</th>
                <th>Source</th>
                <th>Input → output</th>
              </tr>
            </thead>
            <tbody>
              {d.history.map((x, i) => (
                <tr key={i}>
                  <td>{x.time}</td>
                  <td>{x.method}</td>
                  <td>{x.source}</td>
                  <td>
                    {x.length} → {x.result}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
