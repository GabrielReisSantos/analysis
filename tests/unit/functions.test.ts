import { it, expect } from 'vitest'
import { arithmeticLesson } from '../../src/app/lesson'
import { peFixture, elfFixture } from '../fixtures/formats'
import { structure } from '../../src/engines/structure'
import { identify } from '../../src/engines/identification'
import { extract } from '../../src/engines/strings'
import { codeMap } from '../../src/engines/re/mapping'
import { intel } from '../../src/engines/re/iced'
import { disassemble } from '../../src/engines/re/decoder'
import { functions } from '../../src/engines/re/functions'

function index(bytes: Uint8Array) {
  const s = structure(bytes, identify(bytes, '').format)
  const image = codeMap(bytes, s)
  if (typeof image === 'string') throw Error(image)
  const section = image.sections[0]
  if (!section) return functions(image, s, [], [])
  const backend = intel()
  try {
    const listing = disassemble(
      {
        bits: image.bits,
        va: section.va,
        offset: section.offset,
        bytes: bytes.slice(section.offset, section.offset + section.size),
      },
      backend,
    )
    return functions(image, s, listing.rows, extract(bytes).rows)
  } finally {
    backend.free()
  }
}
it.each([true, false])(
  'keeps imports, slots and forwarders separate from executable addresses (PE+ %s)',
  (wide) => {
    const data = index(peFixture(wide))
    expect(data.find((f) => f.name.includes('ReadRecord'))).toMatchObject({
      kind: 'Import',
      slot: (wide ? 0x140000000n : 0x400000n) + 0x1040n,
    })
    expect(data.find((f) => f.name.includes('training.Other'))?.va).toBeUndefined()
    expect(data.find((f) => f.name === 'ReviewRecord')?.offset).toBeUndefined()
    expect(data.find((f) => f.kind === 'Entry')?.extent).toBeUndefined()
  },
)
it('distinguishes ELF defined, missing and external declarations', () => {
  const b = elfFixture()
  expect(index(b)[0]).toMatchObject({ name: 'example_symbol', kind: 'Import' })
  b.writeUInt16LE(2, 670)
  expect(index(b)[0]).toMatchObject({ kind: 'Export', va: 0xfedcba9876543210n })
  b.writeUInt16LE(4096, 670)
  expect(index(b)[0]).toMatchObject({ kind: 'Symbol', va: undefined })
  b[668] = 17
  expect(index(b)).toEqual([])
})
it('bounds estimates at returns and uses only mapped direct calls as new candidates', async () => {
  const b = new Uint8Array(await arithmeticLesson().arrayBuffer())
  b.set([0xe8, 3, 0, 0, 0, 0xc3, 0x90, 0x90, 0xb8, 4, 0, 0, 0, 0xc3], 288)
  const data = index(b)
  expect(data[0]).toMatchObject({
    kind: 'Entry',
    section: '.text',
    extent: { count: 2, size: 6, reason: 'first linear terminator' },
  })
  expect(data[1]).toMatchObject({
    kind: 'Candidate',
    va: 0x401008n,
    offset: 296,
    source: { offset: 288, size: 5 },
    extent: { count: 2, size: 6 },
  })
  b[289] = 90
  expect(index(b)).toHaveLength(1)
})
it('links only an exact retained string start through a mapped IP-relative operand', async () => {
  const b = new Uint8Array(await arithmeticLesson().arrayBuffer())
  b.set([0x48, 0x8d, 5, 1, 0, 0, 0, 0xc3, 65, 66, 67, 68, 0], 288)
  expect(index(b)[0].extent?.strings[0]).toMatchObject({ offset: 296, value: 'ABCD' })
  b[291] = 2
  expect(index(b)[0].extent?.strings).toEqual([])
})
