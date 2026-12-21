import type { Report } from './reports'
import type { Investigation } from './case'

export const categories = [
  'Filenames',
  'Local paths',
  'Internal IP addresses',
  'Email addresses',
  'Usernames',
  'Investigation notes',
  'Indicators',
  'Analyst identity',
  'Case descriptions',
  'Extracted strings',
] as const
export type Exclusion = (typeof categories)[number]
export type Review = { exclude: Exclusion[]; literals: string }
export const initialReview: Review = { exclude: ['Analyst identity'], literals: '' }

// Suppress whole matching cells, including repeated values outside their primary sections.
// Free-form text still needs human review. User input is never treated as a regular expression.
export function redact(report: Report, c: Investigation, review: Review, names: string[]) {
  const omit = (x: Exclusion) => review.exclude.includes(x)
  const terms = review.literals
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean)
  if (terms.length > 32 || review.literals.length > 2048)
    throw Error('Use up to 32 literal exclusions and 2,048 characters.')
  if (omit('Filenames')) terms.push(...names, ...c.files.map((f) => f.name))
  if (omit('Analyst identity')) terms.push(c.analyst)
  if (omit('Case descriptions')) terms.push(c.description)
  const tokens = terms.filter(Boolean).map((x) => x.toLowerCase())
  let count = 0
  function cell(s: string) {
    if (!s) return s
    const lower = s.toLowerCase()
    const plain = lower.replaceAll('[.]', '.').replaceAll('[@]', '@').replaceAll('[:]', ':')
    if (
      tokens.some((t) => plain.includes(t) || lower.includes(t)) ||
      (omit('Local paths') &&
        /(?:[a-z]:[\\/]|\\\\|(?:^|[\s"'=:(])(?:~?\/|\.\.?[\\/]))/im.test(plain)) ||
      (omit('Email addresses') && plain.includes('@')) ||
      (omit('Internal IP addresses') &&
        /(?:\b(?:10|127|192\.168|169\.254|172\.(?:1[6-9]|2\d|3[01]))\.|\b(?:fc|fd|fe[89ab])[0-9a-f]{1,2}:|::1\b)/i.test(
          plain,
        )) ||
      (omit('Usernames') &&
        /(?:\b(?:user(?:name)?|login|account|owner)\b|[\\/](?:home|users)[\\/]|@|[\w.-]+\\[\w.-]+)/i.test(
          plain,
        )) ||
      (omit('Indicators') &&
        /(?:\b(?:hxxps?|https?|ftp):|@|\b[\w-]+\.[a-z]{2,}\b|\b\d{1,3}(?:\.\d{1,3}){3}\b|[a-f0-9]*:[a-f0-9]*:)/i.test(
          plain,
        ))
    ) {
      count++
      return '[Withheld]'
    }
    return s
  }
  const result: Report = {
    ...report,
    analyst: omit('Analyst identity') ? '' : cell(report.analyst),
    sections: report.sections.map((g) => ({
      ...g,
      rows: g.rows.map(([a, b]) => [cell(a), cell(b)] as [string, string]),
    })),
  }
  return { report: result, count }
}
