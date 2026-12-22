import { limits } from '../security/policy'
import { checkJsonBudget } from './json'
import type { UrlReview } from './url'
type Target = UrlReview['result']
import { object, text, date, domain, list } from './recordFields'
import type { DnsSet, HistoryRecord } from './domainRecords'
export function readRecord(bytes: Uint8Array): unknown {
  if (bytes.byteLength > limits.intelligenceBytes) throw Error('Choose a JSON file of at most 1 MiB.')
  try {
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    checkJsonBudget(raw, 16, limits.entries)
    return JSON.parse(raw)
  } catch {
    throw Error('Expected bounded UTF-8 JSON. Check syntax, entry count and nesting depth.')
  }
}
export function registration(
  x: unknown,
  target: Target,
  source: 'Imported RDAP' | 'Registry RDAP' = 'Imported RDAP',
  registryName = 'Registry',
) {
  const expected = target.parts.registrable
  if (
    !object(x) ||
    !expected ||
    x.objectClassName !== 'domain' ||
    domain(x.ldhName ?? x.unicodeName) !== expected ||
    (x.unicodeName !== undefined && domain(x.unicodeName) !== expected)
  )
    throw Error('RDAP domain does not match the registrable domain.')
  const events = list(x.events)
  const times = (action: string) =>
    events
      .flatMap((e) => (object(e) && e.eventAction === action ? [date(e.eventDate)] : []))
      .filter(Boolean)
      .sort()
  const registered = times('registration')[0] ?? '',
    expires = times('expiration').at(-1) ?? ''
  let registrar = ''
  for (const entity of list(x.entities)) {
    if (!object(entity) || !list(entity.roles).includes('registrar')) continue
    const card = entity.vcardArray
    if (Array.isArray(card) && card[0] === 'vcard') {
      for (const field of list(card[1]))
        if (Array.isArray(field) && field[0] === 'fn') registrar = text(field[3])
    }
    if (!registrar && text(entity.handle)) registrar = 'Handle · ' + text(entity.handle)
    if (registrar) break
  }
  const status = list(x.status, 64)
    .map((v) => text(v, 100))
    .filter(Boolean)
  const updated = times('last changed').at(-1) ?? ''
  const nameservers = [
    ...new Set(
      list(x.nameservers)
        .map((n) => (object(n) ? domain(n.ldhName ?? n.unicodeName) : ''))
        .filter(Boolean),
    ),
  ]
  const signed = object(x.secureDNS) ? x.secureDNS.delegationSigned : undefined
  const dnssec =
    typeof signed === 'boolean' ? (signed ? 'Signed delegation' : 'Unsigned delegation') : 'Unknown'
  const registry = source === 'Registry RDAP' ? registryName : text(x.registry)
  if (
    !registered &&
    !expires &&
    !updated &&
    !registrar &&
    !status.length &&
    !nameservers.length &&
    dnssec === 'Unknown'
  )
    throw Error('No supported registration fields found.')
  return {
    domain: expected,
    registered,
    expires,
    registrar,
    status,
    source,
    updated,
    nameservers,
    registry,
    dnssec,
    retrieved: source === 'Registry RDAP' ? new Date().toISOString() : date(x.retrieved_at),
    loaded: new Date().toISOString(),
  }
}
export function certificates(x: unknown, target: Target) {
  const host = target.host,
    root = target.parts.registrable
  if (!root || !Array.isArray(x) || !x.length || x.length > limits.certificates)
    throw Error('Choose an array of 1–200 certificate records for a domain.')
  const parsed = x.map((record, index) => {
    if (!object(record)) throw Error('Invalid certificate record.')
    if (typeof record.name_value === 'string' && record.name_value.length > 25700)
      throw Error('Certificate name list is too long.')
    const names =
      record.dns_names ??
      (typeof record.name_value === 'string' ? record.name_value.split(/\r?\n/) : [record.common_name])
    const entries = list(names, 100).map((v) => {
      const value = text(v)
      return value.startsWith('*.') ? '*.' + domain(value.slice(2)) : domain(value)
    })
    const exact = entries.includes(host)
    const wildcard = host !== root && entries.includes('*.' + host.split('.').slice(1).join('.'))
    if (!exact && !wildcard && !entries.includes(root))
      throw Error('Certificate name does not match the host or registrable domain.')
    const issuer =
      text(record.issuer_name) ||
      (object(record.issuer)
        ? text(record.issuer.friendly_name) || text(record.issuer.name)
        : text(record.issuer))
    const start = date(record.not_before),
      end = date(record.not_after),
      seen = date(
        record.entry_timestamp ?? record.observed_at ?? record.log_timestamp ?? record.discovered_at,
      )
    if ((start && end && end < start) || (!start && !end && !seen))
      throw Error('Check certificate validity and observation dates.')
    const fingerprint = text(record.cert_sha256 ?? record.fingerprint, 100)
      .replaceAll(':', '')
      .toLowerCase()
    if (fingerprint && !/^[a-f0-9]{64}$/.test(fingerprint)) throw Error('Invalid certificate SHA-256.')
    const relevant = entries.filter(
      (n) =>
        n === host ||
        n === root ||
        n === '*.' + root ||
        (wildcard && n === '*.' + host.split('.').slice(1).join('.')),
    )
    return {
      subject: text(record.subject_name ?? record.subject ?? record.common_name, 512),
      names: [...new Set(relevant)],
      wildcard: entries.some((n) => n.startsWith('*.')),
      serial: text(record.serial_number ?? record.serial, 128),
      fingerprint,
      renewal: date(record.renewed_at),
      index: index + 1,
      issuer,
      start,
      end,
      seen,
      exact,
      match: exact ? 'Exact host' : wildcard ? 'Wildcard' : 'Domain only',
    }
  })
  const unique = new Map<string, (typeof parsed)[number]>()
  for (const cert of parsed) {
    const key = cert.fingerprint || JSON.stringify({ ...cert, index: 0 })
    const previous = unique.get(key)
    if (!previous) unique.set(key, cert)
    else {
      if (previous.exact !== cert.exact || previous.start !== cert.start || previous.end !== cert.end)
        throw Error('Conflicting records for one fingerprint.')
      if (cert.seen && (!previous.seen || cert.seen < previous.seen)) previous.seen = cert.seen
    }
  }
  return [...unique.values()]
}
export type Passive = {
  network?: ReturnType<typeof import('./ipRegistry').ipRegistration>
  rdap?: ReturnType<typeof registration>
  certs?: ReturnType<typeof certificates>
  ctSource?: string
  ctLoaded?: string
  live?: Record<string, DnsSet>
  history?: HistoryRecord
}
export function historyOf({ rdap, certs = [], ctSource = 'Imported CT', history }: Passive) {
  const events: { time: string; event: string; source: string }[] = []
  function add(time: string, event: string, source: string) {
    if (time) events.push({ time, event, source })
  }
  if (rdap) {
    add(rdap.registered, 'Domain registration', rdap.source)
    add(rdap.updated, 'Registration updated', rdap.source)
    add(rdap.expires, 'Recorded domain expiration', rdap.source)
  }
  for (const cert of certs) {
    const source = ctSource + ' #' + cert.index
    add(cert.renewal, 'Recorded renewal', source)
    add(cert.seen, 'Certificate observed · ' + cert.match, source)
    add(cert.start, 'Validity begins', source)
    add(cert.end, 'Validity ends', source)
  }
  if (history) {
    for (const entry of history.entries) {
      add(entry.first, 'First recorded · ' + entry.kind, history.source)
      if (entry.last !== entry.first) add(entry.last, 'Last recorded · ' + entry.kind, history.source)
    }
  }
  const earliest = (exact: boolean) =>
    certs
      .filter((c) => c.seen && (!exact || c.exact))
      .map((c) => c.seen)
      .sort()[0] ?? ''
  return {
    events: events.sort((a, b) => a.time.localeCompare(b.time)),
    earliest: earliest(false),
    hostSeen: earliest(true),
  }
}
export function age(time: string, now = Date.now()) {
  const elapsed = now - Date.parse(time)
  if (!Number.isFinite(elapsed) || elapsed < 0) return 'Unknown'
  const days = Math.floor(elapsed / 86400000)
  return days.toLocaleString('en-US') + (days === 1 ? ' day' : ' days')
}

// UTC calendar anniversaries, clamped to the last day of the destination month.
export function calendarAge(value: string, now = Date.now()) {
  const from = new Date(value),
    to = new Date(now)
  if (!Number.isFinite(from.getTime()) || from > to) return 'Unknown'
  const shift = (months: number) => {
    const d = new Date(from)
    d.setUTCDate(1)
    d.setUTCMonth(d.getUTCMonth() + months)
    const end = new Date(d)
    end.setUTCMonth(end.getUTCMonth() + 1, 0)
    d.setUTCDate(Math.min(from.getUTCDate(), end.getUTCDate()))
    return d.getTime()
  }
  let count = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth()
  if (shift(count) > now) count--
  const days = Math.floor((now - shift(count)) / 86400000)
  return Math.floor(count / 12) + 'y ' + (count % 12) + 'm ' + days + 'd'
}
export function remaining(value: string, now = Date.now()) {
  const delta = Date.parse(value) - now
  if (!Number.isFinite(delta)) return 'Unknown'
  if (delta <= 0) return 'Recorded date passed'
  const days = Math.ceil(delta / 86400000)
  return days + (days === 1 ? ' day' : ' days')
}
