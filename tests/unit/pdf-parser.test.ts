import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { parsePdf } from '../../src/engines/formats/pdf/parser'
import { structure } from '../../src/engines/structure'
import { FormatBudget } from '../../src/engines/formats/budget'

const sha256 = 'aa2c4be6ad1cd8ffeebdec713cac255e26aa588e5077d12f32d8f1228a272b59'
const bytes = readFileSync(new URL('../fixtures/invoice-lab.pdf', import.meta.url))
const input = { bytes, sha256, format: 'PDF', structure: structure(bytes, 'PDF') }
it('parses the exact harmless invoice, real action-to-stream relationship and both attachments without execution', async () => {
  const result = await parsePdf(input)
  expect(result.pdf.version).toBe('1.3')
  expect(result.pdf.xref.valid).toBe(true)
  expect(result.pdf.pages).toBe(1)
  expect(result.pdf.encryption).toBe('not-detected')
  expect(result.pdf.objects).toHaveLength(16)
  expect(result.pdf.objects.filter((o) => o.active)).toHaveLength(16)
  const action = result.pdf.actions.find((a) => a.object === '10 0')
  expect(action).toMatchObject({
    kind: 'JavaScript',
    automatic: true,
    target: '9 0',
    javascript: 'comment-only',
  })
  expect(action?.text?.trim()).toBe(
    '/* ANALYSIS-LAB-2026: benign no-op; synthetic JavaScript indicator. */',
  )
  const from = result.pdf.objects.find((o) => o.number === 10)!,
    to = result.pdf.objects.find((o) => o.number === 9)!
  expect(result.relationships).toContainEqual(
    expect.objectContaining({ from: from.evidenceId, to: to.evidenceId, type: 'references' }),
  )
  const script = result.artifacts.find((a) => a.id === action?.artifactId)!
  expect(script.coordinateSpace).toBe('decoded')
  expect(script.origin?.kind).toBe('file')
  expect(script.transformations.map((t) => t.method)).toEqual(['FlateDecode'])
  expect(result.pdf.attachments.map((a) => a.name)).toEqual(
    expect.arrayContaining(['billing-reference.json', 'Content Credentials']),
  )
  expect(result.pdf.attachments.find((a) => a.name === 'Content Credentials')?.role).toBe('provenance')
  const json = result.artifacts.find(
    (a) => a.id === result.pdf.attachments.find((a) => a.name === 'billing-reference.json')?.artifactId,
  )!
  const text = new TextDecoder().decode(json.bytes)
  expect(text).toContain('billing.northline.invalid')
  expect(text).toContain('192.0.2.47')
  expect(
    result.pdf.decodedLiterals.some((d) => d.preview === 'ANALYSIS-LAB-2026 synthetic marker'),
  ).toBe(true)
  expect(result.pdf.nameRanges.length).toBeGreaterThan(30)
  expect(result.warnings.filter((w) => w.code !== 'limit')).toEqual([])
  expect(
    result.indicators.some((i) => i.original === '192.0.2.47' && i.classification === 'Documentation'),
  ).toBe(true)
  expect(
    result.indicators.some(
      (i) => i.original.includes('northline.invalid') && i.classification === 'Reserved',
    ),
  ).toBe(true)
  expect(result.indicators.some((i) => i.original === '/Type')).toBe(false)
  expect(result.indicators.some((i) => i.category === 'Linux path')).toBe(false)
  expect(result.indicators.some((i) => i.original === 'e.oNcDT')).toBe(false)
})
it('retains independently parsed prefix evidence at a configured PDF object cap', async () => {
  const result = await parsePdf(input, new FormatBudget({ objects: 2 }))
  expect(result.pdf.objects.length).toBeLessThanOrEqual(2)
  expect(result.warnings.some((w) => w.code === 'limit')).toBe(true)
  expect(result.coverage).toBe('partial')
})
