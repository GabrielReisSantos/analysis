import console from 'node:console'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import process from 'node:process'
import { URL } from 'node:url'
import { performance } from 'node:perf_hooks'
import { writeFile } from 'node:fs/promises'
const [target, output] = process.argv.slice(2)
const server = target.startsWith('http:')
  ? null
  : await preview({ build: { outDir: target }, preview: { host: '127.0.0.1', port: 0 } })
const url = server ? 'http://127.0.0.1:' + server.httpServer.address().port : target
if (new URL(url).hostname !== '127.0.0.1') throw Error('Loopback only')
const browser = await chromium.launch()
const samples = { startup: [], decoder: [], clear: [] }
try {
  for (let i = 0; i < 3; i++) {
    const p = await browser.newPage()
    if (!server) {
      await p.route('**/*', (route) =>
        new URL(route.request().url()).origin === new URL(url).origin
          ? route.continue()
          : route.abort(),
      )
    }
    let t = performance.now()
    await p.goto(url)
    await p.getByRole('button', { name: 'Sample Library' }).waitFor()
    samples.startup.push(performance.now() - t)
    await p.getByRole('button', { name: 'Sample Library' }).click()
    await p.getByRole('button', { name: 'Start Analysis' }).click()
    await p.getByText('Entropy distribution').waitFor()
    await p.locator('nav a[href="#decoder"]').click()
    await p.getByLabel('Decoder input').fill('YWJj'.repeat(8192))
    t = performance.now()
    await p.getByRole('button', { name: 'Transform', exact: true }).click()
    await p.getByText(/Valid transformation/).waitFor()
    if ((await p.getByLabel('Decoder output').inputValue()) !== 'abc'.repeat(8192))
      throw Error('Decoder mismatch')
    samples.decoder.push(performance.now() - t)
    p.once('dialog', (d) => d.accept())
    t = performance.now()
    await p.getByLabel('Clear Session', { exact: true }).click()
    await p.getByRole('button', { name: 'Sample Library' }).waitFor()
    samples.clear.push(performance.now() - t)
    await p.close()
  }
  console.log(samples)
  await writeFile(output, JSON.stringify(samples))
} finally {
  await browser.close()
  await server?.close()
}
