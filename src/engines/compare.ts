import type { Analysis } from '../workers/protocol'
import { limits, checkSize } from '../security/policy'
import { type Span } from './binary'
import { observations } from './case'

export function checkPair(a: number, b: number) {
  checkSize(a)
  checkSize(b)
  if (a + b > limits.combined) throw Error('Combined file budget exceeded.')
}
export function differences(a: Uint8Array, b: Uint8Array) {
  checkPair(a.length, b.length)
  const ranges: Span[] = []
  let changed = 0,
    count = 0,
    start = -1
  const n = Math.max(a.length, b.length)
  for (let i = 0; i <= n; i++) {
    if (i < n && a[i] !== b[i]) {
      changed++
      if (start < 0) start = i
    } else if (start >= 0) {
      count++
      if (ranges.length < limits.ranges) ranges.push({ offset: start, size: i - start })
      start = -1
    }
  }
  return { changed, count, ranges }
}
export type Delta = ReturnType<typeof differences>
export type Pair = { file: File; data: Analysis; delta: Delta }
export const statuses = [
  'Added',
  'Removed',
  'Modified',
  'Unchanged',
  'Unavailable',
  'Incomplete',
] as const
export type Change = (typeof statuses)[number]
export type Difference = { group: string; key: string; a: string; b: string; status: Change }
export type RecordSet = Map<string, string>
function collect(records: [string, string][]) {
  const counts = new Map<string, number>(),
    map: RecordSet = new Map()
  for (const [key, value] of records) {
    const n = (counts.get(key) ?? 0) + 1
    counts.set(key, n)
    map.set(JSON.stringify([key, n]), value)
  }
  return map
}
function describe(f: File, d: Analysis) {
  const s = d.structure
  const map: RecordSet = new Map()
  for (const x of d.strings.rows) {
    const key = x.encoding + ' · ' + x.value
    map.set(key, String(Number(map.get(key) ?? 0) + 1))
  }
  const sym = (label: string) =>
    collect(
      s.symbols
        .filter((x) => x.label.startsWith(label))
        .map((x) => [
          x.label.startsWith('Export') ? x.label.split(' · ')[0] : x.label + ' · ' + x.value,
          x.label.startsWith('Export') ? x.label + ' · ' + x.value : x.value,
        ]),
    )
  return {
    'File metadata': new Map([
      ['Name', f.name],
      ['Size (bytes)', String(f.size)],
      ['Type', d.identity.format],
      ['Browser MIME', f.type || 'Unspecified'],
      ['Last modified (ms)', String(f.lastModified)],
      ['Global entropy', String(d.distribution.global)],
      ...Object.entries(d.digests),
    ] as [string, string][]),
    Strings: map,
    Indicators: new Map(
      d.strings.indicators.map((x) => [
        x.category + ' · ' + x.encoding + ' · ' + x.value,
        String(x.count),
      ]),
    ),
    'PE sections': collect(
      s.sections
        .filter(() => d.identity.format === 'Windows PE')
        .map((x) => [
          x.label,
          [
            x.permissions,
            x.entropy === undefined ? 'Entropy unavailable' : x.entropy + ' bits/B',
            ...x.details.map((y) => y.label + ' · ' + y.value),
          ].join('\n'),
        ]),
    ),
    'ELF sections': collect(
      s.sections
        .filter(() => d.identity.format === 'ELF')
        .map((x) => [
          x.label,
          [
            x.permissions,
            x.entropy === undefined ? 'Entropy unavailable' : x.entropy + ' bits/B',
            ...x.details.map((y) => y.label + ' · ' + y.value),
          ].join('\n'),
        ]),
    ),
    'ELF symbols': collect(d.identity.format === 'ELF' ? s.symbols.map((x) => [x.label, x.value]) : []),
    Libraries: sym('Library'),
    Imports: sym('Import ·'),
    Exports: sym('Export #'),
    Findings: collect(
      observations(f, d).map((x) => [
        x.ruleId + ' · ' + x.evidence,
        [x.severity, x.source?.offset, x.source?.size].join(' · '),
      ]),
    ),
  }
}
export function compare(file: File, a: Analysis, pair: Pair) {
  const b = pair.data,
    first = describe(file, a),
    second = describe(pair.file, b)
  const rows: Difference[] = []
  const groups = Object.keys(first) as (keyof typeof first)[]
  for (const group of groups) {
    const left = first[group],
      right = second[group]
    const structural = !['File metadata', 'Strings', 'Indicators', 'Findings'].includes(group)
    const format = group.startsWith('ELF ') ? 'ELF' : 'Windows PE'
    const partial = [a, b].some((d) =>
      structural
        ? d.structure.warnings.length > 0
        : d.strings.limited || d.strings.clipped || d.strings.indicatorLimit,
    )
    if (structural && [a, b].some((d) => d.identity.format !== format)) {
      rows.push({
        group,
        key: 'Requires two ' + format + ' files',
        a: a.identity.format,
        b: b.identity.format,
        status: 'Unavailable',
      })
      continue
    }
    if (
      group !== 'File metadata' &&
      (partial ||
        (group === 'Findings' &&
          [a, b].some(
            (d) =>
              d.structure.warnings.length ||
              observations(d === a ? file : pair.file, d).length >= limits.findings,
          )) ||
        (!structural && a.minimum !== b.minimum))
    )
      rows.push({
        group,
        key: 'Coverage limited or scan settings differ',
        a: '',
        b: '',
        status: 'Incomplete',
      })
    for (const key of new Set([...left.keys(), ...right.keys()])) {
      const x = left.get(key),
        y = right.get(key)
      const status =
        x === undefined ? 'Added' : y === undefined ? 'Removed' : x === y ? 'Unchanged' : 'Modified'
      const label = structural || group === 'Findings' ? JSON.parse(key)[0] : key
      rows.push({ group, key: label, a: x ?? '', b: y ?? '', status })
    }
    if (!left.size && !right.size)
      rows.push({ group, key: 'No retained entries', a: '0', b: '0', status: 'Unchanged' })
  }
  const tally = (group: string, status: Change) =>
    rows.filter((r) => r.group === group && r.status === status).length
  const summary = {
    'Changed bytes': pair.delta.changed,
    'Unchanged bytes': Math.max(a.bytes.length, b.bytes.length) - pair.delta.changed,
    'Changed ranges': pair.delta.count,
    'Size difference (B)': b.bytes.length - a.bytes.length,
    'Entropy difference': Number((b.distribution.global - a.distribution.global).toFixed(6)),
    'Added strings': tally('Strings', 'Added'),
    'Removed strings': tally('Strings', 'Removed'),
    'Added indicators': tally('Indicators', 'Added'),
    'Removed indicators': tally('Indicators', 'Removed'),
    'Structural differences': rows.filter(
      (r) =>
        ['PE sections', 'ELF sections', 'ELF symbols', 'Imports', 'Exports', 'Libraries'].includes(
          r.group,
        ) && ['Added', 'Removed', 'Modified'].includes(r.status),
    ).length,
  }
  return { summary, groups, rows }
}
export type Comparison = ReturnType<typeof compare>
