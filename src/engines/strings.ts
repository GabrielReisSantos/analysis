import { checkSize, limits } from '../security/policy'
import { indicators, type Evidence, type Encoding } from './indicators'

const printable = (v: number) =>
  v >= 32 && (v < 127 || v >= 160) && v !== 0xfffe && v !== 0xffff && v !== 0xfeff
// Consume one scalar and reject overlong encodings, surrogates and incomplete sequences.
function utf8(a: Uint8Array, i: number) {
  if (i + 1 >= a.length || (a[i] >= 224 && i + 2 >= a.length) || (a[i] >= 240 && i + 3 >= a.length))
    return -1
  const c = a[i],
    b = a[i + 1],
    d = a[i + 2],
    e = a[i + 3]
  if (c < 194 || c > 244 || (b & 192) !== 128) return -1
  if (c < 224) return (c & 31) * 64 + (b & 63)
  if ((d & 192) !== 128) return -1
  if (c < 240) {
    const p = (c & 15) * 4096 + (b & 63) * 64 + (d & 63)
    return p >= 2048 && (p < 55296 || p > 57343) ? p : -1
  }
  if ((e & 192) !== 128) return -1
  const p = (c & 7) * 262144 + (b & 63) * 4096 + (d & 63) * 64 + (e & 63)
  return p >= 65536 && p <= 1114111 ? p : -1
}
export function extract(a: Uint8Array, min = 4, retainOccurrences = false) {
  checkSize(a.length)
  if (!Number.isInteger(min) || min < 1 || min > limits.minimum)
    throw new RangeError('Invalid minimum length')
  const rows: Evidence[] = [],
    ioc = indicators(retainOccurrences)
  let mayContainWide = false
  let budget = limits.totalCharacters,
    limited = false,
    clipped = false
  function run(encoding: Encoding, align = 0) {
    const wide = encoding.startsWith('UTF-16'),
      le = encoding === 'UTF-16LE'
    const word = (i: number) =>
      i < 0 || i + 1 >= a.length ? -1 : le ? a[i] + 256 * a[i + 1] : a[i] * 256 + a[i + 1]
    let start = 0,
      length = 0,
      text = '',
      nonAscii = false,
      plausible = 0
    function flush(end: number) {
      if (length >= min && (!wide || plausible >= length / 2 || word(start - 2) === 0xfeff)) {
        if (rows.length >= limits.strings || budget < text.length) {
          limited = true
          return
        }
        budget -= text.length
        const truncated = length > limits.characters
        clipped ||= truncated
        const row: Evidence = {
          encoding: !wide && !nonAscii ? 'ASCII' : encoding,
          offset: start,
          size: end - start,
          length,
          value: text,
          category: 'Plain text',
          truncated,
        }
        rows.push(row)
        ioc.scan(row)
      }
      length = 0
      text = ''
      nonAscii = false
      plausible = 0
    }
    let i = align
    while (i < a.length - (wide ? 1 : 0) && !limited) {
      let c = wide ? word(i) : a[i],
        step = wide ? 2 : 1
      if (!wide && (c === 0 || c >= 128)) mayContainWide = true
      if (wide && c >= 55296 && c <= 57343) {
        const low = word(i + 2)
        if (c <= 56319 && low >= 56320 && low <= 57343) {
          c = 65536 + 1024 * (c - 55296) + low - 56320
          step = 4
        } else c = -1
      } else if (!wide && c >= 128) {
        c = utf8(a, i)
        step = c < 0 ? 1 : c < 2048 ? 2 : c < 65536 ? 3 : 4
      }
      if (!printable(c)) {
        if (length) flush(i)
      } else {
        if (!length) start = i
        if (c > 127) nonAscii = true
        if (c <= 255 || c > 65535) plausible++
        if (length < limits.characters) text += String.fromCodePoint(c)
        length++
      }
      i += step
    }
    if (!limited && length) flush(i)
  }
  run('UTF-8')
  // A nonzero ASCII-only input cannot contain a BOM, a surrogate or a
  // UTF-16 word <= 255, so neither order could meet the existing heuristic.
  if (mayContainWide && !limited)
    for (const encoding of ['UTF-16LE', 'UTF-16BE'] as const)
      for (const align of [0, 1]) run(encoding, align)
  rows.sort((a, b) => a.offset - b.offset)
  return { rows, limited, clipped, ...ioc.results() }
}
