import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { candidate, inspectUrl, domainParts, unpackRules } from '../../src/engines/url'
import { newCase, parseCase, serializeCase, item } from '../../src/engines/case'
import { buildReport } from '../../src/engines/reports'
it('preserves every suffix rule and the private boundary in order', () => {
  const source = readFileSync('src/data/public_suffix_list.dat', 'utf8').split('\n')
  const rules = (lines: string[]) =>
    lines.filter((x) => x && (!x.startsWith('//') || x.includes('BEGIN PRIVATE DOMAINS')))
  expect(rules([...unpackRules()])).toEqual(rules(source))
})
it.each([
  ['a.example.co.uk', 'example.co.uk', 'co.uk', 'a'],
  ['a.b.ck', 'a.b.ck', 'b.ck', ''],
  ['a.www.ck', 'www.ck', 'ck', 'a'],
  ['www.city.kawasaki.jp', 'city.kawasaki.jp', 'kawasaki.jp', 'www'],
  ['a.b.github.io', 'b.github.io', 'github.io', 'a'],
  ['co.uk', '', 'co.uk', ''],
  ['localhost', '', '', ''],
])('resolves %s offline', (h, registrable, suffix, subdomain) => {
  expect(domainParts(h)).toMatchObject({ registrable, suffix, subdomain })
})
it('keeps masked and original data distinct and decodes nested destinations within limits', () => {
  const raw =
    'hxxps[:]//user:unshared[@]Example[.]com/a/../b?token=unshared&url=' +
    encodeURIComponent(encodeURIComponent('https://nested.example.org/?secret=unshared')) +
    '#unshared'
  const r = inspectUrl(raw)
  expect(r.credentials).toBe(true)
  expect(r.sensitive).toBe(1)
  expect(r.display).toBe('hxxps[:]//example[.]com/b?[masked]#[masked]')
  expect(r.nested).toEqual(['Level 1 · nested[.]example[.]org'])
  expect(JSON.stringify(r)).not.toContain('unshared')
  expect(inspectUrl('example.com/?' + 'u=https://child.example/&'.repeat(60)).nested).toHaveLength(6)
})
it('handles Punycode, mixed scripts and explainable brand cues', () => {
  expect(inspectUrl('xn--bcher-kva.example').unicode).toBe('bücher.example')
  const r = inspectUrl('https://раypal.example.org:8080/')
  expect(r.host).toMatch(/^xn--/)
  expect(r.observations.map((x) => x.title)).toEqual(
    expect.arrayContaining(['Mixed scripts', 'Non-default port', 'Brand reference · paypal']),
  )
  expect(r.confusables.length).toBeGreaterThan(0)
  expect(inspectUrl('paypal.com').observations.some((x) => x.title.includes('Brand'))).toBe(false)
})
it.each(['127.0.0.1', '[::1]', '0x7f000001'])('recognizes address literal %s', (host) => {
  expect(inspectUrl('http://' + host).parts.ip).toBe(true)
})
it.each(['file:///tmp/test', 'javascript:alert(1)', '\n', 'https://bad host', 'a'.repeat(8193)])(
  'rejects invalid addresses (%#)',
  (s) => expect(() => inspectUrl(s)).toThrow(),
)
it('projects masked manual evidence only with consent', () => {
  const c = newCase()
  const e = item(
    'URL Intelligence',
    '',
    { offset: 0, size: 0 },
    'URL',
    inspectUrl('https://example.com?token=private').display,
    'manual',
  )
  c.evidence = [e]
  expect(parseCase(serializeCase(c))).toEqual(c)
  const r = buildReport({
    c,
    events: [],
    selected: [e.id],
    enabled: ['Selected evidence'],
    generated: 'test',
    version: 'test',
    branded: true,
    review: { exclude: ['Indicators'], literals: '' },
  })
  expect(JSON.stringify(r)).not.toContain('example')
  expect(candidate('line · hxxps[:]//example[.]com/ · case')).toBe('hxxps[:]//example[.]com/')
})
