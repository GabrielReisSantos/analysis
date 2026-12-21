import { checkSize } from '../security/policy'

export type Span = { offset: number; size: number }
export const hex = (n: number, width = 8) => n.toString(16).toUpperCase().padStart(width, '0')
export const bytesHex = (a: Uint8Array) => Array.from(a, (n) => hex(n, 2)).join(' ')
export const ascii = (n: number) => (n >= 32 && n <= 126 ? String.fromCharCode(n) : '.')
export function human(n: number) {
  if (n < 1024) return n + ' B'
  return n < 1048576 ? (n / 1024).toFixed(2) + ' KiB' : (n / 1048576).toFixed(2) + ' MiB'
}
export class Reader {
  readonly view: DataView
  constructor(readonly bytes: Uint8Array) {
    checkSize(bytes.length)
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  }
  has(p: number, n: number) {
    return (
      Number.isSafeInteger(p) &&
      Number.isSafeInteger(n) &&
      p >= 0 &&
      n >= 0 &&
      n <= this.bytes.length - p
    )
  }
  read(p: number, n: 1 | 2 | 4, le = true) {
    if (!this.has(p, n)) throw new RangeError('Invalid binary range')
    if (n === 1) return this.view.getUint8(p)
    return n === 2 ? this.view.getUint16(p, le) : this.view.getUint32(p, le)
  }
  matches(p: number, ...bytes: number[]) {
    return this.has(p, bytes.length) && bytes.every((v, i) => this.bytes[p + i] === v)
  }
}
export function parseOffset(s: string, length: number) {
  const n = Number(s.trim())
  return /^(?:0x[\da-f]+|\d+)$/i.test(s.trim()) && Number.isSafeInteger(n) && n >= 0 && n < length
    ? n
    : null
}
export function inspect(bytes: Uint8Array, offset: number) {
  const r = new Reader(bytes)
  const fields: [string, number, (le: boolean) => number | bigint][] = [
    ['Uint8', 1, () => r.read(offset, 1)],
    ['Int8', 1, () => r.view.getInt8(offset)],
    ['Uint16', 2, (le) => r.read(offset, 2, le)],
    ['Int16', 2, (le) => r.view.getInt16(offset, le)],
    ['Uint32', 4, (le) => r.read(offset, 4, le)],
    ['Int32', 4, (le) => r.view.getInt32(offset, le)],
    ['Uint64', 8, (le) => r.view.getBigUint64(offset, le)],
    ['Int64', 8, (le) => r.view.getBigInt64(offset, le)],
    ['Float32', 4, (le) => r.view.getFloat32(offset, le)],
    ['Float64', 8, (le) => r.view.getFloat64(offset, le)],
  ]
  return fields
    .filter(([, size]) => r.has(offset, size))
    .map(([label, , get]) => [label, String(get(true)), String(get(false))])
}
