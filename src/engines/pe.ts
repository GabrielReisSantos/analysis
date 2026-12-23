import { hex, type Span } from './binary'
import type { Field, Parser } from './structure'
import { limits } from '../security/policy'

const directories = [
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
const machines: Record<number, string> = { 332: 'x86', 34404: 'x86-64', 43620: 'ARM64', 452: 'ARM' }
const subsystems: Record<number, string> = {
  1: 'Native',
  2: 'Windows GUI',
  3: 'Windows console',
  7: 'POSIX console',
  9: 'Windows CE',
  10: 'EFI application',
  11: 'EFI boot driver',
  12: 'EFI runtime driver',
  14: 'Xbox',
  16: 'Boot application',
}
type Mapping = { rva: number; offset: number; size: number; extent: number }
type Directory = Span & { rva: number; length: number }

// A virtual tail is not backed by file bytes. Never guess which of two
// overlapping address mappings a loader would choose.
function resolver(maps: Mapping[]) {
  return (rva: number, size: number) => {
    if (!rva || rva + size > 0x100000000) return
    let result: { offset: number; end: number } | undefined
    for (const m of maps) {
      const delta = rva - m.rva
      if (delta >= m.extent || delta + size <= 0) continue
      if (result || delta < 0 || delta + size > m.size) return
      result = { offset: m.offset + delta, end: m.offset + m.size }
    }
    if (result)
      for (const m of maps)
        if (m.rva > rva) result.end = Math.min(result.end, result.offset + m.rva - rva)
    return result
  }
}
type Resolve = ReturnType<typeof resolver>
export function parsePE(p: Parser) {
  const base = p.number(60, 4)
  if (!p.matches(0, 77, 90) || base < 64 || !p.matches(base, 80, 69, 0, 0) || !p.has(base, 24))
    throw new RangeError()
  p.field('DOS magic', 0, 2, 'MZ identifies the DOS-compatible image header.', 'hex')
  p.field('DOS last page', 2, 2, 'Bytes used in the final 512-byte DOS page. Zero denotes a full page.')
  p.field('DOS pages', 4, 2, 'Page count for the legacy DOS image.')
  p.field('DOS relocations', 6, 2, 'Number of entries in the legacy relocation table.')
  p.field('DOS header paragraphs', 8, 2, 'Size of the legacy header in 16-byte units.')
  p.field('DOS minimum allocation', 10, 2, 'Minimum extra 16-byte paragraphs requested by the stub.')
  p.field('DOS maximum allocation', 12, 2, 'Maximum extra 16-byte paragraphs requested by the stub.')
  p.field('DOS initial SS', 14, 2, 'Relative stack segment of the legacy stub.', 'hex')
  p.field('DOS initial SP', 16, 2, 'Stack pointer of the legacy stub.', 'hex')
  p.field('DOS checksum', 18, 2, 'Legacy header checksum. This field is not verified.', 'hex')
  p.field('DOS initial IP', 20, 2, 'Legacy instruction pointer.', 'hex')
  p.field('DOS initial CS', 22, 2, 'Relative code segment of the legacy stub.', 'hex')
  p.field('DOS relocation offset', 24, 2, 'Raw offset of legacy relocation entries.', 'hex')
  p.field('DOS overlay', 26, 2, 'Overlay number for the legacy DOS image.')
  p.field('DOS OEM identifier', 36, 2, 'Vendor identifier in the DOS header.')
  p.field('DOS OEM information', 38, 2, 'Vendor-specific header information.', 'hex')
  p.field('PE offset', 60, 4, 'Raw file offset of the PE signature.', 'hex')
  p.field('PE signature', base, 4, 'PE followed by two zero bytes.', 'hex')
  p.field(
    'Machine',
    base + 4,
    2,
    'CPU instruction set declared by the COFF header.',
    (v) => machines[Number(v)] ?? 'Unknown machine ' + v,
  )
  const sectionCount = p.field('Sections', base + 6, 2, 'Number of following section descriptors.')
  p.output.timestamp = p.number(base + 8, 4)
  p.field(
    'COFF timestamp (UTC)',
    base + 8,
    4,
    'Seconds since 1970. Reproducible builds may store a non-time value.',
    (v) =>
      v === 0n || v === 0xffffffffn
        ? 'No meaningful timestamp'
        : new Date(Number(v) * 1000).toISOString(),
  )
  p.field('COFF symbol table', base + 12, 4, 'Raw file offset of the legacy symbol table.', 'hex')
  p.field('COFF symbols', base + 16, 4, 'Declared legacy symbol count.')
  const optionalSize = p.field('Optional header size', base + 20, 2, 'Bytes before the section table.')
  p.field('Characteristics', base + 22, 2, 'COFF flags describing image characteristics.', 'hex')
  const o = base + 24,
    length = p.number(base + 20, 2)
  if (!p.has(o, length) || length < 2) {
    p.warn('invalid', 'Missing or truncated optional header.', optionalSize)
    return
  }
  const magic = p.number(o, 2),
    plus = magic === 523
  if (magic !== 267 && !plus) {
    p.warn('unsupported', 'Unsupported optional header.', { offset: o, size: 2 })
    return
  }
  const fixed = plus ? 112 : 96
  if (length < fixed) {
    p.warn('invalid', 'Optional header is shorter than its fixed fields.', optionalSize)
    return
  }
  p.field(plus ? 'PE32+' : 'PE32', o, 2, 'Determines optional-header layout and pointer width.', 'hex')
  p.field('Linker major version', o + 2, 1, 'Major version reported by the linker.')
  p.field('Linker minor version', o + 3, 1, 'Minor version reported by the linker.')
  p.field('Code size', o + 4, 4, 'Total declared size of code sections.')
  p.field('Initialized data', o + 8, 4, 'Declared size of initialized data sections.')
  p.field('Uninitialized data', o + 12, 4, 'Declared size of zero-initialized data.')
  const entry = p.field(
    'Entry point RVA',
    o + 16,
    4,
    'Relative to the preferred image base. Zero means no entry point.',
    'hex',
  )
  p.field('Code base RVA', o + 20, 4, 'Code start relative to the image base.', 'hex')
  if (!plus) p.field('Data base RVA', o + 24, 4, 'Data start relative to the image base.', 'hex')
  p.field(
    'Image base',
    o + (plus ? 24 : 28),
    plus ? 8 : 4,
    'Preferred virtual address of the mapped image.',
    'hex',
  )
  p.field('Section alignment', o + 32, 4, 'Alignment of sections in virtual memory, in bytes.')
  p.field('File alignment', o + 36, 4, 'Alignment of section data on disk, in bytes.')
  for (const [i, label] of ['OS', 'Image', 'Subsystem'].entries()) {
    p.field(label + ' major version', o + 40 + i * 4, 2, 'Major version declared in the image.')
    p.field(label + ' minor version', o + 42 + i * 4, 2, 'Minor version declared in the image.')
  }
  p.field('Win32 version', o + 52, 4, 'Reserved version field, normally zero.')
  p.field('Image size', o + 56, 4, 'Total mapped image size, including headers.')
  const headers = p.number(o + 60, 4)
  const head = p.field('Headers size', o + 60, 4, 'File bytes reserved for headers and padding.')
  p.field('Image checksum', o + 64, 4, 'Declared PE checksum. This value is not verified.', 'hex')
  p.field(
    'Subsystem',
    o + 68,
    2,
    'Environment expected by the image.',
    (n) => subsystems[Number(n)] ?? 'Other (' + n + ')',
  )
  p.field('DLL characteristics', o + 70, 2, 'Loader options requested by the image.', 'hex')
  const width = plus ? 8 : 4
  for (const [i, label] of ['Stack reserve', 'Stack commit', 'Heap reserve', 'Heap commit'].entries()) {
    p.field(label, o + 72 + i * width, width, 'Requested memory in bytes. No allocation is made.')
  }
  p.field('Loader flags', o + fixed - 8, 4, 'Reserved loader field, normally zero.', 'hex')
  const directoryCount = p.field(
    'Directory count',
    o + fixed - 4,
    4,
    'Number of declared address and length pairs.',
  )
  const maps: Mapping[] = []
  if (headers && p.has(0, headers)) maps.push({ rva: 0, offset: 0, size: headers, extent: headers })
  else if (headers) p.warn('invalid', 'Declared headers exceed file length.', head)
  const start = o + length,
    total = p.number(base + 6, 2),
    count = p.table(start, 40, total, 40, sectionCount)
  for (let i = 0; i < count; i++) {
    const at = start + i * 40,
      flags = p.number(at + 36, 4),
      name = p.bytes.subarray(at, at + 8)
    const label =
      new TextDecoder().decode(name.subarray(0, name.includes(0) ? name.indexOf(0) : 8)) || '#' + i
    const rva = p.number(at + 12, 4),
      virtual = p.number(at + 8, 4),
      size = p.number(at + 16, 4),
      offset = p.number(at + 20, 4)
    const permissions =
      (flags & 0x40000000 ? 'R' : '-') +
      (flags & 0x80000000 ? 'W' : '-') +
      (flags & 0x20000000 ? 'X' : '-')
    const details: Field[] = [
      {
        label: 'Section name',
        value: label,
        offset: at,
        size: 8,
        explanation: 'Eight-byte COFF section name.',
      },
    ]
    p.field('Virtual size', at + 8, 4, 'Size after mapping into memory.', 'decimal', details)
    p.field('Section RVA', at + 12, 4, 'Relative start of the section in memory.', 'hex', details)
    p.field(
      'Raw size',
      at + 16,
      4,
      'Bytes on disk, including file alignment padding.',
      'decimal',
      details,
    )
    p.field('Raw offset', at + 20, 4, 'First section byte in the original file.', 'hex', details)
    const flagField = p.field(
      'Characteristics',
      at + 36,
      4,
      'Read, write and execute permissions requested for the section.',
      () => permissions,
      details,
    )
    const valid = p.has(offset, size) && rva + Math.max(size, virtual) <= 0x100000000
    if (!valid && size && p.has(offset, size))
      p.warn('invalid', 'Section RVA wraps the address space.', details[2])
    maps.push({ rva, offset, size: valid ? size : 0, extent: Math.max(size, virtual) })
    p.section(
      {
        label,
        offset: at,
        size: 40,
        permissions,
        details,
        flags: { offset: flagField.offset, size: 4 },
        value: 'RVA 0x' + hex(rva) + ' · virtual ' + virtual + ' B · raw ' + size + ' B',
        explanation: 'Section header describing memory and file layout.',
      },
      { offset, size },
    )
  }
  const resolve = resolver(count === total ? maps : [])
  const ep = p.number(o + 16, 4),
    target = resolve(ep, 1)
  if (target) entry.target = { offset: target.offset, size: 1 }
  else if (ep && count === total)
    p.warn('invalid', 'Entry point RVA has no unique file mapping.', entry)
  const dirs = p.number(o + fixed - 4, 4)
  if (dirs > 16 || dirs * 8 > length - fixed)
    p.warn('unsupported', 'Data directories incomplete or unsupported.', directoryCount)
  if (dirs <= 4 || length >= fixed + 40) p.output.certificate = 'absent'
  for (let i = 0; i < Math.min(dirs, 16, Math.floor((length - fixed) / 8)); i++) {
    const offset = o + fixed + 8 * i,
      rva = p.number(offset, 4),
      size = p.number(offset + 4, 4)
    const d: Directory = { offset, size: 8, rva, length: size }
    const item: Field = {
      offset,
      size: 8,
      label: directories[i],
      value:
        !rva && !size
          ? 'Absent'
          : (i === 4 ? 'File offset ' : 'RVA ') + '0x' + hex(rva) + ' · ' + size + ' B',
      explanation:
        i === 4
          ? 'The certificate table uses a raw file offset. Its presence does not verify signature trust.'
          : 'Directory address relative to the image base, followed by its byte count.',
    }
    p.output.directories.push(item)
    if (!rva && !size) continue
    if (i === 4) {
      const valid = rva > 0 && size >= 8 && rva % 8 === 0 && p.has(rva, size)
      p.output.certificate = valid ? 'declared' : 'invalid'
      if (valid) item.target = { offset: rva, size }
      else p.warn('invalid', 'Invalid certificate table range.', d)
      continue
    }
    if (count !== total) continue
    const loc = resolve(rva, size || 1)
    if (!loc || (!size && i !== 8)) {
      p.warn('invalid', directories[i] + ' directory has no valid contiguous file mapping.', d)
      continue
    }
    if (size) item.target = { offset: loc.offset, size }
    if (i === 0) readExports(p, d, loc.offset, resolve)
    if (i === 1) readImports(p, d, loc.offset, resolve, plus)
    if (i === 9) readTls(p, d, loc.offset, resolve, plus, p.uint(o + (plus ? 24 : 28), plus ? 8 : 4))
    if (i === 13) p.warn('unsupported', 'Delay-load imports are not traversed.', d)
  }
}
function readImports(p: Parser, d: Directory, start: number, resolve: Resolve, plus: boolean) {
  const width = plus ? 8 : 4,
    mask = plus ? 1n << 63n : 1n << 31n
  for (let i = 0; i < limits.headers && 20 * (i + 1) <= d.length; i++) {
    const offset = start + i * 20,
      source = { offset, size: 20 }
    if (p.bytes.subarray(offset, offset + 20).every((v) => v === 0)) return
    const loc = resolve(p.number(offset + 12, 4), 1)
    const name = loc && p.name(loc.offset, loc.end, source)
    if (!name?.size) {
      p.warn('invalid', 'Missing import library name.', source)
      continue
    }
    const library = name.value
    p.output.symbols.push({
      ...name,
      label: 'Library',
      explanation: 'DLL name referenced by an import descriptor.',
      target: source,
    })
    const thunk = p.number(offset, 4) || p.number(offset + 16, 4)
    if (!thunk) {
      p.warn('invalid', 'Missing import lookup table.', source)
      continue
    }
    for (let j = 0; ; j++) {
      if (!p.visit(source)) return
      const item = resolve(thunk + j * width, width)
      if (!item) {
        p.warn('invalid', 'Invalid or unterminated import table.', source)
        break
      }
      const value = p.uint(item.offset, width)
      if (!value) break
      const slot = { offset: item.offset, size: width }
      const iat = p.number(offset + 16, 4)
      const slotRva = iat && resolve(iat + j * width, width) ? iat + j * width : undefined
      if (value & mask) {
        if (value & ~(mask | 65535n)) {
          p.warn('invalid', 'Reserved bits in ordinal import.', slot)
          continue
        }
        p.output.symbols.push({
          ...slot,
          label: 'Import · ' + library,
          symbol: { kind: 'Import', library, slotRva },
          value: 'Ordinal ' + (value & 65535n),
          explanation: 'Ordinal reference in the import lookup table.',
        })
      } else {
        const addr = value <= 0x7fffffffn && resolve(Number(value), 3)
        const fn = addr && p.name(addr.offset + 2, addr.end, slot)
        if (!fn || !fn.size) {
          p.warn('invalid', 'Unresolved import name.', slot)
          continue
        }
        p.output.symbols.push({
          ...fn,
          label: 'Import · ' + library,
          symbol: { kind: 'Import', library, slotRva },
          explanation:
            'Imported name following the two-byte lookup hint. The reference links to its thunk.',
          target: slot,
        })
      }
    }
  }
  p.warn(
    d.length >= 20 * limits.headers ? 'limit' : 'invalid',
    'Import descriptors did not terminate within the allowed range.',
    d,
  )
}
function readExports(p: Parser, d: Directory, at: number, resolve: Resolve) {
  if (d.length < 40) {
    p.warn('invalid', 'Truncated export directory.', d)
    return
  }
  const base = p.number(at + 16, 4),
    count = p.number(at + 20, 4),
    named = p.number(at + 24, 4)
  const addresses = resolve(p.number(at + 28, 4), count * 4)
  const pointers = resolve(p.number(at + 32, 4), named * 4),
    ordinals = resolve(p.number(at + 36, 4), named * 2)
  if ((count && !addresses) || (named && (!pointers || !ordinals || !count))) {
    p.warn('invalid', 'Invalid export array range.', d)
    return
  }
  if (!addresses || !count) return
  const seen = new Set<number>()
  function emit(index: number, entry: number, name?: { offset: number; size: number; value: string }) {
    const rva = p.number(entry, 4)
    if (!rva) return
    const ref = { offset: entry, size: 4 }
    let value = name?.value ?? 'Ordinal ' + (base + index)
    if (rva >= d.rva && rva < d.rva + d.length) {
      const forward = p.name(at + rva - d.rva, at + d.length, ref)
      if (forward) value += ' → ' + forward.value
    }
    p.output.symbols.push({
      label: 'Export #' + (base + index) + ' · RVA 0x' + hex(rva),
      symbol: { kind: 'Export', rva, forwarded: rva >= d.rva && rva < d.rva + d.length },
      offset: name?.offset ?? entry,
      size: name?.size ?? 4,
      value,
      explanation:
        'Exported function or data. An arrow marks a forwarded reference. No library is loaded.',
      target: name ? ref : undefined,
    })
  }
  if (pointers && ordinals)
    for (let i = 0; i < named; i++) {
      if (!p.visit(d)) return
      const index = p.number(ordinals.offset + i * 2, 2),
        loc = resolve(p.number(pointers.offset + i * 4, 4), 1)
      if (index >= count || !loc) {
        p.warn('invalid', 'Invalid export name or ordinal index.', d)
        continue
      }
      const name = p.name(loc.offset, loc.end, d)
      if (name?.size) {
        seen.add(index)
        emit(index, addresses.offset + index * 4, name)
      }
    }
  for (let i = 0; i < count; i++) {
    if (!p.visit(d)) return
    if (!seen.has(i)) emit(i, addresses.offset + i * 4)
  }
}

function readTls(
  p: Parser,
  d: Directory,
  at: number,
  resolve: Resolve,
  plus: boolean,
  imageBase: bigint,
) {
  const width = plus ? 8 : 4,
    minimum = width * 4 + 8
  if (d.length < minimum) {
    p.warn('invalid', 'Truncated TLS directory.', d)
    return
  }
  const fields: Field[] = []
  for (const [i, label] of [
    'TLS template start VA',
    'TLS template end VA',
    'TLS index VA',
    'TLS callbacks VA',
  ].entries())
    p.field(
      label,
      at + i * width,
      width,
      'Preferred virtual address declared by the TLS directory; not an RVA or evidence of execution.',
      'hex',
      fields,
    )
  p.field(
    'TLS zero fill',
    at + 4 * width,
    4,
    'Declared zero-initialized template bytes; no allocation is made.',
    'decimal',
    fields,
  )
  p.field(
    'TLS characteristics',
    at + 4 * width + 4,
    4,
    'Declared TLS alignment and reserved bits.',
    'hex',
    fields,
  )
  p.output.directories.push(...fields)
  const locate = (va: bigint, size: number) => {
    const rva = va - imageBase
    return rva >= 0n && rva <= 0xffffffffn ? resolve(Number(rva), size) : undefined
  }
  const start = p.uint(at, width),
    end = p.uint(at + width, width),
    index = p.uint(at + 2 * width, width),
    callbacks = p.uint(at + 3 * width, width)
  if ((start === 0n) !== (end === 0n) || end < start || (start && end - start > BigInt(p.bytes.length)))
    p.warn('invalid', 'Unsafe TLS template interval.', fields[0])
  else if (start && end > start) {
    const target = locate(start, Number(end - start))
    if (target) fields[0].target = { offset: target.offset, size: Number(end - start) }
    else p.warn('invalid', 'TLS template has no unique file mapping.', fields[0])
  }
  if (index) {
    const target = locate(index, 4)
    if (target) fields[2].target = { offset: target.offset, size: 4 }
    else p.warn('invalid', 'TLS index has no unique file mapping.', fields[2])
  }
  if (!callbacks) return
  for (let i = 0; i < 128; i++) {
    if (!p.visit(fields[3])) return
    const slot = locate(callbacks + BigInt(i * width), width)
    if (!slot) {
      p.warn('invalid', 'Unmapped or unterminated TLS callback array.', fields[3])
      return
    }
    const value = p.uint(slot.offset, width)
    if (!value) {
      const whole = locate(callbacks, (i + 1) * width)
      if (whole) fields[3].target = { offset: whole.offset, size: (i + 1) * width }
      else p.warn('unsupported', 'TLS callback array crosses a contiguous mapping boundary.', fields[3])
      return
    }
    const field = p.field(
      'TLS callback ' + i,
      slot.offset,
      width,
      'Declared callback address. It is not executed and does not establish malicious intent.',
      'hex',
      p.output.directories,
    )
    const target = locate(value, 1)
    if (target) field.target = { offset: target.offset, size: 1 }
    else p.warn('invalid', 'TLS callback has no unique file mapping.', field)
  }
  p.warn('limit', 'TLS callback inspection limited to 128 entries.', fields[3])
}
