import { FormatModel } from '../../src/engines/formats/model'
import { descriptor } from '../../src/engines/formats/registry'
import { it, expect } from 'vitest'
import {
  indicatorClass,
  contextualPdfStrings,
  collectFormatIndicators,
  mergeRanges,
  overlapsRanges,
} from '../../src/engines/formats/indicators'
import { extract } from '../../src/engines/strings'
import { limits } from '../../src/security/policy'
const text = (s: string) => new TextEncoder().encode(s)
it('preserves repeated occurrences and byte coordinates without changing default extraction', () => {
  const s = 'https://example.com café https://example.com',
    bytes = text(s)
  expect(extract(bytes).indicators[0].occurrences).toBeUndefined()
  const i = extract(bytes, 4, true).indicators[0]
  expect(i.count).toBe(2)
  expect(i.occurrences).toEqual([
    { offset: 0, size: 19 },
    { offset: text('https://example.com café ').length, size: 19 },
  ])
})
it('filters grammar occurrences independently while retaining the same literal path elsewhere', () => {
  const bytes = text('/sample/path (/sample/path)'),
    result = extract(bytes, 4, true)
  const filtered = contextualPdfStrings(result, [{ offset: 0, size: 12 }], [])
  expect(filtered.indicators).toHaveLength(1)
  expect(filtered.indicators[0]).toMatchObject({
    offset: 14,
    size: 12,
    count: 1,
    occurrences: [{ offset: 14, size: 12 }],
  })
})
it('bounds retained locations globally and reports partial coverage', () => {
  const s = extract(text('192.0.2.1\n'.repeat(limits.indicators + 10)), 4, true)
  expect(s.indicatorLimit).toBe(true)
  expect(s.indicators[0].occurrences).toHaveLength(limits.indicators)
})
it.each([
  ['192.0.2.47', 'IPv4', 'Documentation'],
  ['198.51.100.89', 'IPv4', 'Documentation'],
  ['203.0.113.1', 'IPv4', 'Documentation'],
  ['10.1.1.1', 'IPv4', 'Internal'],
  ['127.0.0.1', 'IPv4', 'Internal'],
  ['100.64.0.1', 'IPv4', 'Internal'],
  ['224.0.0.1', 'IPv4', 'Reserved'],
  ['8.8.8.8', 'IPv4', 'Structurally validated'],
  ['2001:db8::1', 'IPv6', 'Documentation'],
  ['fc00::1', 'IPv6', 'Internal'],
  ['::1', 'IPv6', 'Internal'],
  ['ff02::1', 'IPv6', 'Reserved'],
  ['https://[::1]/', 'URL', 'Internal'],
  ['https://192.0.2.47/', 'URL', 'Documentation'],
  ['billing.northline.invalid', 'Domain', 'Reserved'],
  ['billing@northline.invalid', 'Email', 'Reserved'],
  ['https://example.com/review', 'URL', 'Documentation'],
  ['printer.local', 'Domain', 'Internal'],
  ['example.org.evil.com', 'Domain', 'Candidate'],
  ['https://ns.adobe.com/c2pa/', 'URL', 'Candidate'],
])('classifies %s without contacting any destination', (value, category, classification) =>
  expect(indicatorClass(value, category).classification).toBe(classification),
)
it('keeps declared provenance namespace identifiers distinct from candidate destinations', () => {
  expect(indicatorClass('https://ns.adobe.com/c2pa/', 'URL', true)).toMatchObject({
    classification: 'Provenance-related',
    category: 'Provenance identifier',
  })
  expect(indicatorClass('https://example.com/review', 'URL', true).classification).toBe('Documentation')
})

it('excludes encoded stream bytes per occurrence while retaining an identical literal reference', () => {
  const bytes = text('192.0.2.47 opaque 192.0.2.47'),
    strings = extract(bytes, 4, true)
  const result = contextualPdfStrings(strings, [], [], [{ offset: 0, size: 10 }])
  expect(result.indicators[0]).toMatchObject({ offset: 18, count: 1 })
  expect(
    overlapsRanges(
      mergeRanges([
        { offset: 10, size: 10 },
        { offset: 4, size: 10 },
      ]),
      { offset: 8, size: 20 },
    ),
  ).toBe(true)
})
it('preserves actual distinct context for repeated evidence instead of reusing its first row', () => {
  const bytes = text('first https://example.com/\0' + '\0'.repeat(250) + 'second https://example.com/')
  const m = new FormatModel(descriptor('PDF'), 'a'.repeat(64), bytes.length),
    rows = collectFormatIndicators(m, bytes)
  const i = rows.find((i) => i.category === 'URL')!
  expect(i.occurrences).toHaveLength(2)
  expect(i.occurrences[0].context).toContain('first')
  expect(i.occurrences[0].context).not.toContain('second')
  expect(i.occurrences[1].context).toContain('second')
  expect(i.occurrences[1].context).not.toContain('first')
})
