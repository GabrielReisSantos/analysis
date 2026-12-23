import type { Investigation } from './case'
import type { Activity } from '../app/useInvestigation'
import type { Workspace } from '../app/model'
import type { Comparison, Pair } from './compare'
import { limits } from '../security/policy'
import type { Review } from './redaction'
import { defang } from './indicators'

export const sections = [
  'Cover information',
  'Investigation summary',
  'Scope and methodology',
  'File identification',
  'File hashes',
  'Entropy analysis',
  'File structure',
  'PE and ELF findings',
  'PDF analysis',
  'Format findings',
  'Candidate indicators',
  'Selected evidence',
  'Binary comparison',
  'Analyst timeline',
  'Analyst notes',
  'Conclusions',
  'Limitations',
  'Appendix',
] as const
export type Section = (typeof sections)[number]
export const formats = ['JSON', 'CSV', 'Markdown', 'HTML', 'Print / PDF'] as const
export type Format = (typeof formats)[number]
type Row = [string, string]
type Inputs = {
  c: Investigation
  events: Activity[]
  w?: Pick<Workspace, 'data' | 'file' | 'findings'>
  pair?: Pair
  comparison?: Comparison
  selected: string[]
  enabled: readonly Section[]
  version: string
  branded: boolean
  review?: Review
  generated: string
}
export function protect(s: string) {
  // Withhold the entire field on a recognizable credential pattern, including defanged URLs.
  return /(?:pass(?:word|wd|phrase)|api[_ -]?key|secret|access[_ -]?key|(?:auth|refresh|access)[_-]?token|authorization|cookie|token|credential)["']?\s*(?:[:=]|\[:\])|\b(?:bearer|basic)\s+[a-z0-9+/_=-]{4,}|(?:https?|hxxps?|ftp)(?::|\[:\])\/\/[^\s/]+@|-----BEGIN [^-]*PRIVATE KEY-----|\b(?:gh[pousr]_|github_pat_|sk-|AKIA|eyJ)[\w.-]{12,}/i.test(
    s,
  )
    ? '[Sensitive field withheld]'
    : s
}
export function buildReport({
  c,
  events,
  w,
  pair,
  comparison,
  enabled,
  selected,
  version,
  branded,
  generated,
  review,
}: Inputs) {
  const hide = review?.exclude ?? []
  enabled = enabled.filter(
    (x) =>
      !(hide.includes('Investigation notes') && x === 'Analyst notes') &&
      !(hide.includes('Indicators') && x === 'Candidate indicators') &&
      !(hide.includes('Case descriptions') && x === 'Investigation summary'),
  )
  const evidence = c.evidence.filter(
    (e) =>
      selected.includes(e.id) &&
      enabled.includes('Selected evidence') &&
      !(
        hide.includes('Indicators') &&
        (e.module === 'URL Intelligence' || e.module === 'IOC Explorer' || e.rules.includes('BAS-006'))
      ) &&
      !(hide.includes('Extracted strings') && e.module === 'Strings'),
  )
  const allowed = new Set(evidence.map((e) => e.id))
  const d = w?.data
  const model = d?.formatAnalysis,
    pdf = model?.pdf
  const location = (s: import('./formats/model').ByteLocation) =>
    s.kind + ' · artifact ' + s.artifactId + ' @ ' + s.offset + ' + ' + s.size + ' B'
  const data: { title: Section; rows: Row[] }[] = []
  function add(title: Section, rows: Row[]) {
    if (!enabled.includes(title) || (d?.formatAnalysis?.pdf && title === 'PE and ELF findings')) return
    const kept = rows.slice(0, limits.reportRows).map(([a, b]): Row => [protect(a), protect(b)])
    if (rows.length > kept.length)
      kept.push([
        'Coverage',
        title === 'Binary comparison'
          ? 'Additional differences omitted.'
          : String(rows.length - kept.length) + ' additional entries omitted.',
      ])
    if (!kept.length) kept.push(['Coverage', 'No matching records available.'])
    data.push({ title, rows: kept })
  }
  add('Cover information', [
    ['Title', c.title],
    ['Status', c.status],
    ['Created', c.created],
    ['Updated', c.updated],
  ])
  add('Investigation summary', [['Analyst description', c.description]])
  add('Scope and methodology', [
    [
      'Method',
      'Local static inspection. File comparisons use equal byte offsets. Passive history reflects supplied records only. No sample execution or target contact.',
    ],
    ['Minimum string length', String(d?.minimum ?? 'Unavailable')],
  ])
  add(
    'File identification',
    w
      ? [
          ['File', w.file.name],
          ['Byte length', String(w.file.size)],
          ['Format', w.data.identity.format],
          ['Browser type', w.file.type],
          ['Modified (ms)', String(w.file.lastModified)],
        ]
      : [],
  )
  add('File hashes', d ? Object.entries(d.digests) : [])
  add(
    'Entropy analysis',
    d
      ? [
          ['Global bits/byte', String(d.distribution.global)],
          ['Block bytes', String(d.distribution.blockSize)],
          ['Min / max', d.distribution.min + ' / ' + d.distribution.max],
        ]
      : [],
  )
  add(
    'File structure',
    pdf
      ? pdf.objects.map((o): Row => [
          'Object ' + o.number + ' ' + o.generation,
          location(o.source) +
            ' · ' +
            (o.active ? 'active' : 'inactive / superseded') +
            ' · ' +
            o.value.kind,
        ])
      : d
        ? [...d.structure.fields, ...d.structure.sections, ...d.structure.directories].map((f) => [
            f.label + ' @ ' + f.offset,
            f.value + ('permissions' in f ? ' · ' + f.permissions : ''),
          ])
        : [],
  )
  add(
    'PE and ELF findings',
    w
      ? w.findings
          .filter((f) => !hide.includes('Indicators') || f.ruleId !== 'BAS-006')
          .map((f) => [
            f.ruleId + ' v' + f.ruleVersion + ' · ' + f.title,
            f.severity +
              ' · ' +
              f.confidence +
              ' confidence · ' +
              f.evidence +
              (f.source ? ' · offset ' + f.source.offset + ' + ' + f.source.size : '') +
              '\n' +
              f.explanation +
              '\nPossible explanation · ' +
              f.alternative +
              '\nNext · ' +
              f.next,
          ])
      : [],
  )
  add(
    'PDF analysis',
    pdf && model
      ? [
          ['Parser', model.parser.id + ' / ' + model.parser.version + ' · ' + model.coverage],
          ['PDF version', pdf.version],
          [
            'Parsed / declared pages',
            (pdf.pages ?? 'Unknown') + ' / ' + (pdf.declaredPages ?? 'Unknown'),
          ],
          ['Encryption', pdf.encryption],
          [
            'Cross-references',
            pdf.xref.tables +
              ' tables · ' +
              pdf.xref.streams +
              ' streams · ' +
              pdf.revisions +
              ' revisions',
          ],
          [
            'Interpretation',
            'Static declarations only. No actions executed. C2PA authenticity and signatures are unverified.',
          ],
          ...(!hide.includes('Extracted strings')
            ? pdf.metadata.map((m): Row => [
                'Metadata · ' + m.label,
                m.value + ' · ' + location(m.source),
              ])
            : []),
          ...pdf.actions
            .filter((a) => !hide.includes('Indicators') || a.kind !== 'URI')
            .map((a): Row => [
              'Action · object ' + a.object,
              a.kind +
                ' · ' +
                (a.automatic ? 'automatic trigger reference' : 'no resolved automatic trigger') +
                ' · source inspection ' +
                (a.javascript ?? 'not JavaScript') +
                ' · evidence ' +
                a.evidenceId,
            ]),
          ...pdf.attachments.map((a): Row => [
            'Attachment · Filespec ' + a.object,
            (hide.includes('Filenames') ? '[Filename withheld]' : a.name) +
              ' · stream ' +
              a.streamObject +
              ' · ' +
              a.role +
              ' · ' +
              a.coverage +
              ' · authenticity unverified',
          ]),
          ...(!hide.includes('Extracted strings')
            ? pdf.decodedLiterals.map((d): Row => [
                'Decoded literal',
                d.method + ' · ' + d.preview + ' · ' + location(d.source) + ' · child ' + d.artifactId,
              ])
            : []),
          ...model.artifacts.map((a): Row => [
            'Artifact · ' + a.id,
            (hide.includes('Filenames') ? '[Name withheld]' : a.name) +
              ' · ' +
              a.byteLength +
              ' B · ' +
              a.coordinateSpace +
              ' · parent ' +
              (a.parentId ?? 'none') +
              (a.origin ? ' · origin ' + location(a.origin) : '') +
              ' · ' +
              a.transformations
                .map((t) => t.method + ' ' + t.inputBytes + ' → ' + t.outputBytes)
                .join(' → '),
          ]),
        ]
      : [],
  )
  add(
    'Format findings',
    model?.pdfFindings
      ?.filter((f) => !hide.includes('Indicators') || !f.explanation.includes('URI'))
      .map((f): Row => [
        f.ruleId + ' v' + f.ruleVersion + ' · ' + f.title,
        f.severity +
          ' · ' +
          f.confidence +
          ' confidence · ' +
          f.explanation +
          '\nPossible explanation · ' +
          f.alternative +
          '\n' +
          f.limitations +
          (f.source ? '\n' + location(f.source) : ''),
      ]) ?? [],
  )
  add(
    'Candidate indicators',
    model?.pdf
      ? (model.indicators ?? []).map((i): Row => [
          i.category + ' · ' + i.classification,
          i.defanged +
            ' · ' +
            i.purpose +
            ' · ' +
            i.occurrences.map((o) => location(o.source)).join(' ; '),
        ])
      : d
        ? d.strings.indicators.map((i): Row => [
            i.category + ' @ ' + i.offset,
            defang(i.value) + ' × ' + i.count,
          ])
        : [],
  )
  add(
    'Selected evidence',
    evidence.map((e) => [
      e.module + ' · ' + e.id,
      [
        e.category,
        e.time,
        e.sha256 ? 'SHA-256 ' + e.sha256 + ' @ ' + e.offset + ' + ' + e.size + ' B' : 'Manual input',
        e.observed,
        e.confidence + ' confidence',
        e.tags,
        e.rules.join(', '),
        e.limitations,
      ]
        .filter(Boolean)
        .join('\n'),
    ]),
  )
  const diff: Row[] = []
  if (w && comparison && pair && enabled.includes('Binary comparison')) {
    diff.push(
      ['A · ' + w.file.name, w.data.digests['SHA-256']],
      ['B · ' + pair.file.name, pair.data.digests['SHA-256']],
      ['Method', 'Equal offsets including unmatched tails. Insertions can shift subsequent bytes.'],
    )
    for (const [k, v] of Object.entries(comparison.summary)) diff.push([k, String(v)])
    for (const r of comparison.rows) {
      if (hide.includes('Extracted strings') && r.group === 'Strings') continue
      if (
        hide.includes('Indicators') &&
        (r.group === 'Indicators' || (r.group === 'Findings' && r.key.startsWith('BAS-006')))
      )
        continue
      if (hide.includes('Filenames') && r.group === 'File metadata' && r.key === 'Name') continue
      if (r.status === 'Unchanged' || r.status === 'Unavailable') continue
      if (diff.length > limits.reportRows) break
      diff.push([r.status + ' · ' + r.group, r.key + '\nA · ' + r.a + '\nB · ' + r.b])
    }
    for (const r of pair.delta.ranges) {
      if (diff.length > limits.reportRows) break
      diff.push(['Changed range', r.offset + ' + ' + r.size + ' bytes'])
    }
    if (pair.delta.count > pair.delta.ranges.length)
      diff.unshift(['Coverage', 'Only the first ' + limits.ranges + ' ranges are available.'])
  }
  add('Binary comparison', diff)
  add(
    'Analyst timeline',
    events
      .filter(
        (e) =>
          (!e.evidence || allowed.has(e.evidence)) &&
          !(hide.includes('Investigation notes') && e.category === 'Analyst remark'),
      )
      .map((e) => [
        e.time + ' · ' + e.category,
        [
          e.file,
          e.evidence,
          hide.includes('Filenames') && e.category === 'File selected' ? '' : e.remarks,
        ]
          .filter(Boolean)
          .join(' · '),
      ]),
  )
  add('Analyst notes', [
    ['Case notes', c.notes],
    ...evidence.filter((e) => e.note).map((e): Row => [e.id, e.note]),
  ])
  add('Conclusions', [['Analyst conclusion', c.conclusions]])
  add('Limitations', [
    [
      'Coverage',
      'String, symbol, finding and report limits apply. Imported records are untrusted. Digest matches confirm file identity only.',
    ],
    ...(model?.warnings ?? []).map((x): Row => [x.code, x.message]),
    ...(d?.structure.warnings ?? []).map((x): Row => [x.code, x.message]),
  ])
  add('Appendix', [
    [
      'Offsets',
      'Zero-based positions in the explicitly named file/artifact coordinate space. Decoded offsets are not original file offsets. Times in analyst activity are local session events expressed in UTC.',
    ],
    ['Evidence', 'Observed or derived values are separate from analyst interpretations.'],
  ])
  return {
    schema: 'bas-report/1',
    title: branded ? 'Binary Analysis Studio · Investigation report' : 'Investigation report',
    version,
    engineVersion: version,
    caseId: c.id,
    generated,
    analyst: hide.includes('Analyst identity') ? '' : protect(c.analyst),
    limitations:
      'Static observations only. Results may be incomplete and cannot establish intent or safety.' +
      (d &&
      (d.strings.limited ||
        d.strings.clipped ||
        d.strings.indicatorLimit ||
        d.structure.warnings.length ||
        d.formatAnalysis?.warnings.length ||
        w?.findings.length === limits.findings)
        ? ' Source analysis has coverage warnings.'
        : ''),
    sections: data,
  }
}
export type Report = ReturnType<typeof buildReport>
export function metadata(r: Report): Row[] {
  return [
    ['Case ID', r.caseId],
    ['Generated (UTC)', r.generated],
    ['Application / engine', r.version + ' / ' + r.engineVersion],
    ['Analyst', r.analyst || 'Unspecified'],
    ['Scope', r.limitations],
  ]
}
export function csvCell(s: string) {
  const safe =
    /^[\s\p{Cc}\u200b-\u200f\ufeff]*[=+@\-＝＋＠－]/u.test(s) || /^[\r\n\t]/.test(s) ? "'" + s : s
  return '"' + safe.replaceAll('"', '""') + '"'
}
function escape(s: string) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
const md = (s: string) =>
  escape(s)
    .replace(/([\\`*_{}[\]()#+.!|:~-])/g, '\\$1')
    .replace(/[\r\n\u2028\u2029]+/g, ' · ')
export function serialize(r: Report, format: Format) {
  const groups = [{ title: r.title, rows: metadata(r) }, ...r.sections]
  let result: string
  switch (format) {
    case 'JSON':
      result = JSON.stringify(r, null, 2)
      break
    case 'CSV':
      result = [
        ['Section', 'Item', 'Value'],
        ...groups.flatMap((g) => g.rows.map((row) => [g.title, ...row])),
      ]
        .map((row) => row.map(csvCell).join(','))
        .join('\r\n')
      break
    case 'Markdown':
      result = groups
        .map(
          (g, i) =>
            (i ? '## ' : '# ') +
            g.title +
            '\n\n| Item | Value |\n| --- | --- |\n' +
            g.rows.map(([a, b]) => '| ' + md(a) + ' | ' + md(b) + ' |').join('\n'),
        )
        .join('\n\n')
      break
    default:
      result =
        '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Investigation report</title><style>body{font:14px/1.5 system-ui;color:#192838;max-width:960px;margin:3rem auto;padding:0 4%}h1,h2{color:#164d69;border-bottom:2px solid #2289a7;break-after:avoid}h2{font-size:18px;margin-top:2rem}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{text-align:left;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere;padding:8px;border-bottom:1px solid #d5e0e6}th{width:30%;color:#33566a}tr{break-inside:avoid}@page{margin:18mm}@media print{body{margin:0;padding:0;font-size:10pt}}</style></head><body>' +
        groups
          .map(
            (g, i) =>
              '<h' +
              (i ? 2 : 1) +
              '>' +
              escape(g.title) +
              '</h' +
              (i ? 2 : 1) +
              '><table>' +
              g.rows
                .map(([a, b]) => '<tr><th>' + escape(a) + '</th><td>' + escape(b) + '</td></tr>')
                .join('') +
              '</table>',
          )
          .join('') +
        '</body></html>'
  }
  if (new TextEncoder().encode(result).length > limits.reportBytes)
    throw Error('Report too large. Reduce the selection.')
  return result
}
