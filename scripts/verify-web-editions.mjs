import { log } from 'node:console'
import { URL } from 'node:url'
// Inspect actual build output before any publication; never performs network requests.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { productionCsp } from '../src/security/policy.ts'
import { providerOrigins } from '../src/security/providers.ts'

for (const origin of providerOrigins) {
  const url = new URL(origin)
  assert.equal(url.protocol, 'https:')
  assert.equal(url.origin, origin)
  assert.ok(!origin.includes('*') && !url.username && !url.password)
}
const markers = [
  'rdap.verisign.com/',
  'https://api.certspotter.com',
  'https://dns.google',
  '/v1/issuances?domain=',
  '/resolve?name=',
  'Approve one lookup',
]
for (const [directory, enrichment] of [
  ['dist', false],
  ['dist-offline', false],
  ['dist-enrichment', true],
]) {
  const html = readFileSync(join(directory, 'index.html'), 'utf8')
  const tags = html.match(/<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*>/gi) ?? []
  assert.equal(tags.length, 1, directory + ': exactly one document policy')
  // Vite escapes single quotes in HTML attributes; compare the decoded policy.
  const csp = tags[0].match(/content="([^"]*)"/)?.[1].replaceAll('&#39;', "'")
  const expected = enrichment
    ? productionCsp.replace("connect-src 'none'", 'connect-src ' + providerOrigins.join(' '))
    : productionCsp
  assert.equal(csp, expected, directory + ': exact reviewed policy')
  assert.equal(
    csp.match(/connect-src [^;]+/)?.[0],
    enrichment ? 'connect-src ' + providerOrigins.join(' ') : "connect-src 'none'",
  )
  assert.ok(html.indexOf(tags[0]) < html.indexOf('<script'), directory + ': policy precedes scripts')
  const js = readdirSync(join(directory, 'assets'))
    .filter((name) => name.endsWith('.js'))
    .map((name) => readFileSync(join(directory, 'assets', name), 'utf8'))
    .join('\n')
  for (const marker of markers)
    assert.equal(js.includes(marker), enrichment, directory + ': online adapter capability ' + marker)
  if (enrichment) assert.match(js, /[\w.-]+-web-[a-f0-9]{12}-opt-in/)
  log(
    'PASS ' +
      directory +
      ': ' +
      (enrichment
        ? 'reviewed opt-in browser providers'
        : 'strict local policy; external adapter omitted'),
  )
}
