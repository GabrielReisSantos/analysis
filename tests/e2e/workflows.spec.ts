import { test, expect, type Page, type TestInfo } from '../browser'
import { peFixture } from '../fixtures/formats'
const fixture = (buffer: Buffer, name = 'case.bin') => ({
  name,
  buffer,
  mimeType: 'application/octet-stream',
})
async function nav(p: Page, id: string) {
  if (p.viewportSize()!.width <= 850) await p.getByLabel('Toggle navigation').click()
  await p.locator('nav a[href="#' + id + '"]').click()
  await expect(p.locator('nav [aria-current]')).toHaveAttribute('href', '#' + id)
}
async function shot(p: Page, info: TestInfo, name: string) {
  expect(
    await p.evaluate(() =>
      [document.documentElement, document.querySelector('main')!].every(
        (e) => e.scrollWidth <= e.clientWidth + 1,
      ),
    ),
    name,
  ).toBe(true)
  if (info.project.name === 'chromium') await p.screenshot({ path: info.outputPath(name + '.png') })
}
async function download(p: Page, label: string) {
  if (label === 'Export case') await btn(p, 'Review case export').click()
  else await p.getByLabel('I reviewed the preview').check()
  const event = p.waitForEvent('download')
  await p.getByRole('button', { name: label, exact: true }).click()
  const stream = await (await event).createReadStream()
  const parts: Buffer[] = []
  for await (const part of stream) parts.push(part)
  return Buffer.concat(parts).toString()
}
const input = (p: Page, label: string) => p.locator('input[type=file][aria-label="' + label + '"]')
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function create(p: Page) {
  await nav(p, 'case')
  await btn(p, 'Create case').click()
  await p.getByLabel('Case title').fill('Release review · Northwind')
  await p.getByRole('combobox', { name: 'Status' }).selectOption('Under review')
  await p.getByLabel('Analyst name').fill('Alex Morgan')
  await p
    .getByLabel('Description')
    .fill('Compare two synthetic builds and document changes in their file structure.')
}
test.beforeEach(async ({ page }) => {
  await page.goto('/')
})
test('case export, detached import, SHA verification, notebook navigation and removal', async ({
  page: p,
}, info) => {
  await create(p)
  const a = fixture(Buffer.from('original-marker'))
  await input(p, 'Add file').setInputFiles(a)
  await expect(p.locator('main h1')).toHaveText(a.name)
  await nav(p, 'strings')
  await btn(p, 'Bookmark').first().click()
  await nav(p, 'notebook')
  await p.getByLabel('Analyst note').fill('Check with publisher')
  await p.getByLabel('Tags').fill('release, review')
  await p.getByLabel('Confidence').selectOption('High')
  await p.getByLabel('Search evidence').fill('absent')
  await expect(p.getByText('No evidence matches these filters.')).toBeVisible()
  await p.getByLabel('Search evidence').fill('release')
  await p.getByLabel('Group').selectOption('File')
  await expect(p.getByLabel('Analyst note')).toHaveValue('Check with publisher')
  await shot(p, info, 'notebook')
  await input(p, 'Open local file').setInputFiles(fixture(Buffer.from('new-source-data')))
  await expect(p.locator('main h1')).toHaveText(a.name)
  await nav(p, 'case')
  await expect(p.locator('.ref')).toHaveCount(2)
  await shot(p, info, 'case')
  const raw = await download(p, 'Export case'),
    c = JSON.parse(raw)
  expect(c.schema).toBe('bas-case/1')
  expect(c.files).toHaveLength(2)
  expect(c.evidence[0].sha256).toBe(c.files[0].sha256)
  expect(raw).not.toContain('new-source-data')
  p.once('dialog', (d) => d.dismiss())
  await p.getByLabel('Clear Session', { exact: true }).click()
  await expect(p.getByLabel('Case title')).toHaveValue(c.title)
  p.once('dialog', (d) => d.accept())
  await p.getByLabel('Clear Session', { exact: true }).click()
  await nav(p, 'case')
  await input(p, 'Import case').setInputFiles(fixture(Buffer.from('{}'), 'bad.json'))
  await expect(p.getByRole('alert')).toContainText('Invalid case')
  await input(p, 'Import case').setInputFiles(fixture(Buffer.from(raw), 'case.json'))
  await expect(p.getByLabel('Case title')).toHaveValue(c.title)
  await expect(p.locator('.ref').first()).toContainText('Detached')
  await input(p, 'Reselect file')
    .first()
    .setInputFiles(fixture(Buffer.alloc(a.buffer.length)))
  await expect(p.getByRole('alert')).toContainText('identity mismatch')
  await expect(p.locator('.ref').first()).toContainText('Detached')
  await input(p, 'Reselect file')
    .first()
    .setInputFiles({ ...a, name: 'renamed.bin' })
  await expect(p.locator('main h1')).toHaveText('renamed.bin')
  await nav(p, 'notebook')
  await expect(p.getByLabel('Analyst note')).toHaveValue('Check with publisher')
  await p.getByRole('button', { name: /0x00000000 ·/ }).click()
  await expect(p.locator('.inspect')).toContainText('15 bytes selected')
  await nav(p, 'notebook')
  p.once('dialog', (d) => d.accept())
  await btn(p, 'Remove').click()
  await expect(p.locator('.evidenceItem')).toHaveCount(0)
})
for (const width of [390, 768, 1440])
  test('compare, navigate differences and preview report at ' + width, async ({ page: p }, info) => {
    await p.setViewportSize({ width, height: width === 390 ? 844 : 960 })
    await create(p)
    await nav(p, 'comparison')
    const a = peFixture(),
      b = Buffer.from(a)
    b[431] = 224
    b[642] = 65
    b[650] = 89
    await input(p, 'Choose File A').setInputFiles(fixture(a, 'baseline.exe'))
    await expect(btn(p, 'Choose File B')).toBeEnabled()
    await input(p, 'Choose File B').setInputFiles(fixture(b, 'candidate.exe'))
    await expect(p.locator('.aligned')).toBeVisible()
    await expect(p.locator('main')).toContainText('3 changed · 3 ranges')
    await btn(p, 'Next difference').click()
    await expect(p.locator('.selectedDiff')).toHaveCount(2)
    await btn(p, 'Previous difference').click()
    await p.getByLabel('Jump to range').fill('3')
    await expect(p.locator('main')).toContainText('0x0000028A')
    await p.getByLabel('Comparison category').selectOption('Imports')
    await expect(p.locator('.records')).toContainText('Removed')
    await shot(p, info, 'comparison-' + width)
    await btn(p, 'Bookmark difference').click()
    await btn(p, 'Export comparison report').click()
    await btn(p, 'Preview report').click()
    await expect(p.locator('.paper')).toContainText('candidate.exe')
    await shot(p, info, 'preview-' + width)
    const r = JSON.parse(await download(p, 'Download JSON'))
    expect(r.sections.map((x: { title: string }) => x.title)).toEqual([
      'Binary comparison',
      'Limitations',
    ])
    await nav(p, 'timeline')
    await p.getByLabel('Event type').selectOption('Comparison completed')
    await expect(p.locator('tbody tr')).toHaveCount(1)
    await nav(p, 'privacy')
    await btn(p, 'Clear comparison').click()
    await expect(p.locator('dl').last()).toContainText('Loaded files1')
    await btn(p, 'Clear current file').click()
    await expect(p.locator('dl').last()).toContainText('Loaded files0')
    await expect(p.locator('dl').last()).toContainText('Evidence items1')
    p.once('dialog', (d) => d.accept())
    await btn(p, 'Clear investigation').click()
    await expect(p.locator('dl').last()).toContainText('Evidence items0')
  })
test('command palette, decoder provenance, inert markup, swap and explicit hex transfer', async ({
  page: p,
}, info) => {
  await input(p, 'Open local file').setInputFiles(fixture(Buffer.from('PGI+SGk8L2I+')))
  await expect(p.locator('main h1')).toHaveText('case.bin')
  await p.keyboard.press('Control+k')
  await p.getByLabel('Find workspace').fill('strings')
  await p.keyboard.press('Enter')
  await p.locator('.value').first().click()
  await btn(p, 'Send to Decoder').click()
  await btn(p, 'Transform').click()
  await expect(p.getByLabel('Decoder output')).toHaveValue('<b>Hi</b>')
  await expect(p.locator('.decoder b')).toHaveCount(0)
  await shot(p, info, 'decoder')
  await btn(p, 'Bookmark output').click()
  await btn(p, 'Swap').click()
  await expect(p.getByLabel('Decoder input')).toHaveValue('<b>Hi</b>')
  await nav(p, 'notebook')
  await expect(p.locator('.evidenceItem')).toContainText('Derived text')
  await nav(p, 'hex')
  p.once('dialog', (d) => d.accept())
  await btn(p, 'Send to Decoder').click()
  await expect(p.getByLabel('Decoder input')).toHaveValue('50')
  await btn(p, 'Transform').click()
  await expect(p.getByLabel('Decoder output')).toHaveValue('P')
  await expect(p.locator('tbody tr')).toHaveCount(2)
})
test('report selection excludes filtered evidence, respects notes and supports print layout', async ({
  page: p,
  browserName,
}, info) => {
  await create(p)
  await input(p, 'Add file').setInputFiles(fixture(Buffer.from('public-record\0hidden-record')))
  await expect(p.locator('main h1')).toHaveText('case.bin')
  await nav(p, 'strings')
  for (let i = 0; i < 2; i++) await btn(p, 'Bookmark').first().click()
  await nav(p, 'reports')
  for (const box of await p.getByLabel('Include in report').all()) await box.check()
  await p.getByLabel('Filter report evidence').fill('public')
  await shot(p, info, 'reports')
  for (const [format, ext] of [
    ['JSON', 'json'],
    ['Markdown', 'md'],
    ['CSV', 'csv'],
    ['HTML', 'html'],
  ]) {
    await p.getByRole('combobox', { name: 'Format' }).selectOption(format)
    await btn(p, 'Preview report').click()
    await expect(p.locator('.paper')).toContainText('public-record')
    const text = await download(p, 'Download ' + format)
    const values = ext === 'md' ? text.replaceAll('\\-', '-') : text
    expect(values, ext).toContain('public-record')
    expect(values).not.toContain('hidden-record')
    await btn(p, 'Edit selection').click()
  }
  await p.getByRole('combobox', { name: 'Format' }).selectOption('Print / PDF')
  await btn(p, 'Preview report').click()
  await p.emulateMedia({ media: 'print' })
  await expect(p.locator('header')).toBeHidden()
  await expect(p.locator('.paper')).toBeVisible()
  if (browserName === 'chromium') expect((await p.pdf()).length).toBeGreaterThan(1000)
})
test('comparison cancellation and replacement cannot publish a stale result', async ({ page: p }) => {
  await nav(p, 'comparison')
  await input(p, 'Choose File A').setInputFiles(fixture(Buffer.from('test')))
  await expect(btn(p, 'Choose File B')).toBeEnabled()
  // Hold the real result until after replacement, regardless of worker speed.
  const pending = await p.evaluateHandle(() => {
    const post = Worker.prototype.postMessage
    const held: { release?: () => void } = {}
    Worker.prototype.postMessage = function (message) {
      Worker.prototype.postMessage = post
      const receive = this.onmessage!
      this.onmessage = (event) => {
        if (event.data.kind !== 'analysis') return receive.call(this, event)
        held.release = () => receive.call(this, event)
      }
      post.call(this, message, {})
    }
    return held
  })
  await input(p, 'Choose File B').setInputFiles(fixture(Buffer.from('different'), 'previous.bin'))
  await p.waitForFunction((held) => !!held.release, pending)
  await btn(p, 'Cancel comparison').click()
  await expect(p.getByRole('alert')).toContainText('cancelled')
  await input(p, 'Choose File B').setInputFiles(fixture(Buffer.from('test'), 'replacement.bin'))
  await expect(p.locator('main')).toContainText('file bytes are identical')
  await pending.evaluate(async (held) => {
    held.release!()
    await new Promise(requestAnimationFrame)
  })
  await expect(p.locator('main')).toContainText('file bytes are identical')
  await expect(p.locator('main')).not.toContainText('previous.bin')
})
test('a delayed import respects unsaved edits made while reading', async ({ page: p }) => {
  await nav(p, 'case')
  const raw = await download(p, 'Export case')
  await p.evaluate(() => {
    const read = File.prototype.arrayBuffer
    File.prototype.arrayBuffer = async function () {
      if (this.name === 'held.json') {
        await new Promise<void>((resume) =>
          window.addEventListener('release-import', () => resume(), { once: true }),
        )
      }
      return read.call(this)
    }
  })
  await input(p, 'Import case').setInputFiles(fixture(Buffer.from(raw), 'held.json'))
  await expect(btn(p, 'Import case')).toBeDisabled()
  await p.getByLabel('Case title').fill('Keep this edit')
  let confirmation = ''
  p.once('dialog', async (dialog) => {
    confirmation = dialog.message()
    await dialog.dismiss()
  })
  await p.evaluate(() => window.dispatchEvent(new Event('release-import')))
  await expect(btn(p, 'Import case')).toBeEnabled()
  expect(confirmation).toContain('Unsaved investigation work')
  await expect(p.getByLabel('Case title')).toHaveValue('Keep this edit')
})
