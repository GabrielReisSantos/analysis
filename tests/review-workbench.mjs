// Explicit local visual review; uses only the original built-in arithmetic fixture.
import { log } from 'node:console'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { URL } from 'node:url'
import { chromium } from 'playwright'
import { preview } from 'vite'

const version = JSON.parse(readFileSync('package.json', 'utf8')).version
assert.match(version, /^\d+\.\d+\.\d+$/)
const directory = 'review/' + version
mkdirSync(directory, { recursive: true })
const origin = 'http://127.0.0.1:4174'
const allowed = new Set([
  '/',
  '/mark.svg',
  ...readdirSync('dist/assets')
    .filter((p) => /\.(js|css)$/.test(p))
    .map((p) => '/assets/' + p),
])
const server = await preview({ preview: { host: '127.0.0.1', port: 4174, strictPort: true } })
let browser
try {
  browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: 'block',
  })
  const unexpected = [],
    errors = []
  await context.route('**/*', (route) => {
    const request = route.request(),
      url = new URL(request.url())
    if (
      url.origin === origin &&
      allowed.has(url.pathname) &&
      !url.search &&
      !url.hash &&
      request.method() === 'GET' &&
      !request.postData()
    )
      return route.continue()
    unexpected.push(request.url())
    return route.abort()
  })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(origin + '/#reverse')
  await page.getByRole('button', { name: 'Try arithmetic example', exact: true }).click()
  await page.locator('button.re-line').nth(5).waitFor()
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  assert.ok(csp.includes("connect-src 'none'"))
  async function capture(name) {
    assert.ok(
      await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      name + ': main overflow',
    )
    assert.ok(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth + 1,
      ),
      name + ': document overflow',
    )
    await page.screenshot({ path: directory + '/' + name + '.png' })
    log(directory + '/' + name + '.png')
  }
  await capture('workspace-desktop')
  await page.getByLabel('Workspace layout').selectOption('Split Hex')
  await page.getByRole('button', { name: 'Details', exact: true }).click()
  await capture('workspace-split')
  await page.getByRole('button', { name: 'Details', exact: true }).click()
  await page.getByLabel('Workspace layout').selectOption('Single')
  await page.setViewportSize({ width: 390, height: 900 })
  await page.locator('main').evaluate((el) => el.scrollTo(0, 0))
  await capture('workspace-mobile')
  await page.locator('.re-details').scrollIntoViewIfNeeded()
  await capture('workspace-mobile-inspector')
  assert.deepEqual(unexpected, [])
  assert.deepEqual(errors, [])
  assert.deepEqual(await page.evaluate(() => Object.keys(globalThis.localStorage)), [])
  await context.close()
} finally {
  await browser?.close()
  await server.close()
}
