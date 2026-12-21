import type { Effects } from '../engines/re/decoder'
import { explain, reference } from '../engines/re/semantics'

export function EffectsPanel({ effects: e, learning }: { effects: Effects; learning: boolean }) {
  const flags = Object.entries(e.flags).filter(([, names]) => names.length)
  return (
    <section className="re-effects" aria-label="Static instruction effects">
      <h3>Static effects</h3>
      <p>{explain(e)}</p>
      <p>Documented effects only. No runtime values observed.</p>
      {learning && (
        <p className="hint">
          Intel syntax normally lists the destination first. A register names CPU storage. An immediate
          is a constant encoded in the instruction. A bracketed expression describes an address.
        </p>
      )}
      <h3>Operands</h3>
      {e.operands.length ? (
        e.operands.map((op, i) => (
          <p key={i}>
            <code>{op.text}</code> · {op.type} · {op.access}
          </p>
        ))
      ) : (
        <p>No explicit operands</p>
      )}
      <h3>Registers</h3>
      {e.registers.length ? (
        e.registers.map((r, i) => (
          <p key={i}>
            <code>{r.name}</code> · {r.access}
          </p>
        ))
      ) : (
        <p>No register uses listed</p>
      )}
      <h3>Flags</h3>
      {flags.length ? (
        flags.map(([key, names]) => (
          <p key={key}>
            {key} · <code>{names.join(' ')}</code>
          </p>
        ))
      ) : (
        <p>No flag effects listed</p>
      )}
      {learning && (
        <p>
          Written flags depend on the operation. Set and cleared flags have fixed effects. Undefined
          flags cannot be relied on.
        </p>
      )}
      {!!e.memory.length && (
        <>
          <h3>Memory</h3>
          {e.memory.map((m, i) => (
            <p key={i}>
              {m.access} · {m.type} <code>{m.expression}</code>
            </p>
          ))}
          <p>Address expressions omit runtime register values and segment bases.</p>
        </>
      )}
      <details open={learning}>
        <summary>Register and flag reference</summary>
        {reference.map(([title, body]) => (
          <p key={title}>
            <strong>{title}</strong> · {body}
          </p>
        ))}
        <p>
          Exercise · Adding 1 to an 8-bit value of 255 gives 0 with carry. This example is independent
          of the selected file.
        </p>
      </details>
    </section>
  )
}
