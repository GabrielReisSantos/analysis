import { Reader, type Span } from '../binary'
import type { Structure } from '../structure'
import { limits } from '../../security/policy'

export type Bits = 32 | 64
export type CodeSection = Span & { name: string; va: bigint }
export type Image = {
  bits: Bits
  format: 'PE32' | 'PE32+' | 'ELF32' | 'ELF64'
  base?: bigint
  entry?: bigint
  sections: CodeSection[]
  mapped: CodeSection[]
  excluded: number
}
export type Space = 'VA' | 'RVA' | 'File'
export const address = (n: bigint | number) => '0x' + n.toString(16).toUpperCase()
export const vaAt = (section: CodeSection, offset: number) =>
  section.va + BigInt(offset - section.offset)
export function resolve(image: Image, space: Space, value: bigint, includeData = false) {
  if (value < 0n || (space === 'RVA' && image.base === undefined)) return
  const target = space === 'RVA' ? value + image.base! : value
  for (const section of includeData ? image.mapped : image.sections) {
    const delta = target - (space === 'File' ? BigInt(section.offset) : section.va)
    if (delta >= 0n && delta < BigInt(section.size))
      return { section, offset: section.offset + Number(delta) }
  }
}
export function parseAddress(text: string) {
  const value = text.trim()
  if (/^(?:0x)?[0-9a-f]{1,16}$/i.test(value)) return BigInt('0x' + value.replace(/^0x/i, ''))
}

type Region = { start: bigint; end: bigint }
const range = (start: bigint, size: bigint) => ({ start, end: start + size })
const overlaps = (a: Region, b: Region) =>
  a.start < a.end && b.start < b.end && a.start < b.end && b.start < a.end

// Reuse the structural parser's validated raw spans. Read numeric metadata
// directly from the original header bytes, never from formatted UI labels.
export function codeMap(bytes: Uint8Array, structure: Structure): Image | string {
  const invalid = 'Incomplete or inconsistent image headers. No disassembly available.'
  const unsupported = 'Requires a little-endian x86 or x64 PE or ELF executable image.'
  try {
    const r = new Reader(bytes)
    const pe = r.matches(0, 77, 90)
    const elf = r.matches(0, 127, 69, 76, 70)
    if (!pe && !elf) return unsupported
    const header = pe ? r.read(60, 4) : 0
    const opt = header + 24
    if (pe && (header < 64 || !r.matches(header, 80, 69, 0, 0))) return invalid
    if (elf && (bytes[5] !== 1 || bytes[6] !== 1 || ![2, 3].includes(r.read(16, 2)))) return unsupported
    const kind = pe ? r.read(opt, 2) : bytes[4]
    const wide = kind === (pe ? 523 : 2)
    if (!wide && kind !== (pe ? 267 : 1)) return invalid
    const bits = wide ? 64 : 32
    const machine = r.read(pe ? header + 4 : 18, 2)
    if (machine !== (pe ? (wide ? 34404 : 332) : wide ? 62 : 3)) return unsupported
    const pointer = (at: number) => (wide ? r.view.getBigUint64(at, true) : BigInt(r.read(at, 4)))
    const base = pe ? pointer(opt + (wide ? 24 : 28)) : undefined
    const entry = pe ? BigInt(r.read(opt + 16, 4)) : pointer(24)
    const tableAddress = pe ? BigInt(opt + r.read(header + 20, 2)) : pointer(wide ? 40 : 32)
    if (tableAddress > BigInt(bytes.length)) return invalid
    const table = Number(tableAddress)
    const count = r.read(pe ? header + 6 : wide ? 60 : 48, 2)
    const stride = pe ? 40 : r.read(wide ? 58 : 46, 2)
    const headerEnd = pe ? r.read(opt + 60, 4) : wide ? 64 : 52
    if (
      !count ||
      count > limits.headers ||
      count !== structure.sections.length ||
      stride < (pe ? 40 : wide ? 64 : 40) ||
      !r.has(table, stride * count) ||
      (!pe && table < headerEnd) ||
      !r.has(0, headerEnd) ||
      (pe && (table - opt < (wide ? 112 : 96) || headerEnd < table + stride * count))
    )
      return invalid
    const ceiling = 1n << BigInt(bits)
    if (pe && base! + entry >= ceiling) return invalid
    const candidates = structure.sections.map((s, i) => {
      const at = table + i * stride
      if (s.offset !== at) throw new RangeError()
      const va = pe ? base! + BigInt(r.read(at + 12, 4)) : pointer(at + (wide ? 16 : 12))
      const disk = pe ? BigInt(r.read(at + 16, 4)) : pointer(at + (wide ? 32 : 20))
      const size = pe ? BigInt(r.read(at + 8, 4)) || disk : disk
      const start = pe ? BigInt(r.read(at + 20, 4)) : pointer(at + (wide ? 24 : 16))
      const type = pe ? 1 : r.read(at + 4, 4)
      const flags = pe ? BigInt(r.read(at + 36, 4)) : pointer(at + 8)
      const executable = pe
        ? !!(flags & 0x20000000n)
        : type === 1 && (flags & 6n) === 6n && !(flags & 0x800n)
      const mem = range(va, !pe && !(flags & 2n) ? 0n : size)
      const file = range(start, type === 8 || !type ? 0n : disk)
      return { s, executable, mem, file }
    })
    const sections: CodeSection[] = [],
      mapped: CodeSection[] = []
    let excluded = 0
    for (const c of candidates) {
      if (c.mem.start === c.mem.end) continue
      const { s, mem, file } = c
      if (
        !s.raw ||
        file.start !== BigInt(s.raw.offset) ||
        file.end - file.start !== BigInt(s.raw.size) ||
        !r.has(s.raw.offset, s.raw.size) ||
        mem.end > ceiling ||
        file.start < BigInt(headerEnd) ||
        (pe && (mem.start < base! + BigInt(headerEnd) || mem.end - base! > 0x100000000n)) ||
        overlaps(file, range(BigInt(table), BigInt(stride * count))) ||
        candidates.some(
          (other) => other !== c && (overlaps(mem, other.mem) || overlaps(file, other.file)),
        )
      ) {
        if (c.executable) excluded++
        continue
      }
      const record = {
        name: s.label,
        va: mem.start,
        offset: s.raw.offset,
        size: Number(
          file.end - file.start < mem.end - mem.start ? file.end - file.start : mem.end - mem.start,
        ),
      }
      mapped.push(record)
      if (c.executable) sections.push(record)
    }
    return {
      mapped,
      bits,
      format: pe ? (wide ? 'PE32+' : 'PE32') : wide ? 'ELF64' : 'ELF32',
      base,
      entry: entry ? (base ?? 0n) + entry : undefined,
      sections,
      excluded,
    }
  } catch (error) {
    if (error instanceof RangeError) return invalid
    throw error
  }
}
