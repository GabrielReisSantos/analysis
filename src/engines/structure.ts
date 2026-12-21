import { Reader, hex, type Span } from './binary'
import { shannon } from './metrics'
import { limits } from '../security/policy'

export interface Field extends Span {
  label: string
  value: string
}
export interface Section extends Field {
  raw?: Span
  permissions: string
  entropy?: number
}
export interface Structure {
  fields: Field[]
  sections: Section[]
  programs: Field[]
  warnings: string[]
}

export function structure(bytes: Uint8Array, format: string): Structure {
  const r = new Reader(bytes)
  const result: Structure = { fields: [], sections: [], programs: [], warnings: [] }
  const { fields, sections, programs, warnings } = result
  let le = true,
    budget: number = limits.file
  function number(p: number, size: 1 | 2 | 4 | 8) {
    if (size !== 8) return r.read(p, size, le)
    if (!r.has(p, 8)) throw new RangeError()
    const value = r.view.getBigUint64(p, le)
    if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError()
    return Number(value)
  }
  function field(
    label: string,
    offset: number,
    size: 1 | 2 | 4 | 8,
    display: 'hex' | 'time' | 'decimal' = 'decimal',
  ) {
    if (!r.has(offset, size)) throw new RangeError()
    const n = size === 8 ? r.view.getBigUint64(offset, le) : number(offset, size)
    const value =
      display === 'hex'
        ? '0x' + n.toString(16).toUpperCase()
        : display === 'time'
          ? new Date(Number(n) * 1000).toISOString()
          : n.toString()
    fields.push({ label, offset, size, value })
  }
  function string(p: number, n: number) {
    if (!r.has(p, n)) return ''
    const slice = bytes.subarray(p, p + Math.min(n, limits.sectionName))
    const zero = slice.indexOf(0)
    return new TextDecoder().decode(zero < 0 ? slice : slice.subarray(0, zero))
  }
  function table(start: number, stride: number, count: number, minimum: number) {
    if (!count) return 0
    if (!start || stride < minimum || !r.has(start, count * stride)) {
      warnings.push('Invalid or truncated header table at 0x' + hex(start))
      return 0
    }
    if (count > limits.headers) warnings.push('Header table limited to ' + limits.headers + ' entries.')
    return Math.min(count, limits.headers)
  }
  function section(s: Section, raw: Span) {
    sections.push(s)
    if (!raw.size) return
    if (!r.has(raw.offset, raw.size)) {
      warnings.push('Invalid section data range at header 0x' + hex(s.offset))
      return
    }
    s.raw = raw
    if (raw.size > budget) {
      if (!warnings.includes('Section entropy budget reached.'))
        warnings.push('Section entropy budget reached.')
      return
    }
    budget -= raw.size
    const hist = new Uint32Array(256)
    for (let i = raw.offset; i < raw.offset + raw.size; i++) hist[bytes[i]]++
    s.entropy = shannon(hist, raw.size)
  }
  function pe() {
    const p = number(60, 4)
    if (p < 64 || !r.matches(p, 80, 69, 0, 0) || !r.has(p, 24)) throw new RangeError()
    field('DOS magic', 0, 2, 'hex')
    field('PE offset', 60, 4, 'hex')
    field('PE signature', p, 4, 'hex')
    field('Machine', p + 4, 2, 'hex')
    field('Sections', p + 6, 2)
    field('COFF timestamp (UTC)', p + 8, 4, 'time')
    field('Optional header size', p + 20, 2)
    field('Characteristics', p + 22, 2, 'hex')
    const o = p + 24,
      length = number(p + 20, 2)
    if (!r.has(o, length) || length < 2) throw new RangeError()
    const magic = number(o, 2),
      plus = magic === 523
    if (magic !== 267 && !plus) {
      warnings.push('Unsupported optional header.')
      return
    }
    const required = plus ? 112 : 96
    if (length < required) throw new RangeError()
    field(plus ? 'PE32+' : 'PE32', o, 2, 'hex')
    field('Entry point RVA', o + 16, 4, 'hex')
    field('Image base', o + (plus ? 24 : 28), plus ? 8 : 4, 'hex')
    field('Section alignment', o + 32, 4)
    field('File alignment', o + 36, 4)
    field('Image size', o + 56, 4)
    field('Subsystem', o + 68, 2)
    const dirs = number(o + required - 4, 4)
    const names = [
      'Exports',
      'Imports',
      'Resources',
      'Exceptions',
      'Certificates',
      'Relocations',
      'Debug',
      'Architecture',
      'Global pointer',
      'TLS',
      'Load configuration',
      'Bound imports',
      'IAT',
      'Delay imports',
      'CLR',
      'Reserved',
    ]
    if (dirs > 16 || dirs * 8 > length - required)
      warnings.push('Data directories incomplete or unsupported.')
    for (let i = 0; i < Math.min(dirs, 16, Math.floor((length - required) / 8)); i++) {
      const offset = o + required + 8 * i,
        addr = number(offset, 4),
        len = number(offset + 4, 4)
      if (!len && !addr) continue
      fields.push({
        label: names[i],
        offset,
        size: 8,
        value: (i === 4 ? 'File offset ' : 'RVA ') + '0x' + hex(addr) + ' · ' + len + ' B',
      })
      if (i === 4)
        warnings.push(
          r.has(addr, len)
            ? 'Certificate directory declared. Trust has not been verified.'
            : 'Certificate directory outside file.',
        )
    }
    const start = o + length,
      count = table(start, 40, number(p + 6, 2), 40)
    for (let i = 0; i < count; i++) {
      const at = start + i * 40,
        flags = number(at + 36, 4)
      const permissions =
        (flags & 0x40000000 ? 'R' : '-') +
        (flags & 0x80000000 ? 'W' : '-') +
        (flags & 0x20000000 ? 'X' : '-')
      section(
        {
          label: string(at, 8) || '#' + i,
          offset: at,
          size: 40,
          permissions,
          value: 'RVA 0x' + hex(number(at + 12, 4)) + ' · virtual ' + number(at + 8, 4) + ' B',
        },
        { offset: number(at + 20, 4), size: number(at + 16, 4) },
      )
    }
  }
  function elf() {
    const cls = bytes[4],
      wide = cls === 2,
      width = wide ? 8 : 4
    le = bytes[5] === 1
    if (
      !r.matches(0, 127, 69, 76, 70) ||
      ![1, 2].includes(cls) ||
      ![1, 2].includes(bytes[5]) ||
      !r.has(0, wide ? 64 : 52)
    )
      throw new RangeError()
    field('ELF class', 4, 1)
    field('Data encoding', 5, 1)
    field('File type', 16, 2)
    field('Machine', 18, 2)
    field('Entry point', 24, width, 'hex')
    field('Program header offset', 24 + width, width, 'hex')
    field('Section header offset', 24 + 2 * width, width, 'hex')
    const counts = wide ? 54 : 42
    field('Program headers', counts + 2, 2)
    field('Section headers', counts + 6, 2)
    const ph = number(24 + width, width),
      ps = number(counts, 2),
      pn = table(ph, ps, number(counts + 2, 2), wide ? 56 : 32)
    for (let i = 0; i < pn; i++) {
      const at = ph + i * ps
      const offset = number(at + (wide ? 8 : 4), width),
        size = number(at + (wide ? 32 : 16), width)
      if (size && !r.has(offset, size)) warnings.push('Invalid program segment ' + i)
      programs.push({
        label: 'Segment ' + i,
        offset: at,
        size: ps,
        value: 'Type ' + number(at, 4) + ' · file offset 0x' + hex(offset) + ' · ' + size + ' B',
      })
    }
    const sh = number(24 + 2 * width, width),
      ss = number(counts + 4, 2),
      sn = table(sh, ss, number(counts + 6, 2), wide ? 64 : 40)
    const index = number(counts + 8, 2)
    if (sh && !number(counts + 6, 2)) warnings.push('Extended section counts unsupported.')
    const range = (at: number) => ({
      offset: number(at + 8 + width * 2, width),
      size: number(at + 8 + width * 3, width),
    })
    let names: Span | undefined
    if (index && index < sn && number(sh + ss * index + 4, 4) === 3) {
      const x = range(sh + ss * index)
      if (r.has(x.offset, x.size)) names = x
    }
    if (index && !names) warnings.push('Section name table unavailable.')
    for (let i = 0; i < sn; i++) {
      const at = sh + i * ss,
        name = number(at, 4),
        type = number(at + 4, 4),
        flags = number(at + 8 + (wide && !le ? 4 : 0), 4)
      const label = names && name < names.size ? string(names.offset + name, names.size - name) : ''
      const raw = range(at)
      section(
        {
          label: label || '#' + i,
          offset: at,
          size: ss,
          value: 'Type ' + type + ' · ' + raw.size + ' B',
          permissions: (flags & 2 ? 'A' : '-') + (flags & 1 ? 'W' : '-') + (flags & 4 ? 'X' : '-'),
        },
        type === 8 || type === 0 ? { offset: 0, size: 0 } : raw,
      )
    }
  }
  try {
    if (format === 'Windows PE') pe()
    else if (format === 'ELF') elf()
    else if (bytes.length)
      fields.push({
        label: 'Leading bytes',
        value: format,
        offset: 0,
        size: Math.min(bytes.length, 16),
      })
  } catch (err) {
    if (!(err instanceof RangeError)) throw err
    warnings.push('Incomplete structure. A field was truncated or exceeded the safe offset range.')
  }
  return result
}
