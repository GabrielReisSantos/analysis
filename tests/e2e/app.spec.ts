import { titles, type Page as Route } from '../../src/app/model'
import { test, expect, type Page } from '../browser'
const nav = (page: Page, id: string) => page.locator('nav a[href="#' + id + '"]').click()
const load = async (p: Page) => {
  await p.getByRole('button', { name: 'Sample Library' }).click()
  await p.getByRole('button', { name: 'Start Analysis' }).click()
  await expect(p.getByText('Entropy distribution')).toBeVisible()
}
test.beforeEach(async ({ page }) => {
  await page.goto('/')
})
test('keyboard sample, case filtering, offsets, notebook and export', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Binary Analysis Studio' })).toBeVisible()
  await page.getByText('Choose File').focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('.library article h2')).toHaveText('Suspicious Invoice')
  await page.getByRole('button', { name: 'Start Analysis' }).press('Enter')
  await expect(page.getByText('Entropy distribution')).toBeVisible()
  await nav(page, 'strings')
  await page.getByRole('searchbox').fill('BAS TRAINING')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByText('Match case').click()
  await page.getByRole('searchbox').fill('bas training')
  await expect(page.locator('tbody tr')).toHaveCount(0)
  await page.getByText('Match case').click()
  await page.getByRole('button', { name: 'Bookmark', exact: true }).click()
  await page.getByText('0x00000000', { exact: true }).click()
  await expect(page.locator('.inspect')).toContainText('19 bytes selected')
  await nav(page, 'notebook')
  await page.getByLabel('Analyst note').fill('Training evidence')
  const d = page.waitForEvent('download')
  await page.getByText('Export notebook JSON').click()
  const download = await d
  const stream = await download.createReadStream()
  let json = ''
  for await (const chunk of stream) json += chunk
  expect(JSON.parse(json)).toEqual([
    { offset: 0, size: 19, label: 'BAS TRAINING RECORD', note: 'Training evidence' },
  ])
  page.once('dialog', async (d) => {
    expect(d.message()).toContain('Unsaved investigation work')
    await d.accept()
  })
  await page.getByRole('button', { name: 'Clear Session' }).click()
  await expect(page.getByRole('button', { name: 'Sample Library' })).toBeVisible()
  await load(page)
  await nav(page, 'notebook')
  await expect(page.locator('textarea')).toHaveCount(0)
})
test('picker, known digest and replacement by a dropped file', async ({ page }) => {
  const picker = page.waitForEvent('filechooser')
  await page.getByText('Choose File').click()
  await (await picker).setFiles({ name: 'abc.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') })
  await expect(page.getByText('Entropy distribution')).toBeVisible()
  await nav(page, 'file')
  await page
    .getByLabel('Expected hash')
    .fill('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  await expect(page.getByRole('status')).toContainText('matches')
  const dataTransfer = await page.evaluateHandle(() => {
    const d = new DataTransfer()
    d.items.add(new File(['%PDF-1.7'], 'invoice.txt'))
    return d
  })
  await page.locator('main').dispatchEvent('drop', { dataTransfer })
  await expect(page.getByText(/File extension differs/)).toBeVisible()
  await expect(page.locator('body')).not.toContainText('abc.txt')
})
test('hex jump, range, wrapped search, visible end and invalid offsets', async ({ page }) => {
  await load(page)
  await nav(page, 'hex')
  await page.getByLabel('Offset', { exact: true }).fill('0x200')
  await page.getByText('Jump', { exact: true }).click()
  await expect(page.locator('.inspect')).toContainText('0x00000200')
  await page.getByLabel('Byte grid').focus()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(page.locator('.inspect')).toContainText('2 bytes selected')
  await page.getByLabel('Find bytes').fill('BAS TRAINING')
  await page.getByText('Find next').click()
  await expect(page.locator('.inspect')).toContainText('12 bytes selected')
  await page.getByLabel('Search type').selectOption('Hex')
  await page.getByLabel('Find bytes').fill('42 41 53')
  await page.getByText('Find previous').click()
  await expect(page.locator('.inspect')).toContainText('3 bytes selected')
  await page.getByLabel('Byte grid').press('End')
  await expect(page.locator('.inspect tbody tr')).toHaveCount(2)
  await page.getByLabel('Offset', { exact: true }).fill('24576')
  await page.getByText('Jump', { exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('outside')
})
test('interactive entropy chart and candidate context link to raw bytes', async ({ page }) => {
  await load(page)
  await nav(page, 'entropy')
  await page.getByLabel('Block size').selectOption('256')
  await expect(page.getByText(/Block 1 \/ 96/)).toBeVisible()
  await page.locator('canvas').click({ position: { x: 200, y: 40 } })
  await expect(page.getByRole('slider')).not.toHaveValue('0')
  await page.getByText('Open block in Hex').click()
  await expect(page.locator('.inspect')).toContainText('256 bytes selected')
  await nav(page, 'ioc')
  await page.getByRole('searchbox').fill('192.0.2.42')
  await page.getByText('192[.]0[.]2[.]42', { exact: true }).click()
  await expect(page.locator('.evidence')).toContainText('Source')
  await page.getByText('Open in Hex').click()
  await expect(page.locator('.inspect')).toContainText('0x00000408')
})
test('empty file, size guard and safe malformed header', async ({ page }) => {
  const input = page.locator('[type=file]')
  await input.setInputFiles({ name: 'empty', mimeType: '', buffer: Buffer.alloc(0) })
  await expect(page.getByText(/No blocks/)).toBeVisible()
  await input.setInputFiles({ name: 'sample.exe', mimeType: '', buffer: Buffer.from('MZ') })
  await expect(page.getByText(/DOS signature/)).toBeVisible()
  await page.evaluate(() => {
    const d = new DataTransfer()
    d.items.add(new File([new Uint8Array(32 * 1024 ** 2 + 1)], 'large'))
    document
      .querySelector('main')!
      .dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: d }))
  })
  await expect(page.getByRole('alert')).toContainText('32 MiB')
})
for (const width of [320, 390, 768, 1024, 1366, 1440, 1920])
  test('responsive navigation at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 768 })
    await load(page)
    for (const id of ['strings', 'hex', 'entropy', 'file', 'privacy']) {
      if (width <= 850) await page.getByLabel('Toggle navigation').click()
      await nav(page, id)
      await expect(page).toHaveURL(new RegExp('#' + id + '$'))
      await expect(page.locator('main h1')).toHaveText(titles[id as Route])
      expect(
        await page.evaluate(() =>
          [document.documentElement, document.querySelector('main')!].every(
            (e) => e.scrollWidth <= e.clientWidth + 1,
          ),
        ),
        id,
      ).toBe(true)
    }
    await page.reload()
    await expect(page.getByText('Session duration')).toBeVisible()
  })
test('ELF header fields open the exact original selection', async ({ page }) => {
  const bytes = Buffer.alloc(64)
  bytes.set([127, 69, 76, 70, 2, 1, 1])
  bytes.writeBigUInt64LE(0xfedcba9876543210n, 24)
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'training.elf', mimeType: '', buffer: bytes })
  await expect(page.getByText('Entropy distribution')).toBeVisible()
  await nav(page, 'structure')
  await page.getByRole('row').filter({ hasText: '0xFEDCBA9876543210' }).getByText('0x00000018').click()
  await expect(page.locator('.inspect')).toContainText('8 bytes selected')
})
test('rescan, grouped duplicates, selection export and new session fields', async ({ page }) => {
  await nav(page, 'strings')
  await page.getByRole('button', { name: 'Inspect Suspicious Invoice' }).click()
  await expect(page.getByRole('searchbox')).toBeVisible()
  await page.getByLabel('Minimum').fill('8')
  await page.getByText('Rescan').click()
  await expect(page.getByText(/results · min 8/)).toBeVisible()
  await page.getByRole('searchbox').fill('billing@example')
  await page.getByLabel('Group duplicates').check()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.locator('tbody input').check()
  const save = page.waitForEvent('download')
  await page.getByText('Export selected JSON').click()
  const stream = await (await save).createReadStream()
  let json = ''
  for await (const chunk of stream) json += chunk
  expect(JSON.parse(json)[0]).toMatchObject({
    offset: 512,
    encoding: 'ASCII',
    value: 'Contact: billing@example.org',
  })
  await nav(page, 'file')
  await page.getByLabel('Expected hash').fill('0'.repeat(64))
  await expect(page.getByRole('status')).toContainText('mismatch')
  await page.getByLabel('Clear Session').click()
  await load(page)
  await nav(page, 'file')
  await expect(page.getByLabel('Expected hash')).toHaveValue('')
})
