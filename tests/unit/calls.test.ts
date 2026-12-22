import { it, expect } from 'vitest'
import { callIndex, neighborhood, callNodeLimit, callEdgeLimit } from '../../src/engines/re/calls'
import type { FunctionRecord } from '../../src/engines/re/functions'
import type { Link } from '../../src/engines/re/references'

function record(i: number): FunctionRecord {
  return {
    kind: 'Candidate',
    name: 'Procedure ' + i,
    source: { offset: i, size: 1 },
    provenance: 'Example',
    va: BigInt(4096 + i),
    offset: i,
  }
}
function call(a: number, b?: number): Link {
  return {
    kind: 'Call',
    from: { label: 'call', offset: a, size: 1, kind: 'Instruction' },
    caller: record(a),
    callee: b === undefined ? undefined : record(b),
    detail: 'Example',
  }
}
const empty = new Set<string>()
it('deduplicates recursive callers, follows reverse edges and honors depth and collapse', () => {
  const index = callIndex([], [call(0, 1), call(1, 2), call(2, 2)])
  const root = index.edges[0].from
  expect(neighborhood(index, root, 1, 'All', empty).nodes).toHaveLength(2)
  expect(neighborhood(index, root, 3, 'All', empty).edges).toHaveLength(3)
  expect(neighborhood(index, root, 3, 'All', new Set([root])).nodes).toHaveLength(1)
  expect(neighborhood(index, index.edges[1].to, 3, 'All', empty).nodes).toHaveLength(3)
  expect(neighborhood(index, 'missing', 3, 'All', empty).nodes).toEqual([])
  for (const depth of [0, 5, NaN])
    expect(() => neighborhood(index, root, depth, 'All', empty)).toThrow()
})
it('keeps unresolved destinations and import records distinct', () => {
  const slot: FunctionRecord = {
    kind: 'Import',
    name: 'Arithmetic',
    source: { offset: 48, size: 10 },
    provenance: 'Example',
  }
  const index = callIndex([slot], [call(1), { ...call(1), kind: 'Import slot', callee: slot }, call(2)])
  expect(index.edges.map((e) => e.kind)).toEqual(['Import slot', 'Unresolved'])
  expect(index.nodes.get(index.edges[0].to)?.offset).toBeUndefined()
  expect(neighborhood(index, index.edges[0].from, 3, 'Direct', empty).edges).toEqual([])
})
it('bounds large neighborhoods and duplicate call sites', () => {
  const wide = callIndex(
    [],
    Array.from({ length: 120 }, (_, i) => call(0, i + 1)),
  )
  const graph = neighborhood(wide, wide.edges[0].from, 4, 'All', empty)
  expect(graph.limited).toBe(true)
  expect(graph.nodes).toHaveLength(callNodeLimit)
  const many = callIndex(
    [],
    Array.from({ length: 120 }, () => call(0, 1)),
  )
  expect(neighborhood(many, many.edges[0].from, 4, 'All', empty).edges).toHaveLength(callEdgeLimit)
})
