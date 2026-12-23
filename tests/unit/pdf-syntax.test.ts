import { describe, it, expect } from 'vitest'
import { deflateSync } from 'node:zlib'
import { FormatBudget } from '../../src/engines/formats/budget'
import { PdfLexer, entry, pdfText, pdfName } from '../../src/engines/formats/pdf/syntax'
import { decodePdfFilters } from '../../src/engines/formats/pdf/filters'
const bytes = (s: string) => new TextEncoder().encode(s)
const parse = (s: string) => new PdfLexer(bytes(s), new FormatBudget()).value()
describe('bounded PDF syntax, without document rendering', () => {
  it('distinguishes escaped names, literal data and typed references with actual byte spans', () => {
    const names: { offset: number; size: number }[] = []
    const source =
      '<< /Type /Catalog /Java#53cript (a\\n\\050b\\051) /Ref 10 0 R /Values [true false null -1 .25] >>'
    const value = new PdfLexer(bytes(source), new FormatBudget(), 0, bytes(source).length, (s) =>
      names.push(s),
    ).value()
    expect(pdfName(entry(value, 'Type'))).toBe('Catalog')
    expect(pdfText(entry(value, 'JavaScript'))).toBe('a\n(b)')
    expect(entry(value, 'Ref')).toMatchObject({ kind: 'ref', object: 10, generation: 0 })
    expect(value.size).toBe(bytes(source).length)
    expect(names.map((s) => source.slice(s.offset, s.offset + s.size))).toContain('/Java#53cript')
    expect(entry(value, 'Values')).toMatchObject({
      kind: 'array',
      values: [
        { kind: 'boolean', value: true },
        { kind: 'boolean', value: false },
        { kind: 'null' },
        { kind: 'number', value: -1 },
        { kind: 'number', value: 0.25 },
      ],
    })
  })
  it('handles string nesting, whitespace, octal, end-of-line normalization and odd hex nibbles', () => {
    expect(pdfText(parse('(a(b)c)'))).toBe('a(b)c')
    expect(pdfText(parse('(a%literal\r\nb\\\r\nc)'))).toBe('a%literal\nbc')
    const hex = parse('<61 62 6>')
    expect(hex.kind).toBe('string')
    if (hex.kind === 'string') expect([...hex.bytes]).toEqual([97, 98, 96])
    expect(pdfText(parse('<FEFF00410042>'))).toBe('AB')
    const proto = parse('<< /__proto__ (inert) >>')
    expect(pdfText(entry(proto, '__proto__'))).toBe('inert')
    expect(({} as Record<string, unknown>).inert).toBeUndefined()
  })
  it('rejects malformed, truncated and excessive structures instead of inventing boundaries', () => {
    for (const s of ['(unterminated', '<0g>', '<< /A 1', '[1 2', '/bad#zz', '<< 1 2 >>'])
      expect(() => parse(s)).toThrow()
    expect(() => parse('['.repeat(18) + '0' + ']'.repeat(18))).toThrow('nesting')
    expect(() => parse('(' + 'x'.repeat(65537) + ')')).toThrow('65536')
    expect(() => parse('/' + 'x'.repeat(257))).toThrow('256')
    expect(() => new PdfLexer(bytes('x'), new FormatBudget(), 2)).toThrow()
  })
})
describe('inert bounded PDF filters', () => {
  it.each([
    ['87cURD_*#TDfTZ)+T~>', 'Hello, world!'],
    ['@:E^~>', 'abc'],
  ])('matches independently generated ASCII85 data %s', async (encoded, plain) => {
    expect(
      new TextDecoder().decode(
        (await decodePdfFilters(bytes(encoded), [{ name: 'ASCII85Decode' }], new FormatBudget())).bytes,
      ),
    ).toBe(plain)
  })
  it('decodes zero shorthand, odd hex and RunLength literal/repeat groups', async () => {
    expect([
      ...(await decodePdfFilters(bytes('z~>'), [{ name: 'ASCII85Decode' }], new FormatBudget())).bytes,
    ]).toEqual([0, 0, 0, 0])
    expect([
      ...(await decodePdfFilters(bytes('61 62 6>'), [{ name: 'ASCIIHexDecode' }], new FormatBudget()))
        .bytes,
    ]).toEqual([97, 98, 96])
    expect(
      new TextDecoder().decode(
        (
          await decodePdfFilters(
            Uint8Array.from([2, 65, 66, 67, 254, 90, 128]),
            [{ name: 'RunLengthDecode' }],
            new FormatBudget(),
          )
        ).bytes,
      ),
    ).toBe('ABCZZZ')
  })
  it('decodes real zlib and ordered filter chains with exact transformation lengths', async () => {
    const text = '/* benign comment; never executed */',
      z = deflateSync(bytes(text)),
      encoded = bytes(z.toString('hex') + '>')
    const result = await decodePdfFilters(
      encoded,
      [{ name: 'ASCIIHexDecode' }, { name: 'FlateDecode' }],
      new FormatBudget(),
    )
    expect(new TextDecoder().decode(result.bytes)).toBe(text)
    expect(result.transformations).toEqual([
      { method: 'ASCIIHexDecode', inputBytes: encoded.length, outputBytes: z.length },
      { method: 'FlateDecode', inputBytes: z.length, outputBytes: bytes(text).length },
    ])
  })
  it('restores independently specified PNG Up rows and rejects unsupported predictor modes', async () => {
    const z = deflateSync(Uint8Array.from([2, 1, 2, 3, 2, 3, 3, 3]))
    expect([
      ...(
        await decodePdfFilters(
          z,
          [{ name: 'FlateDecode', predictor: 12, columns: 3 }],
          new FormatBudget(),
        )
      ).bytes,
    ]).toEqual([1, 2, 3, 4, 5, 6])
    await expect(
      decodePdfFilters(z, [{ name: 'FlateDecode', predictor: 2 }], new FormatBudget()),
    ).rejects.toThrow('Unsupported')
  })
  it('rejects malformed/filter/encryption inputs and enforces size, ratio, time and cancellation', async () => {
    for (const [text, name] of [
      ['!z~>', 'ASCII85Decode'],
      ['u~>', 'ASCII85Decode'],
      ['uuuuu~>', 'ASCII85Decode'],
      ['61', 'ASCIIHexDecode'],
      ['61>x', 'ASCIIHexDecode'],
    ])
      await expect(decodePdfFilters(bytes(text), [{ name }], new FormatBudget())).rejects.toThrow()
    await expect(
      decodePdfFilters(Uint8Array.from([254]), [{ name: 'RunLengthDecode' }], new FormatBudget()),
    ).rejects.toThrow('Truncated')
    await expect(
      decodePdfFilters(bytes('opaque'), [{ name: 'Crypt' }], new FormatBudget()),
    ).rejects.toThrow('Unsupported')
    await expect(
      decodePdfFilters(bytes('z~>'), [{ name: 'ASCII85Decode' }], new FormatBudget({ streamBytes: 3 })),
    ).rejects.toThrow('streamBytes')
    await expect(
      decodePdfFilters(
        deflateSync(bytes('x'.repeat(100000))),
        [{ name: 'FlateDecode' }],
        new FormatBudget({ expansionRatio: 2 }),
      ),
    ).rejects.toThrow('expansionRatio')
    const c = new AbortController()
    c.abort()
    await expect(
      decodePdfFilters(
        bytes('z~>'),
        [{ name: 'ASCII85Decode' }],
        new FormatBudget({}, undefined, c.signal),
      ),
    ).rejects.toThrow('cancelled')
  })
})
