import { expect, it } from 'vitest'
import { staticReference } from '../fixtures/static-reference'
import { identify } from '../../src/engines/identification'
import { structure } from '../../src/engines/structure'
import { codeMap, resolve } from '../../src/engines/re/mapping'
import { intel } from '../../src/engines/re/iced'
import { disassemble } from '../../src/engines/re/decoder'
import { functions } from '../../src/engines/re/functions'
import { references } from '../../src/engines/re/references'
import { controlFlow } from '../../src/engines/re/control'
import { callIndex } from '../../src/engines/re/calls'

// Section, file offset, start, bytes and targets from GNU objdump 2.46 -h -f -d -Mintel.
it.each([
  ['PE', false, 512, 0x401000n],
  ['PE', true, 512, 0x140001000n],
  ['ELF', false, 640, 0x8048000n],
  ['ELF', true, 640, 0x401000n],
] as const)(
  'matches reference and conserves edges across views for %s wide=%s',
  (format, wide, offset, va) => {
    const bytes = staticReference(format, wide)
    const s = structure(bytes, identify(bytes, '').format)
    const image = codeMap(bytes, s)
    if (typeof image === 'string') throw Error(image)
    expect(image.entry).toBe(va)
    expect(image.sections).toMatchObject([{ offset, va, size: 20 }])
    const d = intel()
    try {
      const { rows } = disassemble(
        { bytes: bytes.slice(offset, offset + 20), bits: image.bits, va, offset },
        d,
      )
      const starts = [0, 2, 5, 8, 10, 15, 16, 19]
      expect(rows.map((r) => Number(r.va - va))).toEqual(starts)
      expect(rows.map((r) => r.mnemonic)).toEqual([
        'xor',
        'add',
        'cmp',
        'jne',
        'call',
        'ret',
        'lea',
        'ret',
      ])
      expect(rows.map((r) => bytes.subarray(r.offset, r.offset + r.size).toString('hex'))).toEqual([
        '31c0',
        '83c001',
        '83f802',
        '75f8',
        'e801000000',
        'c3',
        '8d4003',
        'c3',
      ])
      expect(rows[6].operands).toContain(wide ? 'rax' : 'eax')
      for (const i of starts) expect(resolve(image, 'VA', va + BigInt(i))?.offset).toBe(offset + i)
      expect(resolve(image, 'VA', va + 20n)).toBeUndefined()
      const records = functions(image, s, rows, [])
      expect(records.map((r) => [r.kind, r.extent?.size])).toEqual([
        ['Entry', 16],
        ['Candidate', 4],
      ])
      const { links } = references(image, rows, records, [], [])
      expect(
        links
          .filter((l) => l.kind === 'Branch' || l.kind === 'Call')
          .map((l) => [l.kind, l.from.offset, l.to?.offset, l.target]),
      ).toEqual([
        ['Branch', offset + 8, offset + 2, va + 2n],
        ['Call', offset + 10, offset + 16, va + 16n],
      ])
      const graph = controlFlow(rows, records, va)
      expect(graph.blocks.map((b) => b.edges.map((e) => e.to))).toEqual([[1], [1, 2], []])
      expect(graph.incomplete).toBe(false)
      const calls = callIndex(records, links)
      expect(calls.edges).toHaveLength(1)
      expect(calls.edges[0].link).toBe(links.find((l) => l.kind === 'Call'))
    } finally {
      d.free()
    }
  },
)
it('refuses a PE entry beyond the architecture address space', () => {
  const b = staticReference('PE', false)
  b.writeUInt32LE(0xffffffff, 152 + 16)
  expect(typeof codeMap(b, structure(b, identify(b, '').format))).toBe('string')
})
