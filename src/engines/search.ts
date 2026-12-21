import { checkSize, limits } from '../security/policy'
export function pattern(query: string, mode: 'Hex' | 'Text') {
  if (!query || query.length > limits.query) throw new RangeError('Enter a search term.')
  if (mode === 'Text') return new TextEncoder().encode(query)
  const s = query.replace(/\s/g, '')
  if (!/^(?:[a-f\d]{2})+$/i.test(s)) throw new RangeError('Use pairs of hexadecimal digits.')
  return Uint8Array.from(s.match(/../g)!, (x) => parseInt(x, 16))
}
// KMP keeps repetitive inputs linear. Wrap once and include overlapping matches.
export function search(bytes: Uint8Array, needle: Uint8Array, from: number, back: boolean) {
  checkSize(bytes.length)
  if (!needle.length || needle.length > limits.query * 4) throw new RangeError('Invalid search length')
  const prefix = new Uint16Array(needle.length)
  for (let i = 1, j = 0; i < needle.length; i++) {
    while (j && needle[i] !== needle[j]) j = prefix[j - 1]
    if (needle[i] === needle[j]) j++
    prefix[i] = j
  }
  let wrap = -1,
    before = -1
  for (let i = 0, j = 0; i < bytes.length; i++) {
    while (j && bytes[i] !== needle[j]) j = prefix[j - 1]
    if (bytes[i] === needle[j]) j++
    if (j === needle.length) {
      const offset = i - j + 1
      if (!back && offset >= from) return offset
      if (back && offset <= from) before = offset
      if (back || wrap < 0) wrap = offset
      j = prefix[j - 1]
    }
  }
  return before >= 0 ? before : wrap
}
