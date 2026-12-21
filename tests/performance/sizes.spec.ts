import { test, expect } from '@playwright/test'
test('synthetic sizes, cancellation, switching and row limits', async ({ page }) => {
  test.setTimeout(150000)
  await page.goto('/')
  const cdp = await page.context().newCDPSession(page)
  const insert = (size: number) =>
    page.evaluate((n) => {
      const a = new Uint8Array(n)
      for (let i = 0; i < n; i++) a[i] = i % 256
      const dt = new DataTransfer()
      dt.items.add(new File([a], n + '.bin'))
      document
        .querySelector('main')!
        .dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: dt }))
    }, size)
  await insert(32 * 1024 ** 2)
  await page.getByText('Cancel', { exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('cancelled')
  await insert(32 * 1024 ** 2)
  for (const n of [1024, 102400, 1048576, 10485760, 33554432]) {
    await insert(n)
    await expect(page.locator('main h1')).toHaveText(n + '.bin', { timeout: 65000 })
    await expect(page.locator('footer')).toContainText('0 workers')
    await cdp.send('HeapProfiler.collectGarbage')
    const usage = await cdp.send('Runtime.getHeapUsage')
    console.log(
      n,
      await page.locator('footer span').filter({ hasText: / ms/ }).innerText(),
      usage.usedSize,
      usage.backingStorageSize,
    )
    expect(usage.backingStorageSize).toBeLessThan(n + 8 * 1024 ** 2)
    await page.locator('nav a[href="#strings"]').click()
    await expect(page.locator('tbody tr').first()).toBeVisible()
    expect(await page.locator('tbody tr').count()).toBeLessThanOrEqual(50)
    expect(await page.locator('tbody tr').count()).toBeGreaterThan(0)
  }
})
