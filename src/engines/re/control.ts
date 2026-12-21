import type { Row } from './decoder'
import type { FunctionRecord } from './functions'

export interface Block {
  rows: Row[]
  reachable: boolean
  edges: { label: string; target?: bigint; to?: number }[]
  exit: string
}
export const blockLimit = 64,
  flowLimit = 256
const cuts = new Set([
  'ConditionalBranch',
  'UnconditionalBranch',
  'IndirectBranch',
  'Return',
  'Exception',
  'Interrupt',
  'XbeginXabortXend',
])
const flow = (r: Row) => r.effects?.flow ?? 'Unknown'

export function controlFlow(rows: Row[], records: FunctionRecord[], start: bigint) {
  const begin = rows.findIndex((r) => r.va === start)
  const blocks: Block[] = []
  if (begin < 0) return { blocks, limited: false, incomplete: true }
  let bound: bigint | undefined
  for (const f of records) {
    if (f.va === undefined || f.offset === undefined) continue
    const end = f.va === start && f.declared ? start + f.declared : f.va
    if (end > start && (bound === undefined || end < bound)) bound = end
  }
  const window: Row[] = []
  let limited = false
  const leaders = new Set([start])
  for (let i = begin; i < rows.length; i++) {
    const r = rows[i]
    if (bound !== undefined && r.va + BigInt(r.size) > bound) break
    if (window.length === flowLimit) {
      limited = true
      break
    }
    window.push(r)
    if (cuts.has(flow(r))) {
      leaders.add(r.va + BigInt(r.size))
      if (r.target !== undefined) leaders.add(r.target)
    }
  }
  const index = new Map<bigint, number>()
  for (const row of window) {
    if (leaders.has(row.va)) {
      if (blocks.length === blockLimit) {
        limited = true
        break
      }
      index.set(row.va, blocks.length)
      blocks.push({ rows: [], reachable: false, edges: [], exit: '' })
    }
    blocks.at(-1)!.rows.push(row)
  }
  let incomplete = limited || !blocks.length
  for (const block of blocks) {
    const last = block.rows.at(-1)!
    const next = last.va + BigInt(last.size)
    const edge = (label: string, target?: bigint) => {
      const to = target === undefined ? undefined : index.get(target)
      if (to === undefined) incomplete = true
      block.edges.push({ label, target, to })
    }
    switch (flow(last)) {
      case 'ConditionalBranch':
        block.exit = 'Conditional branch'
        edge('Taken', last.target)
        edge('Not taken', next)
        break
      case 'UnconditionalBranch':
        block.exit = 'Jump'
        edge('Jump', last.target)
        break
      case 'IndirectBranch':
        block.exit = 'Indirect jump'
        edge('Indirect')
        break
      case 'Return':
        block.exit = 'Return'
        break
      case 'Exception':
      case 'Interrupt':
      case 'XbeginXabortXend':
      case 'Unknown':
        block.exit = 'Unresolved transfer'
        edge('Unknown')
        break
      default:
        block.exit = 'Fall-through'
        edge('Next', next)
    }
  }
  const queue = blocks.length ? [0] : []
  while (queue.length) {
    const current = blocks[queue.pop()!]
    if (current.reachable) continue
    current.reachable = true
    for (const e of current.edges) if (e.to !== undefined) queue.push(e.to)
  }
  return { blocks, limited, incomplete }
}
