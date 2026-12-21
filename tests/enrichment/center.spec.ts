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
