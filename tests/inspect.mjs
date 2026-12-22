import { chromium } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
const browser = await chromium.launch()
try {
  const p = await browser.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto('http://127.0.0.1:4174/')
  for (const [width, height] of [
    [1440, 900],
    [1366, 768],
    [1024, 768],
    [390, 844],
    [320, 640],
  ]) {
    await p.setViewportSize({ width, height })
    await p.screenshot({ path: '/tmp/bas-' + width + '.png' })
  }
  await p.setViewportSize({ width: 1366, height: 768 })
  await p.getByRole('button', { name: 'Sample Library' }).click()
  await p.getByRole('button', { name: 'Start Analysis' }).click()
  await p.getByText('Entropy distribution').waitFor({ timeout: 5000 })
  for (const route of ['overview', 'hex', 'ioc', 'strings', 'entropy', 'file']) {
    await p.locator('nav a[href="#' + route + '"]').click()
    await p.waitForTimeout(120)
    await p.screenshot({ path: '/tmp/bas-' + route + '.png' })
  }
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 844 })
    for (const id of ['overview', 'hex', 'privacy', 'ioc', 'file']) {
      await p.getByLabel('Toggle navigation').click()
      await p.locator('nav a[href="#' + id + '"]').click()
      await p.waitForTimeout(100)
      errors.push([
        width,
        id,
        await p.evaluate(() =>
          Array.from(globalThis.document.querySelectorAll('body *'))
            .filter(
              (x) =>
                x.getBoundingClientRect().right > globalThis.innerWidth && !x.closest('table,.grid'),
            )
            .slice(0, 8)
            .map((x) => [x.tagName, x.className, x.getBoundingClientRect().right]),
        ),
      ])
      await p.screenshot({ path: '/tmp/bas-' + id + width + '.png' })
    }
  }
  await writeFile('/tmp/bas-errors.json', JSON.stringify(errors))
} finally {
  await writeFile('/tmp/bas-inspect.json', JSON.stringify(await browser.version()))
  await browser.close()
}
