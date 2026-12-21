import { limits } from '../security/policy'
import { defang } from './indicators'
import type { Span } from './binary'
import type { identify } from './identification'
import type { extract } from './strings'
import type { Structure } from './structure'

export const levels = ['Informational', 'Low', 'Medium', 'High'] as const
type Severity = (typeof levels)[number]
type Rule = {
  title: string
  category: string
  severity: Severity
  confidence: 'High' | 'Moderate'
  explanation: string
  alternative: string
  next: string
}
function rule(
  title: string,
  category: string,
  severity: Severity,
  confidence: Rule['confidence'],
  explanation: string,
  alternative: string,
  next: string,
): Rule {
  return { title, category, severity, confidence, explanation, alternative, next }
}
const rules = {
  'BAS-001': rule(
    'Extension differs from content',
    'Identification',
    'Low',
    'High',
    'The observed format does not usually use this suffix.',
    'A rename or a container format can explain the difference.',
    'Check the leading bytes and ask the source how the file was packaged.',
  ),
  'BAS-002': rule(
    'High byte entropy',
    'Entropy',
    'Informational',
    'High',
    'A distribution of at least 7.5 bits per byte over 1 KiB or more is close to uniform.',
    'Compression, encryption and media data often produce this pattern.',
    'Compare block boundaries with declared sections and expected file contents.',
  ),
  'BAS-003': rule(
    'Writable and executable section',
    'Permissions',
    'Medium',
    'High',
    'The section flags request both modification and execution. They do not prove runtime permissions.',
    'A development build or a runtime generator may need both attributes.',
    'Review the exact flags and compare with a trusted build.',
  ),
  'BAS-004': rule(
    'Inconsistent file metadata',
    'Metadata',
    'Low',
    'High',
    'A declared length or specific browser type disagrees with observed bytes.',
    'Browser labels can be inferred from names. A transfer may also have been interrupted.',
    'Confirm the source size and compare a trusted digest.',
  ),
  'BAS-005': rule(
    'Invalid structural information',
    'Structure',
    'Medium',
    'High',
    'The reader could not validate a required reference, range or header.',
    'Partial transfers and nonstandard tools can produce invalid fields.',
    'Check the referenced bytes and obtain a complete copy before relying on the structure.',
  ),
  'BAS-006': rule(
    'Embedded network reference',
    'Network',
    'Informational',
    'Moderate',
    'Readable text matches a network indicator pattern. This provides no evidence of a connection.',
    'Documentation, test data and forwarded symbols can look like network addresses.',
    'Inspect the surrounding string and compare it with approved records. Keep addresses defanged.',
  ),
  'BAS-007': rule(
    'Unusual COFF timestamp',
    'Metadata',
    'Low',
    'Moderate',
    'The field is a sentinel, predates 1990 or is over one day past the analysis timestamp.',
    'Reproducible builds, clock drift or omitted build metadata can explain the value.',
    'Check release records and other timestamps before constructing a timeline.',
  ),
  'BAS-008': rule(
    'Analysis coverage limited',
    'Coverage',
    'Informational',
    'High',
    'A configured resource limit or unsupported feature restricted analysis.',
    'Large or specialized files can exceed the parser’s scope.',
    'Review the limits and corroborate the missing information with a trusted local tool.',
  ),
  'BAS-009': rule(
    'Unrecognized file structure',
    'Identification',
    'Informational',
    'High',
    'No supported signature or text heuristic was sufficient to identify the file.',
    'This may be a proprietary format, a data fragment or an empty file.',
    'Check the file source and compare its first bytes with the expected format.',
  ),
}
export type RuleId = keyof typeof rules
export type Finding = Rule & { ruleId: RuleId; ruleVersion: string; evidence: string; source?: Span }
export interface Observation {
  size: number
  mime: string
  date: string
  identity: ReturnType<typeof identify>
  structure: Structure
  global: number
  strings: ReturnType<typeof extract>
}
const mime: Record<string, string[]> = {
  'application/pdf': ['PDF'],
  'image/png': ['PNG'],
  'image/jpeg': ['JPEG'],
  'image/gif': ['GIF'],
  'application/zip': ['ZIP'],
  'application/json': ['JSON'],
  'application/gzip': ['GZIP'],
  'audio/wav': ['WAV'],
}
export function findings({
  size,
  mime: reported,
  date,
  identity: i,
  structure: s,
  global,
  strings,
}: Observation) {
  const rows: Finding[] = []
  let omitted = 0
  const head = size ? { offset: 0, size: Math.min(size, 16) } : undefined
  const signature = s.fields.find((f) => f.label === 'PE signature' || f.label === 'ELF magic') ?? head
  function add(ruleId: RuleId, evidence: string, source?: Span) {
    if (rows.length >= limits.findings - 1) {
      omitted++
      return
    }
    rows.push({
      ...rules[ruleId],
      ruleId,
      ruleVersion: '1.0',
      evidence,
      source: source ? { offset: source.offset, size: source.size } : undefined,
    })
  }
  if (i.mismatch) add('BAS-001', '.' + i.extension.slice(0, 128) + ' · detected ' + i.format, signature)
  if (i.format === 'Unknown binary') add('BAS-009', size ? i.signature : 'Empty file', head)
  if (i.warning && size) {
    if (i.format === 'WAV') add('BAS-004', i.warning, { offset: 4, size: 4 })
    else if (i.format === 'Plain text') add('BAS-008', i.warning, head)
    else if (i.format !== 'Windows PE')
      add(
        'BAS-005',
        i.warning,
        i.signature.startsWith('4D 5A') && size >= 64 ? { offset: 60, size: 4 } : head,
      )
  }
  const type = reported.toLowerCase().split(';')[0].trim()
  if (Object.hasOwn(mime, type) && i.format !== 'Unknown binary' && !mime[type].includes(i.format))
    add('BAS-004', type + ' · detected ' + i.format, signature)
  if (size >= 1024 && global >= 7.5)
    add('BAS-002', 'Entire file · ' + global.toFixed(4) + ' bits/B', { offset: 0, size })
  for (const section of s.sections) {
    if (section.permissions.endsWith('WX'))
      add('BAS-003', section.label + ' · ' + section.permissions, section.flags)
    if (
      section.raw &&
      section.raw.size >= 1024 &&
      section.entropy !== undefined &&
      section.entropy >= 7.5
    )
      add('BAS-002', section.label + ' · ' + section.entropy.toFixed(4) + ' bits/B', section.raw)
  }
  const timestamp = s.timestamp
  if (
    timestamp !== undefined &&
    (timestamp === 0xffffffff ||
      timestamp < 631152000 ||
      timestamp * 1000 > Date.parse(date) + 86400000)
  ) {
    const field = s.fields.find((f) => f.label === 'COFF timestamp (UTC)')
    add('BAS-007', String(timestamp) + ' · ' + field?.value, field)
  }
  for (const issue of s.warnings)
    add(issue.code === 'invalid' ? 'BAS-005' : 'BAS-008', issue.message, issue.source)
  if (strings.clipped || strings.limited || strings.indicatorLimit)
    add(
      'BAS-008',
      [
        strings.clipped ? 'Clipped strings' : '',
        strings.limited ? 'String budget reached' : '',
        strings.indicatorLimit ? 'Indicator budget reached' : '',
      ]
        .filter(Boolean)
        .join(' · '),
    )
  for (const row of strings.indicators)
    if (['Email', 'URL', 'IPv4', 'IPv6', 'Domain'].includes(row.category))
      add(
        'BAS-006',
        row.category + ' · ' + defang(row.value) + ' · ' + row.encoding + ' × ' + row.count,
        row,
      )
  if (omitted)
    rows.push({
      ...rules['BAS-008'],
      ruleId: 'BAS-008',
      ruleVersion: '1.0',
      evidence: omitted + ' additional findings omitted by the display budget.',
    })
  return rows
}
// Never serialize the analysis object, File, strings collection or notebook.
export function report(items: Finding[], version: string) {
  return {
    version,
    findings: items.map(
      ({
        ruleId,
        ruleVersion,
        title,
        severity,
        category,
        confidence,
        evidence,
        source,
        explanation,
        alternative,
        next,
      }) => ({
        ruleId,
        ruleVersion,
        title,
        severity,
        category,
        confidence,
        evidence,
        source: source && { offset: source.offset, size: source.size },
        explanation,
        alternative,
        next,
      }),
    ),
  }
}
