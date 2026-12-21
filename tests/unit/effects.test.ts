import { expect, it } from 'vitest'
import { intel } from '../../src/engines/re/iced'
import { explain } from '../../src/engines/re/semantics'

function inspect(...bytes: number[]) {
  const decoder = intel()
  try {
    const result = decoder.decode(Uint8Array.from(bytes), 64, 0x4000n)
    if (typeof result === 'string' || !result.effects) throw Error('Missing effects')
    return result.effects
  } finally {
    decoder.free()
  }
}
it('records access widths, typed operands and arithmetic flags without simulating state', () => {
  const e = inspect(0x83, 0xc0, 3)
  expect(e.operands.map((o) => o.type)).toEqual(['Register', 'Immediate8to32'])
  expect(e.registers).toEqual([
    { name: 'EAX', access: 'Read' },
    { name: 'RAX', access: 'Write' },
  ])
  expect(e.flags.Written).toEqual(['OF', 'SF', 'ZF', 'AF', 'CF', 'PF'])
  expect(explain(e)).toContain('Add the source')
  expect(inspect(0x75, 0).flags.Read).toEqual(['ZF'])
  const cleared = inspect(0x31, 0xc0)
  expect(cleared.flags.Set).toContain('ZF')
  expect(cleared.flags.Cleared).toContain('CF')
  expect(cleared.flags.Undefined).toEqual(['AF'])
})
it('reports address arithmetic separately from data and implicit stack accesses', () => {
  expect(inspect(0x48, 0x8b, 0x44, 0x8b, 8).memory).toEqual([
    { type: 'UInt64', expression: 'DS:[RBX + RCX × 4 + 0x8]', access: 'Read' },
  ])
  expect(inspect(0x48, 0x8b, 5, 8, 0, 0, 0).ipRelative).toBe(0x400fn)
  expect(inspect(0x8d, 4, 0xc8).memory).toEqual([])
  expect(inspect(0xc3).memory[0]).toMatchObject({ access: 'Read', expression: 'SS:[RSP]' })
})
it('limits summaries to reviewed instruction forms and preserves invalid stops', () => {
  expect(explain(inspect(0x0f, 0x31))).toContain('No reviewed')
  const decoder = intel()
  try {
    expect(decoder.decode(Uint8Array.of(0xe8), 64, 0n)).toBe('Incomplete instruction')
  } finally {
    decoder.free()
  }
})
