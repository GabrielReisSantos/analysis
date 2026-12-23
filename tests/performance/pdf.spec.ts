import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { pdfFile, pdfStream } from '../fixtures/pdf'
test('PDF worker budgets, responsive inspection and cancellation', async ({ page }, info) => {
  const invoice = readFileSync(new URL('../fixtures/invoice-lab.pdf', import.meta.url)),
    samples: number[] = []
  await page.goto('/')
  for (let i = 0; i < 3; i++) {
    const start = performance.now()
    await page
      .getByLabel('Open local file')
      .setInputFiles({ name: 'invoice.pdf', mimeType: 'application/pdf', buffer: invoice })
    await expect(page.getByRole('region', { name: 'PDF summary' })).toContainText('16 objects')
    const duration = performance.now() - start
    samples.push(duration)
    expect(duration).toBeLessThan(10000)
    await page.locator('nav a[href="#ioc"]').click()
    const inspect = performance.now()
    await page.getByLabel('Search PDF records').fill('northline.invalid')
    await expect(page.locator('.pdf-inspector')).toContainText('7 records')
    expect(performance.now() - inspect).toBeLessThan(3000)
  }
  // An opaque oversized stream is never materialized as an extracted child; cancellation terminates the worker.
  const bytes = pdfFile(['<< /Type /Catalog >>', pdfStream(new Uint8Array(24 * 1024 ** 2))])
  await page
    .getByLabel('Open local file')
    .setInputFiles({ name: 'cancel.pdf', mimeType: 'application/pdf', buffer: Buffer.from(bytes) })
  const cancel = page.getByRole('button', { name: 'Cancel', exact: true })
  await expect(cancel).toBeVisible()
  const start = performance.now()
  await cancel.click()
  await expect(page.getByRole('alert')).toContainText('cancelled')
  expect(performance.now() - start).toBeLessThan(3000)
  await page
    .getByLabel('Open local file')
    .setInputFiles({ name: 'after-cancel.pdf', mimeType: 'application/pdf', buffer: invoice })
  await expect(page.locator('main h1')).toHaveText('after-cancel.pdf')
  await expect(page.getByRole('region', { name: 'PDF summary' })).toContainText('16 objects')
  writeFileSync(
    info.outputPath('pdf-timings.json'),
    JSON.stringify({ invoiceAnalysisMilliseconds: samples }),
  )
})
