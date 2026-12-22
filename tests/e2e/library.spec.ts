import { test, expect, type Page } from '../browser'
import { peFixture } from '../fixtures/formats'
import { manifest } from '../../src/app/library'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function start(p: Page, name: string) {
  await p.goto('/#samples')
  await p.locator('.sample-list button').filter({ hasText: name }).click()
  await expect(p.locator('.library article h2')).toHaveText(name)
  await button(p, 'Start Analysis').click()
}
async function fits(p: Page) {
  expect(await p.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
}
test('every local exercise opens its recommended workspace', async ({ page: p }) => {
  for (const s of manifest) {
    await start(p, s.name)
    await expect(p).toHaveURL(new RegExp('#' + s.workspaces[0] + '$'))
    switch (s.workspaces[0]) {
      case 'reverse':
        await expect(button(p, 'Guided Mode')).toBeVisible()
        await expect(p.locator('.re-details')).toContainText('Static effects')
        break
      case 'structure':
        await expect(p.locator('main h1')).toHaveText('PE Inspector')
        await p.getByRole('button', { name: /Imports & exports/ }).click()
        await expect(p.locator('tbody')).toContainText('ReadRecord')
        break
      case 'comparison':
        await expect(p.locator('main')).toContainText('3 changed · 2 ranges')
        break
      case 'strings':
        await expect(p.locator('tbody')).toContainText('Invoice approved')
        break
      case 'emulator':
        await expect(p.getByLabel('Guided exercise')).toBeVisible()
        break
      case 'overview':
        await expect(p.getByText('Entropy distribution')).toBeVisible()
        break
      default:
        throw Error('Missing workspace assertion')
    }
    await fits(p)
  }
})
test('recover from data and switch between mapped code, hex and guided exercises', async ({
  page: p,
}) => {
  await start(p, 'Suspicious Invoice')
  await expect(p.getByText('Entropy distribution')).toBeVisible()
  await p.goto('/#reverse')
  await expect(p.getByText(/Static decoding supports/)).toBeVisible()
  await p.getByText('Return to File Structure').click()
  await expect(p.locator('main h1')).toHaveText('File Structure')
  await p.goto('/#reverse')
  await button(p, 'Load PE64 Example').press('Enter')
  await expect(p.locator('.re-details')).toContainText('0x140001000')
  await p.getByLabel('Search sections').fill('idata')
  await expect(p.locator('.re-sections tbody tr')).toHaveCount(1)
  await p.locator('.re-sections button').click()
  await expect(p.locator('footer')).toContainText('0x00000400')
  await start(p, 'Suspicious Invoice')
  await expect(p.getByText('Entropy distribution')).toBeVisible()
  await p.goto('/#reverse')
  await button(p, 'Load ELF64 Example').click()
  await expect(p.locator('button.re-line')).toHaveCount(5)
  await p.locator('button.re-line').nth(2).click()
  await button(p, 'Functions').click()
  await expect(p.locator('.re-functions')).toContainText('Call target')
  await button(p, 'Cross-References').click()
  await expect(p.locator('.re-references')).toContainText('0x401000')
  await button(p, 'Call Graph').click()
  await expect(p.getByRole('group', { name: 'Call graph' }).getByRole('button')).toHaveCount(2)
  await button(p, 'Open in Hex Explorer').click()
  await expect(p.locator('main h1')).toHaveText('Hex Explorer')
  await expect(p.locator('footer')).toContainText('0x00000124')
  await p.getByRole('link', { name: 'Resume disassembly' }).click()
  await expect(p.locator('button.re-line')).toHaveCount(5)
  await expect(p.locator('button.re-line[aria-pressed=true]')).toContainText('call')
  await button(p, 'Functions').click()
  await p.locator('.re-function').filter({ hasText: 'Call target' }).click()
  await expect(p.locator('footer')).toContainText('0x00000120')
  await button(p, 'Open disassembly').click()
  await expect(p.locator('button.re-line[aria-pressed=true]')).toContainText('lea')
})
test('guided source, bytes, interpretation, hints and first-answer scoring', async ({ page: p }) => {
  await start(p, 'Loop Example')
  await button(p, 'Guided Mode').click()
  const guide = p.locator('.guided')
  await guide.locator('button').filter({ hasText: 'total += n' }).click()
  await expect(guide).toContainText('ADD uses EAX')
  await expect(p.locator('footer')).toContainText('0x00000130')
  await guide.locator('button').filter({ hasText: '0x401015' }).click()
  await expect(guide.locator('.guide-columns button[aria-pressed=true]')).toHaveCount(2)
  await button(p, 'Hint · 0/2').click()
  await button(p, 'Hint · 1/2').click()
  await expect(guide).toContainText('The new counter is 2')
  await button(p, 'Leave the loop').click()
  await expect(button(p, 'Repeat the addition')).toBeDisabled()
  await button(p, 'Next question').click()
  await button(p, 'Control Flow').click()
  await expect(p.getByLabel('Graph entry').locator('option:checked')).toContainText(
    'count · verified source',
  )
  await button(p, 'Guided Mode').click()
  await button(p, 'plus_three').click()
  await button(p, 'Next question').click()
  await button(p, '9').click()
  await expect(guide).toContainText('Score 2 / 3')
  await button(p, 'Try again').click()
  await expect(guide).toContainText('Score 0 / 3')
})
test('continues past 1024 instructions, retains scroll and refuses a truncated tail', async ({
  page: p,
}) => {
  const buffer = Buffer.concat([peFixture(), Buffer.alloc(512)])
  buffer.writeUInt32LE(0x60000020, 392 + 36)
  for (const i of [8, 16]) buffer.writeUInt32LE(1536, 392 + i)
  buffer.fill(0x90, 512)
  buffer[2047] = 0xe8
  await p.goto('/#reverse')
  await p
    .getByLabel('Open local file')
    .setInputFiles({ name: 'large.exe', buffer, mimeType: 'application/octet-stream' })
  await expect(p.locator('.re-listing')).toContainText('1024 of 1536')
  await p.locator('button.re-line').first().press('End')
  await expect(p.locator('button.re-line').last()).toBeFocused()
  await p.locator('.re-scroll').evaluate((el) => (el.scrollTop = 100))
  await button(p, 'Functions').click()
  await button(p, 'Disassembly').click()
  await expect.poll(() => p.locator('.re-scroll').evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  await button(p, 'Next window').click()
  await expect(p.locator('.re-listing')).toContainText('Incomplete instruction')
  await expect(p.locator('.re-details')).toContainText('0x140001400')
  await expect(button(p, 'Next window')).toHaveCount(0)
  await button(p, 'Back').click()
  await expect(button(p, 'Next window')).toBeVisible()
})
test('keyboard, focus mode and responsive assembly', async ({ page: p }) => {
  await start(p, 'Conditional Logic')
  await expect(button(p, 'Guided Mode')).toBeVisible()
  await p.locator('button.re-line').first().press('Shift+ArrowDown')
  await p.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          document.title = value
        },
      },
    })
  })
  await button(p, 'Copy 2 instructions').click()
  await expect(p).toHaveTitle(/0x401000 .*cmp edi, 7.*0x401003 .*ja short 0x40100B/s)
  await button(p, 'Disassembly').press('ArrowRight')
  await expect(button(p, 'Functions')).toBeFocused()
  await button(p, 'Full screen').click()
  await expect(p.locator('nav')).toBeHidden()
  await button(p, 'Exit full screen').click()
  await expect(p.locator('nav')).toBeVisible()
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1024, 768],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await fits(p)
    await button(p, 'Guided Mode').click()
    await fits(p)
    await button(p, 'Disassembly').click()
  }
})
test('a substituted library file cannot enable source guidance', async ({ page: p }) => {
  await p.goto('/#samples')
  await p.getByLabel('Search samples').fill('Arithmetic Example')
  await p.evaluate(() => {
    const send = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (message) {
      if (message.file) message.file = new File(['synthetic replacement'], message.file.name)
      send.call(this, message, {})
    }
  })
  await button(p, 'Start Analysis').click()
  await expect(p.getByRole('alert')).toContainText('Sample integrity mismatch')
  await expect(button(p, 'Guided Mode')).toHaveCount(0)
  await expect(p.locator('footer')).toContainText('No file loaded')
})
