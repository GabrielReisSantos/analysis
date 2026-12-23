import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { analyzeFormat } from '../../src/engines/formats/registry'
import { structure } from '../../src/engines/structure'
import { identify } from '../../src/engines/identification'
import { hashes, entropy } from '../../src/engines/metrics'
import { extract } from '../../src/engines/strings'
import { newCase } from '../../src/engines/case'
import { buildReport, sections, serialize } from '../../src/engines/reports'
import { redact, type Review } from '../../src/engines/redaction'
import type { Analysis } from '../../src/workers/protocol'
async function fixture() {
  const bytes = new Uint8Array(readFileSync(new URL('../fixtures/invoice-lab.pdf', import.meta.url))),
    digests = await hashes(bytes),
    s = structure(bytes, 'PDF')
  const data: Analysis = {
    bytes,
    digests,
    structure: s,
    identity: identify(bytes, 'invoice.pdf'),
    strings: extract(bytes, 4, true),
    minimum: 4,
    date: new Date().toISOString(),
    distribution: entropy(bytes, 1024),
    formatAnalysis: await analyzeFormat({
      bytes,
      sha256: digests['SHA-256'],
      format: 'PDF',
      structure: s,
    }),
  }
  return { data, file: new File([bytes], 'invoice.pdf'), findings: [] }
}
it('projects real PDF findings, parent transformations and distinct occurrence coordinates without buffers or PE headings', async () => {
  const w = await fixture(),
    c = newCase()
  const r = buildReport({
    c,
    w,
    events: [],
    selected: [],
    enabled: sections,
    version: '1.6.1',
    branded: true,
    generated: new Date().toISOString(),
  })
  expect(r.sections.map((g) => g.title)).not.toContain('PE and ELF findings')
  const json = JSON.stringify(r)
  expect(json).toContain('PDF-001 v1.0')
  expect(json).toContain('comment-only')
  expect(json).toContain('FlateDecode')
  expect(json).toContain('decoded')
  expect(json).toContain('Documentation')
  expect(json).toContain('authenticity unverified')
  expect(json).toContain('ANALYSIS-LAB-2026 synthetic marker')
  expect(json).not.toMatch(/"bytes"|"buffer"/)
  const indicators = r.sections.find((s) => s.title === 'Candidate indicators')!
  expect(
    indicators.rows.some(
      (row) => row[1].startsWith('/Type') || row[1].startsWith('/Catalog') || row[1].startsWith('/F1'),
    ),
  ).toBe(false)
})
it('respects PDF report field exclusions in every serializer and leaves source evidence intact', async () => {
  const w = await fixture(),
    c = newCase(),
    before = w.data.formatAnalysis!.pdf!.decodedLiterals[0].preview
  const review: Review = { exclude: ['Indicators', 'Filenames', 'Extracted strings'], literals: '' }
  const r = redact(
    buildReport({
      c,
      w,
      review,
      events: [],
      selected: [],
      enabled: sections,
      version: '1.6.1',
      branded: false,
      generated: new Date().toISOString(),
    }),
    c,
    review,
    ['invoice.pdf'],
  ).report
  for (const format of ['JSON', 'CSV', 'Markdown', 'HTML'] as const) {
    const text = serialize(r, format)
    expect(text).not.toContain('northline')
    expect(text).not.toContain('billing-reference.json')
    expect(text).not.toContain('ANALYSIS-LAB-2026 synthetic marker')
  }
  expect(w.data.formatAnalysis!.pdf!.decodedLiterals[0].preview).toBe(before)
})
