import { test, expect, type Page } from '../browser'
import { peFixture, elfFixture } from '../fixtures/formats'
import { createHash } from 'node:crypto'

async function open(page: Page, bytes: Buffer, name: string) {
  await page
    .locator('[type=file]')
    .setInputFiles({ name, buffer: bytes, mimeType: 'application/octet-stream' })
  await expect(page.locator('main h1')).toHaveText(name)
}
async function nav(page: Page, id: string) {
  if (page.viewportSize()!.width <= 850) await page.getByLabel('Toggle navigation').click()
  await page.locator('nav a[href="#' + id + '"]').click()
  await expect(page.locator('nav a[aria-current]')).toHaveAttribute('href', '#' + id)
}
test.beforeEach(async ({ page }) => {
  await page.goto('/')
})
for (const width of [390, 1440]) {
  test('investigation workflow at ' + width, async ({ page, browserName }, info) => {
    if (browserName === 'chromium')
      await page
        .context()
        .grantPermissions(['clipboard-write', 'clipboard-read'], { origin: new URL(page.url()).origin })
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    const name = 'long-name-' + 'a'.repeat(180) + '.pdf'
    const bytes = peFixture()
    bytes[431] = 224
    await open(page, bytes, name)
    const digest = createHash('sha256').update(bytes).digest('hex')
    await expect(page.locator('main code').filter({ hasText: digest })).toBeVisible()
    await expect
      .poll(() =>
        page.locator('canvas').evaluate((c: HTMLCanvasElement) =>
          c
            .getContext('2d')!
            .getImageData(0, 0, c.width, c.height)
            .data.some((v) => v > 0),
        ),
      )
      .toBe(true)
    await page.getByRole('button', { name: 'Copy', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Copied', exact: true })).toBeVisible()
    if (browserName === 'chromium')
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(digest)
    await nav(page, 'findings')
    await page.getByLabel('Severity', { exact: true }).selectOption('Medium')
    await page.getByLabel('Sort').selectOption('Offset')
    await page.getByRole('searchbox').fill('writable')
    await expect(page.locator('.finding')).toHaveCount(1)
    await page.locator('.finding summary').press('Enter')
    await expect(page.locator('.finding')).toContainText('RWX')
    await page.getByRole('button', { name: 'Bookmark', exact: true }).click()
    await page.getByLabel('Investigation note').fill('Verify section permissions')
    expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    if (browserName === 'chromium')
      await page.screenshot({ path: info.outputPath('findings-' + width + '.png') })
    await page.locator('.related').getByText('PE Inspector').click()
    await expect(page.locator('main h1')).toHaveText('PE Inspector')
    await expect(page.locator('.fields tbody')).toContainText('.record')
    await page.getByText('Show all ranges').click()
    await page.getByRole('button', { name: /Imports & exports/ }).click()
    await page.getByRole('searchbox').fill('ReadRecord')
    await page.locator('tbody summary').first().click()
    await expect(page.locator('tbody')).toContainText('52 65 61 64 52 65 63 6F 72 64')
    if (browserName === 'chromium')
      await page.screenshot({ path: info.outputPath('pe-' + width + '.png') })
    await page.getByText('0x00000282', { exact: true }).click()
    await expect(page.locator('.inspect')).toContainText('10 bytes selected')
    await nav(page, 'notebook')
    await expect(page.getByLabel('Analyst note')).toHaveValue('Verify section permissions')
    const download = page.waitForEvent('download')
    await page.getByText('Export notebook JSON').click()
    expect((await download).suggestedFilename()).toBe('bookmarks.json')
    page.once('dialog', async (d) => {
      expect(d.message()).toContain('Unsaved investigation work')
      await d.accept()
    })
    await page.getByLabel('Clear Session').click()
    await expect(page.getByRole('button', { name: 'Sample Library' })).toBeVisible()
    await open(page, elfFixture(false, false), 'sample.elf')
    await nav(page, 'structure')
    await page.getByRole('button', { name: /Symbols ·/ }).click()
    await expect(page.locator('.fields tbody')).toContainText('example_symbol')
    await page.getByText('0x00000290', { exact: true }).click()
    await expect(page.locator('.inspect')).toContainText('16 bytes selected')
    await page.getByLabel('Offset', { exact: true }).fill('1024')
    await page.getByText('Jump', { exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('outside')
    await open(page, Buffer.from('é 🧪 ' + 'x'.repeat(1500)), 'résumé.txt')
    await nav(page, 'strings')
    await expect(page.locator('tbody')).toContainText('é 🧪')
    await expect(page.locator('main')).toContainText('clipped')
    expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  })
}
test('network finding follows the original UTF-8 bytes between workspaces', async ({ page }) => {
  await open(page, Buffer.from('é 🧪 info training.example.test\0other text'), 'fixture.bin')
  await nav(page, 'findings')
  await page.getByLabel('Category', { exact: true }).selectOption('Network')
  await page.locator('.finding summary').first().click()
  await page.locator('.related').getByText('IOCs').click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByRole('button', { name: 'training[.]example[.]test', exact: true }).click()
  await page.locator('.related').getByText('Strings', { exact: true }).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.locator('.value').first().click()
  await page.locator('.related').getByText('Entropy').click()
  await expect(page.getByRole('slider')).toHaveValue('0')
  await page.getByText('Open block in Hex').click()
  await expect(page.locator('.inspect')).toContainText('0x00000000')
})

test('cancel a pending dispatch, recover from clipboard denial and reject a changed source', async ({
  page,
  browserName,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    // Hold one dispatch for a deterministic cancellation. Substitute a same-size
    // file only on rescan. The real compiled worker must catch the difference.
    const post = Worker.prototype.postMessage
    let hold = true
    Worker.prototype.postMessage = function (message) {
      if (hold) {
        hold = false
        return
      }
      if (message.job.kind === 'extract') {
        message.file = new File([new Uint8Array(message.file.size)], message.file.name)
      }
      post.call(this, message, {})
    }
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw new DOMException('Denied', 'NotAllowedError')
        },
      },
    })
  })
  await page.getByRole('button', { name: 'Sample Library' }).click()
  await page.getByRole('button', { name: 'Start Analysis' }).click()
  await expect(page.locator('.processing')).toContainText('Starting worker')
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('pending.png') })
  await page.getByRole('button', { name: 'Cancel' }).press('Enter')
  await expect(page.getByRole('alert')).toContainText('cancelled')
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('cancelled.png') })
  await page.getByLabel('Dismiss').click()
  await open(page, Buffer.from('retained evidence'), 'unchanged.txt')
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(page.getByText('Copy denied')).toBeVisible()
  await nav(page, 'strings')
  await page.getByLabel('Minimum').fill('7')
  await page.getByText('Rescan').click()
  await expect(page.getByRole('alert')).toContainText('source changed')
  await expect(page.locator('tbody')).toContainText('retained evidence')
  await expect(page.getByText(/results · min 4/)).toBeVisible()
})
