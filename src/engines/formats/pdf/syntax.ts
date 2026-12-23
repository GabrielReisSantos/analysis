import type { Span } from '../../binary'
import { FormatBudget } from '../budget'

export type PdfValue = Span &
  (
    | { kind: 'name'; value: string }
    | { kind: 'string'; bytes: Uint8Array; transformed: boolean }
    | { kind: 'number'; value: number }
    | { kind: 'boolean'; value: boolean }
    | { kind: 'null' }
    | { kind: 'ref'; object: number; generation: number }
    | { kind: 'array'; values: PdfValue[] }
    | { kind: 'dict'; entries: { key: PdfValue & { kind: 'name' }; value: PdfValue }[] }
  )
export type PdfToken = PdfValue | (Span & { kind: 'word' | 'punctuation' | 'eof'; value: string })
export class PdfSyntaxError extends Error {
  constructor(
    message: string,
    readonly offset: number,
    readonly limited = false,
  ) {
    super(message)
  }
}
export const whitespace = (c: number) => [0, 9, 10, 12, 13, 32].includes(c)
const delimiter = (c: number) => whitespace(c) || [40, 41, 60, 62, 91, 93, 123, 125, 47, 37].includes(c)
const hexDigit = (c: number) =>
  c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1
const integer = (v: PdfToken, max: number) =>
  v.kind === 'number' && Number.isSafeInteger(v.value) && v.value >= 0 && v.value <= max

/** Byte-oriented, bounded syntax only. Strings never enter an execution or document renderer. */
export class PdfLexer {
  private cursor: number
  private queue: PdfToken[] = []
  private ticks = 0
  constructor(
    readonly bytes: Uint8Array,
    readonly budget: FormatBudget,
    start = 0,
    readonly end = bytes.length,
    private names?: (span: Span) => void,
  ) {
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 0 ||
      start > end ||
      end > bytes.length
    )
      throw new RangeError('Invalid PDF window')
    this.cursor = start
  }
  get position() {
    return this.queue[0]?.offset ?? this.cursor
  }
  jump(offset: number) {
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > this.end)
      throw new RangeError('Invalid PDF position')
    this.cursor = offset
    this.queue = []
  }
  private tick() {
    if ((++this.ticks & 1023) === 0) this.budget.check()
  }
  private skip() {
    while (this.cursor < this.end) {
      this.tick()
      if (whitespace(this.bytes[this.cursor])) {
        this.cursor++
        continue
      }
      if (this.bytes[this.cursor] !== 37) break
      while (this.cursor < this.end && ![10, 13].includes(this.bytes[this.cursor])) {
        this.cursor++
        this.tick()
      }
    }
  }
  peek(n = 0): PdfToken {
    if (n < 0 || n > 2) throw new RangeError('Invalid lookahead')
    while (this.queue.length <= n) this.queue.push(this.lex())
    return this.queue[n]
  }
  take(): PdfToken {
    return this.queue.length ? this.queue.shift()! : this.lex()
  }
  private lex(): PdfToken {
    this.skip()
    const start = this.cursor
    if (start >= this.end) return { kind: 'eof', value: '', offset: this.end, size: 0 }
    this.budget.charge('tokens')
    const c = this.bytes[this.cursor++]
    const span = () => ({ offset: start, size: this.cursor - start })
    if (c === 47) {
      let value = ''
      while (this.cursor < this.end && !delimiter(this.bytes[this.cursor])) {
        this.tick()
        let b = this.bytes[this.cursor++]
        if (b === 35) {
          const a = hexDigit(this.bytes[this.cursor]),
            d = hexDigit(this.bytes[this.cursor + 1])
          if (a < 0 || d < 0 || this.cursor + 1 >= this.end)
            throw new PdfSyntaxError('Invalid PDF name escape', start)
          b = a * 16 + d
          this.cursor += 2
        }
        if (value.length >= 256) throw new PdfSyntaxError('PDF name exceeds 256 bytes', start, true)
        value += String.fromCharCode(b)
      }
      this.budget.charge('textCharacters', value.length)
      this.names?.(span())
      return { kind: 'name', value, ...span() }
    }
    if (c === 40) {
      const values: number[] = []
      let depth = 1,
        transformed = false
      const append = (b: number) => {
        if (values.length >= 65536)
          throw new PdfSyntaxError('PDF literal exceeds 65536 decoded bytes', start, true)
        values.push(b)
      }
      while (this.cursor < this.end) {
        this.tick()
        let b = this.bytes[this.cursor++]
        if (b === 92) {
          transformed = true
          if (this.cursor >= this.end) break
          b = this.bytes[this.cursor++]
          const escapes: Record<number, number> = { 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 }
          if (b === 10) continue
          if (b === 13) {
            if (this.bytes[this.cursor] === 10) this.cursor++
            continue
          }
          if (b >= 48 && b <= 55) {
            let value = b - 48
            for (
              let n = 0;
              n < 2 &&
              this.cursor < this.end &&
              this.bytes[this.cursor] >= 48 &&
              this.bytes[this.cursor] <= 55;
              n++
            )
              value = value * 8 + this.bytes[this.cursor++] - 48
            append(value & 255)
          } else append(escapes[b] ?? b)
          continue
        }
        if (b === 40) {
          if (++depth > 16) throw new PdfSyntaxError('PDF string nesting exceeds 16', start, true)
        }
        if (b === 41 && --depth === 0) {
          this.budget.charge('textCharacters', values.length)
          return { kind: 'string', bytes: Uint8Array.from(values), transformed, ...span() }
        }
        if (b === 13) {
          if (this.bytes[this.cursor] === 10) this.cursor++
          b = 10
          transformed = true
        }
        append(b)
      }
      throw new PdfSyntaxError('Unterminated PDF string', start)
    }
    if (c === 60 && this.bytes[this.cursor] !== 60) {
      const values: number[] = []
      let high = -1
      while (this.cursor < this.end) {
        this.tick()
        const b = this.bytes[this.cursor++]
        if (b === 62) {
          if (high >= 0) {
            if (values.length >= 65536)
              throw new PdfSyntaxError('PDF hexadecimal string exceeds 65536 bytes', start, true)
            values.push(high * 16)
          }
          this.budget.charge('textCharacters', values.length)
          return { kind: 'string', bytes: Uint8Array.from(values), transformed: true, ...span() }
        }
        if (whitespace(b)) continue
        const n = hexDigit(b)
        if (n < 0) throw new PdfSyntaxError('Invalid PDF hexadecimal string', start)
        if (high < 0) high = n
        else {
          values.push(high * 16 + n)
          high = -1
        }
        if (values.length > 65536)
          throw new PdfSyntaxError('PDF hexadecimal string exceeds 65536 bytes', start, true)
      }
      throw new PdfSyntaxError('Unterminated PDF hexadecimal string', start)
    }
    if ((c === 60 && this.bytes[this.cursor] === 60) || (c === 62 && this.bytes[this.cursor] === 62)) {
      this.cursor++
      return { kind: 'punctuation', value: c === 60 ? '<<' : '>>', ...span() }
    }
    if ([91, 93].includes(c)) return { kind: 'punctuation', value: String.fromCharCode(c), ...span() }
    if (delimiter(c)) throw new PdfSyntaxError('Unexpected PDF delimiter', start)
    while (this.cursor < this.end && !delimiter(this.bytes[this.cursor])) {
      this.tick()
      this.cursor++
      if (this.cursor - start > 256)
        throw new PdfSyntaxError('PDF keyword exceeds 256 bytes', start, true)
    }
    let value = ''
    for (let i = start; i < this.cursor; i++) value += String.fromCharCode(this.bytes[i])
    if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) {
      const number = Number(value)
      if (!Number.isFinite(number)) throw new PdfSyntaxError('Invalid PDF number', start)
      return { kind: 'number', value: number, ...span() }
    }
    if (value === 'true' || value === 'false')
      return { kind: 'boolean', value: value === 'true', ...span() }
    if (value === 'null') return { kind: 'null', ...span() }
    return { kind: 'word', value, ...span() }
  }
  value(depth = 0): PdfValue {
    if (depth > 16) throw new PdfSyntaxError('PDF object nesting exceeds 16', this.position, true)
    const token = this.take()
    if (token.kind === 'number' && integer(token, 2147483647) && integer(this.peek(), 65535)) {
      const r = this.peek(1)
      if (r.kind === 'word' && r.value === 'R') {
        const gen = this.take()
        this.take()
        return {
          kind: 'ref',
          object: token.value,
          generation: (gen as PdfValue & { kind: 'number' }).value,
          offset: token.offset,
          size: r.offset + r.size - token.offset,
        }
      }
    }
    if (token.kind === 'punctuation' && token.value === '[') {
      const values: PdfValue[] = []
      while (true) {
        const t = this.peek()
        if (t.kind === 'punctuation' && t.value === ']') {
          this.take()
          return { kind: 'array', values, offset: token.offset, size: t.offset + t.size - token.offset }
        }
        if (t.kind === 'eof') throw new PdfSyntaxError('Unterminated PDF array', token.offset)
        values.push(this.value(depth + 1))
      }
    }
    if (token.kind === 'punctuation' && token.value === '<<') {
      const entries: (PdfValue & { kind: 'dict' })['entries'] = []
      while (true) {
        const key = this.take()
        if (key.kind === 'punctuation' && key.value === '>>')
          return {
            kind: 'dict',
            entries,
            offset: token.offset,
            size: key.offset + key.size - token.offset,
          }
        if (key.kind !== 'name')
          throw new PdfSyntaxError('PDF dictionary key is not a name', key.offset)
        entries.push({ key, value: this.value(depth + 1) })
      }
    }
    if (['name', 'string', 'number', 'boolean', 'null', 'ref'].includes(token.kind))
      return token as PdfValue
    throw new PdfSyntaxError('Unsupported or missing PDF value', token.offset)
  }
}
export function entry(value: PdfValue | undefined, key: string): PdfValue | undefined {
  return value?.kind === 'dict' ? value.entries.findLast((e) => e.key.value === key)?.value : undefined
}
export const pdfName = (value: PdfValue | undefined) =>
  value?.kind === 'name' ? value.value : undefined
export const pdfNumber = (value: PdfValue | undefined) =>
  value?.kind === 'number' ? value.value : undefined
export const referenceKey = (value: PdfValue & { kind: 'ref' }) => value.object + ' ' + value.generation
export function pdfText(value: PdfValue | undefined) {
  if (value?.kind !== 'string') return undefined
  const bytes = value.bytes
  try {
    if (bytes[0] === 254 && bytes[1] === 255)
      return new TextDecoder('utf-16be', { fatal: true }).decode(bytes.subarray(2))
    if (bytes[0] === 255 && bytes[1] === 254)
      return new TextDecoder('utf-16le', { fatal: true }).decode(bytes.subarray(2))
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return Array.from(bytes, (b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '\ufffd')).join('')
  }
}
