import { test as base, expect, type Page } from '../browser'
import { permitted, watchPolicy } from './allowed'
import { createHash } from 'node:crypto'
import { peFixture, elfFixture } from '../fixtures/formats'

const nav = (p: Page, id: string) => p.locator('nav a[href="#' + id + '"]').click()
const sample = Buffer.from(
  'case-marker Ω https://portal.example.test/doc\0test.example.test\0<img src=https://example.test/x>\0',
)
async function load(p: Page, bytes: Buffer = sample, name = 'private-marker.bin') {
  await p
    .locator('input[aria-label="Open local file"]')
    .setInputFiles({ name, buffer: bytes, mimeType: 'application/octet-stream' })
  await expect(p.locator('main h1')).toHaveText(name)
}
const test = base.extend<{ monitored: Page }>({
  monitored: async ({ context, page, baseURL, browserName }, use) => {
    const failures: string[] = [],
      seen = new Set<string>()
    context.on('request', (req) => {
      const url = new URL(req.url())
      if (!permitted(req, baseURL, browserName)) failures.push(req.method() + ' ' + url)
      seen.add(url.pathname)
    })
    page.on('websocket', (socket) => failures.push(socket.url()))
    page.on('pageerror', (err) => failures.push(err.message))
    context.on('serviceworker', () => failures.push('unexpected service worker'))
    const verifyPolicy = await watchPolicy(page, browserName)
    await page.goto('/')
    await use(page)
    expect(seen.has('/')).toBe(true)
    expect([...seen].some((p) => p.endsWith('.js'))).toBe(true)
    expect(failures).toEqual([])
    await verifyPolicy()
    await expect(
      page.locator(
        'link[rel="dns-prefetch"],link[rel="preconnect"],link[rel="prefetch"],a[href^="http"],iframe,object,embed',
      ),
    ).toHaveCount(0)
    expect(
      await page.evaluate(async () => ({
        local: Object.keys(localStorage),
        session: Object.keys(sessionStorage),
        databases: await indexedDB.databases(),
        cache: await caches.keys(),
        cookies: document.cookie,
        registrations: (await navigator.serviceWorker.getRegistrations()).length,
      })),
    ).toEqual({ local: [], session: [], databases: [], cache: [], cookies: '', registrations: 0 })
    expect(await context.cookies()).toHaveLength(0)
  },
})
test('startup and local assets have no telemetry, remote fonts or runtime CDN', async ({
  monitored: p,
}) => {
  await expect(p.getByText('Choose File')).toBeVisible()
  expect(await p.evaluate(() => Array.from(document.fonts).length)).toBe(0)
  await expect(p.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
    'content',
    /connect-src 'none'/,
  )
})
test('picker computes three independent digests locally', async ({ monitored: p }) => {
  await load(p)
  await nav(p, 'file')
  for (const bits of [256, 384, 512])
    await expect(p.locator('main')).toContainText(
      createHash('sha' + bits)
        .update(sample)
        .digest('hex'),
    )
})
test('drop does not upload, persist or open the dropped file', async ({ monitored: p }) => {
  const d = await p.evaluateHandle(() => {
    const items = new DataTransfer()
    items.items.add(new File(['https://drop.example.test'], 'drop-marker.txt'))
    return items
  })
  await p.locator('main').dispatchEvent('drop', { dataTransfer: d })
  await expect(p.locator('main h1')).toHaveText('drop-marker.txt')
  await expect(p.locator('[type=file]')).toHaveValue('')
})
test('sample stays local and leaves only application assets', async ({ monitored: p }) => {
  await p.getByText('Try Sample').click()
  await expect(p.getByText('Entropy distribution')).toBeVisible()
})
test('rescan, Unicode and active markup remain inert', async ({ monitored: p }) => {
  await load(p)
  await nav(p, 'strings')
  await p.getByLabel('Minimum').fill('6')
  await p.getByText('Rescan').click()
  await expect(p.getByText(/results · min 6/)).toBeVisible()
  await expect(p.locator('tbody')).toContainText('case-marker Ω')
  await expect(p.locator('tbody')).toContainText('<img src=https://example.test/x>')
  await expect(p.locator('main img, main script, main a[href^="http"]')).toHaveCount(0)
})
test('entropy recomputation and canvas interactions stay local', async ({ monitored: p }) => {
  await load(p, Buffer.alloc(5000, 44))
  await nav(p, 'entropy')
  await p.getByLabel('Block size').selectOption('256')
  await expect(p.getByRole('slider')).toHaveAttribute('max', '19')
  await p.locator('canvas').click()
  await expect(p.getByRole('slider')).not.toHaveValue('0')
})
test('hex text search runs locally on the original bytes', async ({ monitored: p }) => {
  await load(p)
  await nav(p, 'hex')
  await p.getByLabel('Find bytes').fill('Ω')
  await p.getByText('Find next').click()
  await expect(p.locator('.inspect')).toContainText('2 bytes selected')
})
test('URLs and domains stay inert even with defanging off', async ({ monitored: p }) => {
  await load(p)
  await nav(p, 'ioc')
  await p.getByLabel('Defang').uncheck()
  await p.getByText('https://portal.example.test/doc', { exact: true }).click()
  await expect(p.locator('.evidence')).toContainText('case-marker')
  await expect(p.locator('main a')).toHaveCount(0)
})
for (const type of ['PE', 'ELF'])
  test(type + ' parsing and symbol references stay local', async ({ monitored: p }) => {
    await load(p, type === 'PE' ? peFixture() : elfFixture())
    await nav(p, 'structure')
    await p.getByRole('button', { name: type === 'PE' ? /Imports & exports/ : /Symbols ·/ }).click()
    await expect(p.locator('tbody')).toContainText(type === 'PE' ? 'ReadRecord' : 'example_symbol')
  })
test('filtered report excludes unrelated rows, filename, bytes, comments and prior case', async ({
  monitored: p,
}) => {
  await load(p, Buffer.from('old-marker.example.test'), 'old-marker.txt')
  await load(p, Buffer.from('example.test\0private-content\0'))
  await nav(p, 'findings')
  await p.getByLabel('Category', { exact: true }).selectOption('Network')
  await p.locator('.finding summary').first().click()
  await p.getByRole('button', { name: 'Bookmark', exact: true }).click()
  await p.getByLabel('Investigation note').fill('private-note')
  const save = p.waitForEvent('download')
  await p.getByText('Export filtered JSON').click()
  const stream = await (await save).createReadStream()
  let raw = ''
  for await (const part of stream) raw += part
  const data = JSON.parse(raw)
  expect(Object.keys(data).sort()).toEqual(['findings', 'version'])
  expect(data.findings).toHaveLength(1)
  expect(data.findings[0].ruleId).toBe('BAS-006')
  expect(raw).not.toMatch(
    /old-marker|private-marker|private-content|private-note|"bytes"|"digests"|"context"/,
  )
})
test('replacement removes findings and annotations, reload cannot restore the case', async ({
  monitored: p,
}) => {
  await load(p)
  await nav(p, 'findings')
  await p.locator('.finding summary').first().click()
  await p.getByRole('button', { name: 'Bookmark', exact: true }).click()
  await p.getByLabel('Investigation note').fill('volatile note')
  p.once('dialog', async (d) => {
    expect(d.message()).toContain('Unsaved investigation work')
    await d.accept()
  })
  await load(p, Buffer.from('ordinary prose'), 'second.txt')
  await nav(p, 'findings')
  await expect(p.getByText(/No rules matched/)).toBeVisible()
  await nav(p, 'notebook')
  await expect(p.locator('main')).toContainText('Bookmark a string')
  await p.reload()
  await expect(p.getByText('Try Sample')).toBeVisible()
  await expect(p.locator('body')).not.toContainText('second.txt')
})
test('clear releases evidence, worker, selection, file inputs and temporary URLs', async ({
  monitored: p,
}) => {
  await p.evaluate(() => {
    const active = new Set<string>()
    const create = URL.createObjectURL.bind(URL),
      revoke = URL.revokeObjectURL.bind(URL)
    URL.createObjectURL = (obj) => {
      const url = create(obj)
      active.add(url)
      return url
    }
    URL.revokeObjectURL = (url) => {
      active.delete(url)
      revoke(url)
      document.documentElement.dataset.activeUrls = String(active.size)
    }
  })
  await load(p)
  await nav(p, 'strings')
  const save = p.waitForEvent('download')
  await p.getByText('Export results JSON').click()
  await save
  await p.getByLabel('Clear Session').click()
  await expect(p.locator('html')).toHaveAttribute('data-active-urls', '0')
  await expect(p.locator('footer')).toContainText('0 B selected')
  await expect(p.locator('footer')).toContainText('0 workers')
  await expect(p.locator('[type=file]')).toHaveValue('')
  await expect(p.locator('body')).not.toContainText('private-marker')
})
test('range-filtered notebook export cannot include hidden notes', async ({ monitored: p }) => {
  await load(p, Buffer.from('first.example.org\0second.example.org'))
  await nav(p, 'strings')
  await p.locator('tbody').getByRole('button', { name: 'Bookmark', exact: true }).first().click()
  await p.locator('tbody').getByRole('button', { name: 'Bookmark', exact: true }).first().click()
  await nav(p, 'notebook')
  await p.getByLabel('Analyst note').last().fill('unrelated-note')
  await nav(p, 'strings')
  await p.getByText('first.example.org', { exact: true }).click()
  await p.locator('.related').getByText('Notebook').click()
  const save = p.waitForEvent('download')
  await p.getByText('Export matching bookmarks JSON').click()
  const stream = await (await save).createReadStream()
  let raw = ''
  for await (const part of stream) raw += part
  expect(JSON.parse(raw)).toHaveLength(1)
  expect(raw).toContain('first.example.org')
  expect(raw).not.toMatch(/unrelated-note|second\.example/)
})
test('two local analyses, differences, case export and re-import have no outbound requests', async ({
  monitored: p,
}) => {
  await nav(p, 'case')
  await p.getByText('Create case', { exact: true }).click()
  await p.getByLabel('Case title').fill('Volatile research')
  await load(p)
  await nav(p, 'comparison')
  await p
    .locator('input[aria-label="Choose File B"]')
    .setInputFiles({ name: 'second.bin', mimeType: 'application/octet-stream', buffer: peFixture() })
  await expect(p.locator('.aligned')).toBeVisible()
  await p.getByText('Bookmark difference').click()
  await nav(p, 'case')
  const event = p.waitForEvent('download')
  await p.getByText('Review case export').click()
  await p.getByText('Export case', { exact: true }).click()
  const file = await (await event).path()
  p.once('dialog', (d) => d.accept())
  await p.locator('input[aria-label="Import case"]').setInputFiles(file)
  await expect(p.getByText(/Imported statements are untrusted/)).toBeVisible()
  await expect(p.locator('.ref')).toHaveCount(2)
  await p.reload()
  await expect(p.getByLabel('Case title')).toHaveValue('Untitled investigation')
  await expect(p.locator('.ref')).toHaveCount(0)
})
test('untrusted decoder output and standalone HTML are inert and local', async ({ monitored: p }) => {
  const markup = '<img src="https://blocked.example.test/"><script>document.title="changed"</script>'
  await nav(p, 'decoder')
  await p.getByLabel('Decoder input').fill(Buffer.from(markup).toString('base64'))
  await p.getByText('Transform', { exact: true }).click()
  await expect(p.getByLabel('Decoder output')).toHaveValue(markup)
  await p.getByText('Bookmark output').click()
  await nav(p, 'reports')
  await p.getByLabel('Include in report').check()
  await p.getByRole('combobox', { name: 'Format' }).selectOption('HTML')
  await p.getByText('Preview report').click()
  await expect(p.locator('.paper')).toContainText(markup)
  const save = p.waitForEvent('download')
  await p.getByLabel('I reviewed the preview').check()
  await p.getByText('Download HTML').click()
  const stream = await (await save).createReadStream()
  let raw = ''
  for await (const part of stream) raw += part
  // A standalone report has its own document policy. Exercise it in a fresh
  // page under the same monitored browser context, outside the app document.
  const standalone = await p.context().newPage()
  const errors: string[] = []
  standalone.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await standalone.setContent(raw)
  const parsed = await standalone.evaluate(() => {
    const html = document
    return {
      interactive: html.querySelectorAll('script,img,link,iframe,a,object,form,embed,svg').length,
      body: html.body.textContent,
      csp: html.querySelector('meta[http-equiv]')?.getAttribute('content'),
    }
  })
  await standalone.close()
  expect(errors).toEqual([])
  expect(parsed.interactive).toBe(0)
  expect(parsed.body).toContain(markup)
  expect(parsed.csp).toContain("default-src 'none'")
  p.once('dialog', (d) => d.accept())
  await p.getByLabel('Clear Session', { exact: true }).click()
  await nav(p, 'decoder')
  await expect(p.getByLabel('Decoder input')).toHaveValue('')
  await expect(p.locator('main')).toContainText('No transformations yet')
})
test('report preview withholds credential-like values and excludes unrelated notes', async ({
  monitored: p,
}) => {
  await nav(p, 'case')
  await p.getByLabel('Case title').fill('password=synthetic-secret')
  await p.getByLabel('Analyst notes').fill('unrelated-note')
  await nav(p, 'reports')
  await p.getByText('Preview report').click()
  await expect(p.locator('.paper')).toContainText('Sensitive field withheld')
  await expect(p.locator('main')).not.toContainText('synthetic-secret')
  await expect(p.locator('main')).not.toContainText('unrelated-note')
})
test('the local decoder reads a bounded exercise without transfers or persistent storage', async ({
  monitored: p,
}) => {
  await nav(p, 'reverse')
  await p.getByRole('button', { name: 'Try arithmetic example' }).click()
  await expect(p.locator('.re-details')).toContainText('mov eax')
  await expect(p.locator('footer')).toContainText('0 workers')
})
