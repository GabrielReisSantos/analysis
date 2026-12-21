import { it, expect } from 'vitest'
import { intel } from '../../src/engines/re/iced'
import { disassemble } from '../../src/engines/re/decoder'
import { controlFlow } from '../../src/engines/re/control'
import { arithmeticLesson } from '../../src/app/lesson'

function graph(bytes: Uint8Array) {
  const d = intel()
  try {
    return controlFlow(
      disassemble({ bytes, va: 0x401000n, offset: 288, bits: 64 }, d).rows,
      [],
      0x401000n,
    )
  } finally {
    d.free()
  }
}
it('splits the original exercise at both conditional successors', async () => {
  const b = new Uint8Array(await arithmeticLesson().arrayBuffer())
  const g = graph(b.slice(288))
  expect(g.blocks.map((b) => b.rows.map((r) => r.offset))).toEqual([[288, 293, 296, 299], [301], [303]])
  expect(g.blocks[0].edges.map((e) => [e.label, e.to])).toEqual([
    ['Taken', 2],
    ['Not taken', 1],
  ])
  expect(g.blocks[1].edges[0].to).toBe(2)
  expect(g.blocks[2].exit).toBe('Return')
  expect(g.blocks.every((b) => b.reachable)).toBe(true)
  expect(g.incomplete).toBe(false)
})
it('tracks cycles without reaching padding and preserves unknown successors', () => {
  const loop = graph(Uint8Array.of(0xeb, 0xfe, 0x90, 0xc3))
  expect(loop.blocks[0].edges[0].to).toBe(0)
  expect(loop.blocks[1].reachable).toBe(false)
  for (const bytes of [[0xff, 0xe0], [0xeb, 0x7f], [0xeb, 0xff], [0x90]]) {
    const g = graph(Uint8Array.from(bytes))
    expect(g.incomplete).toBe(true)
    expect(g.blocks[0].edges[0].to).toBeUndefined()
  }
})
it('bounds leader creation, linear scans and unknown starts', () => {
  const many = graph(new Uint8Array(1000).fill(0xc3))
  expect(many.limited).toBe(true)
  expect(many.blocks).toHaveLength(64)
  const linear = graph(new Uint8Array(400).fill(0x90))
  expect(linear.blocks[0].rows).toHaveLength(256)
  expect(linear.incomplete).toBe(true)
  expect(controlFlow([], [], 0n).blocks).toEqual([])
})
