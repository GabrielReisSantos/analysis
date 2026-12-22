import { useMemo, useState } from 'react'
import { controlFlow } from '../engines/re/control'
import type { Row } from '../engines/re/decoder'
import type { FunctionRecord } from '../engines/re/functions'
import { address } from '../engines/re/mapping'
import { Graph } from './Graph'

export function ControlFlow({
  rows,
  records,
  active,
  teaching,
  choose,
  open,
}: {
  rows: Row[]
  records: FunctionRecord[]
  active?: Row
  teaching?: { va: bigint; name: string }[]
  choose: (row: Row) => void
  open: (row: Row) => void
}) {
  const options = useMemo(() => {
    const values = new Map(rows.map((r) => [r.va, r]))
    const entries = new Map<bigint, string>()
    for (const f of records)
      if (f.va !== undefined && f.offset !== undefined && values.has(f.va)) entries.set(f.va, f.name)
    if (rows.length && !entries.has(rows[0].va)) entries.set(rows[0].va, 'Window start')
    for (const routine of teaching ?? [])
      if (values.has(routine.va)) entries.set(routine.va, routine.name + ' · verified source')
    return entries
  }, [rows, records, teaching])
  const [start, change] = useState(
    () =>
      (active && teaching?.findLast((r) => r.va <= active.va)?.va) ??
      records.find(
        (f) =>
          f.va !== undefined && f.extent && active && f.va <= active.va && f.extent.end > active.va,
      )?.va ??
      rows[0]?.va,
  )
  const { blocks, limited, incomplete } = useMemo(
    () => controlFlow(rows, records, start),
    [rows, records, start],
  )
  const selection = Math.max(
    0,
    blocks.findIndex((b) => active && b.rows.includes(active)),
  )
  const block = blocks[selection]
  const nodes = blocks.map((b, i) => ({
    title: (i === 0 ? 'Entry · ' : 'Block ' + (i + 1) + ' · ') + address(b.rows[0].va),
    description:
      b.exit +
      ' · ' +
      b.rows.length +
      (b.rows.length === 1 ? ' instruction' : ' instructions') +
      (b.edges.some((e) => e.to === undefined) ? ' · ?' : ''),
    detail:
      (b.reachable ? '' : 'Not reached · ') + b.rows.at(-1)!.mnemonic + ' ' + b.rows.at(-1)!.operands,
    muted: !b.reachable,
  }))
  const edges = blocks.flatMap((b, i) =>
    b.edges.flatMap((e) => (e.to === undefined ? [] : [{ from: i, to: e.to, label: e.label }])),
  )
  return (
    <section className="panel re-flow">
      <div className="tools">
        <h2>
          Control Flow · {blocks.length} {blocks.length === 1 ? 'block' : 'blocks'}
        </h2>
        <select
          aria-label="Graph entry"
          value={String(start)}
          onChange={(e) => {
            const va = BigInt(e.target.value)
            change(va)
            choose(rows.find((r) => r.va === va)!)
          }}
        >
          {[...options].map(([va, name]) => (
            <option key={String(va)} value={String(va)}>
              {address(va)} · {name}
            </option>
          ))}
        </select>
      </div>
      <p>
        Possible static paths from the selected start. Calls may return. Indirect destinations,
        exceptions and runtime conditions can change these paths.
      </p>
      {incomplete && (
        <p className="warn">
          Incomplete graph ·{' '}
          {limited
            ? '256-instruction or 64-block limit reached.'
            : 'Some paths leave the decoded range or have unknown targets.'}
        </p>
      )}
      {block && (
        <div className="re-columns">
          <Graph
            key={String(start)}
            name="Control flow"
            nodes={nodes}
            edges={edges}
            active={selection}
            pick={(i) => choose(blocks[i].rows[0])}
          />
          <div className="panel">
            <h2>
              Block {selection + 1} · {block.exit}
            </h2>
            <p>{block.reachable ? 'Reachable by modeled edges' : 'No modeled path from this entry'}</p>
            <div className="re-block">
              {block.rows.map((row) => (
                <button key={row.offset} aria-pressed={row === active} onClick={() => choose(row)}>
                  <code>
                    {address(row.va)} · {row.mnemonic} {row.operands}
                  </code>
                </button>
              ))}
            </div>
            <div className="tools">
              <button onClick={() => open(block.rows.find((r) => r === active) ?? block.rows[0])}>
                Show selected instruction
              </button>
              {block.edges.map((e) =>
                e.to === undefined ? (
                  <p className="warn" key={e.label}>
                    {e.label} · unresolved {e.target === undefined ? '' : address(e.target)}
                  </p>
                ) : (
                  <button key={e.label} onClick={() => choose(blocks[e.to!].rows[0])}>
                    {e.label} → Block {e.to + 1}
                  </button>
                ),
              )}
            </div>
            <details>
              <summary>Reading the graph</summary>
              <p>
                A basic block groups consecutive instructions with one entry. A conditional branch has
                two possible successors. A jump changes the next address. A return ends this path.
                Unreached blocks may be code, data or other functions.
              </p>
            </details>
          </div>
        </div>
      )}
    </section>
  )
}
