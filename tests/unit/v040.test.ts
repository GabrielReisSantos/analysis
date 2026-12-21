import { it, expect } from 'vitest'
import { newCase, serializeCase, parseCase, item, reference, matches } from '../../src/engines/case'
import { compare, differences, checkPair } from '../../src/engines/compare'
import { transform } from '../../src/engines/decoder'
import { buildReport, serialize, csvCell, sections, protect } from '../../src/engines/reports'
import { identify } from '../../src/engines/identification'
import { entropy, hashes } from '../../src/engines/metrics'
import { extract } from '../../src/engines/strings'
import { structure } from '../../src/engines/structure'
import { limits } from '../../src/security/policy'
import { peFixture, elfFixture } from '../fixtures/formats'
import type { Analysis } from '../../src/workers/protocol'

async function analyze(raw: Uint8Array) {
  const bytes = new Uint8Array(raw),
    file = new File([bytes], 'same.bin'),
    identity = identify(bytes, file.name)
  const data: Analysis = {
    bytes,
    identity,
    digests: await hashes(bytes),
    structure: structure(bytes, identity.format),
    distribution: entropy(bytes, 1024),
    strings: extract(bytes),
    minimum: 4,
    date: new Date().toISOString(),
  }
  return { file, data }
}
async function fixture() {
  const c = newCase(),
    { file, data } = await analyze(peFixture())
  const f = reference(file, data)
  c.files.push(f)
  const e = item('Strings', f.sha256, { offset: 642, size: 10 }, 'ReadRecord', 'ReadRecord', 'Static')
  c.evidence.push(e)
  return { c, f, e, data }
}
it('round trips a bounded, versioned detached case with unique local identifiers', async () => {
  const { c } = await fixture()
  expect(newCase().id).not.toBe(c.id)
  const raw = serializeCase(c)
  expect(parseCase(raw)).toEqual(c)
  expect(raw).not.toMatch(/"bytes"|"buffer"|arrayBuffer/)
})
it('uses content identity even with matching filenames and lengths', async () => {
  const { f, data } = await fixture(),
    other = peFixture()
  other[900] = 9
  expect(matches(f, data)).toBe(true)
  expect(matches(f, (await analyze(other)).data)).toBe(false)
})
it.each([
  'schema',
  'extra',
  'negative',
  'oversize',
  'digest',
  'reference',
  'duplicate',
  'type',
  'timestamp',
  'rule',
  'count',
  'prototype',
])('rejects invalid case %s', async (problem) => {
  const { c, e, f } = await fixture()
  switch (problem) {
    case 'schema':
      Object.assign(c, { schema: 'bas-case/2' })
      break
    case 'extra':
      Object.assign(c, { bytes: 'forbidden' })
      break
    case 'negative':
      e.offset = -1
      break
    case 'oversize':
      e.size = f.size
      break
    case 'digest':
      f.sha256 = 'bad'
      break
    case 'reference':
      e.sha256 = 'f'.repeat(64)
      break
    case 'duplicate':
      c.evidence.push(e)
      break
    case 'type':
      Object.assign(e, { tags: {} })
      break
    case 'timestamp':
      c.updated = 'yesterday'
      break
    case 'rule':
      e.rules = ['forged']
      break
    case 'count':
      c.files = Array(17).fill(f)
      break
    case 'prototype':
      Object.defineProperty(c, '__proto__', { value: {}, enumerable: true })
      break
  }
  expect(() => parseCase(JSON.stringify(c))).toThrow()
})
it('bounds imported depth, byte size and entry count before traversal', () => {
  for (const bad of [
    '{',
    '['.repeat(10) + ']'.repeat(10),
    ' '.repeat(limits.caseBytes + 1),
    '[' + '0,'.repeat(limits.entries) + '0]',
    'null',
  ])
    expect(() => parseCase(bad)).toThrow()
  const c = newCase()
  c.notes = 'escaped " [ } \\ [ [ [ [ [ [ [ [ ['
  expect(parseCase(serializeCase(c)).notes).toBe(c.notes)
})
it.each([
  [[], [], 0, 0],
  [[1], [1], 0, 0],
  [[1], [0], 1, 1],
  [[], [1, 2], 2, 1],
  [[1, 2, 3], [1], 2, 1],
  [[1, 2, 3, 4, 5], [0, 2, 4, 4, 2], 3, 3],
] as [number[], number[], number, number][])('counts offsets for %j vs %j', (a, b, changed, count) => {
  expect(differences(Uint8Array.from(a), Uint8Array.from(b))).toMatchObject({ changed, count })
})
it('bounds range retention without losing exact totals and enforces both file budgets', () => {
  const a = new Uint8Array(30000),
    b = a.map((_, i) => i % 2)
  const delta = differences(a, b)
  expect(delta.ranges).toHaveLength(limits.ranges)
  expect(delta.changed).toBe(15000)
  expect(delta.count).toBe(15000)
  expect(() => checkPair(limits.file, limits.file)).not.toThrow()
  expect(() => checkPair(limits.file + 1, 0)).toThrow()
})
it('compares string values, occurrence counts, network observations and type availability', async () => {
  const a = await analyze(Buffer.from('first.example.org\0repeat\0repeat')),
    b = await analyze(Buffer.from('other.example.org\0repeat'))
  const r = compare(a.file, a.data, { ...b, delta: differences(a.data.bytes, b.data.bytes) })
  expect(r.summary).toMatchObject({
    'Added strings': 1,
    'Removed strings': 1,
    'Added indicators': 1,
    'Removed indicators': 1,
  })
  expect(r.rows.find((x) => x.key.includes('repeat'))?.status).toBe('Modified')
  expect(r.rows.find((x) => x.group === 'ELF sections')?.status).toBe('Unavailable')
})
it.each(['PE', 'ELF'])('compares changed %s section records', async (format) => {
  const raw = format === 'PE' ? peFixture() : elfFixture()
  const a = await analyze(raw)
  if (format === 'PE') {
    raw[431] = 224
    raw[642] = 65
    raw[848] = 66
    raw[608] = 77
  } else {
    raw[328] = 5
    raw[670] = 2
  }
  const b = await analyze(raw)
  const r = compare(a.file, a.data, { ...b, delta: differences(a.data.bytes, b.data.bytes) })
  expect(r.rows.some((x) => x.group === format + ' sections' && x.status === 'Modified')).toBe(true)
  if (format === 'ELF') {
    expect(r.rows.find((x) => x.group === 'ELF symbols' && x.key === 'example_symbol')).toMatchObject({
      status: 'Modified',
      a: expect.stringContaining('Undefined'),
      b: expect.stringContaining('Section 2'),
    })
  }
  if (format === 'PE')
    for (const g of ['Imports', 'Exports', 'Libraries'])
      expect(r.rows.some((x) => x.group === g && x.status !== 'Unchanged')).toBe(true)
})
it.each([
  ['Base64 decode', 'YWJj', 'abc'],
  ['Base64 encode', 'abc', 'YWJj'],
  ['Base64 to hex', '/w==', 'FF'],
  ['Hex to Base64', 'FF', '/w=='],
  ['Hex encode', 'A', '41'],
  ['Hex decode', '41 42', 'AB'],
  ['URL encode', 'x y', 'x%20y'],
  ['URL decode', 'a%2Fb', 'a/b'],
  ['Binary', 'A', '01000001'],
  ['Decimal', 'A', '65'],
  ['ASCII', '41', 'A'],
  ['UTF-8', 'C3 A9', 'é'],
  ['UTF-16LE', '4100', 'A'],
  ['UTF-16BE', '0041', 'A'],
] as const)('transforms %s', (method, input, answer) => expect(transform(method, input)).toBe(answer))
it('preserves multibyte scalars across text transformations', () => {
  for (const m of ['Base64', 'URL', 'Hex'] as const)
    expect(
      transform(
        (m + ' decode') as 'Base64 decode',
        transform((m + ' encode') as 'Base64 encode', 'é 🧪'),
      ),
    ).toBe('é 🧪')
})
it.each([
  ['URL decode', '%zz'],
  ['Hex decode', 'F'],
  ['UTF-8', 'FF'],
  ['UTF-16BE', '00'],
  ['ASCII', '80'],
  ['Base64 decode', 'AB=='],
  ['Base64 decode', '!abc'],
  ['Binary', 'a'.repeat(30000)],
  ['Hex encode', 'x'.repeat(limits.decoder + 1)],
] as const)('rejects invalid or oversized %s', (m, x) => expect(() => transform(m, x)).toThrow())
it('projects only selected evidence and explicit note sections into all formats', async () => {
  const { c, e } = await fixture()
  e.note = 'hidden-comment'
  c.evidence.push({ ...e, id: crypto.randomUUID(), observed: 'hidden-observation' })
  c.notes = 'hidden-note'
  const args = {
    c,
    events: [],
    selected: [e.id],
    enabled: ['Selected evidence'] as const,
    generated: '2026-01-01',
    version: 'test',
    branded: false,
  }
  const r = buildReport(args)
  for (const fmt of ['JSON', 'Markdown', 'CSV', 'HTML'] as const) {
    const text = serialize(r, fmt)
    expect(text).toContain('ReadRecord')
    expect(text).not.toMatch(/hidden-|ArrayBuffer|"bytes"|same\.bin/)
  }
  expect(JSON.parse(serialize(r, 'JSON')).schema).toBe('bas-report/1')
  expect(serialize(buildReport({ ...args, enabled: sections }), 'JSON')).toContain('hidden-comment')
})
it('escapes report markup and neutralizes CSV and Markdown syntax', () => {
  const c = newCase()
  c.title = '</td><img src="https://example.test/"><script>1</script>![x](url)'
  const r = buildReport({
    c,
    events: [],
    selected: [],
    enabled: sections,
    generated: 'today',
    version: 'test',
    branded: true,
  })
  const html = serialize(r, 'HTML')
  expect(html).not.toMatch(/<script|<img|<iframe|<link /i)
  expect(html).toContain("default-src 'none'")
  expect(serialize(r, 'Markdown')).not.toMatch(/!\[x\]|<img/)
  for (const x of ['=1+1', '\t+1', ' -2', '@A', '\u200B=1'])
    expect(csvCell(x).startsWith('"\'')).toBe(true)
  expect(csvCell('a"b')).toBe('"a""b"')
  for (const x of [
    'password=synthetic',
    'Authorization: Bearer synthetic',
    'api_key: synthetic',
    'https://user:synthetic@example.test',
  ])
    expect(protect(x)).not.toContain('synthetic')
})
