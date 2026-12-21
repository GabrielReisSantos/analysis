import { date, domain, list, object, text } from './recordFields'

export const types = {
  A: 1,
  AAAA: 28,
  CNAME: 5,
  MX: 15,
  NS: 2,
  TXT: 16,
  SOA: 6,
  CAA: 257,
  DS: 43,
  DMARC: 16,
} as const
export type Query = keyof typeof types
export type DnsRow = {
  name: string
  type: string
  value: string
  ttl: number | null
  priority: number | null
}
export type DnsSet = {
  name: string
  query: string
  rows: DnsRow[]
  authenticated: boolean | null
  status: string
  at: string
}
export const question = (root: string, type: Query) => (type === 'DMARC' ? '_dmarc.' + root : root)
function owner(x: unknown) {
  return text(x).toLowerCase().replace(/\.$/, '')
}
function number(x: unknown, max: number) {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x > max)
    throw Error('Invalid DNS number.')
  return x
}
function row(name: string, type: string, raw: unknown, ttl: unknown): DnsRow {
  let value = text(raw, 2048)
  if (!value) throw Error('Invalid DNS value.')
  let priority = null
  if (type === 'MX') {
    const match = value.match(/^(\d{1,5})\s+(\S+)$/)
    if (!match) throw Error('Invalid MX record.')
    priority = number(Number(match[1]), 65535)
    value = match[2]
  }
  if (
    type === 'A' &&
    (!/^\d{1,3}(\.\d{1,3}){3}$/.test(value) || value.split('.').some((s) => +s > 255))
  )
    throw Error('Invalid IPv4 address.')
  if (type === 'AAAA' && (!/^[a-f\d:.]+$/i.test(value) || !URL.canParse('https://[' + value + ']/')))
    throw Error('Invalid IPv6 address.')
  return { name, type, value, priority, ttl: ttl === undefined ? null : number(ttl, 2147483647) }
}
export function dnsResponse(x: unknown, root: string, query: Query): DnsSet {
  const name = question(root, query)
  if (
    !object(x) ||
    !Array.isArray(x.Question) ||
    x.Question.length !== 1 ||
    !object(x.Question[0]) ||
    owner(x.Question[0].name) !== name ||
    x.Question[0].type !== types[query] ||
    (x.Status !== 0 && x.Status !== 3) ||
    x.TC === true
  )
    throw Error('Invalid DNS response.')
  const rows: DnsRow[] = []
  for (const answer of list(x.Answer, 100)) {
    if (!object(answer)) throw Error('Invalid DNS record.')
    // Ignore additional names and resolver-supplied chains. Never follow them.
    if (owner(answer.name) !== name || answer.type !== types[query]) continue
    if (answer.TTL === undefined) throw Error('Missing TTL.')
    rows.push(row(name, query === 'DMARC' ? 'TXT' : query, answer.data, answer.TTL))
  }
  if (x.Status === 3 && rows.length) throw Error('Contradictory DNS response.')
  return {
    name,
    query,
    rows,
    status: x.Status === 3 ? 'NXDOMAIN' : rows.length ? 'Answer' : 'No matching answer',
    authenticated: typeof x.AD === 'boolean' ? x.AD : null,
    at: new Date().toISOString(),
  }
}
const kinds = ['hosting', 'website', 'phishing', 'malware', 'blocklist'] as const
export function historical(x: unknown, root: string) {
  if (!object(x) || !root || domain(x.domain) !== root || !text(x.source, 120))
    throw Error('Provide a matching domain and record source.')
  const entries = list(x.observations, 100).map((o) => {
    if (!object(o) || !kinds.some((k) => k === o.kind)) throw Error('Unsupported observation.')
    const first = date(o.first_seen),
      last = date(o.last_seen)
    if (first && last && last < first) throw Error('Observation dates are out of order.')
    const ip = text(o.ip, 64)
    if (ip) row(root, ip.includes(':') ? 'AAAA' : 'A', ip, undefined)
    const asn = text(o.asn, 16)
    if (asn && !/^AS\d{1,10}$/i.test(asn)) throw Error('Invalid ASN.')
    const description = text(o.description, 512),
      provider = text(o.provider),
      country = text(o.country, 80)
    if (!description && !provider && !ip && !asn && !country) throw Error('Empty observation.')
    return {
      kind: o.kind as (typeof kinds)[number],
      first,
      last,
      ip,
      asn,
      provider,
      country,
      description,
    }
  })
  const rows = list(x.dns, 100).map((r) => {
    if (!object(r) || !Object.hasOwn(types, text(r.type)) || r.type === 'DMARC')
      throw Error('Unsupported DNS type.')
    const name = owner(r.name),
      type = text(r.type)
    if (name !== root && !(name === '_dmarc.' + root && type === 'TXT'))
      throw Error('DNS owner outside the selected domain.')
    return row(name, type, r.value, r.ttl)
  })
  if (!rows.length && !entries.length) throw Error('No supported records.')
  return {
    source: text(x.source, 120),
    at: date(x.observed_at),
    loaded: new Date().toISOString(),
    entries,
    rows,
  }
}
export type HistoryRecord = ReturnType<typeof historical>

export function mailPolicies(rows: DnsRow[]) {
  return rows.flatMap((r) => {
    if (r.type !== 'TXT') return []
    const value = r.value.replace(/"\s*"/g, '').replace(/^"|"$/g, '').trim()
    if (r.name.startsWith('_dmarc.') && /^v=DMARC1\s*;/i.test(value)) {
      const policy = value.match(/;\s*p\s*=\s*(none|quarantine|reject)\s*(?:;|$)/i)?.[1]?.toLowerCase()
      return [
        {
          title: 'DMARC',
          value,
          meaning:
            policy === 'reject'
              ? 'Requests rejection after alignment failure.'
              : policy === 'quarantine'
                ? 'Requests quarantine after alignment failure.'
                : policy === 'none'
                  ? 'Monitoring policy. No rejection requested.'
                  : 'Policy is missing or unrecognised.',
        },
      ]
    }
    if (!r.name.startsWith('_') && /^v=spf1(?:\s|$)/i.test(value)) {
      const all = value.match(/(?:^|\s)([-+?~]?)all(?:\s|$)/i)?.[1]
      return [
        {
          title: 'SPF',
          value,
          meaning:
            all === '-'
              ? 'Unmatched senders fail.'
              : all === '~'
                ? 'Unmatched senders soft-fail.'
                : all === '?'
                  ? 'Unmatched senders are neutral.'
                  : all === undefined
                    ? 'No all mechanism found.'
                    : 'The all mechanism permits any sender.',
        },
      ]
    }
    return []
  })
}
