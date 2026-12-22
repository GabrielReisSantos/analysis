import type { Row } from '../engines/re/decoder'
import { address } from '../engines/re/mapping'
import { interpret } from '../engines/re/pseudocode'
import { useState } from 'react'

export function Pseudocode({
  bytes,
  rows,
  active,
  choose,
  open,
}: {
  bytes: Uint8Array
  rows: Row[]
  active?: Row
  choose: (row: Row) => void
  open: (row: Row) => void
}) {
  const [index, select] = useState<number>()
  const lines = interpret(bytes, rows)
  if (!lines)
    return (
      <section className="panel">
        <h2>Pseudocode unavailable</h2>
        <p>
          This prototype requires the exact compiled loop exercise and its full .text listing. It cannot
          interpret general binaries or partial instruction windows.
        </p>
        <p>
          Start a fresh Reverse Engineering session and choose <strong>Try loop example</strong>. If
          already loaded, select the .text section to decode from its first byte.
        </p>
      </section>
    )
  const selected =
    index ??
    Math.max(
      0,
      lines.findIndex((line) => active && line.rows.includes(active)),
    )
  const current = lines[selected]
  return (
    <section className="panel re-pseudo">
      <h2>Pseudocode · educational interpretation</h2>
      <p>
        This view uses teaching names. It cannot recover original source. This view interprets the
        compiled exercise using 32-bit unsigned arithmetic, which wraps modulo 2³². It does not run the
        program.
      </p>
      <div className="re-columns">
        <div>
          <h3>Assembly · x64</h3>
          {rows.map((row) => (
            <button
              key={row.offset}
              aria-pressed={current.rows.includes(row)}
              onClick={() => {
                select(lines.findIndex((line) => line.rows.includes(row) && line.text !== 'repeat'))
                choose(row)
              }}
            >
              <code>
                {address(row.va)} · {row.mnemonic} {row.operands}
              </code>
            </button>
          ))}
        </div>
        <div>
          <h3>Interpretation · count(n)</h3>
          {lines.map((line, i) => (
            <button
              key={line.text}
              aria-pressed={i === selected}
              onClick={() => {
                select(i)
                choose(line.rows[0])
              }}
            >
              <code>{line.text}</code>
            </button>
          ))}
          <p className="hint">{current.note}</p>
          <button
            onClick={() => open(active && current.rows.includes(active) ? active : current.rows[0])}
          >
            Show selected instruction
          </button>
        </div>
      </div>
    </section>
  )
}
