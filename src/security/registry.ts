import type { UrlReview } from '../engines/url'
import { types, dnsResponse, question, type Query } from '../engines/domainRecords'
import { readRecord, registration, certificates, type Passive } from '../engines/passive'
import { recordServiceAttempt } from './network'
import { limits } from './policy'

type Target = UrlReview['result']
export type Service = 'RDAP' | 'CT' | Query
export function requests({ host, parts }: Target, live: boolean) {
  const { registrable: root, suffix, known, privateRule, ip } = parts
  if (
    ip ||
    !known ||
    privateRule ||
    !root ||
    /(^|\.)(?:arpa|onion|internal|local|localhost|test|invalid|example|alt|home)$/.test(root) ||
    ['verisign.com', 'verisign.net', 'certspotter.com', 'sslmate.com', 'dns.google'].includes(root) ||
    !host.split('.').every((x) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x)) ||
    !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(root)
  )
    return []
  const out: { id: Service; provider: string; url: string }[] = []
  if (live) {
    for (const id of Object.keys(types) as Query[]) {
      const q = question(root, id)
      out.push({
        id,
        provider: 'Google Public DNS',
        url:
          'https://dns.google/resolve?name=' +
          q +
          '&type=' +
          (id === 'DMARC' ? 'TXT' : id) +
          '&do=1&edns_client_subnet=0.0.0.0/0',
      })
    }
  } else {
    if (['com', 'net'].includes(suffix))
      out.push({
        id: 'RDAP',
        provider: 'Verisign RDAP',
        url: 'https://rdap.verisign.com/' + suffix + '/v1/domain/' + root,
      })
    out.push({
      id: 'CT',
      provider: 'SSLMate CT',
      url:
        'https://api.certspotter.com/v1/issuances?domain=' +
        root +
        '&expand=dns_names&expand=issuer&expand=serial_number&expand=subject_name&expand=discovered_at',
    })
  }
  return out
}

export async function lookup(target: Target, id: Service, signal: AbortSignal): Promise<Passive> {
  const request = requests(target, id !== 'RDAP' && id !== 'CT').find((x) => x.id === id)
  if (!__ENRICHMENT__ || !request || signal.aborted) throw Error()
  const { url, provider } = request
  recordServiceAttempt(provider)
  const response = await fetch(url, {
    signal,
    method: 'GET',
    mode: 'cors',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
  })
  if (
    !response.ok ||
    response.redirected ||
    !/^application\/(?:rdap\+|dns-)?json(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '') ||
    !response.body ||
    Number(response.headers.get('Content-Length')) > limits.intelligenceBytes
  )
    throw Error()
  const reader = response.body.getReader()
  const buffer = new Uint8Array(limits.intelligenceBytes)
  let offset = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    if (value.byteLength > buffer.length - offset) throw Error()
    buffer.set(value, offset)
    offset += value.length
  }
  const data = readRecord(buffer.subarray(0, offset))
  if (id === 'RDAP') return { rdap: registration(data, target, 'Registry RDAP') }
  if (id === 'CT') {
    const certs = Array.isArray(data) && !data.length ? [] : certificates(data, target)
    if (certs.some((c) => !c.names.includes(target.parts.registrable))) throw Error()
    return { certs, ctLoaded: new Date().toISOString(), ctSource: provider }
  }
  return { live: { [id]: dnsResponse(data, target.parts.registrable, id) } }
}
