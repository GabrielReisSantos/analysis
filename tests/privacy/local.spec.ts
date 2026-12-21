import { test, expect } from '@playwright/test'

test('production is local only, with inert evidence and no case persistence', async ({
  page,
  context,
  baseURL,
}) => {
  const requests: string[] = [],
    errors: string[] = []
  context.on('request', (r) => requests.push([r.method(), r.resourceType(), r.url()].join(' ')))
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('/')
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
    'content',
    /connect-src 'none'/,
  )
  const payload = '<img src="https://example.test/no" onerror="alert(1)"> https://example.test/no'
  await page
    .locator('input[type=file]')
    .setInputFiles({
      name: '<script>case</script>.bin',
      mimeType: 'text/html',
      buffer: Buffer.from(payload),
    })
  await expect(page.getByText('Entropy distribution')).toBeVisible()
  await page.locator('nav a[href="#strings"]').click()
  await expect(page.locator('tbody')).toContainText(payload)
  await expect(page.locator('main img,main script,main iframe,main a[href^="http"]')).toHaveCount(0)
  await page.locator('tbody button').filter({ hasText: 'Bookmark' }).first().click()
  await page.locator('nav a[href="#notebook"]').click()
  await page.getByLabel('Analyst note').fill('volatile note')
  await page.locator('nav a[href="#privacy"]').click()
  await expect(page.locator('main')).toContainText('API credentialNone')
  await expect(page.locator('input[type=password]')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('main')).toContainText('Local analysisReady')
  expect(
    await page.evaluate(async () => [
      localStorage.length,
      sessionStorage.length,
      (await indexedDB.databases()).length,
      document.cookie,
    ]),
  ).toEqual([0, 0, 0, ''])
  expect(await context.cookies()).toHaveLength(0)
  expect(requests.length).toBeGreaterThan(1)
  for (const request of requests) {
    const [method, type, url] = request.split(' ')
    expect(method).toBe('GET')
    expect(new URL(url).origin).toBe(baseURL)
    expect(new URL(url).search).toBe('')
    expect(['document', 'script', 'stylesheet', 'image', 'other']).toContain(type)
    expect(new URL(url).pathname).toMatch(/^\/(?:assets\/[\w.-]+\.(?:css|js)|mark\.svg)?$/)
  }
  expect(errors).toEqual([])
})
test('clear cancels work, removes settings and prevents late results', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Analyst mode').click()
  await page.evaluate(() => {
    const d = new DataTransfer()
    d.items.add(new File([new Uint8Array(32 * 1024 ** 2)], 'previous.bin'))
    document
      .querySelector('main')!
      .dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: d }))
  })
  await page.getByRole('button', { name: 'Clear Session' }).click()
  await expect(page.getByText('Analyst mode')).toBeVisible()
  await expect(page.locator('footer')).toContainText('0 workers')
  await expect(page.locator('body')).not.toContainText('previous.bin')
  await page.getByText('Try Sample').click()
  await expect(page.getByText('Entropy distribution')).toBeVisible()
  await expect(page.locator('main h1')).toHaveText('invoice-2048.bin')
})
