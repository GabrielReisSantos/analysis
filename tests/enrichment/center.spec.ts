import { test, expect } from '@playwright/test'
import { rdap } from '../passiveFixtures'
const headers = { 'Access-Control-Allow-Origin': '*' }
const root = 'example.com'
test('consolidated selection discloses only the public root, renders partial results, and cancels pending work', async ({
  page: p,
  context,
  browserName,
  baseURL,
}, info) => {
  const calls: string[] = []
  const secrets: string[] = []
  let release = () => {}
  const wait = new Promise<void>((resolve) => {
    release = resolve
  })
  await context.route('**/*', async (r) => {
    const req = r.request(),
      url = new URL(req.url())
    if (url.origin === baseURL) return r.continue()
    calls.push(req.url())
    if (
      req.method() !== 'GET' ||
      req.postData() ||
      req.headers().cookie ||
      req.headers().referer ||
      /SECRET|staff|checkout|token|private/i.test(req.url() + JSON.stringify(req.headers()))
    )
      secrets.push(req.url())
    if (url.hostname === 'rdap.verisign.com') {
      await wait
      return r.fulfill({ headers, json: rdap })
    }
    if (url.hostname === 'api.certspotter.com')
      return r.fulfill({
        headers,
        json: [
          {
            dns_names: [root, 'unrelated.invalid'],
            issuer: { friendly_name: 'Test <img src=x>' },
            not_before: '2024-01-01T00:00:00Z',
            not_after: '2028-01-01T00:00:00Z',
            discovered_at: '2024-01-02T00:00:00Z',
            subject_name: 'Test subject',
            serial_number: 'ab',
            cert_sha256: 'ab'.repeat(32),
          },
        ],
      })
    return r.abort()
  })
  await p.goto('/#url')
  await p
    .getByLabel('URL or hostname')
    .fill('https://SECRET:SECRET@staff.example.com/checkout?token=SECRET#private')
  await p.getByText('Inspect URL', { exact: true }).click()
  await p.getByText('Review passive lookups').click()
  const confirm = p.getByLabel(/I confirm this domain/)
  await confirm.check()
  await p.getByRole('checkbox', { name: 'SSLMate CT' }).check()
  await expect(confirm).not.toBeChecked()
  const approve = p.getByText('Approve 2 lookups')
  await expect(approve).toBeDisabled()
  const preview = await p.locator('.requestList code').allTextContents()
  expect(preview).toHaveLength(2)
  expect(preview.join(' ')).not.toMatch(/SECRET|checkout|staff|private|include_subdomains|after=/)
  expect(calls).toEqual([])
  await confirm.check()
  if (browserName === 'chromium') {
    await p.setViewportSize({ width: 1366, height: 900 })
    await p.locator('.passive').evaluate((el) => el.scrollIntoView())
    await p.screenshot({ path: info.outputPath('preview-center.png') })
  }
  await approve.click()
  const center = p.locator('.intelligenceCenter')
  await expect(center).toContainText('Test subject')
  await expect(center).toContainText('Test <img src=x>')
  await expect(center.locator('img,iframe,script')).toHaveCount(0)
  await expect(center).not.toContainText('unrelated')
  await expect(p.locator('.registry')).toContainText('Pending')
  expect(calls.slice().sort()).toEqual(preview.map((v) => v.slice(4)).sort())
  await p.getByText('Cancel requests').click()
  release()
  await expect(center).toContainText('Cancelled')
  await expect(confirm).not.toBeChecked()
  await p.getByRole('button', { name: 'Certificates', exact: true }).click()
  await expect(center).toContainText('Hostname first seenUnknown')
  await expect(center).not.toContainText('Training Registrar')
  expect(secrets).toEqual([])
  expect(calls).toHaveLength(2)
})

test('only separately approved DNS names and types leave the browser and replies never trigger more lookups', async ({
  page: p,
  context,
  baseURL,
}) => {
  const calls: string[] = []
  await context.route('**/*', async (r) => {
    const req = r.request(),
      url = new URL(req.url())
    if (url.origin === baseURL) return r.continue()
    calls.push(url.href)
    if (url.origin !== 'https://dns.google' || url.pathname !== '/resolve') return r.abort()
    const name = url.searchParams.get('name')
    const type = url.searchParams.get('type') === 'MX' ? 15 : 16
    const data =
      type === 15 ? '10 mail.example.com.' : name === root ? '"v=spf1 -all"' : '"v=DMARC1; p=reject"'
    return r.fulfill({
      headers,
      json: {
        Question: [{ name, type }],
        Status: 0,
        AD: true,
        Answer: [
          { name, type, TTL: 120, data },
          { name: 'unrequested.test', type, TTL: 600, data: 'hidden' },
        ],
      },
    })
  })
  await p.goto('/#url')
  await p.getByLabel('URL or hostname').fill('staff.example.com/login?key=SECRET')
  await p.getByText('Inspect URL', { exact: true }).click()
  await p.getByText('Review DNS queries').click()
  await expect(p.locator('.registry')).toContainText('authoritative nameservers')
  for (const name of ['TXT', 'DMARC', 'MX'])
    await p.getByRole('checkbox', { name, exact: true }).check()
  const preview = await p.locator('.requestList code').allTextContents()
  expect(calls).toEqual([])
  await p.getByLabel(/I confirm this domain/).check()
  await p.getByText('Approve 3 lookups').click()
  await expect(p.locator('.registry').getByText(/Received/)).toHaveCount(3)
  await p.getByRole('button', { name: 'DNS Records', exact: true }).click()
  const center = p.locator('.intelligenceCenter')
  await expect(center.locator('tbody tr')).toHaveCount(3)
  await expect(center).toContainText('mail[.]example[.]com[.]')
  await expect(center).not.toContainText('unrequested')
  expect(calls.map((x) => new URL(x).searchParams.get('name')).sort()).toEqual([
    '_dmarc.example.com',
    root,
    root,
  ])
  expect(calls.join(' ')).not.toMatch(/SECRET|staff|login/)
  await p.getByRole('button', { name: 'Email Security' }).click()
  await expect(center).toContainText('Unmatched senders fail')
  await expect(center).toContainText('Requests rejection')
  expect(calls.sort()).toEqual(preview.map((v) => v.slice(4)).sort())
  p.once('dialog', (d) => d.accept())
  await p.locator('header').getByLabel('Clear Session').click()
  await p.locator('nav a[href="#url"]').click()
  await expect(p.locator('.intelligenceCenter')).toHaveCount(0)
  expect(calls).toHaveLength(3)
})

test('dashboard approval scopes the batch and separates absent records, throttling and timeouts', async ({
  page: p,
  context,
  baseURL,
  browserName,
}, info) => {
  const calls: string[] = []
  let release = () => {}
  const slow = new Promise<void>((resolve) => {
    release = resolve
  })
  await context.route('**/*', async (r) => {
    const u = new URL(r.request().url())
    if (u.origin === baseURL) return r.continue()
    calls.push(u.href)
    if (u.hostname === 'rdap.publicinterestregistry.org')
      return r.fulfill({ headers, json: { ...rdap, ldhName: 'example.org' } })
    if (u.hostname === 'api.certspotter.com') return r.fulfill({ headers, status: 429, json: {} })
    if (u.hostname !== 'dns.google') return r.abort()
    const type = u.searchParams.get('type')
    const name = u.searchParams.get('name')
    if (type === 'A')
      return r.fulfill({
        headers,
        json: {
          Question: [{ name, type: 1 }],
          Status: 0,
          Answer: [{ name, type: 1, TTL: 10, data: '8.8.8.8' }],
        },
      })
    if (type === 'AAAA')
      return r.fulfill({ headers, json: { Question: [{ name, type: 28 }], Status: 3 } })
    if (type === 'MX') await slow
    return r.fulfill({ headers, status: 404, json: {} })
  })
  const response = await p.goto('/#url')
  const meta = await p.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(meta).toContain('connect-src https://rdap.verisign.com')
  expect(response?.headers()['content-security-policy']).toContain(meta)
  expect(meta?.match(/connect-src [^;]+/)?.[0]).not.toContain('*')
  await p
    .getByLabel('URL or hostname')
    .fill('https://user:SECRET@staff.example.org/private?k=SECRET#SECRET')
  await p.getByText('Inspect URL', { exact: true }).click()
  await p.getByText('Review all lookups').click()
  await expect(p.locator('.requestList code')).toHaveCount(12)
  const preview = (await p.locator('.requestList code').allTextContents()).map((s) => s.slice(4))
  expect(preview).toHaveLength(12)
  expect(preview.join(' ')).not.toMatch(/SECRET|private|staff|user:/)
  expect(preview[0]).toBe('https://rdap.publicinterestregistry.org/rdap/domain/example.org')
  expect(calls).toEqual([])
  const approve = p.getByText('Approve 12 lookups')
  await expect(approve).toBeDisabled()
  await p.getByLabel(/I confirm this domain/).check()
  await approve.click()
  const status = p.locator('.registry [role=status]')
  try {
    await expect(status).toContainText('Provider rate limit reached')
    await expect(status).toContainText('No record available')
    await expect(status).toContainText('NXDOMAIN')
    await expect(p.locator('.recordDetail').first()).toContainText('Public Interest Registry')
    await expect(p.locator('.intelligenceCenter')).toContainText('ARIN')
    await expect(status).toContainText('Timed out after 10 seconds', { timeout: 15000 })
  } finally {
    release()
  }
  expect(calls.sort()).toEqual(preview.sort())
  await expect(approve).toBeDisabled()
  if (browserName === 'chromium') {
    for (const width of [1440, 390]) {
      await p.setViewportSize({ width, height: 900 })
      await p.locator('main').evaluate((el) => el.scrollTo(0, 0))
      expect(await p.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
      await p.screenshot({ path: info.outputPath('dashboard-' + width + '.png') })
    }
  }
  await p.getByLabel('Intelligence mode').selectOption('local')
  await p
    .getByLabel('Import IP RDAP JSON')
    .setInputFiles({
      name: 'training.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          objectClassName: 'ip network',
          ipVersion: 'v4',
          startAddress: '8.8.8.0',
          endAddress: '8.8.8.255',
          name: 'Training network',
        }),
      ),
    })
  await expect(p.locator('.intelligenceCenter')).toContainText('Training network')
  expect(calls).toHaveLength(12)
})
