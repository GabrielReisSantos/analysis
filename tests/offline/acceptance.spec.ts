import { test, expect, type Page } from '../browser'
import { peFixture, elfFixture } from '../fixtures/formats'
import { readFileSync, readdirSync } from 'node:fs'

test('complete a local investigation on the extracted ZIP', async ({ page: p, context }) => {
  const assets = new Set<string>()
  context.on('request', (req) => assets.add(new URL(req.url()).pathname))
  const nav = async (id: string) => {
    await p.locator('nav a[href="#' + id + '"]').click()
    await expect(p.locator('nav [aria-current]')).toHaveAttribute('href', '#' + id)
  }
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  const pick = (name: string) => p.locator('input[aria-label="' + name + '"]')
  async function download(page: Page, name: string) {
    const event = page.waitForEvent('download')
    await button(name).click()
    return (await event).path()
  }
  await p.goto('/')
  await expect(p.locator('header')).toContainText('Offline Edition')
  await expect(p.locator('main')).toContainText('External integrations disabled')
  await nav('case')
  await button('Create case').click()
  await p.getByLabel('Case title').fill('Synthetic offline review')
  await pick('Add file').setInputFiles({
    name: 'training.exe',
    buffer: peFixture(),
    mimeType: 'application/octet-stream',
  })
  await expect(p.locator('main h1')).toHaveText('training.exe')
  await nav('strings')
  await button('Bookmark').first().click()
  await nav('comparison')
  await pick('Choose File B').setInputFiles({
    name: 'training.elf',
    buffer: elfFixture(),
    mimeType: 'application/octet-stream',
  })
  await expect(p.locator('.aligned')).toBeVisible()
  await button('Bookmark difference').click()
  await nav('decoder')
  await p.getByLabel('Decoder input').fill('YWJj')
  await button('Transform').click()
  await expect(p.getByLabel('Decoder output')).toHaveValue('abc')
  await nav('case')
  await button('Review case export').click()
  const file = await download(p, 'Export case')
  expect(JSON.parse(readFileSync(file, 'utf8')).evidence).toHaveLength(2)
  p.once('dialog', (d) => d.accept())
  await pick('Import case').setInputFiles(file)
  await expect(p.getByText(/Imported statements are untrusted/)).toBeVisible()
  await nav('reports')
  for (const box of await p.getByLabel('Include in report').all()) await box.check()
  await button('Preview report').click()
  await p.getByLabel('I reviewed the preview').check()
  const exported = await download(p, 'Download JSON')
  expect(readFileSync(exported, 'utf8')).toContain('Synthetic offline review')
  await nav('privacy')
  await expect(p.locator('main')).toContainText('LOCAL_ONLY')
  p.once('dialog', (d) => d.accept())
  await p.locator('header').getByLabel('Clear Session').click()
  await expect(p.getByRole('button', { name: 'Sample Library' })).toBeVisible()
  await nav('notebook')
  await expect(p.locator('main')).not.toContainText('training.exe')
  await nav('reverse')
  await button('Try arithmetic example').click()
  await expect(p.locator('.re-details')).toContainText('mov eax')
  await button('Analysis Mentor').click()
  await button('Approve model download').click()
  await button('Remove model').click()
  await nav('emulator')
  await button('Step').click()
  await expect(p.locator('.cpu-grid')).toContainText('Step 1')
  await button('Reset exercise').click()
  for (const path of readdirSync(process.env.BAS_ASSETS!))
    expect(assets.has('/assets/' + path), path).toBe(true)
})
