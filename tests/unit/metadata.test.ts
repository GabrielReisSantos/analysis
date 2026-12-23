import { it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { structure } from '../../src/engines/structure'
import { tlsFixture } from '../fixtures/metadata'
import { elfFixture } from '../fixtures/formats'
import { analyzeFormat } from '../../src/engines/formats/registry'
it.each([true, false])(
  'parses TLS preferred VAs and callback source/target ranges (PE32+=%s)',
  async (plus) => {
    const { bytes, width, base } = tlsFixture(plus),
      s = structure(bytes, 'Windows PE')
    expect(s.warnings).toEqual([])
    const fields = s.directories
    expect(fields.find((f) => f.label === 'TLS callbacks VA')).toMatchObject({
      offset: 1024 + 3 * width,
      size: width,
      value: '0x' + (base + 0x1240n).toString(16).toUpperCase(),
      target: { offset: 1088, size: 2 * width },
    })
    expect(fields.find((f) => f.label === 'TLS callback 0')).toMatchObject({
      offset: 1088,
      size: width,
      target: { offset: 1280, size: 1 },
    })
    expect(fields.find((f) => f.label === 'TLS template start VA')?.target).toEqual({
      offset: 1312,
      size: 4,
    })
    const r = await analyzeFormat({ bytes, sha256: 'a'.repeat(64), format: 'Windows PE', structure: s })
    expect(r.evidence.find((e) => e.label === 'TLS callback 0')?.location).toMatchObject({
      kind: 'file',
      offset: 1088,
      size: width,
    })
  },
)
it.each([true, false])(
  'rejects truncated headers, unsafe callback VAs and unmapped arrays (PE32+=%s)',
  (plus) => {
    const { bytes, width, base, dir, pointer } = tlsFixture(plus)
    pointer(1088, base - 1n)
    expect(
      structure(bytes, 'Windows PE').warnings.some(
        (w) => w.message === 'TLS callback has no unique file mapping.',
      ),
    ).toBe(true)
    pointer(1024 + 3 * width, plus ? 0xffffffffffffffffn : 0xffffffffn)
    expect(
      structure(bytes, 'Windows PE').warnings.some((w) => w.message.includes('unterminated TLS')),
    ).toBe(true)
    bytes.writeUInt32LE(4 * width + 7, dir + 9 * 8 + 4)
    expect(
      structure(bytes, 'Windows PE').warnings.some((w) => w.message === 'Truncated TLS directory.'),
    ).toBe(true)
  },
)
it('stops a nonterminating callback table at the dedicated bound with valid prefix evidence', () => {
  const { bytes, width, base, pointer } = tlsFixture(true, true)
  for (let i = 0; i < 129; i++) pointer(1088 + i * width, base + 0x1300n)
  const s = structure(bytes, 'Windows PE')
  expect(s.directories.filter((f) => /^TLS callback \d+$/.test(f.label))).toHaveLength(128)
  expect(s.warnings.some((w) => w.code === 'limit' && w.message.includes('128'))).toBe(true)
  for (const field of [...s.fields, ...s.sections, ...s.directories]) {
    expect(field.offset + field.size).toBeLessThanOrEqual(bytes.length)
    if (field.target) expect(field.target.offset + field.target.size).toBeLessThanOrEqual(bytes.length)
  }
})
it('matches independently captured GCC/readelf interpreter, ABI and GNU stack/RELRO declarations', () => {
  const bytes = readFileSync(new URL('../fixtures/metadata-reference.elf', import.meta.url)),
    s = structure(bytes, 'ELF')
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(
    '52e994f8edc5ade7ecc8da10a4fa46c77e27cf8becf17eb1f27e7e2003924aec',
  )
  expect(s.warnings).toEqual([])
  expect(s.fields.find((f) => f.label === 'OS ABI')?.value).toBe('System V')
  const interpreter = s.fields.find((f) => f.label === 'Interpreter')!
  expect(interpreter.value).toBe('/lib64/ld-linux-x86-64.so.2')
  expect(bytes.subarray(interpreter.offset, interpreter.offset + interpreter.size).toString()).toBe(
    interpreter.value,
  )
  const stack = s.programs.find((p) => p.value.startsWith('GNU stack'))!
  expect(stack.value).toContain('RW-')
  expect(stack.explanation).toContain('does not verify runtime NX')
  const relro = s.programs.find((p) => p.value.startsWith('GNU RELRO'))!
  expect(relro.explanation).toContain('Full RELRO requires additional dynamic binding checks')
})
it.each([true, false])(
  'preserves ABI bytes and unknown declarations in both ELF byte orders (LE=%s)',
  (le) => {
    const bytes = elfFixture(true, le)
    bytes[7] = 255
    bytes[8] = 7
    const s = structure(bytes, 'ELF')
    expect(s.fields.find((f) => f.label === 'OS ABI')).toMatchObject({
      offset: 7,
      size: 1,
      value: 'Other ABI 255',
    })
    expect(s.fields.find((f) => f.label === 'ABI version')).toMatchObject({
      offset: 8,
      size: 1,
      value: '7',
    })
  },
)

it('does not fabricate a contiguous callback-array source across discontiguous file mappings', () => {
  const fixture = tlsFixture(false),
    bytes = Buffer.alloc(3072)
  fixture.bytes.copy(bytes)
  bytes.writeUInt16LE(2, 134)
  const second = fixture.dir + 128 + 40
  bytes.write('.next', second)
  bytes.writeUInt32LE(512, second + 8)
  bytes.writeUInt32LE(0x1400, second + 12)
  bytes.writeUInt32LE(512, second + 16)
  bytes.writeUInt32LE(2048, second + 20)
  bytes.writeUInt32LE(0x40000040, second + 36)
  bytes.writeUInt32LE(Number(fixture.base) + 0x13fc, 1024 + 3 * 4)
  bytes.writeUInt32LE(Number(fixture.base) + 0x1300, 1532)
  const s = structure(bytes, 'Windows PE')
  expect(s.directories.find((f) => f.label === 'TLS callback 0')).toMatchObject({
    offset: 1532,
    size: 4,
    target: { offset: 1280, size: 1 },
  })
  expect(s.directories.find((f) => f.label === 'TLS callbacks VA')?.target).toBeUndefined()
  expect(s.warnings.some((w) => w.message.includes('contiguous mapping boundary'))).toBe(true)
})
