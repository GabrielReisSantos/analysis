// Local review uses only the permanent harmless invoice fixture and compiled strict edition.
import { URL } from 'node:url'
import { log } from 'node:console'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'
const directory = 'review/1.6.1-pdf',
  origin = 'http://127.0.0.1:4174'
mkdirSync(directory, { recursive: true })
const paths = new Set([
  '/',
  '/mark.svg',
  ...readdirSync('dist/assets')
    .filter((n) => /\.(js|css)$/.test(n))
    .map((n) => '/assets/' + n),
])
const server = await preview({ preview: { host: '127.0.0.1', port: 4174, strictPort: true } })
let browser
try {
  browser = await chromium.launch()
  const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      serviceWorkers: 'block',
    }),
    unexpected = [],
    errors = []
  await context.route('**/*', (route) => {
    const r = route.request(),
      u = new URL(r.url())
    if (
      u.origin === origin &&
      paths.has(u.pathname) &&
      !u.search &&
      !u.hash &&
      r.method() === 'GET' &&
      !r.postData()
    )
      return route.continue()
    unexpected.push(r.url())
    return route.abort()
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(origin)
  assert.ok(
    (await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')).includes(
      "connect-src 'none'",
    ),
  )
  await page
    .getByLabel('Open local file')
    .setInputFiles({
      name: 'Invoice_2026-12093.pdf',
      mimeType: 'application/pdf',
      buffer: readFileSync('tests/fixtures/invoice-lab.pdf'),
    })
  await page.getByRole('region', { name: 'PDF summary' }).waitFor()
  await page.locator('nav a[href="#structure"]').click()
  async function capture(name) {
    assert.ok(
      await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      name + ' main overflow',
    )
    assert.ok(
      await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth + 1),
      name + ' document overflow',
    )
    await page.screenshot({ path: directory + '/' + name + '.png' })
    log(name)
  }
  const button = (name) => page.getByRole('button', { name, exact: true })
  await capture('pdf-overview-desktop')
  await button('References').click()
  await capture('pdf-graph-desktop')
  await button('Actions & JavaScript').click()
  await capture('pdf-actions-desktop')
  await button('Inspect source artifact').click()
  await capture('pdf-artifact-desktop')
  await button('Close byte inspector').click()
  await button('Indicators').click()
  const indicators = await page.locator('.pdf-inspector details.panel summary').allTextContents()
  writeFileSync(directory + '/indicator-labels.json', JSON.stringify(indicators, null, 2) + '\n')
  log(JSON.stringify(indicators))
  await page.setViewportSize({ width: 390, height: 900 })
  await page.locator('main').evaluate((el) => el.scrollTo(0, 0))
  await button('Overview').click()
  await capture('pdf-overview-mobile')
  await button('Actions & JavaScript').click()
  await capture('pdf-actions-mobile')
  await button('Inspect source artifact').click()
  await capture('pdf-artifact-mobile')
  assert.equal(await page.locator('iframe,object,embed').count(), 0)
  assert.deepEqual(await page.evaluate(() => Object.keys(globalThis.localStorage)), [])
  assert.deepEqual(unexpected, [])
  assert.deepEqual(errors, [])
  await context.close()
} finally {
  await browser?.close()
  await server.close()
}
