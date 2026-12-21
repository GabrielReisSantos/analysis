import { it, expect } from 'vitest'
import { structure } from '../../src/engines/structure'
import { identify } from '../../src/engines/identification'

function pe(plus: boolean) {
  const b = new Uint8Array(512),
    v = new DataView(b.buffer)
  b.set([77, 90])
  b[60] = 64
  b.set([80, 69], 64)
  v.setUint16(68, plus ? 34404 : 332, true)
  b[70] = 1
  const len = plus ? 112 : 96
  b[84] = len
  v.setUint16(88, plus ? 523 : 267, true)
  const at = 88 + len
  b.set(new TextEncoder().encode('.sample'), at)
  v.setUint32(at + 16, 4, true)
  v.setUint32(at + 20, 400, true)
  v.setUint32(at + 36, 0x60000000, true)
  b.set([1, 2, 1, 2], 400)
  return b
}
it.each([true, false])('reads PE sections and validates file ranges (plus=%s)', (plus) => {
  const a = pe(plus)
  const s = structure(a, identify(a, 'f').format)
  expect(s.warnings).toEqual([])
  expect(s.sections[0]).toMatchObject({
    label: '.sample',
    raw: { offset: 400, size: 4 },
    permissions: 'R-X',
    entropy: 1,
  })
  expect(s.fields.find((f) => f.label === 'Image base')?.size).toBe(plus ? 8 : 4)
  expect(
    structure(a.subarray(0, 390), 'Windows PE')
      .warnings.map((w) => w.message)
      .join(''),
  ).toMatch(/Invalid section/)
  a[70] = 255
  expect(structure(a, 'Windows PE').sections).toHaveLength(0)
})
it.each([true, false])(
  'preserves ELF64 virtual addresses and refuses unsafe table offsets (LE=%s)',
  (le) => {
    const a = new Uint8Array(320),
      v = new DataView(a.buffer)
    a.set([127, 69, 76, 70, 2, le ? 1 : 2, 1])
    v.setBigUint64(24, 0xfedcba9876543210n, le)
    v.setBigUint64(40, 64n, le)
    v.setUint16(58, 64, le)
    v.setUint16(60, 3, le)
    v.setUint16(62, 1, le)
    v.setUint32(132, 3, le)
    v.setBigUint64(152, 256n, le)
    v.setBigUint64(160, 8n, le)
    a.set(new TextEncoder().encode('\0.notes\0'), 256)
    v.setUint32(192, 1, le)
    v.setUint32(196, 1, le)
    v.setBigUint64(200, 6n, le)
    v.setBigUint64(216, 300n, le)
    v.setBigUint64(224, 4n, le)
    const s = structure(a, 'ELF')
    expect(s.fields.find((f) => f.label === 'Entry point')?.value).toBe('0xFEDCBA9876543210')
    expect(s.sections[2]).toMatchObject({
      label: '.notes',
      permissions: 'A-X',
      raw: { offset: 300, size: 4 },
    })
    v.setBigUint64(40, 0xfffffffffffffffen, le)
    expect(
      structure(a, 'ELF')
        .warnings.map((w) => w.message)
        .join(''),
    ).toMatch(/safe offset/)
  },
)
it('reads ELF32 program headers without trusting declared segment lengths', () => {
  const b = new Uint8Array(84)
  b.set([127, 69, 76, 70, 1, 1, 1])
  b[28] = 52
  b[42] = 32
  b[44] = 1
  b[56] = 80
  b[68] = 8
  const result = structure(b, 'ELF')
  expect(result.programs[0]).toMatchObject({ offset: 52, size: 32 })
  expect(result.warnings[0].message).toMatch(/segment/)
})
it('never returns invalid header ranges on any truncation of the PE fixture', () => {
  const a = pe(true)
  for (let i = 0; i < 512; i++) {
    const result = structure(a.subarray(0, i), 'Windows PE')
    for (const field of [...result.fields, ...result.sections])
      if (field.offset + field.size > i) throw Error('Invalid span')
  }
})
