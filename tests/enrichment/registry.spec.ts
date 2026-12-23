import { test, expect } from '@playwright/test'
import { rdap } from '../passiveFixtures'
const expected = 'https://rdap.verisign.com/com/v1/domain/example.com'
test('one approved public domain request, no target traffic, no consent reuse or redirects', async ({
  page: p,
  context,
  baseURL,
  browserName,
}, info) => {
  const options: RequestInit[] = []
  await p.exposeFunction('observeRequest', (init: RequestInit) => options.push(init))
  await p.addInitScript(() => {
    const real = window.fetch
    window.fetch = async (input, init) => {
      await (
        window as unknown as { observeRequest: (data: RequestInit) => Promise<void> }
      ).observeRequest({
        redirect: init?.redirect,
        credentials: init?.credentials,
        referrerPolicy: init?.referrerPolicy,
        mode: init?.mode,
      })
      return real(input, init)
    }
  })
  const calls: string[] = []
  const unexpected: string[] = []
  await context.route('**/*', async (r) => {
    const request = r.request()
    if (new URL(request.url()).origin === baseURL) return r.continue()
    calls.push(request.url())
    if (
      request.url() !== expected ||
      request.method() !== 'GET' ||
      request.postData() ||
      request.headers().referer ||
      request.headers().cookie ||
      JSON.stringify(request.headers()).includes('SECRET')
    ) {
      unexpected.push(request.url())
      return r.abort()
    }
    const headers = { 'Access-Control-Allow-Origin': '*' }
    // Playwright's WebKit driver rejects synthetic redirect responses.
    if (calls.length === 2 && browserName === 'webkit') return r.abort()
    if (calls.length === 2)
      return r.fulfill({
        status: 302,
        headers: { ...headers, location: 'https://rdap.verisign.com/com/v1/domain/other.example' },
      })
    return r.fulfill({ json: rdap, headers })
  })
  const response = await p.goto('/#url')
  expect(response?.headers()['content-security-policy']).toContain(
    'connect-src https://rdap.verisign.com https://rdap.publicinterestregistry.org https://rdap.sidn.nl https://rdap.nominet.uk https://rdap.nic.fr https://api.certspotter.com https://dns.google;',
  )
  const address = p.getByLabel('URL or hostname')
  async function inspect(value: string) {
    await address.fill(value)
    await p.getByText('Inspect URL', { exact: true }).click()
    await expect(mode).toHaveValue('local')
    await mode.selectOption('online')
  }
  const mode = p.getByLabel('Intelligence mode')
  const approval = p.getByLabel(/I confirm this domain/)
  const button = p.getByText('Approve one lookup', { exact: true })
  for (const name of [
    'localhost',
    '10.0.0.1',
    'intranet.internal',
    'rdap.verisign.com',
    'x.github.io',
    'api.certspotter.com',
    'dns.google',
    'rdap.nic.fr',
    'rdap.sidn.nl',
    'rdap.publicinterestregistry.org',
    'rdap.nominet.uk',
    'printer.local',
    'intranet.onion',
    'router.home.arpa',
  ]) {
    await inspect(name)
    await expect(p.locator('.registry')).toHaveCount(0)
  }
  await inspect('https://user:SECRET@private.example.com:8443/path?token=SECRET#SECRET')
  const panel = p.locator('.passive')
  await expect(panel.locator('code')).toHaveText('GET ' + expected)
  await expect(panel).not.toContainText(/SECRET|private|8443|path\?token/)
  await expect(button).toBeDisabled()
  await approval.check()
  await address.fill('another.example.net')
  await expect(button).toHaveCount(0)
  await address.fill('')
  await expect(mode).toHaveValue('local')
  await mode.selectOption('online')
  await expect(approval).not.toBeChecked()
  await approval.check()
  await p.locator('nav a[href="#notebook"]').click()
  await p.locator('nav a[href="#url"]').click()
  await expect(mode).toHaveValue('local')
  await mode.selectOption('online')
  await expect(approval).not.toBeChecked()
  expect(calls).toEqual([])
  if (browserName === 'chromium') await p.screenshot({ path: info.outputPath('approval.png') })
  await approval.check()
  await button.click()
  await expect(p.locator('.recordDetail').first()).toContainText('Training Registrar')
  await expect(button).toBeDisabled()
  await expect(approval).not.toBeChecked()
  expect(calls).toEqual([expected])
  await approval.check()
  await button.click()
  await expect(panel).toContainText('Lookup unavailable')
  await expect(button).toBeDisabled()
  expect(calls).toEqual([expected, expected])
  expect(options).toEqual(
    Array(2).fill({
      redirect: 'error',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      mode: 'cors',
    }),
  )
  expect(unexpected).toEqual([])
})

test('editing the investigation discards pending responses and denied CORS never retries', async ({
  page: p,
  context,
  baseURL,
}) => {
  const requests: string[] = []
  let release = () => {}
  const waiting = new Promise<void>((resolve) => {
    release = resolve
  })
  await context.route('**/*', async (r) => {
    const url = r.request().url()
    if (new URL(url).origin === baseURL) return r.continue()
    requests.push(url)
    if (url !== 'https://rdap.verisign.com/net/v1/domain/example.net') return r.abort()
    if (requests.length === 1) {
      await waiting
      return r.fulfill({
        json: { ...rdap, ldhName: 'example.net' },
        headers: { 'Access-Control-Allow-Origin': '*' },
      })
    }
    return r.fulfill({
      json: { ...rdap, ldhName: 'example.net' },
      headers: { 'Access-Control-Allow-Origin': 'https://different.example' },
    })
  })
  await p.goto('/#url')
  const launch = async () => {
    await p.getByLabel('URL or hostname').fill('store.example.net')
    await p.getByText('Inspect URL', { exact: true }).click()
    await p.getByLabel('Intelligence mode').selectOption('online')
    await p.getByLabel(/I confirm this domain/).check()
    await p.getByText('Approve one lookup').click()
  }
  await launch()
  await expect.poll(() => requests.length).toBe(1)
  await p.getByText('Clear URL', { exact: true }).click()
  release()
  await launch()
  await expect(p.locator('.passive')).toContainText('Lookup unavailable')
  await expect(p.locator('.intelligenceCenter')).not.toContainText('Training Registrar')
  expect(requests).toEqual(Array(2).fill('https://rdap.verisign.com/net/v1/domain/example.net'))
})

test('malformed, mismatched and oversized provider records preserve earlier evidence without retrying', async ({
  page,
  context,
  baseURL,
}) => {
  const responses = [
    { json: rdap },
    { body: '<html>not a record</html>', contentType: 'text/html' },
    { json: { ...rdap, ldhName: 'other.example' } },
    { body: 'x'.repeat(1048577), contentType: 'application/json' },
    { body: '{invalid', contentType: 'application/json' },
  ]
  let calls = 0
  await context.route('**/*', (route) => {
    const req = route.request()
    if (new URL(req.url()).origin === baseURL) return route.continue()
    expect(req.url()).toBe(expected)
    expect(req.method()).toBe('GET')
    expect(req.postData()).toBeNull()
    const response = responses[calls++]
    if (!response) return route.abort()
    return route.fulfill({ ...response, headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  await page.goto('/#url')
  await page
    .getByLabel('URL or hostname')
    .fill('https://user:PRIVATE@staff.example.com/private?token=PRIVATE')
  await page.getByText('Inspect URL', { exact: true }).click()
  await page.getByLabel('Intelligence mode').selectOption('online')
  for (const message of [
    'Received',
    'Unsupported provider response format or size',
    'Invalid or mismatched provider record',
    'Unsupported provider response format or size',
    'Invalid or mismatched provider record',
  ]) {
    await page.getByLabel(/I confirm this domain/).check()
    await page.getByRole('button', { name: 'Approve one lookup', exact: true }).click()
    await expect(page.locator('.registry [role=status]')).toContainText(message)
    await expect(page.locator('.recordDetail').first()).toContainText('Training Registrar')
    await expect(page.locator('.registry')).not.toContainText('PRIVATE')
    await expect(page.getByRole('button', { name: 'Approve one lookup', exact: true })).toBeDisabled()
  }
  expect(calls).toBe(responses.length)
})
