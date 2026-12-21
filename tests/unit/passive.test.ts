import { readFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import { age, readRecord, registration, certificates, historyOf } from '../../src/engines/passive'
import { inspectUrl } from '../../src/engines/url'
import { rdap, certs } from '../passiveFixtures'
const target = inspectUrl('store.example.com')
it('accepts both downloadable training records for the documented hostname', () => {
  const example = (type: string) => readRecord(readFileSync('docs/examples/training-' + type + '.json'))
  expect(registration(example('rdap'), target).registrar).toBe('Training Registrar')
  const items = certificates(example('certificates'), target)
  expect(items[0]).toMatchObject({
    exact: true,
    issuer: 'Training CA',
    end: '2022-06-01T00:00:01.000Z',
  })
  expect(historyOf({ certs: items }).hostSeen).toBe('2021-06-05T00:00:01.000Z')
})
it('retains a bounded matching RDAP projection and converts event offsets', () => {
  const r = registration(rdap, target)
  expect(r).toMatchObject({
    registered: '2011-07-12T11:15:00.000Z',
    expires: '2030-07-12T10:15:00.000Z',
    registrar: 'Training Registrar',
    status: ['active'],
    source: 'Imported RDAP',
  })
  expect(JSON.stringify(r)).not.toContain('PRIVATE')
  expect(age(r.registered, Date.parse('2011-07-14T11:14:59Z'))).toBe('1 day')
  expect(age(r.registered, 0)).toBe('Unknown')
  expect(age('')).toBe('Unknown')
})
it('keeps missing values unknown, including exact host for wildcard and parent observations', () => {
  const r = registration({ ...rdap, events: [], entities: [] }, target)
  expect(r.registered).toBe('')
  expect(r.registrar).toBe('')
  const c = certificates([certs[0], { ...certs[1], observed_at: undefined }], target)
  const history = historyOf({ rdap: r, certs: c })
  expect(history.hostSeen).toBe('')
  expect(history.earliest).toBe('2019-01-01T10:00:00.000Z')
  expect(history.events[0].event).toBe('Validity begins')
  expect(historyOf({ certs: [c[1]] }).earliest).toBe('')
  expect(certificates([certs[0]], inspectUrl('a.store.example.com'))[0].match).toBe('Domain only')
})
it('separates first available CT and hostname observations and sorts historical dates', () => {
  const h = historyOf({ rdap: registration(rdap, target), certs: certificates(certs, target) })
  expect(h.events.map((e) => e.time)).toEqual(h.events.map((e) => e.time).sort())
  expect(h.hostSeen).toBe('2021-06-05T00:00:01.000Z')
  expect(h.earliest).not.toBe(h.hostSeen)
})
it.each(['2019-02-29T00:00:00Z', '2019-12-01', '2019-12-01T00:00:00', 'not a date'])(
  'rejects invalid date %s',
  (value) => {
    expect(() =>
      registration({ ...rdap, events: [{ eventAction: 'registration', eventDate: value }] }, target),
    ).toThrow()
  },
)
it('rejects unrelated domains, bad names, impossible validity and oversized input', () => {
  for (const patch of [
    { ldhName: 'other.test' },
    { unicodeName: 'example.com@evil.test' },
    { objectClassName: 'entity' },
    { events: Array(101).fill({}) },
  ])
    expect(() => registration({ ...rdap, ...patch }, target)).toThrow()
  for (const records of [
    [],
    [{}],
    Array(201).fill(certs[0]),
    [{ ...certs[0], not_after: '2000-01-01T00:00:00Z' }],
    [{ ...certs[0], name_value: '*.other.example.com' }],
    [{ ...certs[0], dns_names: Array(101).fill('example.com') }],
  ])
    expect(() => certificates(records, target)).toThrow()
})
it('checks raw byte, UTF-8, entry and depth limits before accepting documents', () => {
  const encode = (x: unknown) => new TextEncoder().encode(JSON.stringify(x))
  expect(readRecord(encode(rdap))).toEqual(rdap)
  for (const bytes of [
    new Uint8Array(1048577),
    new Uint8Array([0xff]),
    encode(Array(21000).fill(0)),
    new TextEncoder().encode('['.repeat(17) + ']'.repeat(17)),
  ])
    expect(() => readRecord(bytes)).toThrow()
})
