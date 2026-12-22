import type { Span } from '../binary'
import type { Evidence as StringEvidence } from '../indicators'
import type { Structure } from '../structure'
import type { Row } from './decoder'
import { address, resolve, type Image } from './mapping'

export interface FunctionRecord {
  kind: 'Entry' | 'Import' | 'Export' | 'Symbol' | 'Candidate'
  name: string
  source: Span
  provenance: string
  va?: bigint
  slot?: bigint
  declared?: bigint
  section?: string
  offset?: number
  extent?: {
    end: bigint
    size: number
    count: number
    reason: string
    strings: (StringEvidence & { instruction: Span })[]
  }
}

// Symbols describe declarations. Only executable, uniquely mapped starts
// participate in linear estimates. Aliases share one bounded analysis.
export function functions(image: Image, structure: Structure, rows: Row[], strings: StringEvidence[]) {
  const records: FunctionRecord[] = []
  const starts = new Set<bigint>()
  const add = (item: FunctionRecord, index?: number) => {
    const dest = item.va === undefined ? undefined : resolve(image, 'VA', item.va)
    if (
      dest &&
      (index === undefined || structure.sections[index]?.raw?.offset === dest.section.offset)
    ) {
      item.section = dest.section.name
      item.offset = dest.offset
      starts.add(item.va!)
    }
    records.push(item)
  }
  const ep = structure.fields.find(
    (f) => f.label === (image.base === undefined ? 'Entry point' : 'Entry point RVA'),
  )
  if (image.entry !== undefined && ep)
    add({
      kind: 'Entry',
      source: { offset: ep.offset, size: ep.size },
      name: 'Image entry',
      va: image.entry,
      provenance: 'Header declaration · function identity unknown',
    })
  for (const field of structure.symbols) {
    const meta = field.symbol
    if (!meta) continue
    const source = { offset: field.offset, size: field.size }
    if (meta.kind === 'Import')
      add({
        kind: 'Import',
        name: meta.library + ' · ' + field.value,
        source,
        slot: meta.slotRva === undefined ? undefined : image.base! + BigInt(meta.slotRva),
        provenance: 'PE import · function or data, external address unknown',
      })
    if (meta.kind === 'Export')
      add({
        kind: 'Export',
        name: field.value,
        source,
        va: meta.forwarded ? undefined : image.base! + BigInt(meta.rva),
        provenance: meta.forwarded
          ? 'PE forwarded export · external target'
          : 'PE export · function or data',
      })
    if (meta.kind === 'ELF') {
      const defined = meta.section !== 0 && meta.section < structure.sections.length
      const visible = meta.dynamic && [1, 2].includes(meta.binding) && [0, 3].includes(meta.visibility)
      add(
        {
          kind: !meta.section ? 'Import' : visible && defined ? 'Export' : 'Symbol',
          name: field.label,
          source,
          va: defined ? BigInt(meta.address) : undefined,
          declared: defined && BigInt(meta.length) > 0n ? BigInt(meta.length) : undefined,
          provenance:
            (meta.dynamic ? 'Dynamic' : 'Static') +
            ' ELF function symbol · ' +
            (defined
              ? 'declared'
              : meta.section
                ? 'unsupported section reference'
                : 'undefined, external resolution unknown'),
        },
        meta.section,
      )
    }
  }
  for (const row of rows) {
    if (
      row.effects?.flow !== 'Call' ||
      row.target === undefined ||
      starts.has(row.target) ||
      !resolve(image, 'VA', row.target)
    )
      continue
    add({
      kind: 'Candidate',
      name: 'Call target ' + address(row.target),
      source: { offset: row.offset, size: row.size },
      va: row.target,
      provenance: 'Low confidence · direct call in the current linear sweep',
    })
  }
  const byOffset = new Map(strings.map((s) => [s.offset, s]))
  const extents = new Map<bigint, NonNullable<FunctionRecord['extent']>>()
  const ends = new Map<bigint, bigint>()
  for (const f of records)
    if (f.va !== undefined && f.offset !== undefined && f.declared) {
      const end = f.va + f.declared
      if (!ends.has(f.va) || ends.get(f.va)! > end) ends.set(f.va, end)
    }
  let current: NonNullable<FunctionRecord['extent']> | undefined
  let start = 0n
  for (const row of rows) {
    if (starts.has(row.va)) {
      if (current) current.reason = 'next known start'
      start = row.va
      current = { end: start, size: 0, count: 0, reason: 'end of decoded window', strings: [] }
      extents.set(start, current)
    }
    if (!current) continue
    const end = row.va + BigInt(row.size)
    const limit = ends.get(start)
    if (limit !== undefined && end > limit) {
      current.reason = 'conflict with symbol size'
      current = undefined
      continue
    }
    current.end = end
    current.size += row.size
    current.count++
    if (row.effects?.ipRelative !== undefined && current.strings.length < 16) {
      const target = resolve(image, 'VA', row.effects.ipRelative, true)
      const value = target && byOffset.get(target.offset)
      if (
        value &&
        target &&
        value.offset + value.size <= target.section.offset + target.section.size &&
        !current.strings.some((s) => s.offset === value.offset)
      )
        current.strings.push({ ...value, instruction: { offset: row.offset, size: row.size } })
    }
    if (
      limit === end ||
      ['Return', 'UnconditionalBranch', 'IndirectBranch', 'Exception'].includes(row.effects?.flow ?? '')
    ) {
      current.reason = limit === end ? 'declared size' : 'first linear terminator'
      current = undefined
    }
  }
  for (const f of records)
    if (f.va !== undefined && f.offset !== undefined) f.extent = extents.get(f.va)
  return records
}
