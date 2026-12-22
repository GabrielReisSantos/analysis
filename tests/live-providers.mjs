// Manual network test only. Use fixed public examples with the production web build.
import { chromium, firefox, webkit } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import process from 'node:process'
import { log } from 'node:console'

const server = await preview({
  mode: 'enrichment',
  preview: { host: '127.0.0.1', port: 4175, strictPort: true },
})
try {
  for (const browser of [chromium, firefox, webkit]) {
    const b = await browser.launch(
      browser === webkit && process.env.BAS_WEBKIT_EXECUTABLE
        ? { executablePath: process.env.BAS_WEBKIT_EXECUTABLE }
        : {},
    )
    try {
      const p = await b.newPage()
      const external = []
      p.on('request', (req) => {
        if (req.url().startsWith('https:')) external.push(req.url())
      })
      await p.goto('http://127.0.0.1:4175/#url')
      for (const example of [
        'example.com',
        'example.net',
        'example.org',
        'example.nl',
        'example.co.uk',
        'example.fr',
      ]) {
        external.length = 0
        await p.getByLabel('URL or hostname').fill(example)
        await p.getByText('Inspect URL', { exact: true }).click()
        await p
          .getByText(example === 'example.com' ? 'Review all lookups' : 'Review passive lookups')
          .click()
        const button = p.getByRole('button', { name: /^Approve / })
        await button.waitFor()
        const plan = (await p.locator('.requestList code').allTextContents()).map((s) => s.slice(4))
        assert.equal(plan.length, example === 'example.com' ? 12 : 1)
        assert.equal(external.length, 0)
        await p.getByLabel(/I confirm this domain/).check()
        await button.click()
        const results = p.locator('.registry [role=status]')
        await p.waitForFunction((count) => {
          const el = globalThis.document.querySelector('.registry [role=status]')
          return el?.children.length === count && !el.textContent.includes('Pending')
        }, plan.length)
        assert.deepEqual(external.sort(), plan.sort())
        const status = await results.innerText()
        log(browser.name(), example, status.replaceAll('\n', ' '))
        if (status.includes('unavailable')) process.exitCode = 1
      }
    } finally {
      await b.close()
    }
  }
} finally {
  await server.close()
}
