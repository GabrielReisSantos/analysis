import { URL } from 'node:url'
// Explicit manual network verification only; all inputs are fixed public examples.
import { chromium, firefox, webkit } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import process from 'node:process'
import { log } from 'node:console'
const cases = [
  ['example.com', 'online', 'Verisign RDAP'],
  ['example.net', 'online', 'Verisign RDAP'],
  ['example.org', 'online', 'Public Interest Registry RDAP'],
  ['example.nl', 'online', 'SIDN RDAP'],
  ['example.co.uk', 'online', 'Nominet RDAP'],
  ['example.fr', 'online', 'Afnic RDAP'],
  ['example.com', 'online', 'SSLMate CT'],
  ...['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'CAA', 'DS', 'DMARC'].map((type) => [
    'example.com',
    'live',
    type,
  ]),
]
const server = await preview({
  mode: 'enrichment',
  preview: { host: '127.0.0.1', port: 4175, strictPort: true },
})
try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch(
      engine === webkit && process.env.BAS_WEBKIT_EXECUTABLE
        ? { executablePath: process.env.BAS_WEBKIT_EXECUTABLE }
        : {},
    )
    try {
      const context = await browser.newContext({ serviceWorkers: 'block' })
      const allowed = new Set()
      const outbound = []
      const unexpected = []
      await context.route('**/*', (route) => {
        const req = route.request()
        if (new URL(req.url()).origin === 'http://127.0.0.1:4175') return route.continue()
        outbound.push(req.url())
        if (
          !allowed.has(req.url()) ||
          req.method() !== 'GET' ||
          req.postData() ||
          req.headers().cookie ||
          req.headers().referer
        ) {
          unexpected.push(req.url())
          return route.abort()
        }
        return route.continue()
      })
      const page = await context.newPage()
      await page.goto('http://127.0.0.1:4175/#url')
      for (const [domain, mode, choice] of cases) {
        allowed.clear()
        outbound.length = 0
        await page.getByLabel('URL or hostname').fill(domain)
        await page.getByText('Inspect URL', { exact: true }).click()
        await page.getByLabel('Intelligence mode').selectOption(mode)
        await page.locator('.choiceLine input').first().waitFor()
        for (const box of await page.locator('.choiceLine input').all()) await box.uncheck()
        await page.getByRole('checkbox', { name: choice, exact: true }).check()
        const plan = (await page.locator('.requestList code').allTextContents()).map((value) =>
          value.slice(4),
        )
        assert.equal(plan.length, 1)
        assert.equal(outbound.length, 0, 'No provider traffic before consent')
        allowed.add(plan[0])
        await page.getByLabel(/I confirm this domain/).check()
        await page.getByRole('button', { name: 'Approve one lookup', exact: true }).click()
        await page.waitForFunction(
          () => {
            const status = globalThis.document.querySelector('.registry [role=status]')
            return status?.children.length === 1 && !status.textContent.includes('Pending')
          },
          undefined,
          { timeout: 15000 },
        )
        const status = await page.locator('.registry [role=status]').innerText()
        assert.deepEqual(outbound, plan)
        assert.deepEqual(unexpected, [])
        const available =
          !status.includes('Lookup unavailable') || status.includes('No record available')
        log(JSON.stringify({ browser: engine.name(), domain, provider: choice, available, status }))
        if (!available) process.exitCode = 1
      }
      await context.close()
    } finally {
      await browser.close()
    }
  }
} finally {
  await server.close()
}
