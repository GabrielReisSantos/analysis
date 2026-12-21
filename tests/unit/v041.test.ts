import { it, expect } from 'vitest'
import { item, newCase } from '../../src/engines/case'
import { buildReport, serialize, sections, formats } from '../../src/engines/reports'
import { redact, categories, type Review, type Exclusion } from '../../src/engines/redaction'
import { headers, productionCsp } from '../../src/security/policy'

const project = (c: ReturnType<typeof newCase>, review: Review) =>
  buildReport({
    c,
    review,
    selected: c.evidence.map((e) => e.id),
    enabled: sections,
    events: [],
    generated: 'test',
    version: 'test',
    branded: true,
  })
it.each([
  ['Filenames', 'sample.pdf'],
  ['Local paths', '/home/synthetic/private.txt'],
  ['Local paths', 'C:\\Users\\synthetic\\file.txt'],
  ['Internal IP addresses', '192[.]168[.]0[.]1'],
  ['Internal IP addresses', '172.31.0.4'],
  ['Internal IP addresses', 'fd01::f'],
  ['Email addresses', 'alpha[@]example[.]test'],
  ['Usernames', 'username=synthetic'],
  ['Indicators', 'hxxps[:]//private[.]example[.]test/path'],
] as [Exclusion, string][])('withholds %s from arbitrary report cells (%s)', (category, text) => {
  const c = newCase()
  c.title = text
  const review = { exclude: [category], literals: '' }
  const result = redact(project(c, review), c, review, ['sample.pdf'])
  expect(result.count).toBeGreaterThan(0)
  expect(JSON.stringify(result.report)).not.toContain(text)
  expect(c.title).toBe(text)
})
it('omits sensitive sections, source categories and repeated literals without changing case evidence', () => {
  const c = newCase()
  c.analyst = 'UnsharedPerson'
  c.description = 'RestrictedDescription'
  c.notes = 'RestrictedNote'
  c.conclusions = 'hidden[.]example[.]test'
  for (const source of ['Strings', 'IOC Explorer'] as const) {
    const e = item(
      source,
      'a'.repeat(64),
      { offset: 0, size: 8 },
      'marker',
      'RestrictedObservation',
      'test',
    )
    c.evidence.push(e)
  }
  const before = JSON.stringify(c)
  const review = { exclude: [...categories], literals: 'hidden.example.test' }
  const r = redact(project(c, review), c, review, []).report
  for (const fmt of formats) expect(serialize(r, fmt)).not.toMatch(/Restricted|Unshared|hidden/i)
  expect(JSON.stringify(c)).toBe(before)
  expect(r.sections.map((g) => g.title)).not.toContain('Analyst notes')
  expect(r.sections.map((g) => g.title)).not.toContain('Investigation summary')
})
it('bounds literal exclusions and treats metacharacters as plain text', () => {
  const c = newCase(),
    review: Review = { exclude: [], literals: 'x.*y' }
  c.title = 'x should remain y'
  expect(JSON.stringify(redact(project(c, review), c, review, []))).toContain(c.title)
  review.literals = 'a\n'.repeat(33)
  expect(() => redact(project(c, review), c, review, [])).toThrow()
})
it('limits application permissions independently of development and report styles', () => {
  expect(productionCsp).not.toContain('frame-ancestors')
  expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'")
  expect(headers['Permissions-Policy']).toContain('camera=()')
  expect(headers['X-Content-Type-Options']).toBe('nosniff')
})
