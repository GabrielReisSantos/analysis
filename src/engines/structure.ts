import { Reader, hex, type Span } from './binary'
import { shannon } from './metrics'
import { limits } from '../security/policy'
import { parsePE } from './pe'
import { parseELF } from './elf'

export interface Field extends Span {
  label: string
  value: string
  explanation: string
  target?: Span
  symbol?:
    | { kind: 'Import'; library: string; slotRva?: number }
    | { kind: 'Export'; rva: number; forwarded: boolean }
    | {
        kind: 'ELF'
        section: number
        address: string
        length: string
        dynamic: boolean
        binding: number
        visibility: number
      }
}
export interface Section extends Field {
  raw?: Span
  permissions: string
  entropy?: number
  flags: Span
  details: Field[]
}
export interface Diagnostic {
  code: 'invalid' | 'unsupported' | 'limit'
  message: string
  source?: Span
}
export interface Structure {
  fields: Field[]
  sections: Section[]
  programs: Field[]
  directories: Field[]
  symbols: Field[]
  warnings: Diagnostic[]
  timestamp?: number
  certificate?: 'absent' | 'declared' | 'invalid'
}

class UnsafeOffset extends RangeError {
  constructor(readonly source: Span) {
    super()
  }
}

export function structure(bytes: Uint8Array, format: string): Structure {
  const parser = new Parser(bytes)
  try {
    if (format === 'Windows PE') parsePE(parser)
    else if (format === 'ELF') parseELF(parser)
    else if (bytes.length)
      parser.output.fields.push({
        label: 'Leading bytes',
        value: format,
        offset: 0,
        size: Math.min(bytes.length, 16),
        explanation: 'Initial bytes used for signature identification.',
      })
  } catch (err) {
    if (!(err instanceof RangeError)) throw err
    parser.warn(
      'invalid',
      'Incomplete structure. A field was truncated or exceeded the safe offset range.',
      err instanceof UnsafeOffset ? err.source : undefined,
    )
  }
  return parser.output
}

// One independent budget and byte order per parse. No offsets are converted from
// 64 bits to JS numbers until their exact representation has been checked.
export class Parser extends Reader {
  readonly output: Structure = {
    fields: [],
    sections: [],
    programs: [],
    directories: [],
    symbols: [],
    warnings: [],
  }
  le = true
  private remaining: number = limits.file
  private visits = 0
  warn(code: Diagnostic['code'], message: string, source?: Span) {
    const list = this.output.warnings
    if (list.length === limits.diagnostics - 1) {
      list.push({ code: 'limit', message: 'Additional parser diagnostics omitted.' })
    } else if (list.length < limits.diagnostics)
      list.push({
        code,
        message,
        source:
          source && this.has(source.offset, source.size) && source.size
            ? { offset: source.offset, size: source.size }
            : undefined,
      })
  }
  visit(source: Span) {
    if (++this.visits <= limits.symbols) return true
    if (this.visits === limits.symbols + 1)
      this.warn('limit', 'Symbol traversal budget reached.', source)
    return false
  }
  uint(p: number, size: 1 | 2 | 4 | 8) {
    if (!this.has(p, size)) throw new RangeError()
    return size === 8 ? this.view.getBigUint64(p, this.le) : BigInt(this.read(p, size, this.le))
  }
  number(p: number, size: 1 | 2 | 4 | 8) {
    if (size !== 8) return this.read(p, size, this.le)
    const n = this.uint(p, size)
    if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new UnsafeOffset({ offset: p, size })
    return Number(n)
  }
  field(
    label: string,
    offset: number,
    size: 1 | 2 | 4 | 8,
    explanation: string,
    display: 'hex' | 'decimal' | ((v: bigint) => string) = 'decimal',
    list = this.output.fields,
  ) {
    const n = this.uint(offset, size)
    const value =
      typeof display === 'function'
        ? display(n)
        : display === 'hex'
          ? '0x' + n.toString(16).toUpperCase()
          : String(n)
    const f: Field = { offset, size, label, value, explanation }
    list.push(f)
    return f
  }
  table(start: number, stride: number, count: number, minimum: number, source: Span) {
    if (!count) return 0
    if (!start || stride < minimum || !this.has(start, count * stride)) {
      this.warn('invalid', 'Invalid or truncated header table at 0x' + hex(start), source)
      return 0
    }
    if (count > limits.headers)
      this.warn('limit', 'Header table limited to ' + limits.headers + ' entries.', source)
    return Math.min(count, limits.headers)
  }
  // End is the exclusive end of the validated containing table or section.
  name(offset: number, end: number, source: Span, cap: number = limits.symbolName) {
    if (offset < end && this.has(offset, end - offset)) {
      const slice = this.bytes.subarray(offset, Math.min(end, offset + cap + 1))
      const size = slice.indexOf(0)
      if (size >= 0) return { value: new TextDecoder().decode(slice.subarray(0, size)), offset, size }
      if (slice.length > cap) {
        this.warn('limit', 'Name exceeds the display budget.', source)
        return
      }
    }
    this.warn('invalid', 'Invalid or unterminated name.', source)
  }
  section(s: Section, raw?: Span) {
    this.output.sections.push(s)
    if (!raw?.size) return
    if (!this.has(raw.offset, raw.size)) {
      this.warn('invalid', 'Invalid section data range at header 0x' + hex(s.offset), s)
      return
    }
    s.raw = raw
    if (raw.size > this.remaining) {
      this.warn('limit', 'Section entropy budget reached.', s)
      return
    }
    this.remaining -= raw.size
    const hist = new Uint32Array(256)
    for (let i = raw.offset; i < raw.offset + raw.size; i++) hist[this.bytes[i]]++
    s.entropy = shannon(hist, raw.size)
  }
}
