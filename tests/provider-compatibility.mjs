import { log } from 'node:console'
import { URL } from 'node:url'
// Independent direct-browser capability probes; these do not enable IP disclosure in the app.
import { createServer } from 'node:http'
import process from 'node:process'
import { chromium, firefox, webkit } from 'playwright'
const endpoints = [
  ['IANA DNS bootstrap', 'https://data.iana.org/rdap/dns.json'],
  ['crt.sh CT', 'https://crt.sh/?q=example.com&output=json'],
  ['ARIN IP RDAP', 'https://rdap.arin.net/registry/ip/8.8.8.8'],
  ['RIPE IP RDAP', 'https://rdap.db.ripe.net/ip/193.0.6.139'],
  ['APNIC IP RDAP', 'https://rdap.apnic.net/ip/1.1.1.1'],
]
const origins = [...new Set(endpoints.map(([, url]) => new URL(url).origin))]
const csp =
  "default-src 'none'; script-src 'none'; connect-src " +
  origins.join(' ') +
  "; base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'"
const server = createServer((req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/html',
    'Content-Security-Policy': csp,
    'Referrer-Policy': 'no-referrer',
  })
  res.end('<!doctype html><meta charset="utf-8"><title>Public provider compatibility probe</title>')
})
await new Promise((resolve, reject) => {
  server.once('error', reject)
  server.listen(4186, '127.0.0.1', resolve)
})
try {
  for (const engine of [chromium, firefox, webkit]) {
    const executablePath = engine === webkit ? process.env.BAS_WEBKIT_EXECUTABLE : undefined
    let browser
    try {
      browser = await engine.launch({ executablePath })
      const context = await browser.newContext({ serviceWorkers: 'block' })
      const page = await context.newPage()
      const responses = new Map()
      page.on('response', (response) => {
        if (response.url().startsWith('https:'))
          responses.set(response.url(), {
            status: response.status(),
            cors: response.headers()['access-control-allow-origin'] ?? null,
          })
      })
      await page.goto('http://127.0.0.1:4186/')
      for (const [provider, url] of endpoints) {
        const result = await page.evaluate(async (url) => {
          const controller = new globalThis.AbortController()
          const timer = globalThis.setTimeout(() => controller.abort(), 10000)
          try {
            const response = await globalThis.fetch(url, {
              method: 'GET',
              mode: 'cors',
              credentials: 'omit',
              redirect: 'error',
              referrerPolicy: 'no-referrer',
              cache: 'no-store',
              signal: controller.signal,
            })
            const reader = response.body?.getReader()
            const parts = []
            let size = 0
            if (reader)
              for (;;) {
                const { value, done } = await reader.read()
                if (done) break
                size += value.byteLength
                if (size > 1024 * 1024) {
                  await reader.cancel()
                  return { readable: true, status: response.status, error: 'Body exceeds 1 MiB' }
                }
                parts.push(value)
              }
            const body = new Uint8Array(size)
            let offset = 0
            for (const part of parts) {
              body.set(part, offset)
              offset += part.length
            }
            let json
            try {
              json = JSON.parse(new globalThis.TextDecoder().decode(body))
            } catch {
              return {
                readable: true,
                status: response.status,
                contentType: response.headers.get('content-type'),
                error: 'Not JSON',
              }
            }
            return {
              readable: true,
              status: response.status,
              contentType: response.headers.get('content-type'),
              bytes: size,
              shape: Array.isArray(json)
                ? 'Array(' + json.length + ')'
                : Object.keys(json).slice(0, 8).join(','),
            }
          } catch (error) {
            return { readable: false, error: error.name + ': ' + error.message }
          } finally {
            globalThis.clearTimeout(timer)
            controller.abort()
          }
        }, url)
        log(JSON.stringify({ browser: engine.name(), provider, ...responses.get(url), ...result }))
      }
      await context.close()
    } catch (error) {
      log(JSON.stringify({ browser: engine.name(), launchError: error.message.slice(0, 600) }))
      process.exitCode = 1
    } finally {
      await browser?.close()
    }
  }
} finally {
  await new Promise((resolve) => server.close(resolve))
}
