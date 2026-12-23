import { test, expect } from '../browser'
import { readFileSync } from 'node:fs'
import { tlsFixture } from '../fixtures/metadata'
import { permitted, watchPolicy } from '../privacy/allowed'
test('real worker shows source-linked TLS and independent ELF metadata without execution or contacts', async ({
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
  await page.getByLabel('Open local file').setInputFiles({
    name: 'tls-fixture.exe',
    mimeType: 'application/octet-stream',
    buffer: tlsFixture().bytes,
  })
  await expect(page.locator('main h1')).toHaveText('tls-fixture.exe')
  await page.locator('nav a[href="#structure"]').click()
  await page.getByRole('button', { name: /Directories ·/ }).click()
  await page.getByLabel('Search fields').fill('TLS callback 0')
  const row = page.locator('tbody tr')
  await expect(row).toHaveCount(1)
  await row.locator('summary').click()
  await expect(row).toContainText('It is not executed')
  if (browserName === 'chromium')
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
        true,
      )
      await page.screenshot({ path: test.info().outputPath('tls-' + width + '.png') })
    }
  await page.setViewportSize({ width: 1440, height: 900 })
  await row.getByRole('button', { name: 'Reference 0x00000500 · 1 B', exact: true }).click()
  await expect(page.locator('footer')).toContainText('0x00000500')
  await page.getByLabel('Open local file').setInputFiles({
    name: 'metadata-reference.elf',
    mimeType: 'application/octet-stream',
    buffer: readFileSync(new URL('../fixtures/metadata-reference.elf', import.meta.url)),
  })
  await expect(page.locator('main h1')).toHaveText('metadata-reference.elf')
  await page.locator('nav a[href="#structure"]').click()
  await page.getByLabel('Search fields').fill('Interpreter')
  await expect(page.locator('tbody')).toContainText('/lib64/ld-linux-x86-64.so.2')
  await page.getByLabel('Search fields').fill('')
  await page.getByRole('button', { name: /Programs ·/ }).click()
  await expect(page.locator('tbody')).toContainText('GNU stack')
  await expect(page.locator('tbody')).toContainText('GNU RELRO')

  const stack = page.locator('tbody tr').filter({ hasText: 'GNU stack' })
  await stack.locator('summary').click()
  await expect(stack).toContainText('does not verify runtime NX')
  if (browserName === 'chromium')
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 })
      await stack.scrollIntoViewIfNeeded()
      expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
        true,
      )
      await page.screenshot({ path: test.info().outputPath('elf-metadata-' + width + '.png') })
    }
  expect(unexpected).toEqual([])
  await policy()
})
