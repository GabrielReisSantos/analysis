import special from '../../data/special-ip-ranges.json'
import { extract } from '../strings'
import { defang, type Indicator } from '../indicators'
import type { Span } from '../binary'
import { FormatLimitError } from './budget'
import type { ByteLocation, FormatModel } from './model'

export type IndicatorClassification =
  | 'Candidate'
  | 'Structurally validated'
  | 'Reserved'
  | 'Internal'
  | 'Documentation'
  | 'Provenance-related'
  | 'Analyst-confirmed'
  | 'Analyst-rejected'
export type FormatIndicator = {
  id: string
  artifactId: string
  category: string
  original: string
  normalized: string
  defanged: string
  classification: IndicatorClassification
  purpose: string
  occurrences: { evidenceId: string; source: ByteLocation; context: string }[]
}
function ipv4(value: string) {
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) return
  const parts = value.split('.').map(Number)
  if (parts.some((n) => n > 255)) return
  return { normalized: parts.join('.'), number: parts.reduce((n, x) => n * 256n + BigInt(x), 0n) }
}
function ipv6(value: string) {
  try {
    const normalized = new URL('https://[' + value + ']/').hostname.slice(1, -1)
    const sides = normalized.split('::'),
      left = sides[0] ? sides[0].split(':') : [],
      right = sides[1] ? sides[1].split(':') : []
    const words =
      sides.length === 1
        ? left
        : [...left, ...Array<string>(8 - left.length - right.length).fill('0'), ...right]
    if (words.length !== 8 || words.some((w) => !/^[0-9a-f]{1,4}$/.test(w))) return
    return { normalized, number: BigInt('0x' + words.map((w) => w.padStart(4, '0')).join('')) }
  } catch {
    return
  }
}
const prefixes = [
  ...special.ipv4.map((entry) => ({ ...entry, bits: 32 })),
  ...special.ipv6.map((entry) => ({ ...entry, bits: 128 })),
]
  .map((entry) => {
    const [ip, size] = entry.prefix.split('/'),
      length = Number(size),
      value = entry.bits === 32 ? ipv4(ip) : ipv6(ip)
    if (!value || !Number.isInteger(length) || length < 0 || length > entry.bits)
      throw new Error('Invalid pinned address registry')
    const shift = BigInt(entry.bits - length)
    return { ...entry, length, shift, network: value.number >> shift }
  })
  .sort((a, b) => b.length - a.length)
export function provenanceIdentifier(value: string) {
  return (
    /^urn:(?:c2pa|uuid):/i.test(value) ||
    /^c2pa\.(?:claim|assertions?|signature|actions?|metadata|hash|ingredient|thumbnail|cloud|soft-binding|manifest|created|opened|edited|published|converted|repackaged|deleted|transcoded|placed|removed|drawing|cropped|filtered|adjusted|resized|watermarked|icon)(?:[._:-]|$)/i.test(
      value,
    ) ||
    /^https?:\/\/ns\.adobe\.com\//i.test(value) ||
    /^https?:\/\/www\.w3\.org\/2000\/svg(?:[/#]|$)/i.test(value)
  )
}
export function indicatorClass(
  value: string,
  category: string,
  provenance = false,
): { normalized: string; classification: IndicatorClassification; purpose: string; category: string } {
  if (provenance && category === 'Linux path')
    return {
      normalized: value,
      classification: 'Provenance-related',
      category: 'Provenance token',
      purpose:
        'Path-like bytes in a declared provenance attachment; filesystem semantics are unverified.',
    }
  if (provenance && provenanceIdentifier(value))
    return {
      normalized: value,
      classification: 'Provenance-related',
      purpose: 'Structured identifier in declared provenance content; authenticity is unverified.',
      category: 'Provenance identifier',
    }
  let host = value,
    normalized = value
  if (category === 'URL')
    try {
      const url = new URL(value)
      host = url.hostname
      normalized = url.href
    } catch {
      return {
        normalized: value,
        classification: 'Candidate',
        purpose: 'Unvalidated URL syntax',
        category,
      }
    }
  else if (category === 'Email') {
    host = value.slice(value.lastIndexOf('@') + 1)
    normalized = value.slice(0, value.lastIndexOf('@') + 1) + host.toLowerCase()
  }
  if (['URL', 'Email', 'Domain'].includes(category)) {
    host = host.toLowerCase().replace(/\.$/, '')
    if (category === 'Domain')
      try {
        normalized = new URL('https://' + host).hostname
      } catch {
        normalized = host
      }
    if (/(^|\.)(?:example\.(?:com|net|org))$/.test(host))
      return {
        normalized,
        classification: 'Documentation',
        purpose: 'Reserved example domain',
        category,
      }
    if (/(^|\.)(?:invalid|test|example|alt)$/.test(host))
      return {
        normalized,
        classification: 'Reserved',
        purpose: 'Special-use domain; not an ordinary public destination',
        category,
      }
    if (/(^|\.)(?:localhost|local|internal|onion|home\.arpa)$/.test(host))
      return {
        normalized,
        classification: 'Internal',
        purpose: 'Local or special-use naming context',
        category,
      }
    if (category !== 'URL' || (!host.startsWith('[') && !ipv4(host)))
      return {
        normalized,
        classification: 'Candidate',
        purpose: 'Textual reference; ownership, reachability and use are unverified',
        category,
      }
  }
  const raw = host.replace(/^\[|\]$/g, ''),
    v4 = ipv4(raw),
    v6 = v4 ? undefined : ipv6(raw),
    parsed = v4 ?? v6,
    bits = v4 ? 32 : 128
  if (parsed) {
    const match = prefixes.find((p) => p.bits === bits && parsed.number >> p.shift === p.network)
    const n = parsed.number
    let purpose = match?.name ?? 'No matching pinned special-purpose prefix; routability is unverified'
    let classification: IndicatorClassification = 'Structurally validated'
    if (match && !match.global.startsWith('True'))
      classification = /documentation/i.test(match.name)
        ? 'Documentation'
        : /private|loopback|link.local|unique.local|shared address/i.test(match.name)
          ? 'Internal'
          : 'Reserved'
    if ((bits === 32 && n >> 28n === 14n) || (bits === 128 && n >> 120n === 255n)) {
      purpose = 'Multicast'
      classification = 'Reserved'
    }
    return {
      normalized: category === 'URL' ? normalized : parsed.normalized,
      classification,
      purpose,
      category,
    }
  }
  return {
    normalized,
    classification: 'Candidate',
    purpose: 'Pattern match only; meaning requires review',
    category,
  }
}

/** Sorted source ranges distinguish grammar tokens from candidate paths without discarding the token evidence. */
export function withinRanges(ranges: readonly Span[], position: number) {
  let lo = 0,
    hi = ranges.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (ranges[mid].offset <= position) lo = mid + 1
    else hi = mid
  }
  const span = ranges[lo - 1]
  return !!span && position < span.offset + span.size
}
export function mergeRanges(input: readonly Span[]): Span[] {
  const sorted = input.map((s) => ({ ...s })).sort((a, b) => a.offset - b.offset),
    merged: Span[] = []
  for (const span of sorted) {
    const previous = merged.at(-1)
    if (previous && span.offset <= previous.offset + previous.size)
      previous.size = Math.max(previous.size, span.offset + span.size - previous.offset)
    else merged.push(span)
  }
  return merged
}
export function overlapsRanges(ranges: readonly Span[], span: Span) {
  let lo = 0,
    hi = ranges.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (ranges[mid].offset < span.offset) lo = mid + 1
    else hi = mid
  }
  return (
    withinRanges(ranges, span.offset) ||
    !!(span.size && ranges[lo] && ranges[lo].offset < span.offset + span.size)
  )
}
export function contextualPdfStrings<T extends ReturnType<typeof extract>>(
  strings: T,
  names: readonly Span[],
  provenance: readonly Span[],
  encodedInput: readonly Span[] = [],
): T {
  const encoded = mergeRanges(encodedInput)
  const kept: Indicator[] = []
  for (const indicator of strings.indicators) {
    const spans = (
      indicator.occurrences ?? [{ offset: indicator.offset, size: indicator.size }]
    ).filter(
      (span) =>
        !withinRanges(names, span.offset) &&
        !overlapsRanges(encoded, span) &&
        !(withinRanges(provenance, span.offset) && provenanceIdentifier(indicator.value)),
    )
    if (!spans.length) continue
    kept.push({
      ...indicator,
      ...spans[0],
      count: indicator.occurrences ? spans.length : indicator.count,
      ...(indicator.occurrences ? { occurrences: spans } : {}),
    })
  }
  return {
    ...strings,
    indicators: kept,
    rows: strings.rows.map((row) => {
      if (overlapsRanges(encoded, row)) return { ...row, category: 'Encoded stream bytes' }
      // Binary search the first name at or after the row start; literal paths remain indicators.
      let lo = 0,
        hi = names.length
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        if (names[mid].offset < row.offset) lo = mid + 1
        else hi = mid
      }
      if (row.category === 'Linux path' && names[lo]?.offset < row.offset + row.size)
        return { ...row, category: 'PDF syntax / text' }
      if (withinRanges(provenance, row.offset) && provenanceIdentifier(row.value))
        return { ...row, category: 'Provenance text' }
      return row
    }),
  }
}
export function collectFormatIndicators(
  model: FormatModel,
  rootBytes: Uint8Array,
  options: {
    names?: readonly Span[]
    namesByArtifact?: ReadonlyMap<string, readonly Span[]>
    encodedByArtifact?: ReadonlyMap<string, readonly Span[]>
    provenanceRanges?: readonly Span[]
    provenanceArtifacts?: ReadonlySet<string>
  } = {},
) {
  const found: FormatIndicator[] = [],
    keys = new Map<string, FormatIndicator>()
  try {
    for (const artifact of model.artifacts) {
      model.budget.check()
      const bytes = artifact === model.root ? rootBytes : artifact.bytes
      if (!bytes) continue
      const result = extract(bytes, 4, true)
      for (const row of result.indicators) {
        for (const span of row.occurrences ?? [{ offset: row.offset, size: row.size }]) {
          if (
            withinRanges(
              options.namesByArtifact?.get(artifact.id) ??
                (artifact === model.root ? (options.names ?? []) : []),
              span.offset,
            )
          )
            continue
          if (overlapsRanges(options.encodedByArtifact?.get(artifact.id) ?? [], span)) continue
          const provenance =
            options.provenanceArtifacts?.has(artifact.id) ||
            (artifact === model.root && withinRanges(options.provenanceRanges ?? [], span.offset))
          const classified = indicatorClass(row.value, row.category, provenance)
          const location = model.source(artifact, span.offset, span.size)
          const evidence = model.record({
            artifactId: artifact.id,
            kind: classified.classification === 'Provenance-related' ? 'provenance' : 'indicator',
            label: classified.category,
            original: row.value.slice(0, 4096),
            normalized: classified.normalized.slice(0, 4096),
            location,
            confidence: 'Moderate',
            limitations: [classified.purpose, 'A static reference is not evidence of network contact.'],
          })
          const key =
            artifact.id +
            '\0' +
            row.encoding +
            '\0' +
            classified.category +
            '\0' +
            classified.normalized
          let record = keys.get(key)
          if (!record) {
            record = {
              id: evidence.id,
              artifactId: artifact.id,
              category: classified.category,
              original: row.value,
              normalized: classified.normalized,
              defanged: defang(row.value),
              classification: classified.classification,
              purpose: classified.purpose,
              occurrences: [],
            }
            keys.set(key, record)
            found.push(record)
          }
          const wide = row.encoding.startsWith('UTF-16')
          let start = Math.max(0, span.offset - 96),
            end = Math.min(bytes.length, span.offset + span.size + 96)
          if (wide) {
            if ((start - span.offset) % 2) start++
            if ((end - start) % 2) end--
          }
          const context = new TextDecoder(wide ? row.encoding : 'utf-8')
            .decode(bytes.subarray(start, end))
            .slice(0, 512)
          model.budget.charge('textCharacters', context.length)
          record.occurrences.push({
            evidenceId: evidence.id,
            source: location,
            context,
          })
        }
      }
      if (result.limited || result.clipped || result.indicatorLimit)
        model.warn('limit', 'Artifact string/indicator extraction is partial')
    }
  } catch (error) {
    if (!(error instanceof FormatLimitError)) throw error
    model.warn('limit', error.message)
  }
  return found.filter((i) => i.occurrences.length)
}
