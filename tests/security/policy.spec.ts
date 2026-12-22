import { test, expect } from '../browser'
import { headers, productionCsp } from '../../src/security/policy'
import { readdirSync } from 'node:fs'

test('enforced document and worker response policies reject connections', async ({
  page,
  context,
  baseURL,
}) => {
  const asset = readdirSync(process.env.BAS_ASSETS ?? 'dist/assets').find((n) =>
    n.startsWith('analyze.worker-'),
  )!
  const url = baseURL + '/assets/' + asset
  const response = await page.goto('/')
  const workerResponse = await context.request.get(url)
  for (const [key, value] of Object.entries(headers)) {
    expect(response!.headers()[key.toLowerCase()]).toBe(value)
    expect(workerResponse.headers()[key.toLowerCase()]).toBe(value)
  }
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
    'content',
    productionCsp,
  )
  expect(productionCsp).not.toMatch(/unsafe-|https?:|\*/)
  for (const rule of [
    "default-src 'none'",
    "connect-src 'none'",
    "frame-src 'none'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ])
    expect(productionCsp).toContain(rule)
  const attempts: string[] = []
  await context.route('https://blocked.example.test/**', (r) => {
    attempts.push('outbound')
    return r.abort()
  })
  const denied = await page.evaluate(async () => {
    const event = new Promise<string>((resolve) =>
      document.addEventListener('securitypolicyviolation', (e) => {
        if (e.blockedURI.includes('blocked.example.test')) resolve(e.effectiveDirective)
      }),
    )
    await fetch('https://blocked.example.test/blocked').catch(() => undefined)
    return event
  })
  expect(denied).toBe('connect-src')
  const started = page.waitForEvent('worker')
  await page.evaluate((src) => {
    Object.assign(window, { policyWorker: new Worker(src, { type: 'module' }) })
  }, url)
  const worker = await started
  // A real, same-origin asset is readable without a worker connect-src restriction.
  expect(
    await worker.evaluate(async () => {
      try {
        await fetch('/mark.svg')
        return false
      } catch {
        return true
      }
    }),
  ).toBe(true)
  await page.evaluate(() =>
    (window as unknown as Window & { policyWorker: Worker }).policyWorker.terminate(),
  )
  expect(attempts).toEqual([])
})
test('privacy diagnostics contain only policy and build fields and reset cannot restore a case', async ({
  page: p,
}) => {
  await p.goto('/#case')
  await p.getByLabel('Case title').fill('SensitiveTitle')
  await p.getByLabel('Analyst name').fill('SyntheticAnalyst')
  await p.locator('nav a[href="#privacy"]').click()
  const pending = p.waitForEvent('download')
  await p.getByText('Export sanitised diagnostics').click()
  const path = await (await pending).path()
  const { readFileSync } = await import('node:fs')
  const raw = readFileSync(path, 'utf8')
  expect(raw).not.toMatch(/SensitiveTitle|SyntheticAnalyst|127\.0\.0\.1|https?:|@/)
  const d = JSON.parse(raw)
  expect(Object.keys(d).sort()).toEqual(
    [
      'schema',
      'version',
      'edition',
      'buildId',
      'mode',
      'storage',
      'features',
      'externalAllowed',
      'managed',
      'secureContext',
    ].sort(),
  )
  expect(d).toMatchObject({
    mode: 'LOCAL_ONLY',
    externalAllowed: false,
    managed: { count: 0, last: null, destinations: [] },
    edition: process.env.BAS_OFFLINE_URL ? 'Offline' : 'Web',
  })
  p.once('dialog', (d) => d.accept())
  await p.locator('main').getByRole('button', { name: 'Clear Session' }).click()
  await expect(p.getByRole('button', { name: 'Sample Library' })).toBeVisible()
  await p.goBack()
  await p.locator('nav a[href="#case"]').click()
  await expect(p.getByLabel('Case title')).toHaveValue('Untitled investigation')
  await expect(p.getByLabel('Analyst name')).toHaveValue('')
})
test('review can omit sensitive fields without changing the source case', async ({ page: p }) => {
  await p.goto('/#case')
  await p.getByLabel('Analyst name').fill('SamplePerson')
  await p.getByLabel('Case title').fill('staff@example.test')
  await p.getByLabel('Description').fill('unshared scope')
  await p.getByLabel('Analyst notes').fill('unshared note')
  await p.getByLabel('Conclusions').fill('192.168.3.8')
  await p.locator('nav a[href="#reports"]').click()
  await p.getByText('Select all', { exact: true }).click()
  await p.locator('summary').filter({ hasText: 'Sensitive information' }).click()
  for (const name of [
    'email addresses',
    'case descriptions',
    'investigation notes',
    'internal ip addresses',
  ])
    await p.getByLabel('Exclude ' + name, { exact: true }).check()
  await p.getByText('Preview report', { exact: true }).click()
  await expect(p.getByText('Download JSON', { exact: true })).toBeDisabled()
  await expect(p.locator('.paper')).toContainText('Withheld')
  await expect(p.locator('.sourceText')).not.toContainText(/unshared|SamplePerson|192\.168|staff@/)
  await p.locator('nav a[href="#case"]').click()
  await expect(p.getByLabel('Case title')).toHaveValue('staff@example.test')
  await expect(p.getByLabel('Analyst notes')).toHaveValue('unshared note')
})

test('only the decoder worker can compile bundled WebAssembly and it cannot fetch', async ({
  page,
  context,
  baseURL,
}) => {
  const asset = readdirSync(process.env.BAS_ASSETS ?? 'dist/assets').find((name) =>
    name.startsWith('disassemble.worker-'),
  )
  const url = baseURL + '/assets/' + asset
  await page.goto('/')
  const response = await context.request.get(url)
  expect(response.headers()['content-security-policy']).toBe(
    headers['Content-Security-Policy'].replace(
      "script-src 'self'",
      "script-src 'self' 'wasm-unsafe-eval'",
    ),
  )
  expect(await response.text()).toContain('iced project and contributors')
  const started = page.waitForEvent('worker')
  await page.evaluate((src) => {
    Object.assign(window, { decoderCheck: new Worker(src, { type: 'module' }) })
  }, url)
  const worker = await started
  expect(
    await worker.evaluate(async () => {
      try {
        await fetch('/mark.svg')
        return false
      } catch {
        return true
      }
    }),
  ).toBe(true)
  await page.evaluate(() => (window as unknown as { decoderCheck: Worker }).decoderCheck.terminate())
})

test('teaching CPU worker rejects arbitrary input and has no connection or Wasm permission', async ({
  page,
  context,
  baseURL,
}) => {
  const asset = readdirSync(process.env.BAS_ASSETS ?? 'dist/assets').find((n) =>
    n.startsWith('teaching.worker-'),
  )
  const url = baseURL + '/assets/' + asset
  const response = await context.request.get(url)
  expect(response.headers()['content-security-policy']).toBe(headers['Content-Security-Policy'])
  await page.goto('/#emulator')
  const ready = page.waitForEvent('worker')
  expect(
    await page.evaluate(async (src) => {
      const w = new Worker(src, { type: 'module' })
      Object.assign(window, { teachingCheck: w })
      return new Promise((resolve) => {
        w.onmessage = (e) => resolve(e.data)
        w.postMessage({ step: 1, exercise: 0, bytes: new Uint8Array([0]) })
      })
    }, url),
  ).toBeNull()
  const worker = await ready
  expect(
    await worker.evaluate(async () => {
      try {
        await fetch('/mark.svg')
        return false
      } catch {
        return true
      }
    }),
  ).toBe(true)
  await page.evaluate(() => Reflect.get(window, 'teachingCheck').terminate())
})
