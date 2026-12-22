import { it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { exerciseBytes, lessonVA, lessonOffset } from '../../src/engines/re/exercise'
import { interpret } from '../../src/engines/re/pseudocode'
import { intel } from '../../src/engines/re/iced'
import { disassemble } from '../../src/engines/re/decoder'

const bytes = exerciseBytes('count')
const decode = () => {
  const d = intel()
  try {
    return disassemble(
      { bytes: bytes.slice(lessonOffset), va: lessonVA, offset: lessonOffset, bits: 64 },
      d,
    ).rows
  } finally {
    d.free()
  }
}
it('pins the GCC .text reference and covers every original instruction', () => {
  expect(createHash('sha256').update(bytes.slice(lessonOffset)).digest('hex')).toBe(
    '3d4928c81f888638a10dd6aaecdc3cb6f0898d32252199408e93665d05a5fe43',
  )
  const rows = decode(),
    lines = interpret(bytes, rows)!
  expect(rows).toHaveLength(16)
  expect(new Set(lines.flatMap((l) => l.rows))).toEqual(new Set(rows))
  expect(
    lines.find((l) => l.text.includes('total > 5'))?.rows.map((r) => r.offset - lessonOffset),
  ).toEqual([23, 26])
  expect(lines.find((l) => l.text.includes('plus_three(total)'))?.rows[1].target).toBe(lessonVA)
  expect(lines.find((l) => l.text.startsWith('until'))?.rows[0].target).toBe(lessonVA + 16n)
})
it('refuses partial, changed, inconsistent or unrelated evidence', () => {
  const rows = decode()
  for (let p = 0; p < bytes.length; p++) {
    const changed = bytes.slice()
    changed[p] ^= 1
    expect(interpret(changed, rows)).toBeUndefined()
  }
  expect(interpret(exerciseBytes('addition'), rows)).toBeUndefined()
  expect(interpret(bytes, rows.slice(1))).toBeUndefined()
  rows[8].target = 0n
  expect(interpret(bytes, rows)).toBeUndefined()
})
