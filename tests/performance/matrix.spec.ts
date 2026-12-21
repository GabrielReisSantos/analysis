import { test, expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { elfFixture } from '../fixtures/formats'

const profiles = [
  'Repeating',
  'Random',
  'ASCII',
  'Unicode',
  'Short strings',
  'Continuous',
  'ELF',
  'Indicators',
]
const sizes = [1024, 102400, 1048576, 10485760, 33554432]
type Sample = {
  duration: number
  startup: number
  visible: number
  lag: number
  strings: number
  iocs: number
  findings: number
  heap: number
  storage: number
}
const pair = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const display = (v: number) => Number(v.toFixed(1))
  return display(sorted[Math.floor(sorted.length / 2)]) + ' / ' + display(sorted.at(-1)!)
}
test('profile matrix with independent startup, UI and memory observations', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(600000)
  await page.goto('/')
  const cdp = await page.context().newCDPSession(page)
  const fixture = Array.from(elfFixture())
  const rows: string[] = []
  const raw: Sample[][] = []
  const cancels: number[] = []
  for (let iteration = 0; iteration < 3; iteration++) {
    const elapsed = await page.evaluate(async () => {
      const dt = new DataTransfer()
      dt.items.add(new File([new Uint8Array(33554432)], 'cancel.bin'))
      document
        .querySelector('main')!
        .dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: dt }))
      await new Promise((resolve) => setTimeout(resolve, 50))
      const button = document.querySelector<HTMLButtonElement>('.processing button')!
      const start = performance.now()
      button.click()
      await new Promise(requestAnimationFrame)
      return performance.now() - start
    })
    await expect(page.getByRole('alert')).toContainText('cancelled')
    cancels.push(elapsed)
  }
  for (const profile of profiles)
    for (const size of sizes) {
      const results: Sample[] = []
      for (let iteration = 0; iteration < 3; iteration++) {
        const name = profile + '-' + size + '-' + iteration + '.bin'
        const metrics = await page.evaluate(
          async ({ profile, size, fixture, name }) => {
            const a = new Uint8Array(size)
            if (profile === 'Repeating') for (let i = 0; i < size; i++) a[i] = i % 256
            else if (profile === 'Random') {
              let x = 0x5eeda
              for (let i = 0; i < size; i++) {
                x ^= x << 13
                x ^= x >>> 17
                x ^= x << 5
                a[i] = x >>> 24
              }
            } else if (profile === 'Continuous') a.fill(65)
            else if (profile === 'ELF') a.set(fixture)
            else {
              let text = ''
              if (profile === 'ASCII')
                text = 'Training record: file 8901, offline evidence, logged at 12:45.\n'
              if (profile === 'Unicode') text = 'Résumé • 解析 • prueba 🧪 • Δοκιμήデータ\n'
              if (profile === 'Short strings') text = 'abcd\0xyz12\0'
              if (profile === 'Indicators')
                text = Array.from(
                  { length: 4000 },
                  (_, i) => 'https://unit' + i + '.example.test/case\0',
                ).join('')
              const pattern = new TextEncoder().encode(text)
              a.set(pattern.subarray(0, size))
              for (let n = pattern.length; n < size; n *= 2) a.copyWithin(n, 0, Math.min(n, size - n))
            }
            const dt = new DataTransfer()
            dt.items.add(new File([a], name))
            const Native = window.Worker
            let startup = 0,
              duration = 0,
              strings = 0,
              iocs = 0
            let last = performance.now(),
              lag = 0
            const tick = () => {
              const now = performance.now()
              lag = Math.max(lag, now - last - 16)
              last = now
            }
            const timer = setInterval(tick, 16)
            window.Worker = class extends Native {
              constructor(url: URL | string, opts?: WorkerOptions) {
                const created = performance.now()
                super(url, opts)
                this.addEventListener('message', (e) => {
                  if (!startup) startup = performance.now() - created
                  if (e.data.kind === 'analysis') {
                    duration = performance.now() - created
                    strings = e.data.data.strings.rows.length
                    iocs = e.data.data.strings.indicators.length
                  }
                })
              }
            }
            const start = performance.now()
            try {
              const visible = await new Promise<number>((resolve, reject) => {
                const observer = new MutationObserver(() => {
                  if (document.querySelector('main h1')?.textContent === name) {
                    observer.disconnect()
                    requestAnimationFrame(() => resolve(performance.now() - start))
                  } else if (
                    document.querySelector('main [role=alert]') &&
                    !document.querySelector('.processing') &&
                    performance.now() - start > 10
                  ) {
                    observer.disconnect()
                    reject(Error('Unexpected analysis error'))
                  }
                })
                observer.observe(document.querySelector('main')!, {
                  subtree: true,
                  childList: true,
                  characterData: true,
                })
                document
                  .querySelector('main')!
                  .dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: dt }))
              })
              tick()
              return {
                startup,
                duration,
                visible,
                lag,
                strings,
                iocs,
                findings: Number(document.querySelector('nav a[href="#findings"] small')!.textContent),
              }
            } finally {
              clearInterval(timer)
              window.Worker = Native
            }
          },
          { profile, size, fixture, name },
        )
        expect(metrics.startup).toBeGreaterThan(0)
        expect(metrics.visible).toBeGreaterThanOrEqual(metrics.duration)
        expect(metrics.strings).toBeLessThanOrEqual(10000)
        expect(metrics.iocs).toBeLessThanOrEqual(3000)
        expect(metrics.findings).toBeLessThanOrEqual(512)
        await expect(page.locator('footer')).toContainText('0 workers')
        await cdp.send('HeapProfiler.collectGarbage')
        const usage = await cdp.send('Runtime.getHeapUsage')
        expect(usage.backingStorageSize).toBeLessThan(size + 8 * 1024 ** 2)
        results.push({
          ...metrics,
          heap: usage.usedSize / 1048576,
          storage: usage.backingStorageSize / 1048576,
        })
      }
      raw.push(results)
      const columns: (keyof Sample)[] = ['duration', 'visible', 'startup', 'lag', 'heap', 'storage']
      const r = results[0]
      expect(
        results.every((s) => s.strings === r.strings && s.iocs === r.iocs && s.findings === r.findings),
      ).toBe(true)
      const line =
        '| ' +
        [
          profile,
          size,
          ...columns.map((key) => pair(results.map((s) => s[key]))),
          [r.strings, r.iocs, r.findings].join(' / '),
        ].join(' | ') +
        ' |'
      console.log(line)
      rows.push(line)
    }
  const summary =
    'Chromium ' +
    browser.version() +
    ' · cancellation ' +
    pair(cancels) +
    ' ms\n\n' +
    rows.join('\n') +
    '\n'
  await writeFile(info.outputPath('timings.json'), JSON.stringify({ profiles, sizes, raw, cancels }))
  await writeFile(info.outputPath('measurements.md'), summary)
})
