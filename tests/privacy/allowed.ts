import { readdirSync } from 'node:fs'
import type { Request } from '@playwright/test'
const paths = new Set([
  '/',
  '/mark.svg',
  ...readdirSync(process.env.BAS_ASSETS ?? 'dist/assets')
    .filter((path) => /\.(js|css)$/.test(path))
    .map((path) => '/assets/' + path),
])
export function permitted(request: Request, origin: string | undefined, engine: string) {
  const url = new URL(request.url()),
    type = request.resourceType()
  if (
    request.method() !== 'GET' ||
    request.postDataBuffer() ||
    url.origin !== origin ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  )
    return false
  // Playwright WebKit reports both its worker script and local File reads as XHR.
  if (engine === 'webkit' && type === 'xhr') {
    if (url.protocol === 'blob:')
      return (
        url.pathname.startsWith(origin + '/') &&
        /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(url.pathname.slice(origin.length + 1))
      )
    return (
      paths.has(url.pathname) &&
      /^\/assets\/(?:analyze|disassemble|mentor|teaching)\.worker-/.test(url.pathname)
    )
  }
  return (
    paths.has(url.pathname) && ['document', 'script', 'stylesheet', 'image', 'other'].includes(type)
  )
}

import { expect, type Page } from '@playwright/test'
// WebKit WPE 27.2 emits one style-src-attr denial even for a native,
// script-created select with no style attribute. Keep the denial in effect.
// Every such console message must correlate with an observed native event.
export async function watchPolicy(page: Page, engine: string) {
  const unexpected: string[] = []
  let nativeEvents = 0,
    nativeMessages = 0
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (
      engine === 'webkit' &&
      text.startsWith('Refused to apply a stylesheet because its hash, its nonce,') &&
      text.includes('style-src directive')
    )
      nativeMessages++
    else unexpected.push(text)
  })
  await page.exposeFunction('observePolicyEvent', (native: boolean, directive: string) => {
    if (engine === 'webkit' && native) nativeEvents++
    else unexpected.push(directive)
  })
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      const native =
        e.target instanceof HTMLSelectElement &&
        !e.target.hasAttribute('style') &&
        e.blockedURI === 'inline' &&
        e.effectiveDirective === 'style-src-attr'
      const host = window as unknown as {
        observePolicyEvent: (native: boolean, directive: string) => void
      }
      host.observePolicyEvent(
        native,
        [
          e.effectiveDirective,
          (e.target as Element)?.tagName ?? 'document',
          e.blockedURI,
          location.hash,
          e.lineNumber,
          e.columnNumber,
        ].join(' · '),
      )
    })
  })
  return async () => {
    await page.evaluate(() => new Promise(requestAnimationFrame))
    expect(unexpected).toEqual([])
    expect(nativeMessages).toBe(nativeEvents)
  }
}
