import { test, expect } from '@playwright/test'
test('repeated teaching sessions release workers and retained page buffers', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page)
  const sample = async () => {
    await cdp.send('HeapProfiler.collectGarbage')
    return await cdp.send('Runtime.getHeapUsage')
  }
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/#reverse')
  await expect(button('Try loop example')).toBeVisible()
  const before = await sample()
  for (let n = 0; n < 4; n++) {
    await page.goto('/#reverse')
    await button('Try loop example').click()
    await button('Analysis Mentor').click()
    await button('Approve model download').click()
    await expect(button('Remove model')).toBeVisible()
    page.once('dialog', (d) => d.accept())
    await page.locator('header').getByLabel('Clear Session').click()
    await expect(page.locator('footer')).toContainText('0 workers')
    await expect.poll(() => page.workers().length).toBe(0)
  }
  const after = await sample()
  console.log(
    'Reverse Engineering retained page delta in bytes',
    after.usedSize - before.usedSize,
    after.backingStorageSize - before.backingStorageSize,
  )
  expect(after.backingStorageSize - before.backingStorageSize).toBeLessThan(1048576)
  expect(after.usedSize - before.usedSize).toBeLessThan(8 * 1048576)
})
