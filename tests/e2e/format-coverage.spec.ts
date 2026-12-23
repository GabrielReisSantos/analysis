import { test, expect } from '../browser'
import { readFileSync } from 'node:fs'
import { peFixture } from '../fixtures/formats'
import { permitted, watchPolicy } from '../privacy/allowed'

test('real worker exposes bounded PE parser capabilities without changing header and byte navigation', async ({
  page,
  context,
  browserName,
  baseURL,
}, info) => {
  const unexpected: string[] = []
  context.on('request', (r) => {
    if (!permitted(r, baseURL, browserName)) unexpected.push(r.url())
  })
  const policy = await watchPolicy(page, browserName)
  await page.goto('/')
  await page
    .getByLabel('Open local file')
    .setInputFiles({ name: 'fixture.exe', mimeType: 'application/octet-stream', buffer: peFixture() })
  await expect(page.locator('main h1')).toHaveText('fixture.exe')
  const coverage = page.locator('.format-coverage')
  await coverage.locator('summary').click()
  await expect(coverage).toContainText('Windows PE structural adapter')
  await expect(coverage.getByRole('table')).toContainText('Structural parsingpartial')
  await expect(coverage).toContainText('Embedded artifact extractionunsupported')
  await page.locator('nav a[href="#structure"]').click()
  await expect(page.locator('main')).toContainText('DOS')
  await page.getByText('0x00000000', { exact: true }).first().click()
  await expect(page.locator('footer')).toContainText('0x00000000')
  expect(unexpected).toEqual([])
  await policy()
  if (browserName === 'chromium')
    await page.screenshot({ path: info.outputPath('existing-pe-adapter.png') })
})

test('exact invoice exposes honest partial PDF capabilities without active document rendering', async ({
  page,
  context,
  browserName,
  baseURL,
}, info) => {
  const unexpected: string[] = []
  context.on('request', (r) => {
    if (!permitted(r, baseURL, browserName)) unexpected.push(r.url())
  })
  const policy = await watchPolicy(page, browserName)
  const bytes = readFileSync(new URL('../fixtures/invoice-lab.pdf', import.meta.url))
  await page.goto('/')
  await page
    .getByLabel('Open local file')
    .setInputFiles({ name: 'Invoice_2026-12093.pdf', mimeType: 'application/pdf', buffer: bytes })
  await expect(page.locator('main h1')).toHaveText('Invoice_2026-12093.pdf')
  const coverage = page.locator('.format-coverage')
  await coverage.locator('summary').click()
  await expect(coverage.locator('summary')).toContainText('partial')
  await expect(coverage).toContainText('Bounded static PDF parser')
  await expect(coverage.getByRole('table')).toContainText(
    'Objects, references and document structurepartial',
  )
  await expect(page.locator('main')).toContainText(
    'aa2c4be6ad1cd8ffeebdec713cac255e26aa588e5077d12f32d8f1228a272b59',
  )
  await expect(page.locator('main iframe,main object,main embed')).toHaveCount(0)
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    if (browserName === 'chromium')
      await page.screenshot({ path: info.outputPath('invoice-before-' + width + '.png') })
  }
  expect(unexpected).toEqual([])
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
  await policy()
})
