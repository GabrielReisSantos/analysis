import { test, expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'
test('investigation timings and combined retained storage', async ({ page: p }, info) => {
  test.setTimeout(180000)
  const cdp = await p.context().newCDPSession(p)
  const samples: Record<string, number[]> = {}
  const save = (key: string, value: number) => (samples[key] ??= []).push(value)
  const nav = async (id: string) => {
    await p.locator('nav a[href="#' + id + '"]').click()
    await expect(p.locator('nav [aria-current]')).toHaveAttribute('href', '#' + id)
  }
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  for (let i = 0; i < 3; i++) {
    await p.goto('/')
    await nav('case')
    await button('Create case').click()
    await nav('comparison')
    const send = async (slot: string, variant: number) => {
      const file = await p.evaluateHandle((v) => {
        const bytes = new Uint8Array(32 * 1024 ** 2)
        const pattern = new TextEncoder().encode(
          Array.from({ length: 4000 }, (_, i) => 'https://item' + i + '.example.test/' + v + '\0').join(
            '',
          ),
        )
        bytes.set(pattern)
        for (let n = pattern.length; n < bytes.length; n *= 2)
          bytes.copyWithin(n, 0, Math.min(n, bytes.length - n))
        const dt = new DataTransfer()
        dt.items.add(new File([bytes], 'fixture-' + v + '.bin'))
        return dt
      }, variant)
      const start = performance.now()
      await p
        .locator('input[aria-label="Choose File ' + slot + '"]')
        .evaluate((el: HTMLInputElement, d) => {
          el.files = d.files
          el.dispatchEvent(new Event('change', { bubbles: true }))
        }, file)
      await file.dispose()
      return start
    }
    let start = await send('A', 1)
    await expect(button('Choose File B')).toBeEnabled({ timeout: 60000 })
    save('A analysis', performance.now() - start)
    await send('B', 2)
    await expect(button('Cancel comparison')).toBeVisible()
    start = performance.now()
    await button('Cancel comparison').click()
    await expect(p.getByRole('alert')).toContainText('cancelled')
    save('Cancel B', performance.now() - start)
    await send('B', 3)
    start = await send('B', 4)
    await expect(p.locator('.aligned')).toBeVisible({ timeout: 60000 })
    await expect(p.locator('main')).toContainText('fixture-4.bin')
    await expect(p.locator('main')).not.toContainText('fixture-3.bin')
    save('B analysis and comparison', performance.now() - start)
    await cdp.send('HeapProfiler.collectGarbage')
    const usage = await cdp.send('Runtime.getHeapUsage')
    save('Page backing MiB', usage.backingStorageSize / 1048576)
    save('Page heap MiB', usage.usedSize / 1048576)
    expect(usage.backingStorageSize).toBeLessThan(72 * 1048576)
    for (const name of ['Strings', 'Indicators']) {
      start = performance.now()
      await p.getByLabel('Comparison category').selectOption(name)
      await expect(p.locator('.records tbody tr')).toHaveCount(50)
      save(name + ' comparison view', performance.now() - start)
    }
    await nav('strings')
    await expect(p.locator('main')).toContainText('10,000 results')
    start = performance.now()
    for (let n = 0; n < 10; n++) await button('Bookmark').first().click()
    await expect(p.locator('nav a[href="#notebook"] small')).toHaveText('10')
    save('Ten bookmarks', performance.now() - start)
    await nav('case')
    const event = p.waitForEvent('download')
    start = performance.now()
    await button('Review case export').click()
    await button('Export case').click()
    const file = await (await event).path()
    save('Case export', performance.now() - start)
    await nav('reports')
    await button('Select all').click()
    start = performance.now()
    await button('Preview report').click()
    await expect(p.locator('.paper')).toBeVisible()
    save('Report generation', performance.now() - start)
    await nav('case')
    p.once('dialog', (d) => d.accept())
    start = performance.now()
    await p.locator('input[aria-label="Import case"]').setInputFiles(file)
    await expect(p.getByText(/Imported statements are untrusted/)).toBeVisible()
    save('Case import', performance.now() - start)
    await expect(p.locator('.ref')).toHaveCount(2)
  }
  for (const [k, list] of Object.entries(samples)) {
    const sorted = [...list].sort((a, b) => a - b)
    console.log(k, sorted[1].toFixed(1), sorted[2].toFixed(1))
  }
  await writeFile(info.outputPath('workflows.json'), JSON.stringify(samples))
})
