import { chromium, expect } from '@playwright/test'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4174, strictPort: true } })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    baseURL: 'http://127.0.0.1:4174',
    viewport: { width: 1440, height: 900 },
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const shot = async (name) => {
    await page.evaluate(() => globalThis.document.querySelector('main').scrollTo(0, 0))
    await page.screenshot({ path: 'review/1.5.1/' + name + '.png' })
    expect(
      await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      name,
    ).toBe(true)
  }
  const sample = async (name) => {
    await page.goto('/#samples')
    await page.locator('.sample-list button').filter({ hasText: name }).click()
    await button('Start Analysis').click()
  }
  await page.goto('/')
  await button('Sample Library').waitFor()
  await shot('homepage')
  await button('Sample Library').click()
  await button('Start Analysis').waitFor()
  await shot('sample-library')
  await sample('Windows PE64')
  await page.getByText('PE Inspector', { exact: true }).waitFor()
  await shot('pe-inspector')
  await sample('Linux ELF64')
  await button('Guided Mode').waitFor()
  await page.goto('/#structure')
  await page.getByText('ELF Inspector', { exact: true }).waitFor()
  await shot('elf-inspector')
  await sample('Multiple Functions')
  await button('Guided Mode').waitFor()
  for (const [tab, name] of [
    ['Functions', 'function-explorer'],
    ['Cross-References', 'cross-references'],
    ['Call Graph', 'call-graph'],
  ]) {
    await button(tab).click()
    await shot(name)
  }
  await sample('Conditional Logic')
  await button('Guided Mode').waitFor()
  await button('Control Flow').click()
  await shot('control-flow-graph')
  await sample('Loop Example')
  await button('Guided Mode').waitFor()
  await page.locator('button.re-line').nth(6).click()
  await shot('disassembly')
  await page.locator('.re-details').screenshot({ path: 'review/1.5.1/instruction-inspector.png' })
  await button('Guided Mode').click()
  await shot('guided-mode')
  await button('Disassembly').click()
  for (const [width, height] of [
    [1920, 1080],
    [1366, 768],
    [1024, 768],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await shot(width === 390 ? 'mobile-workspace' : 'disassembly-' + width)
  }
  await page.goto('/#samples')
  await button('Start Analysis').waitFor()
  await shot('mobile-library')
  await page.setViewportSize({ width: 1440, height: 900 })
  await sample('Educational Emulator')
  await button('Step').waitFor()
  await shot('educational-emulator')
} finally {
  await browser.close()
  await server.close()
}
