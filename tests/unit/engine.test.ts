import { describe, it, expect } from 'vitest'
import { Reader, inspect, parseOffset } from '../../src/engines/binary'
import { identify } from '../../src/engines/identification'
import { entropy, hashes } from '../../src/engines/metrics'
import { defang } from '../../src/engines/indicators'
import { extract } from '../../src/engines/strings'
import { pattern, search } from '../../src/engines/search'
import { checkSize, limits } from '../../src/security/policy'

const text = (s: string) => new TextEncoder().encode(s)
const bin = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0))
describe('byte boundaries', () => {
  it('rejects invalid offsets and overlong widths', () => {
    const r = new Reader(new Uint8Array([0x12, 0x34]))
    expect(r.read(0, 2, false)).toBe(0x1234)
    for (const n of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER, 1])
      expect(() => r.read(n, 2)).toThrow()
    expect(inspect(r.bytes, 1)).toHaveLength(2)
    expect(inspect(r.bytes, 2)).toHaveLength(0)
    expect(parseOffset('0x10', 17)).toBe(16)
    expect(parseOffset('16', 16)).toBeNull()
    expect(parseOffset('1e2', 500)).toBeNull()
    expect(() => checkSize(limits.file + 1)).toThrow()
  })
  it('handles empty and single bytes', () => {
    for (const data of [new Uint8Array(), new Uint8Array([255])]) {
      expect(entropy(data, 256).global).toBe(0)
      expect(extract(data).rows).toHaveLength(0)
      expect(identify(data, 'a.exe').format).toBe('Unknown binary')
    }
  })
  it('computes raw digests of abc and an empty stream', async () => {
    expect(await hashes(text('abc'))).toEqual({
      'SHA-256': 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      'SHA-384':
        'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7',
      'SHA-512':
        'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
    })
    expect((await hashes(text('')))['SHA-256']).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    )
  })
  it('counts exact distributions including partial blocks', () => {
    const a = Uint8Array.from({ length: 257 }, (_, i) => i)
    const d = entropy(a, 256)
    expect([...d.blocks]).toEqual([8, 0])
    expect([d.min, d.max]).toEqual([0, 8])
    expect(entropy(bin('abab'), 512).global).toBe(1)
    expect(() => entropy(a, 0)).toThrow()
  })
  it('wraps overlapping exact text and binary matches', () => {
    const a = text('abababa')
    expect(search(a, pattern('61 62 61', 'Hex'), 1, false)).toBe(2)
    expect(search(a, pattern('aba', 'Text'), -1, true)).toBe(4)
    expect(search(a, text('zzz'), 0, false)).toBe(-1)
    expect(() => pattern('aa b', 'Hex')).toThrow()
  })
})
describe('identification', () => {
  it.each([
    ['%PDF-1.7', 'PDF'],
    ['PK\x03\x04' + '\0'.repeat(26), 'ZIP'],
    ['\x1f\x8b\x08' + '\0'.repeat(7), 'GZIP'],
    ['\x89PNG\r\n\x1a\n\0\0\0\rIHDR' + '\0'.repeat(17), 'PNG'],
    ['\xff\xd8\xff\xe0', 'JPEG'],
    ['GIF89a' + '\0'.repeat(7), 'GIF'],
    ['RIFF\x04\0\0\0WAVE', 'WAV'],
    ['Rar!\x1a\x07\x01\0', 'RAR'],
    ['7z\xbc\xaf\x27\x1c', '7z'],
    ['{"ok":true}', 'JSON'],
    ['Hello', 'Plain text'],
    ['\xfe\xed\xfa\xcf' + '\0'.repeat(28), 'Mach-O'],
  ])('recognizes %s', (s, format) => expect(identify(bin(s), 'unknown').format).toBe(format))
  it('distinguishes PE and ELF metadata from reported extensions', () => {
    const a = new Uint8Array(256)
    a.set(text('MZ'))
    a[60] = 64
    a.set(bin('PE\0\0\x64\x86'), 64)
    expect(identify(a, 'f.txt')).toMatchObject({ format: 'Windows PE', arch: 'x86-64', mismatch: true })
    const b = new Uint8Array(64)
    b.set(bin('\x7fELF\x02\x02\x01'))
    b[19] = 183
    expect(identify(b, 'f')).toMatchObject({ format: 'ELF', arch: 'ARM64 / 64 bit', endian: 'Big' })
  })
  it('rejects bogus PE offsets and truncated ELF', () => {
    const a = new Uint8Array(70)
    a.set(text('MZ'))
    a.fill(255, 60, 64)
    for (const v of [a, text('MZ'), bin('\x7fELF')]) expect(identify(v, 'x').warning).toBeTruthy()
  })
})
describe('strings and indicators', () => {
  it('separates invalid sequences and preserves UTF-8 byte positions', () => {
    const r = extract(new Uint8Array([...bin('test\xc0\xaf'), ...text('café 😀 example.org')]))
    expect(r.rows).toContainEqual(
      expect.objectContaining({ value: 'test', encoding: 'ASCII', offset: 0, size: 4 }),
    )
    expect(r.indicators[0]).toMatchObject({
      category: 'Domain',
      encoding: 'UTF-8',
      offset: 17,
      size: 11,
    })
    expect(extract(bin('\xed\xa0\x80\xff'), 1).rows.some((r) => r.encoding === 'UTF-8')).toBe(false)
  })
  it.each(['UTF-16LE', 'UTF-16BE'])('preserves odd-aligned %s ranges', (encoding) => {
    const le = encoding === 'UTF-16LE'
    const a = Uint8Array.from([
      0,
      ...Array.from('test.com').flatMap((c) => (le ? [c.charCodeAt(0), 0] : [0, c.charCodeAt(0)])),
    ])
    expect(extract(a).indicators).toContainEqual(
      expect.objectContaining({ encoding, value: 'test.com', offset: 1, size: 16 }),
    )
  })
  it('counts candidates without network access', () => {
    const r = extract(
      text(
        'https://example.test/a a@b.test 192.0.2.4 192.0.2.4 2001:db8::1 /etc/test C:\\Lab\\test HKCU\\Test ' +
          'a'.repeat(64) +
          ' example.test 999.1.1.1',
      ),
    )
    expect(r.indicators.map((i) => i.category)).toEqual([
      'URL',
      'Email',
      'IPv4',
      'IPv6',
      'Linux path',
      'Windows path',
      'Registry',
      'Hash',
      'Domain',
    ])
    expect(r.indicators[2].count).toBe(2)
    expect(defang('https://example.test')).toBe('hxxps[:]//example[.]test')
  })
  it('enforces caps on runs and retained characters', () => {
    const r = extract(text('test\0'.repeat(limits.strings + 1)))
    expect(r.limited).toBe(true)
    expect(r.rows).toHaveLength(limits.strings)
    const long = extract(text('z'.repeat(4096)))
    expect(long.rows[0].size).toBe(4096)
    expect(long.rows[0].value).toHaveLength(limits.characters)
    expect(long.clipped).toBe(true)
    expect(() => extract(text('a'), 0)).toThrow()
  })
})
it('preserves query parameters and UTF-16 indicator byte spans', () => {
  const url = 'https://example.test/receipt?item=17&lang=en'
  const row = extract(text('Link=' + url)).indicators[0]
  expect(row).toMatchObject({ offset: 5, size: url.length, value: url })
  const s = 'Bücher: 192.0.2.42'
  const wide = Uint8Array.from(Array.from(s).flatMap((c) => [c.charCodeAt(0), 0]))
  expect(extract(wide).indicators).toContainEqual(
    expect.objectContaining({ encoding: 'UTF-16LE', offset: 16, size: 20 }),
  )
})
