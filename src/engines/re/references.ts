import type { Span } from '../binary'
import type { Finding } from '../findings'
import { defang, type Evidence } from '../indicators'
import type { Row } from './decoder'
import type { FunctionRecord } from './functions'
import { address, resolve, type Image } from './mapping'

export interface Point extends Span {
  label: string
  kind: 'Instruction' | 'Symbol' | 'String' | 'Finding' | 'Data'
}
export type Link = {
  from: Point
  to?: Point
  kind: 'Call' | 'Branch' | 'Data' | 'String' | 'Import slot' | 'Declaration' | 'Finding overlap'
  detail: string
  target?: bigint
  caller?: FunctionRecord
  callee?: FunctionRecord
}
export const linkLimit = 4096
const point = (s: Span, kind: Point['kind'], label: string): Point => ({
  offset: s.offset,
  size: s.size,
  kind,
  label,
})
const instruction = (r: Row) =>
  point(r, 'Instruction', address(r.va) + ' · ' + r.mnemonic + ' ' + r.operands)
const symbol = (f: FunctionRecord) => point(f.source, 'Symbol', f.name)

export function references(
  image: Image,
  rows: Row[],
  records: FunctionRecord[],
  strings: Evidence[],
  findings: Finding[],
) {
  const links: Link[] = []
  let limited = false
  const add = (edge: Link) => {
    if (links.length < linkLimit) links.push(edge)
    else limited = true
  }
  const byVA = new Map(rows.map((r) => [r.va, r]))
  const byStart = new Map<bigint, FunctionRecord>()
  const slots = new Map<bigint, FunctionRecord | null>()
  const retained = new Map(strings.map((s) => [s.offset, s]))
  for (const f of records) {
    if (f.slot !== undefined) slots.set(f.slot, slots.has(f.slot) ? null : f)
    if (
      f.va !== undefined &&
      f.offset !== undefined &&
      (!byStart.has(f.va) || byStart.get(f.va)?.kind === 'Entry')
    )
      byStart.set(f.va, f)
  }
  let owner: FunctionRecord | undefined
  for (const row of rows) {
    if (byStart.has(row.va)) owner = byStart.get(row.va)
    if (!owner?.extent || row.va >= owner.extent.end) owner = undefined
    const from = instruction(row)
    const flow = row.effects?.flow
    const memory = row.effects?.ipRelative
    const slot = memory === undefined ? undefined : slots.get(memory)
    if (
      flow === 'Call' ||
      flow === 'IndirectCall' ||
      flow === 'IndirectBranch' ||
      row.target !== undefined
    ) {
      const isCall = flow === 'Call' || flow === 'IndirectCall'
      const target = row.target
      const dest = target === undefined ? undefined : resolve(image, 'VA', target)
      const known = target === undefined ? undefined : byVA.get(target)
      const callee = target === undefined ? undefined : byStart.get(target)
      const to = known
        ? instruction(known)
        : dest
          ? point({ offset: dest.offset, size: 1 }, 'Instruction', address(target!) + ' · mapped byte')
          : undefined
      add({
        kind: isCall ? 'Call' : 'Branch',
        from,
        to,
        caller: isCall ? owner : undefined,
        callee: isCall ? callee : undefined,
        target,
        detail:
          target === undefined
            ? slot
              ? 'Indirect transfer through a declared import slot. Runtime target unknown.'
              : 'Indirect or far transfer. Target unresolved.'
            : !dest
              ? 'Unmapped destination ' + address(target)
              : known
                ? 'Direct target at a decoded instruction'
                : 'Mapped address. Instruction boundary unverified.',
      })
    }
    if (memory !== undefined) {
      const dest = resolve(image, 'VA', memory, true)
      const s = dest && retained.get(dest.offset)
      const match =
        s && dest && s.offset + s.size <= dest.section.offset + dest.section.size ? s : undefined
      if (slot && dest)
        add({
          from,
          to: symbol(slot),
          kind: 'Import slot',
          caller: flow === 'IndirectCall' ? owner : undefined,
          callee: flow === 'IndirectCall' ? slot : undefined,
          target: memory,
          detail:
            'IP-relative reference to the declared slot at ' +
            address(memory) +
            '. Destination shows the import record.',
        })
      else
        add({
          from,
          kind: match ? 'String' : 'Data',
          target: memory,
          to: match
            ? point(match, 'String', defang(match.value.slice(0, 120)))
            : dest
              ? point({ offset: dest.offset, size: 1 }, 'Data', address(memory))
              : undefined,
          detail:
            'IP-relative address ' +
            address(memory) +
            (match
              ? ' matches a retained string start.'
              : dest
                ? ' maps to a file byte.'
                : ' has no unique file mapping.'),
        })
    }
  }
  for (const f of records) {
    if (f.kind === 'Candidate' || f.va === undefined || f.offset === undefined) continue
    const dest = byVA.get(f.va)
    add({
      from: symbol(f),
      kind: 'Declaration',
      target: f.va,
      to: dest ? instruction(dest) : point({ offset: f.offset, size: 1 }, 'Instruction', address(f.va)),
      detail: f.provenance,
    })
  }
  // A shared byte range is evidence of overlap only. It is not a call or data-flow assertion.
  for (const finding of findings) {
    if (limited) break
    const s = finding.source
    if (!s?.size) continue
    for (const row of rows) {
      if (row.offset >= s.offset + s.size || limited) break
      if (row.offset + row.size > s.offset)
        add({
          from: instruction(row),
          kind: 'Finding overlap',
          to: point(s, 'Finding', finding.ruleId + ' · ' + finding.title),
          detail: 'Shared original bytes only.',
        })
    }
  }
  return { links, limited }
}
