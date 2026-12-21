import { it, expect } from 'vitest'
import { inspectUrl } from '../../src/engines/url'
import {
  registration,
  certificates,
  historyOf,
  calendarAge,
  remaining,
} from '../../src/engines/passive'
import {
  dnsResponse,
  historical,
  mailPolicies,
  types,
  question,
  type Query,
} from '../../src/engines/domainRecords'
import { certs, rdap } from '../passiveFixtures'
const target = inspectUrl('store.example.com')
it('retains no query values, identifies shorteners and compares nested registered domains', () => {
  const r = inspectUrl(
    'hxxps[:]//bit[.]ly/file.PDF?access_token=SENSITIVE&next=https%3A%2F%2Fexample.org%2F#HIDDEN',
  )
  expect(r).toMatchObject({ extension: 'pdf', shortener: true, sensitive: 1, fragmentLength: 6 })
  expect(r.parameters[0]).toEqual({ name: 'access_token', sensitive: true })
  expect(r.observations.map((x) => x.title)).toContain('Destination domain mismatch')
  expect(JSON.stringify(r)).not.toMatch(/SENSITIVE|HIDDEN/)
  expect(
    inspectUrl('store.example.com/?next=https://a.example.com').observations.map((x) => x.title),
  ).not.toContain('Destination domain mismatch')
})
it.each([
  ['2020-02-29', '2021-02-28', '1y 0m 0d'],
  ['2020-02-29', '2024-02-28', '3y 11m 30d'],
  ['2020-01-31', '2020-03-01', '0y 1m 1d'],
  ['2024-12-31', '2026-02-01', '1y 1m 1d'],
  ['2031-01-01', '2029-01-01', 'Unknown'],
  ['', '2020-01-01', 'Unknown'],
])('calculates UTC calendar age %s to %s', (start, end, want) => {
  expect(calendarAge(start, Date.parse(end))).toBe(want)
})
it('uses expiry instants without implying TLS validity', () => {
  expect(remaining('2026-01-01T00:00:00Z', Date.parse('2025-12-31T23:59:59Z'))).toBe('1 day')
  expect(remaining('2026-01-01', Date.parse('2026-01-01'))).toMatch(/passed/)
  expect(remaining('')).toBe('Unknown')
})
it('projects authoritative fields and separates last change from database refresh', () => {
  const r = registration(
    {
      ...rdap,
      secureDNS: { delegationSigned: false },
      nameservers: [{ ldhName: 'NS1.EXAMPLE.COM.' }],
      events: [
        ...rdap.events,
        { eventAction: 'last changed', eventDate: '2022-01-01T00:00:00Z' },
        { eventAction: 'last update of RDAP database', eventDate: '2026-01-01T00:00:00Z' },
      ],
    },
    target,
  )
  expect(r).toMatchObject({
    updated: '2022-01-01T00:00:00.000Z',
    dnssec: 'Unsigned delegation',
    nameservers: ['ns1.example.com'],
    retrieved: '',
  })
  expect(historyOf({ rdap: r }).events[1].event).toBe('Registration updated')
})
it('deduplicates CT fingerprints, retains earliest discovery and scopes names', () => {
  const one = {
    ...certs[1],
    dns_names: ['store.example.com', 'other.example.org'],
    observed_at: undefined,
    serial_number: '04',
    cert_sha256: 'ab'.repeat(32),
    discovered_at: '2023-02-01T00:00:00Z',
  }
  const c = certificates(
    [one, { ...one, discovered_at: '2022-01-01T00:00:00Z' }, { ...one, cert_sha256: 'ca'.repeat(32) }],
    target,
  )
  expect(c).toHaveLength(2)
  expect(c[0].names).toEqual(['store.example.com'])
  expect(historyOf({ certs: c }).hostSeen).toBe('2022-01-01T00:00:00.000Z')
  expect(() => certificates([{ ...one, cert_sha256: 'forged' }], target)).toThrow()
  expect(historyOf({ certs: c }).events.some((x) => x.event.includes('renewal'))).toBe(false)
})
const root = 'example.com'
const response = (q: Query, value: string) => ({
  Question: [{ name: question(root, q) + '.', type: types[q] }],
  Status: 0,
  AD: true,
  Answer: [{ name: question(root, q) + '.', type: types[q], TTL: 300, data: value }],
})
it.each(Object.keys(types) as Query[])('limits %s answers to the approved question', (q) => {
  const value = {
    A: '192.0.2.1',
    AAAA: '2001:db8::1',
    MX: '10 mail.example.com.',
    TXT: '"v=spf1 -all"',
    DMARC: '"v=DMARC1; p=reject"',
    CNAME: 'alias.example.com.',
    SOA: 'ns.example.com. hostmaster.example.com. 1 1 1 1 1',
    NS: 'ns.example.com.',
    CAA: '0 issue "ca.example"',
    DS: '1 13 2 ABCDEF',
  }[q]
  const sample = response(q, value)
  sample.Answer.push({ ...sample.Answer[0], name: 'unrelated.example.' })
  const data = dnsResponse(sample, root, q)
  expect(data.rows).toHaveLength(1)
  expect(data.rows[0].priority).toBe(q === 'MX' ? 10 : null)
  expect(data.authenticated).toBe(true)
  if (q === 'TXT' || q === 'DMARC')
    expect(mailPolicies(data.rows)[0].title).toBe(q === 'TXT' ? 'SPF' : 'DMARC')
  expect(() => dnsResponse(sample, 'other.example', q)).toThrow()
})
it('rejects inappropriate DNS answers and mismatched historical snapshots', () => {
  expect(() => dnsResponse(response('A', '203.0.113.999'), root, 'A')).toThrow()
  expect(() => dnsResponse(response('MX', '70000 mail.example'), root, 'MX')).toThrow()
  expect(() =>
    historical(
      {
        domain: root,
        source: 'Test',
        dns: [{ name: 'other.example.com', type: 'A', value: '192.0.2.1' }],
      },
      root,
    ),
  ).toThrow()
  const history = historical(
    {
      domain: root,
      source: 'Test',
      observations: [
        { kind: 'website', first_seen: '2020-01-01T00:00:00Z', description: 'Historical presence' },
      ],
    },
    root,
  )
  expect(historyOf({ history }).events[0]).toMatchObject({
    event: 'First recorded · website',
    source: 'Test',
  })
})
