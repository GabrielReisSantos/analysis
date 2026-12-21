import { test, expect } from '../browser'
import { permitted } from './allowed'
import { rdap, certs } from '../passiveFixtures'

test('passive imports stay local and distinguish observation dates, validity and exact names', async ({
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
  const response = await p.goto('/#url')
  expect(response?.headers()['content-security-policy']).toContain("connect-src 'none'")
  const address = p.getByLabel('URL or hostname')
  await address.fill('https://store.example.com/checkout?key=PRIVATE_KEY')
  await p.getByText('Inspect URL', { exact: true }).click()
  const mode = p.getByLabel('Intelligence mode')
  await expect(mode).toHaveValue('local')
  await expect(mode.locator('option')).toHaveCount(2)
  const panel = p.locator('.intelligenceCenter')
  for (const name of ['Domain registration', 'Certificate history'])
    await expect(panel.getByRole('heading', { name })).toBeVisible()
  for (const name of ['Import RDAP JSON', 'Import certificate JSON'])
    await expect(panel.getByRole('button', { name })).toBeVisible()
  await expect(panel).toContainText('No certificate records loaded')
  await expect(panel).toContainText('No RDAP record loaded')
  if (browserName === 'chromium') {
    for (const width of [1440, 390]) {
      await p.setViewportSize({ width, height: 880 })
      await panel.evaluate((el) => el.scrollIntoView())
      expect(await p.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
      await p.screenshot({ path: info.outputPath('empty-' + width + '.png') })
    }
    await p.setViewportSize({ width: 1280, height: 840 })
  }
  const file = (data: unknown) => ({
    name: 'PRIVATE_FILE.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  const upload = p.getByLabel('Import RDAP JSON')
  await upload.setInputFiles(file(rdap))
  await expect(mode).toHaveValue('local')
  await expect(panel).toContainText('Training Registrar')
  await p.getByLabel('Import certificate JSON').setInputFiles(file(certs))
  await expect(panel).toContainText('2021-06-05T00:00:01.000Z')
  await expect(panel).toContainText('2019-01-01T10:00:00.000Z')
  await expect(panel).toContainText('Exact URL first seenUnknown')
  await expect(p.locator('main')).not.toContainText('PRIVATE_')
  await expect(panel.getByText('Certificate age', { exact: true }).first()).toBeVisible()
  await expect(panel.getByText('Example Issuer', { exact: true })).toBeVisible()
  await expect(panel.getByText('Valid until', { exact: true }).first()).toBeVisible()
  await panel.getByRole('button', { name: 'Historical Timeline' }).click()
  await expect(panel.locator('li').first()).toContainText('2011-07-12')
  await expect(panel.locator('li').last()).toContainText('2030-07-12T10:15')
  if (browserName === 'chromium') {
    for (const width of [1440, 390]) {
      await p.setViewportSize({ width, height: 960 })
      await panel.evaluate((el) => el.scrollIntoView())
      expect(await p.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
      await p.screenshot({ path: info.outputPath('passive-' + width + '.png') })
    }
    await p.setViewportSize({ width: 1280, height: 840 })
  }
  await panel.getByRole('button', { name: 'Overview' }).click()
  await upload.setInputFiles(file({ ...rdap, ldhName: 'other.example' }))
  await expect(panel.getByRole('alert')).toContainText('does not match')
  await expect(panel).toContainText('Training Registrar')
  await panel.getByText('Bookmark history').click()
  await p.locator('nav a[href="#notebook"]').click()
  await expect(p.locator('main')).toContainText('Passive history')
  await expect(p.locator('main')).not.toContainText('PRIVATE_')
  await p.locator('nav a[href="#url"]').click()
  await expect(panel).toContainText('Training Registrar')
  await panel.getByRole('button', { name: 'Clear records' }).click()
  await expect(panel).toContainText('No certificate records loaded')
  await expect(mode).toHaveValue('local')
  await address.fill('internal')
  await p.getByText('Inspect URL', { exact: true }).click()
  await expect(panel).not.toContainText('Training Registrar')
  await expect(panel).toContainText('require a hostname with a registrable domain')
  expect(bad).toEqual([])
})

test('pasted historical records remain inert and findings are selectable in reports', async ({
  page: p,
  context,
  baseURL,
  browserName,
}) => {
  const unexpected: string[] = []
  context.on('request', (req) => {
    if (!permitted(req, baseURL, browserName)) unexpected.push(req.url())
  })
  await context.route('https://**/*', (route) => route.abort())
  await p.goto('/#url')
  await p.getByLabel('URL or hostname').fill('https://store.example.com/path.pdf?token=HIDDEN#HIDDEN')
  await p.getByText('Inspect URL', { exact: true }).click()
  const tab = async (name: string) =>
    p.locator('.domainTabs').getByRole('button', { name, exact: true }).click()
  const center = p.locator('.intelligenceCenter')
  await tab('URL Structure')
  await expect(center).toContainText('Path extensionpdf')
  await expect(center).toContainText('token = [masked]')
  await expect(center).not.toContainText('HIDDEN')
  await center.getByText('Reveal original and fragment · sensitive').click()
  await expect(center).toContainText('token=HIDDEN#HIDDEN')
  await tab('Evidence')
  await expect(center).not.toContainText('HIDDEN')
  await p.getByLabel('Local record JSON').fill(
    JSON.stringify({
      domain: 'example.com',
      source: 'Training lab',
      dns: [{ name: 'example.com', type: 'MX', ttl: 300, value: '10 mail.example.com.' }],
      observations: [
        {
          kind: 'hosting',
          asn: 'AS64496',
          ip: '192.0.2.1',
          country: 'NL',
          first_seen: '2020-01-01T00:00:00Z',
        },
        { kind: 'phishing', description: '<img src=x> test report', last_seen: '2022-01-01T00:00:00Z' },
      ],
    }),
  )
  await p.getByText('Load local record').click()
  await expect(center).toContainText('AS64496')
  await expect(center.locator('.domainStats')).toContainText('1 report')
  await expect(center.locator('.domainStats')).not.toContainText('1 reports')
  await expect(center).toContainText('<img src=x>')
  await expect(center.locator('img,iframe')).toHaveCount(0)
  await tab('Historical Timeline')
  await p.getByLabel('Filter timeline').fill('phishing')
  await expect(center.locator('li')).toHaveCount(1)
  await tab('DNS Records')
  await expect(center.locator('tbody')).toContainText('mail[.]example')
  await tab('Overview')
  await center.getByText('Bookmark finding', { exact: true }).first().click()
  await tab('Report')
  await center.getByLabel(/Include Sensitive parameter names/).check()
  await center.getByText('Open report generator').click()
  await p.getByText('Preview report', { exact: true }).click()
  await expect(p.locator('.paper')).toContainText('Sensitive parameter names')
  await expect(p.locator('.paper')).not.toContainText('HIDDEN')
  await p.getByLabel('I reviewed the preview').check()
  const waiting = p.waitForEvent('download')
  await p.getByText('Download JSON', { exact: true }).click()
  const stream = await (await waiting).createReadStream()
  const parts: Buffer[] = []
  for await (const part of stream) parts.push(part)
  const saved = JSON.stringify(JSON.parse(Buffer.concat(parts).toString()))
  expect(saved).toContain('Sensitive parameter names')
  expect(saved).toContain('store[.]example[.]com')
  expect(saved).not.toMatch(/HIDDEN|AS64496|test report/)
  expect(unexpected).toEqual([])
})
