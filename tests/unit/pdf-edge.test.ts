import { it, expect } from 'vitest'
import { parsePdf, classifyScript } from '../../src/engines/formats/pdf/parser'
import { structure } from '../../src/engines/structure'
import { compressedPdf, pdfFile, pdfStream, joinPdf } from '../fixtures/pdf'
import { FormatBudget } from '../../src/engines/formats/budget'
const input = (bytes: Uint8Array) => ({
  bytes,
  sha256: 'a'.repeat(64),
  format: 'PDF',
  structure: structure(bytes, 'PDF'),
})
it('parses xref and compressed object streams with decoded evidence coordinates', async () => {
  const r = await parsePdf(input(compressedPdf()))
  expect(r.pdf.xref.valid).toBe(true)
  expect(r.pdf.catalog).toBe('1 0')
  expect(r.pdf.pages).toBe(0)
  const o = r.pdf.objects.find((o) => o.number === 1)!
  expect(o.source.kind).toBe('artifact')
  expect(o.objectStream).toEqual({ container: 3, index: 0 })
  expect(o.active).toBe(true)
  expect(r.warnings).toEqual([])
})
it('does not activate a compressed object at a different xref index', async () => {
  const r = await parsePdf(input(compressedPdf(true)))
  expect(r.pdf.objects.find((o) => o.number === 1)?.active).toBe(false)
  expect(r.pdf.catalog).toBeUndefined()
})
it('detects direct and nested additional actions without executing source text', async () => {
  const r = await parsePdf(
    input(
      pdfFile([
        '<< /Type /Catalog /Pages 2 0 R /OpenAction << /S /JavaScript /JS (/* no-op */) >> >>',
        '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
        '<< /Type /Page /Parent 2 0 R /AA << /O << /S /URI /URI (https://example.com/) >> >> >>',
      ]),
    ),
  )
  expect(r.pdf.actions.map((a) => [a.kind, a.automatic, a.javascript])).toEqual([
    ['JavaScript', true, 'comment-only'],
    ['URI', true, undefined],
  ])
  expect(r.evidence.find((e) => e.id === r.pdf.actions[0].evidenceId)?.label).toBe(
    'PDF JavaScript action',
  )
})
it('detects encrypted content without decoding or interpreting action strings', async () => {
  const r = await parsePdf(
    input(
      pdfFile(
        [
          '<< /Type /Catalog /OpenAction 2 0 R >>',
          '<< /S /JavaScript /JS (/* opaque */) >>',
          pdfStream('plain-looking bytes'),
        ],
        ' /Encrypt << /Filter /Standard >>',
      ),
    ),
  )
  expect(r.pdf.encryption).toBe('present')
  expect(r.artifacts).toHaveLength(1)
  expect(r.pdf.actions[0].javascript).toBe('unavailable')
})
it('retains independent structure for unsupported filters and invalid stream lengths', async () => {
  const r = await parsePdf(
    input(
      pdfFile([
        '<< /Type /Catalog >>',
        pdfStream('opaque', '/Filter /LZWDecode'),
        '<< /Length 200000 >>\nstream\nx\nendstream',
      ]),
    ),
  )
  expect(r.pdf.catalog).toBe('1 0')
  expect(r.warnings.some((w) => w.code === 'unsupported')).toBe(true)
  expect(r.pdf.objects.find((o) => o.number === 2)?.stream?.coverage).toBe('unsupported')
})
it('bounds a page cycle and cross-reference revision loop', async () => {
  const base = pdfFile([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 0 /Kids [2 0 R] >>',
  ])
  const at = base.length,
    oldXref = Number(new TextDecoder().decode(base).match(/startxref\s+(\d+)/)![1])
  const bytes = joinPdf([
    base,
    'xref\n0 1\n0000000000 65535 f \ntrailer\n<< /Size 3 /Root 1 0 R /Prev ' +
      oldXref +
      ' /XRefStm ' +
      at +
      ' >>\nstartxref\n' +
      at +
      '\n%%EOF\n',
  ])
  const r = await parsePdf(input(bytes))
  expect(r.warnings.some((w) => w.message.includes('Circular'))).toBe(true)
  expect(r.pdf.pages).toBe(0)
})
it('does not claim a comment-only prefix represents an entire long script', async () => {
  const r = await parsePdf(
    input(
      pdfFile([
        '<< /Type /Catalog /OpenAction 2 0 R >>',
        '<< /S /JavaScript /JS 3 0 R >>',
        pdfStream('// ' + 'a'.repeat(66000) + '\n/* tail */'),
      ]),
    ),
  )
  expect(r.pdf.actions[0].javascript).toBe('incomplete')
})
it.each([
  ['/* comment */', 'comment-only'],
  ['// comment\u2028text', 'non-comment-text'],
  ['/* incomplete', 'non-comment-text'],
  ['"//text"', 'non-comment-text'],
  ['  ', 'empty'],
])('conservatively classifies inert source text', (text, result) =>
  expect(classifyScript(text)).toBe(result),
)
it('stops cancelled work and keeps incomplete analysis explicit', async () => {
  const c = new AbortController()
  c.abort()
  await expect(
    parsePdf(input(pdfFile(['<< /Type /Catalog >>'])), new FormatBudget({}, undefined, c.signal)),
  ).rejects.toThrow('cancelled')
})
