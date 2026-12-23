import { hex, type Span } from './binary'
import type { Field, Parser } from './structure'
import { limits } from '../security/policy'

const types = ['None', 'Relocatable', 'Executable', 'Shared object / PIE', 'Core']
const machines: Record<number, string> = {
  3: 'x86',
  62: 'x86-64',
  40: 'ARM',
  183: 'ARM64',
  243: 'RISC-V',
  8: 'MIPS',
}
const symbolTypes = ['Unspecified', 'Object', 'Function', 'Section', 'File', 'Common', 'TLS']
const binding = ['Local', 'Global', 'Weak']
const segmentTypes = [
  'Null',
  'Load',
  'Dynamic',
  'Interpreter',
  'Note',
  'Reserved',
  'Program headers',
  'TLS',
]
const osABI: Record<number, string> = {
  0: 'System V',
  3: 'GNU/Linux',
  6: 'Solaris',
  9: 'FreeBSD',
  12: 'OpenBSD',
}
const extendedSegments: Record<number, string> = {
  0x6474e550: 'GNU exception frame',
  0x6474e551: 'GNU stack',
  0x6474e552: 'GNU RELRO',
  0x6474e553: 'GNU properties',
}
const sectionTypes: Record<number, string> = {
  0: 'Null',
  1: 'Program data',
  2: 'Symbols',
  3: 'Strings',
  4: 'RELA',
  5: 'Hash',
  6: 'Dynamic',
  7: 'Note',
  8: 'No file data',
  9: 'REL',
  11: 'Dynamic symbols',
}
export function parseELF(p: Parser) {
  const cls = p.bytes[4],
    wide = cls === 2,
    width = wide ? 8 : 4
  p.le = p.bytes[5] === 1
  if (
    !p.matches(0, 127, 69, 76, 70) ||
    ![1, 2].includes(cls) ||
    ![1, 2].includes(p.bytes[5]) ||
    !p.has(0, wide ? 64 : 52)
  )
    throw new RangeError()
  const n = (offset: number, size: 1 | 2 | 4 | 8 = width) => p.number(offset, size)
  const addr = (offset: number) => '0x' + p.uint(offset, width).toString(16).toUpperCase()
  p.field('ELF magic', 0, 4, 'The byte sequence 7F 45 4C 46 identifies an ELF file.', () => 'ELF')
  p.field('ELF class', 4, 1, 'Determines address width and header layouts.', () =>
    wide ? 'ELF64' : 'ELF32',
  )
  p.field('Data encoding', 5, 1, 'Byte order used by all multibyte fields.', () =>
    p.le ? 'Little-endian' : 'Big-endian',
  )
  p.field(
    'OS ABI',
    7,
    1,
    'Declared operating-system ABI; not a verified execution environment.',
    (v) => osABI[Number(v)] ?? 'Other ABI ' + v,
  )
  p.field('ABI version', 8, 1, 'Version of the declared ABI.')
  p.field(
    'File type',
    16,
    2,
    'Declared object role. Shared objects may also be position-independent executables.',
    (x) => types[Number(x)] ?? 'Other ' + x,
  )
  p.field('Machine', 18, 2, 'Target instruction set.', (x) => machines[Number(x)] ?? 'Other ' + x)
  const entry = p.field(
    'Entry point',
    24,
    width,
    'Virtual address where control would begin. This tool never runs the file.',
    'hex',
  )
  const phField = p.field(
    'Program header offset',
    24 + width,
    width,
    'File offset of the segment table.',
    'hex',
  )
  const shField = p.field(
    'Section header offset',
    24 + 2 * width,
    width,
    'File offset of the section table.',
    'hex',
  )
  const counts = wide ? 54 : 42
  p.field('Header size', counts - 2, 2, 'Bytes in the ELF header.')
  p.field('Program header size', counts, 2, 'Stride between program headers.')
  p.field('Program headers', counts + 2, 2, 'Segment descriptors for a loader.')
  p.field('Section header size', counts + 4, 2, 'Stride between section headers.')
  p.field('Section headers', counts + 6, 2, 'Number of section records.')
  const namesField = p.field(
    'Name table index',
    counts + 8,
    2,
    'Index of the string table that contains section names.',
  )
  const ph = n(24 + width),
    ps = n(counts, 2),
    pc = n(counts + 2, 2)
  if (pc === 65535) p.warn('unsupported', 'Extended program counts unsupported.', phField)
  const pn = pc === 65535 ? 0 : p.table(ph, ps, pc, wide ? 56 : 32, phField)
  const entryVA = p.uint(24, width)
  let mappedEntry: number | undefined
  let ambiguousEntry = false
  for (let i = 0; i < pn; i++) {
    const at = ph + i * ps,
      offset = n(at + (wide ? 8 : 4)),
      size = n(at + (wide ? 32 : 16)),
      va = at + (wide ? 16 : 8)
    const kind = n(at, 4),
      flags = n(at + (wide ? 4 : 24), 4),
      mem = p.uint(at + (wide ? 40 : 20), width)
    const permissions = (flags & 4 ? 'R' : '-') + (flags & 2 ? 'W' : '-') + (flags & 1 ? 'X' : '-')
    const segment: Field = {
      label: 'Segment ' + i,
      offset: at,
      size: ps,
      value:
        (segmentTypes[kind] ?? extendedSegments[kind] ?? 'Type ' + kind) +
        ' · ' +
        permissions +
        ' · VA ' +
        addr(va) +
        ' · file 0x' +
        hex(offset) +
        ' · ' +
        size +
        ' B · memory ' +
        mem +
        ' B',
      explanation:
        'Segment type, requested permissions, virtual address and sizes in the file and memory.',
    }
    if (size && !p.has(offset, size)) p.warn('invalid', 'Invalid program segment ' + i, segment)
    else if (size) {
      segment.target = { offset, size }
      const delta = entryVA - p.uint(va, width)
      if (
        kind === 1 &&
        pn === pc &&
        BigInt(size) <= mem &&
        entryVA &&
        delta >= 0n &&
        delta < BigInt(size)
      ) {
        const mapped = offset + Number(delta)
        if (mappedEntry !== undefined && mappedEntry !== mapped) {
          ambiguousEntry = true
          p.warn('invalid', 'Conflicting entry point mappings.', entry)
        } else mappedEntry = mapped
      }
    }
    if (kind === 1 && BigInt(size) > mem)
      p.warn('invalid', 'Load segment file size exceeds memory size.', segment)
    if (kind === 3 && segment.target) {
      const interpreter = p.name(offset, offset + size, segment, 1024)
      if (interpreter?.size)
        p.output.fields.push({
          ...interpreter,
          label: 'Interpreter',
          explanation: 'Declared runtime interpreter path. No file is opened, resolved or executed.',
          target: { offset: at, size: ps },
        })
    }
    if (kind === 0x6474e551)
      segment.explanation =
        'GNU stack permission request. ' +
        (flags & 1 ? 'Executable stack requested.' : 'No executable-stack flag declared.') +
        ' This does not verify runtime NX enforcement.'
    if (kind === 0x6474e552)
      segment.explanation =
        'Declared GNU read-only-after-relocation segment. Full RELRO requires additional dynamic binding checks; runtime enforcement is unverified.'
    p.output.programs.push(segment)
  }
  if (!ambiguousEntry && mappedEntry !== undefined) entry.target = { offset: mappedEntry, size: 1 }
  const sh = n(24 + 2 * width),
    ss = n(counts + 4, 2),
    sc = n(counts + 6, 2),
    sn = p.table(sh, ss, sc, wide ? 64 : 40, shField)
  const index = n(counts + 8, 2)
  if (sh && !sc) p.warn('unsupported', 'Extended section counts unsupported.', shField)
  function range(at: number): Span {
    return { offset: n(at + 8 + width * 2), size: n(at + 8 + width * 3) }
  }
  function strings(i: number) {
    const at = sh + ss * i
    if (!i || i >= sn || n(at + 4, 4) !== 3) return
    if (p.uint(at + 8, width) & 2048n) {
      p.warn('unsupported', 'Compressed string table unsupported.', { offset: at, size: ss })
      return
    }
    const ref = range(at)
    if (p.has(ref.offset, ref.size)) return ref
  }
  const names = strings(index)
  if (index === 65535) p.warn('unsupported', 'Extended section name index unsupported.', namesField)
  else if (index && !names && (index >= sc || index < sn))
    p.warn('invalid', 'Section name table unavailable.', namesField)
  for (let i = 0; i < sn; i++) {
    const at = sh + i * ss,
      name = n(at, 4),
      type = n(at + 4, 4),
      flags = p.uint(at + 8, width)
    const source = { offset: at, size: ss }
    const nameRef =
      names && name
        ? p.name(names.offset + name, names.offset + names.size, source, limits.sectionName)
        : undefined
    const len = p.uint(at + 8 + width * 3, width)
    const raw = type === 8 || type === 0 ? undefined : range(at)
    const permissions = (flags & 2n ? 'A' : '-') + (flags & 1n ? 'W' : '-') + (flags & 4n ? 'X' : '-')
    const details: Field[] = []
    const nameField = p.field(
      'Name index',
      at,
      4,
      'Byte index into the section name string table.',
      'decimal',
      details,
    )
    if (nameRef?.size) nameField.target = { offset: nameRef.offset, size: nameRef.size }
    p.field(
      'Type',
      at + 4,
      4,
      'How this section is organized.',
      () => sectionTypes[type] ?? 'Type ' + type,
      details,
    )
    p.field(
      'Flags',
      at + 8,
      width,
      'Allocated, writable and executable flags. Allocation is not a read permission.',
      () => permissions,
      details,
    )
    p.field(
      'Virtual address',
      at + 8 + width,
      width,
      'In-memory address when allocated.',
      'hex',
      details,
    )
    p.field(
      'File offset',
      at + 8 + 2 * width,
      width,
      'Start on disk. NOBITS occupies no file bytes.',
      'hex',
      details,
    )
    p.field('Size', at + 8 + 3 * width, width, 'Declared section size in bytes.', 'decimal', details)
    p.field(
      'Link',
      at + 8 + 4 * width,
      4,
      'Associated section index, such as a symbol string table.',
      'decimal',
      details,
    )
    p.field(
      'Entry size',
      at + 8 + 5 * width + 8,
      width,
      'Stride for fixed-width table entries.',
      'decimal',
      details,
    )
    p.section(
      {
        ...source,
        label: nameRef?.value || '#' + i,
        details,
        flags: { offset: at + 8, size: width },
        value: (sectionTypes[type] ?? 'Type ' + type) + ' · ' + len + ' B',
        permissions,
        explanation: 'Section metadata and attributes.',
      },
      raw,
    )
    if (type !== 2 && type !== 11) continue
    if (flags & 2048n) {
      p.warn('unsupported', 'Compressed symbol table unsupported.', source)
      continue
    }
    const str = strings(n(at + 8 + 4 * width, 4)),
      stride = n(at + 8 + 5 * width + 8)
    if (
      !raw ||
      !p.has(raw.offset, raw.size) ||
      !str ||
      stride < (wide ? 24 : 16) ||
      raw.size % stride
    ) {
      p.warn('invalid', 'Invalid symbol table or linked string table.', source)
      continue
    }
    for (let j = 1; j < raw.size / stride; j++) {
      if (!p.visit(source)) break
      const offset = raw.offset + j * stride,
        ref = { offset, size: stride }
      const key = n(offset, 4),
        info = n(offset + (wide ? 4 : 12), 1),
        section = n(offset + (wide ? 6 : 14), 2)
      const symbol = key ? p.name(str.offset + key, str.offset + str.size, ref) : undefined
      if (key && !symbol) continue
      const value = addr(offset + (wide ? 8 : 4)),
        size = p.uint(offset + (wide ? 16 : 8), width)
      const role =
        section === 0
          ? 'Undefined'
          : section === 65521
            ? 'Absolute'
            : section === 65522
              ? 'Common'
              : 'Section ' + section
      if (section === 65535) p.warn('unsupported', 'Extended symbol section index.', ref)
      else if (section >= sc && section < 0xff00)
        p.warn('invalid', 'Symbol refers to a missing section.', ref)
      p.output.symbols.push({
        ...ref,
        label: symbol?.value || '#' + j,
        symbol:
          (info & 15) === 2
            ? {
                kind: 'ELF',
                section,
                address: value,
                length: String(size),
                dynamic: type === 11,
                binding: info >> 4,
                visibility: n(offset + (wide ? 5 : 13), 1) & 3,
              }
            : undefined,
        value:
          (type === 11 ? 'Dynamic' : 'Static') +
          ' · ' +
          (binding[info >> 4] ?? 'Binding ' + (info >> 4)) +
          ' · ' +
          (symbolTypes[info & 15] ?? 'Type ' + (info & 15)) +
          ' · ' +
          role +
          ' · ' +
          value +
          ' · ' +
          size +
          ' B',
        explanation:
          'Symbol record. Value may be section-relative or a virtual address. Undefined entries require resolution elsewhere.',
        target: symbol?.size ? { offset: symbol.offset, size: symbol.size } : undefined,
      })
    }
  }
}
