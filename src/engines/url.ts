import rules from '../data/public_suffix_list.dat?raw'
import { defang } from './indicators'
import { limits } from '../security/policy'
import type { Origin } from './decoder'

export const pslVersion = '20260129.1928-1'
const suffixes = new Map<string, boolean>()
export function* unpackRules() {
  for (const row of rules.split('\n')) {
    const [tail, labels] = row.split('=')
    if (labels && tail.startsWith('.')) {
      for (const label of labels.split(',')) yield label + tail
    } else yield row
  }
}
function loadRules() {
  if (suffixes.size) return
  let isPrivate = false
  for (const line of unpackRules()) {
    if (line.includes('===BEGIN PRIVATE DOMAINS===')) isPrivate = true
    const rule = line.trim()
    if (!rule || rule.startsWith('//')) continue
    const prefix = rule.match(/^!|^\*\./)?.[0] ?? ''
    const name = rule.slice(prefix.length)
    const ascii = /\P{ASCII}/u.test(name) ? new URL('https://' + name).hostname : name
    suffixes.set(prefix + ascii, isPrivate)
  }
}
export function domainParts(host: string) {
  const labels = host.split('.')
  const ip = host.startsWith('[') || /^\d+(?:\.\d+){3}$/.test(host)
  if (ip || labels.length < 2)
    return { ip, registrable: '', subdomain: '', suffix: '', known: false, privateRule: false }
  loadRules()
  let n = 1,
    known = false,
    privateRule = false
  for (let i = 0; i < labels.length; i++) {
    const tail = labels.slice(i).join('.')
    const rule = ['!' + tail, tail, '*.' + labels.slice(i + 1).join('.')].find((x) => suffixes.has(x))
    if (rule) {
      known = true
      privateRule = !!suffixes.get(rule)
      n = labels.length - i - Number(rule.startsWith('!'))
      break
    }
  }
  return {
    ip,
    registrable: labels.length > n ? labels.slice(-n - 1).join('.') : '',
    subdomain: labels.slice(0, -n - 1).join('.'),
    suffix: labels.slice(-n).join('.'),
    known,
    privateRule,
  }
}

// RFC 3492 section 6.2. Only decode short A-labels already validated by the URL parser.
function unicodeLabel(label: string) {
  if (!label.startsWith('xn--')) return label
  const input = label.slice(4)
  let pos = input.lastIndexOf('-') + 1
  const points = Array.from(input.slice(0, Math.max(0, pos - 1)), (c) => c.charCodeAt(0))
  let n = 128,
    i = 0,
    bias = 72
  while (pos < input.length) {
    const old = i
    let weight = 1
    for (let k = 36; ; k += 36) {
      const code = input.charCodeAt(pos++)
      const digit = code >= 97 ? code - 97 : code - 22
      if (!Number.isInteger(digit) || digit < 0 || digit >= 36) throw Error('Invalid Punycode.')
      i += digit * weight
      if (!Number.isSafeInteger(i)) throw Error('Invalid Punycode.')
      const threshold = Math.min(26, Math.max(1, k - bias))
      if (digit < threshold) break
      weight *= 36 - threshold
    }
    const len = points.length + 1
    let delta = Math.floor((i - old) / (old === 0 ? 700 : 2))
    delta += Math.floor(delta / len)
    let k = 0
    while (delta > 455) {
      delta = Math.floor(delta / 35)
      k += 36
    }
    bias = k + Math.floor((36 * delta) / (delta + 38))
    n += Math.floor(i / len)
    i %= len
    if (n > 0x10ffff) throw Error('Invalid Punycode.')
    points.splice(i++, 0, n)
  }
  return String.fromCodePoint(...points)
}
const lookalikes: Record<string, string> = {
  а: 'a',
  е: 'e',
  і: 'i',
  о: 'o',
  р: 'p',
  с: 'c',
  у: 'y',
  х: 'x',
  ѕ: 's',
  ӏ: 'l',
  α: 'a',
  ο: 'o',
  ρ: 'p',
  ν: 'v',
  τ: 't',
  ι: 'i',
  κ: 'k',
}
const brands = ['paypal', 'microsoft', 'google', 'apple', 'amazon', 'github', 'dropbox', 'netflix']
function restore(text: string) {
  return text
    .trim()
    .replace(/^hxxp/i, 'http')
    .replaceAll('[.]', '.')
    .replaceAll('(.)', '.')
    .replaceAll('[:] ', ':')
    .replaceAll('[:]', ':')
    .replaceAll('[@]', '@')
}
export function candidate(text: string) {
  if (text.length > limits.url) return ''
  const match = text.match(/(?:h(?:tt|xx)ps?|ftp)(?::|\[:\])\/\/[^\s<>"']+/i)
  if (match) return match[0]
  const bare = restore(text)
  if (!/[\s@]/.test(bare) && bare.split('/')[0].includes('.') && !bare.includes('://'))
    return text.trim()
  return ''
}
function parse(raw: string) {
  const input = restore(raw)
  if (!input || raw.length > limits.url || /\p{Cc}/u.test(input))
    throw Error('Enter one URL or hostname, up to 8,192 characters.')
  const explicit = /^(?:https?|ftp):\/\//i.test(input)
  if (!explicit && (/^[a-z][\w+.-]*:(?!\d+(?:[/?#]|$))/i.test(input) || input.startsWith('/')))
    throw Error('Use an HTTP, HTTPS or FTP URL or a hostname.')
  let u: URL
  try {
    u = new URL(explicit ? input : 'https://' + input)
  } catch {
    throw Error('Check the host, scheme and port. The address was not opened.')
  }
  const host = u.hostname.replace(/\.$/, '')
  if (!host || host.length > 253 || host.split('.').some((x) => !x || x.length > 63))
    throw Error('Invalid hostname or label length.')
  return { u, host, explicit }
}

export type Observation = { title: string; explanation: string }
export function inspectUrl(raw: string) {
  const { u, host, explicit } = parse(raw)
  const parts = domainParts(host)
  const unicode = host.split('.').map(unicodeLabel).join('.')
  const confusables = [...new Set(Array.from(unicode).filter((c) => lookalikes[c]))].map(
    (c) =>
      c +
      ' (U+' +
      c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0') +
      ') resembles ' +
      lookalikes[c],
  )
  const observations: Observation[] = []
  function note(title: string, explanation: string) {
    observations.push({ title, explanation })
  }
  const credentials = Boolean(u.username || u.password)
  if (credentials)
    note(
      'Embedded credentials',
      'Text before the final @ belongs to user information. The actual host follows it. Credentials were withheld.',
    )
  if (!explicit)
    note('Inferred scheme', 'HTTPS was assumed to parse a bare hostname. No connection was attempted.')
  if (parts.ip)
    note(
      'IP literal',
      'An address replaces the domain name. There is no registrable domain to identify.',
    )
  if (u.port)
    note(
      'Non-default port',
      'The explicit port differs from the scheme default. Custom services may use it legitimately.',
    )
  if (unicode !== host)
    note(
      'Internationalised hostname',
      'ASCII A-labels can represent ordinary non-English names. Compare the Unicode and ASCII forms.',
    )
  if (confusables.length)
    note(
      'Lookalike characters',
      'Selected Greek or Cyrillic letters resemble Latin characters. The mapping is illustrative and incomplete.',
    )
  if (
    unicode
      .split('.')
      .some(
        (label) =>
          /\p{Script=Latin}/u.test(label) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(label),
      )
  )
    note(
      'Mixed scripts',
      'A single label combines Latin and Greek or Cyrillic characters. Verify the intended spelling independently.',
    )
  const skeleton = Array.from(unicode, (c) => lookalikes[c] ?? c).join('')
  for (const brand of brands) {
    if (skeleton.includes(brand) && parts.registrable !== brand + '.com')
      note(
        'Brand reference · ' + brand,
        'The name resembles a familiar brand outside its example .com domain. This simple text match cannot establish ownership or impersonation.',
      )
  }
  if (/%25[0-9a-f]{2}|%(?:2f|3a|40|5c|00|0a|0d)|%(?![\da-f]{2})|\\/i.test(raw))
    note(
      'Encoded or ambiguous delimiters',
      'Escaped separators, repeated encoding, backslashes or incomplete escapes can obscure how a URL is parsed.',
    )
  if (/[\u202a-\u202e\u2066-\u2069]/u.test(raw))
    note(
      'Directional controls',
      'Bidirectional controls can change visual ordering. Prefer the ASCII host.',
    )
  const shortener = [
    'bit.ly',
    't.co',
    'tinyurl.com',
    'goo.gl',
    'is.gd',
    'ow.ly',
    'buff.ly',
    'rebrand.ly',
    'lnkd.in',
    'youtu.be',
  ].includes(host.replace(/^www\./, ''))
  if (shortener)
    note('Known shortener', 'This service can hide the final destination. No expansion was attempted.')
  const parameters: { name: string; sensitive: boolean }[] = []
  let mismatch = false
  const nested: string[] = []
  let sensitive = 0,
    count = 0
  const queue = [{ u, depth: 0 }]
  for (const entry of queue) {
    if (entry.depth >= 2) continue
    let inspected = 0
    for (const [key, value] of entry.u.searchParams) {
      if (++inspected > 32) break
      if (entry.depth === 0) {
        count++
        const flagged =
          /token|key|auth|secret|pass|session|code|email|redirect|signature|jwt|credential|password|bearer/i.test(
            key,
          )
        if (flagged) sensitive++
        parameters.push({
          name: /^[a-zA-Z0-9_.-]{1,64}$/.test(key) ? defang(key) : '[hidden name]',
          sensitive: flagged,
        })
      }
      if (nested.length >= 6 || value.length > 2048) continue
      let v = value
      for (let round = 0; round < 3; round++) {
        if (/^(?:https?|hxxps?|ftp)(?::|\[:\])\/\//i.test(v)) {
          try {
            const child = parse(v)
            if ((domainParts(child.host).registrable || child.host) !== (parts.registrable || host))
              mismatch = true
            nested.push('Level ' + (entry.depth + 1) + ' · ' + defang(child.host))
            queue.push({ u: child.u, depth: entry.depth + 1 })
          } catch {
            /* Ignore invalid embedded addresses. */
          }
          break
        }
        if (!v.includes('%')) break
        try {
          v = decodeURIComponent(v)
        } catch {
          break
        }
      }
    }
  }
  if (nested.length)
    note(
      'Nested destinations',
      'An embedded address can be used for redirection or tracking. Only hostnames are shown. No redirect was followed.',
    )
  if (mismatch)
    note(
      'Destination domain mismatch',
      'A nested address uses a different registrable domain. Verify the intended destination independently.',
    )
  if (sensitive)
    note(
      'Sensitive parameter names',
      'Named fields may carry tokens or identifiers. Values are withheld. Avoid sharing the original.',
    )
  const safe = defang(u.protocol + '//' + host + (u.port ? ':' + u.port : '') + u.pathname)
  return {
    parts,
    host,
    unicode,
    confusables,
    observations,
    parameters,
    shortener,
    length: Array.from(raw).length,
    extension: u.pathname.match(/\.([a-z0-9]{1,16})$/i)?.[1]?.toLowerCase() ?? '',
    fragmentLength: u.hash.slice(1).length,
    credentials,
    nested,
    sensitive,
    count,
    display: safe + (u.search ? '?[masked]' : '') + (u.hash ? '#[masked]' : ''),
    scheme: u.protocol.slice(0, -1),
    port: u.port || { 'https:': '443', 'http:': '80', 'ftp:': '21' }[u.protocol] + ' · default',
    path: defang(u.pathname),
    fragment: !!u.hash,
  }
}
export type ListingPosition = {
  history: { items: number[]; index: number }
  selected: number
  page: number
  query: string
  scroll: number
}
export type ReverseOrigin = ListingPosition & {
  view: 'Disassembly' | 'Functions' | 'Cross-References'
  instruction: { offset: number; size: number }
  routine?: { name: string; offset: number }
}
export type UrlOrigin = Origin & {
  fileSize?: number
  page?: 'strings' | 'ioc' | 'notebook' | 'reverse' | 'findings'
  notebookId?: string
  reverse?: ReverseOrigin
}
export type UrlReview = {
  id: string
  inspected: string
  passive?: import('./passive').Passive
  original: string
  origin?: UrlOrigin
  result: ReturnType<typeof inspectUrl>
}
