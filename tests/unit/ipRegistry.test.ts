import { it, expect } from 'vitest'
import { allocation, ipRegistration } from '../../src/engines/ipRegistry'
import { historical } from '../../src/engines/domainRecords'
it('matches only eligible address blocks locally, including compressed IPv6', () => {
  expect(allocation('8.8.8.8')?.registry).toBe('ARIN')
  expect(allocation('193.0.6.1')?.registry).toBe('RIPE NCC')
  expect(allocation('2606:4700::1111')?.registry).toBe('ARIN')
  expect(allocation('2001:4860:0:0:0:0:0:1')?.value).toBe(allocation('2001:4860::1')?.value)
  for (const ip of [
    '127.1',
    '10.0.0.1',
    '172.31.0.1',
    '192.168.3.1',
    '0.0.0.0',
    '192.0.2.1',
    '100.64.0.1',
    '169.254.1.1',
    '224.1.2.3',
    '::1',
    '::ffff:7f00:1',
    'fe80::1',
    '2001:db8::1',
    'fc00::1',
    '2606:::1',
    'a',
    '01.1.1.1',
  ])
    expect(allocation(ip)).toBeUndefined()
})
it('requires a matching public answer, version and ordered IP network range', () => {
  const rows = historical(
    {
      source: 'Synthetic',
      domain: 'example.org',
      dns: [{ name: 'example.org', type: 'A', value: '8.8.8.8' }],
    },
    'example.org',
  ).rows
  const x = {
    name: 'Training',
    ipVersion: 'v4',
    objectClassName: 'ip network',
    startAddress: '8.8.8.0',
    endAddress: '8.8.8.255',
  }
  expect(ipRegistration(x, [], rows)).toMatchObject({ kind: 'history', record: { name: 'Training' } })
  expect(ipRegistration(x, rows)).toMatchObject({ kind: 'live' })
  for (const patch of [
    { ipVersion: 'v6' },
    { startAddress: '8.8.8.9' },
    { endAddress: '8.8.7.255' },
    { name: '' },
    { objectClassName: 'domain' },
    { startAddress: '10.0.0.1' },
  ])
    expect(() => ipRegistration({ ...x, ...patch }, rows)).toThrow()
})
