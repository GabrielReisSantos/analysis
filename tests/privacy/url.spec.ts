import { test, expect } from '../browser'
import { permitted } from './allowed'
test('standalone URL inspection stays inert, masked and scoped through case and report review', async ({
  page: p,
  context,
  browserName,
  baseURL,
}, info) => {
  const bad: string[] = []
  context.on('request', (r) => {
    if (!permitted(r, baseURL, browserName)) bad.push(r.resourceType())
  })
  await context.route('https://**/*', (r) => {
    bad.push('outbound')
    return r.abort()
  })
  await p.goto('/#url')
  await expect(p.getByRole('heading', { name: 'URL Intelligence' })).toBeVisible()
  const raw =
    'hxxps[:]//analyst:SECRET_USER[@]раypal.example.com:8443/path?token=SECRET_TOKEN&url=https%3A%2F%2Fchild.example.test%2F'
  await p.getByLabel('URL or hostname').fill(raw)
  await p.getByRole('button', { name: 'Inspect URL' }).click()
  await expect(p.locator('main')).toContainText('Mixed scripts')
  await expect(p.locator('main')).toContainText('child[.]example[.]test')
  await expect(p.locator('main')).not.toContainText(/SECRET_/)
  await expect(p.getByLabel('URL or hostname')).toHaveValue('')
  await expect(p.locator('main a[href^=http],main img,main iframe')).toHaveCount(0)
  await expect(p).toHaveURL(/\/#url$/)
  if (browserName === 'chromium') {
    for (const width of [1440, 390]) {
      await p.setViewportSize({ width, height: 940 })
      expect(await p.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
      await p.screenshot({ path: info.outputPath('url-' + width + '.png') })
    }
    await p.setViewportSize({ width: 1280, height: 840 })
  }
  await p.getByText('Bookmark URL', { exact: true }).click()
  await p.locator('nav a[href="#notebook"]').click()
  await p.getByLabel('Include in report').check()
  await p.locator('nav a[href="#reports"]').click()
  await p.getByText('Preview report', { exact: true }).click()
  await expect(p.locator('.paper')).toContainText('URL Intelligence')
  await expect(p.locator('.sourceText')).not.toContainText(/SECRET_/)
  await p.locator('nav a[href="#case"]').click()
  await p.getByText('Review case export').click()
  await expect(p.locator('main pre')).not.toContainText(/SECRET_/)
  p.once('dialog', (d) => d.accept())
  await p.locator('header').getByLabel('Clear Session').click()
  await p.locator('nav a[href="#url"]').click()
  await expect(p.locator('main')).not.toContainText('Mixed scripts')
  expect(bad).toEqual([])
})
test('strings, indicators, findings, notebook and decoder transfer URLs explicitly', async ({
  page: p,
}) => {
  const address = 'https://sub.example.org/login'
  await p.goto('/')
  await p
    .getByLabel('Open local file')
    .setInputFiles({
      name: 'training.bin',
      buffer: Buffer.from(address),
      mimeType: 'application/octet-stream',
    })
  await expect(p.locator('main h1')).toHaveText('training.bin')
  const nav = async (id: string) => {
    await p.locator('nav a[href="#' + id + '"]').click()
    await expect(p.locator('nav [aria-current]')).toHaveAttribute('href', '#' + id)
  }
  for (const id of ['strings', 'ioc', 'findings', 'notebook', 'decoder']) {
    await nav(id)
    if (id === 'strings' || id === 'ioc') await p.locator('.value').first().click()
    if (id === 'findings')
      await p.locator('.finding').filter({ hasText: 'BAS-006' }).first().locator('summary').click()
    if (id === 'decoder') await p.getByLabel('Decoder input').fill(address)
    await p.locator('main').getByRole('button', { name: 'Inspect URL', exact: true }).first().click()
    await expect(p.locator('main h1')).toHaveText('URL Intelligence')
    await expect(p.locator('main')).toContainText('sub[.]example[.]org')
    if (id === 'strings') await p.getByText('Bookmark URL', { exact: true }).click()
  }
})
