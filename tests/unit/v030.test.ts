import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { peFixture, elfFixture } from '../fixtures/formats'
import { structure } from '../../src/engines/structure'
import { identify } from '../../src/engines/identification'
import { extract } from '../../src/engines/strings'
import { entropy, hashes } from '../../src/engines/metrics'
import { findings, report } from '../../src/engines/findings'
import { inspect, human, Reader } from '../../src/engines/binary'
import { limits } from '../../src/security/policy'

function analyze(bytes: Uint8Array, name = 'fixture', mime = '') {
  const identity = identify(bytes, name)
  return findings({
    identity,
    structure: structure(bytes, identity.format),
    strings: extract(bytes),
    size: bytes.length,
    mime,
    date: '2026-01-01T00:00:00Z',
    global: entropy(bytes, 256).global,
  })
}
it.each([true, false])('PE pointer width, references, names and sentinels, plus=%s', (plus) => {
  const a = peFixture(plus),
    s = structure(a, 'Windows PE')
  expect(s.warnings).toEqual([])
  expect(s.fields.find((f) => f.label === 'Entry point RVA')?.target).toEqual({ offset: 512, size: 1 })
  expect(s.fields.find((f) => f.label === 'Image base')?.value).toBe(plus ? '0x140000000' : '0x400000')
  expect(s.symbols).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ value: 'training.dll', offset: 608, size: 12 }),
      expect.objectContaining({
        value: 'ReadRecord',
        offset: 642,
        size: 10,
        target: { offset: 576, size: plus ? 8 : 4 },
      }),
      expect.objectContaining({ value: 'Ordinal 7', offset: plus ? 584 : 580, size: plus ? 8 : 4 }),
      expect.objectContaining({ value: 'ReviewRecord', offset: 848, size: 12 }),
      expect.objectContaining({ value: 'Ordinal 11 → training.Other', offset: 836, size: 4 }),
    ]),
  )
  expect(s.certificate).toBe('absent')
  a.writeUInt32LE(0xffffffff, 136)
  expect(structure(a, 'Windows PE').fields.find((f) => f.offset === 136)?.value).toContain(
    'No meaningful timestamp',
  )
})
it('distinguishes certificate file offsets from RVAs and checks directory boundaries', () => {
  const a = peFixture()
  a.writeUInt32LE(1504, 296)
  a.writeUInt32LE(32, 300)
  expect(structure(a, 'Windows PE').certificate).toBe('declared')
  a.writeUInt32LE(33, 300)
  expect(structure(a, 'Windows PE').certificate).toBe('invalid')
  a.writeUInt32LE(0x1600, 272)
  a.writeUInt32LE(0xffffffff, 788)
  const s = structure(a, 'Windows PE')
  expect(s.symbols).toHaveLength(0)
  expect(s.warnings.filter((w) => w.code === 'invalid')).toHaveLength(3)
})
it('rejects overlapping virtual mappings and unterminated names', () => {
  const a = peFixture()
  a[134] = 2
  a.copy(a, 432, 392, 432)
  expect(structure(a, 'Windows PE').symbols).toHaveLength(0)
  a[134] = 1
  a.writeUInt32LE(0x13ff, 524)
  a[1535] = 65
  expect(
    structure(a, 'Windows PE')
      .warnings.map((x) => x.message)
      .join(),
  ).toContain('unterminated name')
})
it.each([
  [true, true],
  [true, false],
  [false, true],
  [false, false],
])('ELF symbols, wide=%s little=%s', (wide, le) => {
  const a = elfFixture(wide, le),
    s = structure(a, 'ELF')
  expect(s.warnings).toEqual([])
  expect(s.sections[3].label).toBe('.symtab')
  expect(s.symbols[0]).toMatchObject({
    label: 'example_symbol',
    offset: wide ? 664 : 656,
    size: wide ? 24 : 16,
    target: { offset: 551, size: 14 },
  })
  expect(s.symbols[0].value).toContain(wide ? '0xFEDCBA9876543210' : '0x1234')
  a.fill(255, wide ? 360 : 272, wide ? 364 : 276)
  expect(structure(a, 'ELF').warnings.some((w) => w.code === 'invalid')).toBe(true)
})
it('partial and damaged files return only bounded source ranges', () => {
  for (const a of [elfFixture(), elfFixture(false, false), peFixture(), peFixture(false)]) {
    const format = identify(a, 'f').format
    for (let n = 0; n < a.length; n += 7) {
      const b = a.subarray(0, n),
        s = structure(b, format),
        r = new Reader(b)
      for (const f of [
        ...s.fields,
        ...s.programs,
        ...s.sections,
        ...s.symbols,
        ...s.directories,
        ...s.sections.flatMap((x) => x.details),
      ]) {
        if (!r.has(f.offset, f.size) || (f.target && !r.has(f.target.offset, f.target.size)))
          throw Error('Invalid span at length ' + n)
      }
      for (const w of s.warnings)
        if (w.source && !r.has(w.source.offset, w.source.size)) throw Error('Invalid diagnostic span')
    }
  }
})
it('caps repeated symbol lookups and diagnostics even with aliased tables', () => {
  const a = Buffer.alloc(131072)
  peFixture().copy(a)
  a.writeUInt32LE(a.length - 512, 408)
  a.writeUInt32LE(0x1400, 512)
  for (let i = 1536; i < a.length; i += 8) a.writeBigUInt64LE(0x8000000000000001n, i)
  const s = structure(a, 'Windows PE')
  expect(s.warnings.some((w) => w.code === 'limit')).toBe(true)
  expect(s.symbols.length).toBeLessThanOrEqual(limits.symbols + limits.headers)
  expect(s.warnings.length).toBeLessThanOrEqual(limits.diagnostics)
})
it('matches Node cryptographic digests on independently sliced binary vectors', async () => {
  for (const fixture of [Buffer.alloc(0), peFixture(), elfFixture(), Buffer.from([0, 255, 1, 128])]) {
    const bytes = new Uint8Array([99, ...fixture, 100]).subarray(1, fixture.length + 1)
    const result = await hashes(bytes)
    for (const bits of [256, 384, 512])
      expect(result['SHA-' + bits]).toBe(
        createHash('sha' + bits)
          .update(fixture)
          .digest('hex'),
      )
  }
})
it('measures exact histograms, short final blocks, numeric views and file sizes', () => {
  expect(
    entropy(
      Uint8Array.from({ length: 4096 }, (_, i) => i),
      512,
    ).global,
  ).toBe(8)
  expect(entropy(new Uint8Array(4096).fill(123), 256).global).toBe(0)
  expect([...entropy(new Uint8Array([...new Uint8Array(256), 1, 2]), 256).blocks]).toEqual([0, 1])
  expect([0, 1023, 1024, 1048576, 33554432].map(human)).toEqual([
    '0 B',
    '1023 B',
    '1.00 KiB',
    '1.00 MiB',
    '32.00 MiB',
  ])
  const b = Buffer.from('00fedcba9876543210', 'hex')
  const fields = inspect(b.subarray(1), 0)
  for (const width of [16, 32, 64]) {
    const row = fields.find((x) => x[0] === 'Int' + width)
    expect(row?.slice(1)).toEqual(
      [true, false].map((le) =>
        String(
          width === 64
            ? le
              ? b.readBigInt64LE(1)
              : b.readBigInt64BE(1)
            : le
              ? b.readIntLE(1, width / 8)
              : b.readIntBE(1, width / 8),
        ),
      ),
    )
  }
  expect(inspect(b, 9)).toEqual([])
})
it.each(['UTF-8', 'UTF-16LE', 'UTF-16BE'])(
  'round trips original indicator and string bytes at EOF in %s',
  (encoding) => {
    const value = 'café 😄 192.0.2.31'
    const raw = Buffer.from(value, encoding === 'UTF-8' ? 'utf8' : 'utf16le')
    if (encoding === 'UTF-16BE') raw.swap16()
    const a = Buffer.concat([Buffer.from([0]), raw])
    const r = extract(a)
    for (const [row, expected] of [
      [r.rows.find((x) => x.encoding === encoding && x.offset === 1), value],
      [r.indicators.find((x) => x.encoding === encoding), '192.0.2.31'],
    ] as const) {
      expect(row).toBeDefined()
      expect(row!.offset + row!.size).toBe(a.length)
      expect(new TextDecoder(encoding).decode(a.subarray(row!.offset))).toBe(expected)
    }
  },
)
it('does not present a clipped hostname as an intact indicator', () => {
  const r = extract(Buffer.from('a'.repeat(1011) + ' example.testmore'))
  expect(r.clipped).toBe(true)
  expect(r.indicators).toHaveLength(0)
})
it('handles UTF-8 crossing a streaming boundary and a truncated trailing scalar', () => {
  const b = Buffer.alloc(1048590, 65)
  b.write('🎓', 65535)
  expect(identify(b, 'x').format).toBe('Plain text')
  b[b.length - 1] = 0xf0
  expect(identify(b, 'x').format).toBe('Unknown binary')
})
it('all nine rules have deterministic evidence and validated byte spans', () => {
  const a = peFixture()
  a[431] = 0xe0
  a.writeUInt32LE(0, 136)
  a.write('host.example.test', 1000)
  const r = analyze(a, 'private.pdf', 'application/pdf')
  expect(r).toEqual(analyze(a, 'private.pdf', 'application/pdf'))
  const get = (id: string) => r.find((f) => f.ruleId === id)
  expect(get('BAS-003')?.source).toEqual({ offset: 428, size: 4 })
  expect(get('BAS-007')?.source).toEqual({ offset: 136, size: 4 })
  expect(r.filter((f) => f.ruleId === 'BAS-006').map((f) => f.source)).toEqual([
    { offset: 880, size: 14 },
    { offset: 1000, size: 17 },
  ])
  expect(JSON.stringify(report(r, 'test'))).not.toContain('private.pdf')
  const ids = new Set<string>()
  for (const b of [
    a,
    Buffer.from('MZ'),
    Buffer.alloc(5000, 90),
    Buffer.from(Uint8Array.from({ length: 2048 }, (_, i) => i)),
    Buffer.alloc(0),
  ]) {
    for (const f of analyze(b, 'private.pdf', 'application/pdf')) {
      ids.add(f.ruleId)
      if (f.source)
        expect(new Reader(b).has(f.source.offset, f.source.size) && f.source.size > 0).toBe(true)
      expect(f.ruleVersion && f.explanation && f.alternative && f.next).toBeTruthy()
    }
  }
  expect(ids.size).toBe(9)
})
it('links ELF names to the string table and only follows validated load segments', () => {
  const b = elfFixture()
  b.writeBigUInt64LE(64n, 32)
  b.writeUInt16LE(56, 54)
  b.writeUInt16LE(1, 56)
  b.writeBigUInt64LE(0x400005n, 24)
  b.writeUInt32LE(1, 64)
  b.writeBigUInt64LE(0x400000n, 80)
  b.writeBigUInt64LE(100n, 96)
  b.writeBigUInt64LE(100n, 104)
  const read = () => structure(b, 'ELF')
  const target = () => read().fields.find((f) => f.label === 'Entry point')?.target
  expect(target()).toEqual({ offset: 5, size: 1 })
  expect(read().sections[3].details[0].target).toEqual({ offset: 499, size: 7 })
  b.writeBigUInt64LE(2n, 104)
  expect(target()).toBeUndefined()
  b.writeUInt16LE(65535, 62)
  expect(read().warnings.some((w) => w.code === 'unsupported' && w.source?.offset === 62)).toBe(true)
})
