import bootstrap from '../data/ip-registries.json'
import type { DnsRow } from './domainRecords'
import { object, text, date } from './recordFields'

// Local IANA bootstrap comparison only. No address ever becomes a request.
function ipv6(input: string) {
  if (!/^[\da-f:]{2,39}$/i.test(input) || !URL.canParse('https://[' + input + ']/')) return
  const [left, right] = input.split('::')
  const head = left ? left.split(':') : []
  const tail = right ? right.split(':') : []
  const words = [...head, ...Array<string>(8 - head.length - tail.length).fill('0'), ...tail]
  return BigInt('0x' + words.map((word) => word.padStart(4, '0')).join(''))
}
const prefixes = Object.entries(bootstrap.ipv6.entries)
  .flatMap(([registry, blocks]) =>
    blocks.map((block) => {
      const [ip, bits] = block.split('/')
      const shift = 128n - BigInt(bits)
      return { registry, block, shift, network: ipv6(ip)! >> shift }
    }),
  )
  .sort((a, b) => Number(a.shift - b.shift))

export function allocation(ip: string) {
  if (ip.includes(':')) {
    const value = ipv6(ip)
    if (value === undefined || value >> 96n === 0x20010db8n) return
    const entry = prefixes.find((p) => value >> p.shift === p.network)
    if (entry)
      return {
        value,
        registry: entry.registry,
        block: entry.block,
        publication: bootstrap.ipv6.publication,
      }
    return
  }
  if (!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(ip)) return
  const parts = ip.split('.').map(Number)
  const [a, b, c] = parts
  if (
    parts.some((n) => n > 255) ||
    a >= 224 ||
    [0, 10, 127].includes(a) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  )
    return
  const registry = Object.entries(bootstrap.ipv4.entries).find(([, blocks]) => blocks.includes(a))?.[0]
  if (registry)
    return {
      value: parts.reduce((sum, n) => sum * 256n + BigInt(n), 0n),
      registry,
      block: a + '.0.0.0/8',
      publication: bootstrap.ipv4.publication,
    }
}
export function addresses(rows: DnsRow[]) {
  return [
    ...new Set(rows.filter((r) => r.type === 'A' || r.type === 'AAAA').map((r) => r.value)),
  ].flatMap((ip) => {
    const match = allocation(ip)
    return match ? [{ ip, ...match }] : []
  })
}
export function ipRegistration(x: unknown, rows: DnsRow[], history: DnsRow[] = []) {
  if (!object(x) || x.objectClassName !== 'ip network') throw Error('Choose an IP network RDAP object.')
  const start = text(x.startAddress, 39),
    end = text(x.endAddress, 39)
  const first = allocation(start),
    last = allocation(end)
  const version = start.includes(':') ? 'v6' : 'v4'
  if (
    !first ||
    !last ||
    first.value > last.value ||
    version !== x.ipVersion ||
    end.includes(':') !== start.includes(':')
  )
    throw Error('Invalid public IP range.')
  const matches = (source: DnsRow[]) =>
    addresses(source).some(
      (a) =>
        a.ip.includes(':') === start.includes(':') && first.value <= a.value && a.value <= last.value,
    )
  const kind: 'live' | 'history' | undefined = matches(rows)
    ? 'live'
    : matches(history)
      ? 'history'
      : undefined
  if (!kind) throw Error('IP range must contain a public address in the selected DNS records.')
  const name = text(x.name),
    handle = text(x.handle)
  if (!name && !handle) throw Error('Missing IP registration name or handle.')
  return {
    kind,
    record: {
      name,
      handle,
      start,
      end,
      country: text(x.country, 2),
      retrieved: date(x.retrieved_at),
      loaded: new Date().toISOString(),
    },
  }
}
