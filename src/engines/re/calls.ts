import type { FunctionRecord } from './functions'
import type { Link } from './references'
import { address } from './mapping'

export interface CallNode {
  id: string
  name: string
  kind: string
  offset?: number
  va?: bigint
  record?: FunctionRecord
}
export interface Relation {
  from: string
  to: string
  kind: 'Direct' | 'Import slot' | 'Unresolved'
  link: Link
}
export function callIndex(records: FunctionRecord[], links: Link[]) {
  const nodes = new Map<string, CallNode>()
  const edges: Relation[] = []
  function add(record: FunctionRecord) {
    const id =
      record.va !== undefined && record.offset !== undefined
        ? 'code-' + record.va
        : 'symbol-' + record.kind + '-' + record.source.offset + '-' + (record.slot ?? record.va ?? '')
    if (!nodes.has(id) || nodes.get(id)?.kind === 'Entry')
      nodes.set(id, {
        id,
        name: record.name,
        kind: record.kind,
        offset: record.offset,
        va: record.va,
        record,
      })
    return id
  }
  for (const record of records) add(record)
  const slots = new Map(
    links.filter((edge) => edge.kind === 'Import slot' && edge.callee).map((e) => [e.from.offset, e]),
  )
  for (const edge of links) {
    if (edge.kind !== 'Call') continue
    const site = edge.from.offset
    const from = edge.caller ? add(edge.caller) : 'site-' + site
    if (!nodes.has(from))
      nodes.set(from, {
        id: from,
        name: 'Call site ' + address(site),
        kind: 'Unknown caller',
        offset: site,
      })
    const slot = slots.get(site)
    const target = edge.callee ?? slot?.callee
    const to = target ? add(target) : 'unknown-' + site
    if (!nodes.has(to))
      nodes.set(to, {
        id: to,
        name: edge.target === undefined ? 'Unknown destination' : address(edge.target),
        kind: 'Unresolved',
      })
    edges.push({
      from,
      to,
      kind: slot ? 'Import slot' : target ? 'Direct' : 'Unresolved',
      link: slot ?? edge,
    })
  }
  return { nodes, edges }
}
export const callNodeLimit = 40,
  callEdgeLimit = 80
export function neighborhood(
  index: ReturnType<typeof callIndex>,
  root: string,
  depth: number,
  filter: string,
  collapsed: ReadonlySet<string>,
) {
  if (!Number.isInteger(depth) || depth < 1 || depth > 4) throw new RangeError('Invalid graph depth')
  const found: CallNode[] = []
  const positions = new Map<string, number>()
  const edges: { from: number; to: number; label: string; relation: Relation }[] = []
  const included = new Set<Relation>()
  let limited = false
  const queue: { id: string; level: number }[] = []
  function include(id: string, level: number) {
    const node = index.nodes.get(id)
    if (!node || positions.has(id)) return
    if (found.length === callNodeLimit) {
      limited = true
      return
    }
    positions.set(id, found.length)
    found.push(node)
    queue.push({ id, level })
  }
  include(root, 0)
  for (const { id, level } of queue) {
    if (level >= depth || collapsed.has(id)) continue
    for (const relation of index.edges) {
      if (
        (relation.from !== id && relation.to !== id) ||
        included.has(relation) ||
        (filter !== 'All' && relation.kind !== filter)
      )
        continue
      if (edges.length === callEdgeLimit) {
        limited = true
        break
      }
      include(relation.from, level + 1)
      include(relation.to, level + 1)
      const from = positions.get(relation.from),
        to = positions.get(relation.to)
      if (from === undefined || to === undefined) continue
      edges.push({ from, to, label: relation.kind, relation })
      included.add(relation)
    }
  }
  return { nodes: found, edges, limited }
}
