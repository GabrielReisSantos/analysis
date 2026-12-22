import { staticReference } from '../fixtures/static-reference'
import { test, expect, type Page } from '../browser'
import { peFixture } from '../fixtures/formats'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function lesson(page: Page) {
  await page.goto('/#reverse')
  await button(page, 'Try arithmetic example').click()
  await expect(page.locator('.re-details')).toContainText('mov eax')
}

test('disassembly navigates exact bytes, annotations, history and Hex Explorer', async ({
  page,
  browserName,
}, info) => {
  await lesson(page)
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('assembly.png') })
  const lines = page.locator('button.re-line')
  await expect(lines).toHaveCount(6)
  await lines.first().press('ArrowDown')
  await expect(lines.nth(1)).toBeFocused()
  await expect(page.locator('.re-details')).toContainText('add eax')
  await page.getByLabel('Analyst comment').fill('Adds the next constant')
  await expect(page.getByLabel('Analyst comment')).toHaveValue('Adds the next constant')
  await button(page, 'Bookmark').click()
  await expect(button(page, 'Update comment')).toBeDisabled()
  await button(page, 'Open in Hex Explorer').click()
  await expect(page.locator('footer')).toContainText('0x00000125')
  await expect(page.locator('footer')).toContainText('3 B selected')
  await button(page, 'Inspect as instructions').click()
  await expect(page.getByLabel('Analyst comment')).toHaveValue('Adds the next constant')
  await page.getByLabel('Search instructions').fill('jne')
  await expect(lines).toHaveCount(1)
  await lines.first().click()
  await button(page, 'Go to 0x40100F').click()
  await expect(lines).toHaveCount(1)
  await expect(lines.first()).toContainText('ret')
  await button(page, 'Back').click()
  await expect(lines).toHaveCount(5)
  await button(page, 'Forward').click()
  await expect(lines).toHaveCount(1)
  await button(page, 'Entry point').click()
  await expect(lines).toHaveCount(6)
  await page.getByLabel('Hexadecimal address').fill('FFFFFFFFFFFFFFFF')
  await button(page, 'Go').click()
  await expect(page.getByRole('alert')).toContainText('mapped executable')
  await page.setViewportSize({ width: 390, height: 844 })
  await button(page, 'Sections').click()
  await expect(page.locator('.re-sections')).toHaveCount(0)
  await expect(page.locator('main')).toBeVisible()
  expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  if (browserName === 'chromium')
    await page.screenshot({ path: info.outputPath('assembly-mobile.png') })
  expect(await page.locator('.re-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
    true,
  )
  await page.goto('/#notebook')
  await expect(page.locator('main')).toContainText('Reverse Engineering')
})

test('PE pages and mapped address jumps stop at truncated code', async ({ page }) => {
  const buffer = peFixture()
  buffer.writeUInt32LE(0x60000020, 392 + 36)
  buffer.fill(0x90, 512)
  buffer[1535] = 0xe8
  await page.goto('/#reverse')
  await page
    .getByLabel('Open local file')
    .setInputFiles({ name: 'training.exe', buffer, mimeType: 'application/octet-stream' })
  await expect(page.locator('.re-listing')).toContainText('Incomplete instruction')
  await expect(page.locator('button.re-line')).toHaveCount(32)
  await button(page, 'Next').click()
  await expect(page.locator('.re-details')).toContainText('0x140001020')
  for (const [space, value] of [
    ['RVA', '100f'],
    ['File', '20F'],
    ['VA', '14000100f'],
  ]) {
    await page.getByLabel('Address space').selectOption(space)
    await page.getByLabel('Hexadecimal address').fill(value)
    await button(page, 'Go').click()
    await expect(page.locator('.re-details')).toContainText('0x14000100F')
  }
  await button(page, 'Inspect byte').click()
  await expect(page.locator('footer')).toContainText('0x000005FF')
  await page.getByLabel('Offset', { exact: true }).fill('0')
  await page.getByLabel('Offset', { exact: true }).press('Enter')
  await button(page, 'Inspect as instructions').click()
  await expect(page.locator('main')).toContainText('outside mapped code')
  await expect(page.locator('button.re-line')).toHaveCount(0)
})

test('pending decoding cancels cleanly and can be retried', async ({ page }) => {
  await page.goto('/#reverse')
  await page.evaluate(() => {
    const send = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (message) {
      if (message.bits) {
        Worker.prototype.postMessage = send
        return
      }
      send.call(this, message, {})
    }
  })
  await button(page, 'Try arithmetic example').click()
  await button(page, 'Cancel decoding').click()
  await expect(page.locator('footer')).toContainText('0 workers')
  await button(page, 'Retry').click()
  await expect(page.locator('button.re-line')).toHaveCount(6)
})

test('instruction inspector separates documented effects from the learning exercise', async ({
  page,
  browserName,
}, info) => {
  await lesson(page)
  const effects = page.getByRole('region', { name: 'Static instruction effects' })
  await expect(effects).toContainText('No runtime values observed')
  await expect(effects).toContainText('Copy the source')
  await expect(effects.getByText(/Adding 1 to an 8-bit/)).not.toBeVisible()
  await page.locator('button.re-line').nth(1).click()
  await expect(effects).toContainText('Immediate8to32')
  await expect(effects).toContainText('OF SF ZF AF CF PF')
  await expect(effects).toContainText('RAX · Write')
  await button(page, 'Analyst mode').click()
  await expect(effects.getByText(/Adding 1 to an 8-bit/)).toBeVisible()
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('inspector.png') })
  await page.locator('button.re-line').nth(3).click()
  await expect(effects).toContainText('ZF is clear')
  await page.locator('button.re-line').last().click()
  await expect(effects).toContainText('SS:[RSP]')
  await button(page, 'Learning mode').click()
  await expect(effects.getByText(/Adding 1 to an 8-bit/)).not.toBeVisible()
})

test('function estimates, analyst names, search and notebook provenance', async ({
  page,
  browserName,
}, info) => {
  await lesson(page)
  await button(page, 'Functions').click()
  const panel = page.locator('.re-functions')
  await expect(panel).toContainText('Estimated span 16 B · 6 instructions')
  await expect(panel).toContainText('Header declaration')
  await page.getByLabel('Analyst name').fill('Sum exercise')
  await page.getByLabel('Function note').fill('Educational entry point')
  await button(page, 'Bookmark function').click()
  await expect(panel.locator('.re-function')).toContainText('Sum exercise')
  await page.getByLabel('Sort functions').selectOption('Name')
  await page.getByLabel('Function source').selectOption('Candidate')
  await expect(panel).toContainText('No matching')
  await page.getByLabel('Function source').selectOption('Entry')
  await page.getByLabel('Search functions').fill('sum')
  await expect(panel.locator('.re-function')).toHaveCount(1)
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('functions.png') })
  await button(page, 'Open disassembly').click()
  await expect(page.locator('.re-details')).toContainText('mov eax')
  await button(page, 'Functions').click()
  await expect(page.getByLabel('Function note')).toHaveValue('Educational entry point')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  await panel.getByRole('link', { name: 'Notebook' }).click()
  await expect(page.locator('main')).toContainText('Function Explorer')
  await expect(page.locator('main')).toContainText('Sum exercise')
})

test('cross-references follow both directions with exact evidence history', async ({
  page,
  browserName,
}, info) => {
  await lesson(page)
  await page.locator('button.re-line').nth(3).click()
  await button(page, 'Cross-References').click()
  const panel = page.locator('.re-references')
  await page.getByLabel('Reference direction').selectOption('From')
  await expect(panel.locator('article')).toHaveCount(1)
  await expect(panel).toContainText('File 0x12B · 2 B')
  await expect(panel.getByText(/Caller ·/)).toHaveCount(0)
  await expect(panel).toContainText('File 0x12F · 1 B')
  await button(page, 'Bookmark reference').click()
  await expect(panel.getByText('Saved', { exact: true })).toBeDisabled()
  await button(page, 'Select destination').click()
  await page.getByLabel('Reference direction').selectOption('To')
  await expect(panel.locator('article')).toHaveCount(1)
  await button(page, 'Previous evidence').click()
  await expect(panel.locator('article')).toHaveCount(0)
  await button(page, 'Next evidence').click()
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('references.png') })
  await button(page, 'Jump to destination').click()
  await expect(page.locator('.re-details')).toContainText('0x40100F')
  await button(page, 'Back').click()
  await expect(page.locator('button.re-line')).toHaveCount(6)
  await page.goto('/#notebook')
  await expect(page.locator('main')).toContainText('Branch · 0x12B → 0x12F')
})

test('control flow selects and exports bounded static blocks', async ({ page, browserName }, info) => {
  await lesson(page)
  await button(page, 'Control Flow').click()
  const graph = page.getByRole('group', { name: 'Control flow graph' })
  await expect(graph.getByRole('button')).toHaveCount(3)
  await expect(page.locator('.re-flow')).toContainText('Conditional branch')
  await button(page, 'Zoom in').click()
  const before = await graph.getAttribute('viewBox')
  await graph.press('ArrowDown')
  await expect(graph).not.toHaveAttribute('viewBox', before!)
  await button(page, 'Fit').click()
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('control.png') })
  await button(page, 'Taken → Block 3').click()
  await expect(page.locator('.re-flow')).toContainText('Block 3 · Return')
  await button(page, 'Center selection').click()
  const pending = page.waitForEvent('download')
  await button(page, 'Export SVG').click()
  const file = await pending
  const stream = await file.createReadStream()
  const parts: Buffer[] = []
  for await (const part of stream) parts.push(part)
  const svg = Buffer.concat(parts).toString()
  expect(svg).toContain('Conditional branch')
  expect(svg).toContain('Block 3')
  expect(svg).not.toMatch(/<script|<image|<foreignObject|href=|onload=/i)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  await button(page, 'Show selected instruction').click()
  await expect(page.locator('.re-details')).toContainText('0x40100F')
  await expect(page.locator('button.re-line[aria-pressed=true]')).toContainText('ret')
})

test('call graph focuses callers and callees, filters, bookmarks and returns to code', async ({
  page,
  browserName,
}, info) => {
  await page.goto('/#reverse')
  await button(page, 'Try call example').click()
  await expect(page.locator('.re-details')).toContainText('call')
  await button(page, 'Call Graph').click()
  const graph = page.getByRole('group', { name: 'Call graph' })
  await expect(graph.getByRole('button')).toHaveCount(2)
  await button(page, 'Collapse').click()
  await expect(graph.getByRole('button')).toHaveCount(1)
  await button(page, 'Expand').click()
  await page.getByLabel('Depth').selectOption('1')
  await page.getByLabel('Relationship filter').selectOption('Unresolved')
  await expect(graph.getByRole('button')).toHaveCount(1)
  await page.getByLabel('Relationship filter').selectOption('Direct')
  await button(page, 'Bookmark edge').click()
  await expect(button(page, 'Saved')).toBeDisabled()
  await graph.getByRole('button', { name: /Call target/ }).click()
  await button(page, 'Focus here').click()
  await expect(page.locator('.re-relationships')).toContainText('Incoming')
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('calls.png') })
  await page.getByLabel('Search call nodes').fill('Image')
  await page.getByLabel('Focus function').selectOption({ index: 1 })
  await expect(page.locator('.re-relationships')).toContainText('Outgoing')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  await button(page, 'Call site').click()
  await expect(page.locator('.re-details')).toContainText('0x401000')
})

test('pseudocode synchronizes the compiled loop and rejects unrelated inputs', async ({
  page,
  browserName,
}, info) => {
  await page.goto('/#reverse')
  await button(page, 'Try loop example').click()
  await expect(page.locator('.re-details')).toContainText('lea eax')
  await button(page, 'Pseudocode').click()
  const panel = page.locator('.re-pseudo')
  await expect(panel).toContainText('educational interpretation')
  await button(page, 'if total > 5:').click()
  await expect(panel.locator('button[aria-pressed=true]')).toHaveCount(3)
  await expect(panel.locator('.hint')).toContainText('unsigned JBE')
  await panel.getByRole('button', { name: /0x401015 · jne/ }).click()
  await expect(button(page, 'until n == 0')).toHaveAttribute('aria-pressed', 'true')
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('pseudo.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  await button(page, 'Show selected instruction').click()
  await expect(page.locator('.re-details')).toContainText('0x401015')
  await page.reload()
  await button(page, 'Try arithmetic example').click()
  await expect(page.locator('.re-details')).toContainText('mov eax')
  await button(page, 'Pseudocode').click()
  await expect(page.locator('main')).toContainText('Pseudocode unavailable')
  await expect(panel).toHaveCount(0)
})

test('mentor separates static evidence, optional topic suggestions and draft feedback', async ({
  page,
  browserName,
}, info) => {
  await lesson(page)
  await button(page, 'Analysis Mentor').click()
  const panel = page.locator('.re-mentor')
  await expect(panel).toContainText('Copy the source')
  await page.getByRole('combobox', { name: 'Lesson' }).selectOption('Function')
  await expect(panel).toContainText('Linear estimate')
  await page.getByRole('combobox', { name: 'Lesson' }).selectOption('Control flow')
  await expect(panel).toContainText('3 of 3 blocks')
  await panel.locator('summary').first().click()
  await button(page, 'Check WebGPU').click()
  await expect(panel).not.toContainText('Unchecked')
  await panel.locator('summary').first().click()
  await button(page, 'Approve model download').click()
  await page.getByLabel('Question for the local model').fill('Which flags are affected?')
  await button(page, 'Suggest lesson').click()
  await expect(panel).toContainText('AI suggestion · Registers and flags')
  await expect(panel).toContainText('No runtime values')
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('mentor.png') })
  await button(page, 'Remove model').click()
  await expect(page.locator('footer')).toContainText('0 workers')
  await page.getByRole('combobox', { name: 'Lesson' }).selectOption('Observation review')
  await page.getByLabel('Draft observation').fill('This definitely calls a malicious function')
  await button(page, 'Check draft').click()
  await expect(panel).toContainText('not decoded as a call')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('mentor-mobile.png') })
  await button(page, 'Show in assembly').click()
  await expect(page.locator('.re-details')).toContainText('mov eax')
})
test('mentor load can be cancelled while the worker is pending', async ({ page }) => {
  await lesson(page)
  await page.evaluate(() => {
    const RealWorker = window.Worker
    window.Worker = class extends RealWorker {
      override postMessage() {
        /* hold the request until termination */
      }
    }
  })
  await button(page, 'Analysis Mentor').click()
  await button(page, 'Approve model download').click()
  await button(page, 'Cancel and remove model').click()
  await expect(button(page, 'Approve model download')).toBeVisible()
  await expect(page.locator('footer')).toContainText('0 workers')
})

test('static candidate keeps reference addresses and keyboard navigation at narrow widths', async ({
  page,
  browserName,
}, info) => {
  await page.goto('/#reverse')
  await page.getByLabel('Open local file').setInputFiles({
    name: 'counter.elf',
    buffer: staticReference('ELF', false),
    mimeType: 'application/octet-stream',
  })
  await expect(page.locator('button.re-line')).toHaveCount(8)
  await button(page, 'Overview').press('Enter')
  await expect(page.locator('.re-overview')).toContainText('File 0x280 · VA 0x8048000')
  await expect(page.locator('.re-overview')).toContainText('1 inferred call target')
  await button(page, 'Disassemble at 0x8048000').press('Enter')
  await expect(page.locator('button.re-line')).toHaveCount(8)
  await page.locator('button.re-line').first().press('ArrowDown')
  await expect(page.locator('button.re-line').nth(1)).toBeFocused()
  await expect(page.locator('.re-details')).toContainText('0x282')
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 820 })
    for (const name of [
      'Overview',
      'Functions',
      'Cross-References',
      'Control Flow',
      'Call Graph',
      'Pseudocode',
      'Analysis Mentor',
      'Disassembly',
    ]) {
      const tab = button(page, name)
      await tab.press('Enter')
      await expect(tab).toHaveAttribute('aria-pressed', 'true')
      expect(
        await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        name,
      ).toBe(true)
      await expect(page.locator('main').getByRole('button', { name: '', exact: true })).toHaveCount(0)
      if (browserName === 'chromium' && name === 'Overview')
        await page.screenshot({ path: info.outputPath('overview-' + width + '.png') })
    }
  }
})

test('teaching CPU steps, stops before a breakpoint, compares frames and resets', async ({
  page,
  browserName,
}, info) => {
  await page.goto('/#emulator')
  const main = page.locator('main')
  await page.getByLabel('Breakpoint at 3').check()
  await button(page, 'Step').press('Enter')
  await expect(main).toContainText('Paused · 1 / 64')
  await button(page, 'Run').click()
  await expect(main).toContainText('Breakpoint · 3 / 64')
  await expect(page.locator('.cpu-values')).toContainText('250 → 0')
  await expect(main).toContainText('Carry 1')
  await expect(main).toContainText('250 ← top')
  await expect(button(page, 'Run')).toBeDisabled()
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('cpu.png') })
  await button(page, 'Step').click()
  await expect(main).toContainText('Paused · 4 / 64')
  await button(page, 'Run').click()
  await expect(main).toContainText('Halted · 6 / 64')
  await expect(page.locator('.cpu-memory code').nth(2)).toContainText('FA')
  await page.locator('.cpu-history button').last().click()
  await expect(main).toContainText('History snapshot · Step 1')
  await expect(page.locator('.cpu-memory code').nth(2)).toContainText('00')
  await button(page, 'Return to latest').click()
  await expect(main).toContainText('CPU state · Step 6')
  await button(page, 'Reset exercise').click()
  await expect(main).toContainText('No instructions yet')
  await expect(page.getByLabel('Breakpoint at 3')).not.toBeChecked()
  await expect(page.locator('footer')).toContainText('0 workers')
})
test('teaching CPU can pause and switch exercises on mobile', async ({ page, browserName }, info) => {
  await page.goto('/#reverse')
  await page.locator('main a[href="#emulator"]').click()
  await page.getByRole('combobox', { name: 'Guided exercise' }).selectOption('2')
  await button(page, 'Run').click()
  await expect(page.locator('main')).toContainText('Running')
  await button(page, 'Pause').click()
  await expect(page.locator('main')).toContainText('Paused')
  await page.getByRole('combobox', { name: 'Guided exercise' }).selectOption('1')
  await page.setViewportSize({ width: 320, height: 820 })
  await button(page, 'Run').click()
  await expect(page.locator('main')).toContainText('Halted · 13', { timeout: 10000 })
  await expect(page.locator('.cpu-memory code').nth(4)).toContainText('06')
  expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  if (browserName === 'chromium') await page.screenshot({ path: info.outputPath('cpu-mobile.png') })
})

test('teaching CPU budget ends the long exercise and releases the worker', async ({ page }) => {
  await page.goto('/#emulator')
  await page.getByRole('combobox', { name: 'Guided exercise' }).selectOption('2')
  await button(page, 'Run').click()
  await expect(page.locator('main')).toContainText('Instruction limit · 64 / 64', { timeout: 26000 })
  await expect(page.locator('.cpu-history button')).toHaveCount(64)
  await expect(button(page, 'Step')).toBeDisabled()
  await expect(page.locator('footer')).toContainText('0 workers')
  await expect.poll(() => page.workers().length).toBe(0)
})
