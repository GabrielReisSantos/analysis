import { test, expect, type Page } from '../browser'
import { deflateSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { compressedPdf, pdfFile, pdfStream } from '../fixtures/pdf'
import { permitted, watchPolicy } from '../privacy/allowed'
const invoice = readFileSync(new URL('../fixtures/invoice-lab.pdf', import.meta.url))
async function open(page: Page, bytes: Uint8Array, name = 'Invoice_2026-12093.pdf') {
  await page
    .getByLabel('Open local file')
    .setInputFiles({ name, mimeType: 'application/pdf', buffer: Buffer.from(bytes) })
  await expect(page.locator('main h1')).toHaveText(name)
}
async function nav(page: Page, id: string) {
  if (page.viewportSize()!.width <= 850) await page.getByLabel('Toggle navigation').click()
  await page.locator('nav a[href="#' + id + '"]').click()
}
for (const width of [1440, 390])
  test(
    'inert invoice structure, artifacts, classified evidence and reports at ' + width,
    async ({ page, context, browserName, baseURL }, info) => {
      const unexpected: string[] = [],
        errors: string[] = []
      context.on('request', (r) => {
        if (!permitted(r, baseURL, browserName)) unexpected.push(r.url())
      })
      page.on('pageerror', (e) => errors.push(e.message))
      const policy = await watchPolicy(page, browserName)
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/')
      await open(page, invoice)
      await expect(page.getByRole('region', { name: 'PDF summary' })).toContainText(
        '1 parsed pages · 16 objects · 1 actions · 2 attachments',
      )
      await expect(page.locator('nav a[href="#reverse"]')).toHaveCount(0)
      await nav(page, 'structure')
      await expect(page.locator('main h1')).toHaveText('PDF Inspector')
      if (browserName === 'chromium')
        await page.screenshot({ path: info.outputPath('pdf-overview-' + width + '.png') })
      await page.getByRole('button', { name: 'Actions & JavaScript', exact: true }).click()
      await expect(page.locator('main')).toContainText('JavaScript · object 10 0')
      await expect(page.locator('main')).toContainText('JavaScript inspection · comment-only')
      await expect(page.locator('main')).toContainText(
        '/* ANALYSIS-LAB-2026: benign no-op; synthetic JavaScript indicator. */',
      )
      await page.getByRole('button', { name: 'Inspect source artifact', exact: true }).click()
      const inspector = page.getByRole('region', { name: 'Artifact byte inspector' })
      await expect(inspector).toContainText('decoded offset 0x00000000')
      await expect(inspector).toContainText('FlateDecode')
      await inspector.getByRole('button', { name: /Open encoded parent in Hex/ }).click()
      await expect(page.locator('main h1')).toHaveText('Hex Explorer')
      await nav(page, 'structure')
      await page.getByRole('button', { name: 'References', exact: true }).click()
      await page.getByRole('button', { name: 'Inspect PDF object 10 0', exact: true }).focus()
      await page.getByRole('button', { name: 'Inspect PDF object 10 0', exact: true }).press('Enter')
      await expect(page.locator('.pdf-inspector')).toContainText('Object 10 0')
      await page.getByRole('button', { name: 'Attachments', exact: true }).click()
      await expect(page.locator('main')).toContainText('billing-reference.json')
      await expect(page.locator('main')).toContainText('Content Credentials')
      await expect(page.locator('main')).toContainText(
        'Declared C2PA provenance · authenticity unverified',
      )
      await page.getByRole('button', { name: 'Decoded text', exact: true }).click()
      await expect(page.locator('main')).toContainText('ANALYSIS-LAB-2026 synthetic marker')
      if (browserName === 'chromium')
        await page.screenshot({ path: info.outputPath('pdf-decoded-' + width + '.png') })
      await nav(page, 'ioc')
      await page.getByLabel('Search PDF records').fill('192.0.2.47')
      await expect(page.locator('.pdf-inspector')).toContainText('Documentation')
      await expect(page.locator('.pdf-inspector')).toContainText('192[.]0[.]2[.]47')
      await page.getByLabel('Search PDF records').fill('Linux path')
      await expect(page.locator('main')).toContainText('No matching records were retained')
      await page.getByLabel('Search PDF records').fill('/Type')
      await expect(page.locator('main')).toContainText('No matching records were retained')
      await page.getByLabel('Search PDF records').fill('northline.invalid')
      await expect(page.locator('.pdf-inspector')).toContainText('Reserved')
      if (browserName === 'chromium')
        await page.screenshot({ path: info.outputPath('pdf-indicators-' + width + '.png') })
      await nav(page, 'findings')
      const findings = page.getByRole('region', { name: 'PDF format findings' })
      await expect(findings).toContainText('Declared JavaScript action')
      await findings.getByText('Declared C2PA provenance attachment', { exact: true }).click()
      await expect(findings).toContainText('Their presence is not a malicious indicator')
      await nav(page, 'reports')
      await page.getByRole('button', { name: 'Preview report', exact: true }).click()
      await expect(page.locator('.paper')).toContainText('PDF analysis')
      await expect(page.locator('.paper')).toContainText('Format findings')
      await expect(page.locator('.paper')).not.toContainText('PE and ELF findings')
      await page
        .getByRole('checkbox', { name: 'I reviewed the preview and approve this export' })
        .check()
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name: 'Download JSON', exact: true }).click()
      const path = await (await download).path(),
        report = JSON.parse(readFileSync(path!, 'utf8'))
      const pdf = report.sections.find((s: { title: string }) => s.title === 'PDF analysis')
      expect(pdf.rows.some((r: string[]) => r.join(' ').includes('bas-pdf / 1'))).toBe(true)
      expect(pdf.rows.some((r: string[]) => r.join(' ').includes('FlateDecode'))).toBe(true)
      expect(report.sections.some((s: { title: string }) => s.title === 'PE and ELF findings')).toBe(
        false,
      )
      expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
        true,
      )
      expect(await page.locator('iframe,object,embed')).toHaveCount(0)
      expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
      expect(unexpected).toEqual([])
      expect(errors).toEqual([])
      await policy()
    },
  )
test('real worker supports xref/object streams and leaves unsupported/encrypted content inert', async ({
  page,
}) => {
  await page.goto('/')
  await open(page, compressedPdf(), 'compressed.pdf')
  await nav(page, 'structure')
  await expect(page.locator('main')).toContainText('1 streams · 1 revisions')
  await page.getByRole('button', { name: 'Objects', exact: true }).click()
  await page.getByText('Object 1 0 · Catalog · active', { exact: true }).click()
  await expect(page.locator('main')).toContainText('Object stream 3 · index 0')
  await open(
    page,
    pdfFile([
      '<< /Type /Catalog /OpenAction 2 0 R >>',
      '<< /S /JavaScript /JS 3 0 R >>',
      pdfStream('opaque', '/Filter /LZWDecode'),
    ]),
    'unsupported.pdf',
  )
  await nav(page, 'structure')
  await page.getByRole('button', { name: 'Streams', exact: true }).click()
  await expect(page.locator('main')).toContainText('Unsupported PDF stream filter')
  await open(
    page,
    pdfFile(
      ['<< /Type /Catalog /OpenAction 2 0 R >>', '<< /S /JavaScript /JS (/* opaque */) >>'],
      ' /Encrypt << /Filter /Standard >>',
    ),
    'encrypted.pdf',
  )
  await nav(page, 'structure')
  await page.getByRole('button', { name: 'Actions & JavaScript', exact: true }).click()
  await expect(page.locator('main')).toContainText('JavaScript inspection · unavailable')
  await expect(page.locator('main')).not.toContainText('/* opaque */')
})
test('rescanning strings retains PDF grammar context and replacement releases PDF views', async ({
  page,
}) => {
  await page.goto('/')
  await open(page, invoice)
  await nav(page, 'strings')
  await page.getByLabel('Minimum', { exact: true }).fill('5')
  await page.getByRole('button', { name: 'Rescan', exact: true }).click()
  await expect(page.locator('main')).toContainText('min 5')
  await nav(page, 'ioc')
  await page.getByLabel('Search PDF records').fill('/Length')
  await expect(page.locator('main')).toContainText('No matching records were retained')
  await page.getByLabel('Open local file').setInputFiles({
    name: 'text.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('ordinary inert text'),
  })
  await expect(page.locator('main h1')).toHaveText('text.txt')
  await expect(page.locator('nav a[href="#reverse"]')).toHaveCount(1)
  await nav(page, 'structure')
  await expect(page.locator('main h1')).toHaveText('File Structure')
  await expect(page.locator('.pdf-inspector')).toHaveCount(0)
})

test('document JavaScript and markup stay inert in the actual worker/UI', async ({
  page,
  context,
  browserName,
  baseURL,
}) => {
  const unexpected: string[] = []
  context.on('request', (r) => {
    if (!permitted(r, baseURL, browserName)) unexpected.push(r.url())
  })
  const policy = await watchPolicy(page, browserName)
  await page.goto('/')
  await open(
    page,
    pdfFile([
      '<< /Type /Catalog /OpenAction << /S /JavaScript /JS (globalThis.__pdfExecuted=true) >> >>',
    ]),
    'inert.pdf',
  )
  await nav(page, 'structure')
  await page.getByRole('button', { name: 'Actions & JavaScript', exact: true }).click()
  await expect(page.locator('main')).toContainText('globalThis.__pdfExecuted=true')
  expect(await page.evaluate(() => Object.hasOwn(window, '__pdfExecuted'))).toBe(false)
  expect(await page.locator('iframe,object,embed')).toHaveCount(0)
  expect(unexpected).toEqual([])
  await policy()
})

test('browser-native supported filter families decode independently and in a chain', async ({
  page,
}) => {
  await page.goto('/')
  const plain = 'Harmless browser filter fixture',
    raw = Buffer.from(plain),
    hex = raw.toString('hex') + '>',
    run = Uint8Array.from([raw.length - 1, ...raw, 128]),
    chain = deflateSync(raw).toString('hex') + '>'
  await open(
    page,
    pdfFile([
      '<< /Type /Catalog >>',
      pdfStream(hex, '/Filter /ASCIIHexDecode'),
      pdfStream(run, '/Filter /RunLengthDecode'),
      pdfStream(chain, '/Filter [/ASCIIHexDecode /FlateDecode]'),
    ]),
    'filters.pdf',
  )
  await nav(page, 'structure')
  await page.getByRole('button', { name: 'Streams', exact: true }).click()
  const streams = page.locator('.pdf-inspector > section.panel')
  await expect(streams).toHaveCount(3)
  for (let i = 0; i < 3; i++) {
    await streams
      .nth(i)
      .getByRole('button', { name: /Inspect extracted stream/ })
      .click()
    const inspector = page.getByRole('region', { name: 'Artifact byte inspector' })
    await inspector.locator('summary').click()
    await expect(inspector.locator('.sourceText')).toHaveText(plain)
    await inspector.getByRole('button', { name: 'Close byte inspector', exact: true }).click()
  }
})
