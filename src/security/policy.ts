export const limits = Object.freeze({
  headers: 256,
  combined: 64 * 1024 ** 2,
  ranges: 4096,
  references: 16,
  snapshot: 64,
  caseText: 8192,
  caseBytes: 8 * 1024 ** 2,
  depth: 8,
  entries: 20000,
  intelligenceBytes: 1024 ** 2,
  certificates: 200,
  url: 8192,
  decoder: 65536,
  output: 262144,
  history: 30,
  events: 500,
  reportRows: 200,
  reportBytes: 8 * 1024 ** 2,
  symbols: 4096,
  diagnostics: 64,
  symbolName: 256,
  findings: 512,
  sectionName: 128,
  file: 32 * 1024 ** 2,
  timeout: 60_000,
  strings: 10_000,
  indicators: 3_000,
  characters: 1_024,
  totalCharacters: 1_000_000,
  minimum: 128,
  page: 50,
  rows: 24,
  copy: 65_536,
  query: 256,
  notes: 200,
  note: 2048,
  json: 1024 ** 2,
  blocks: [256, 512, 1024, 2048, 4096, 8192] as const,
})
export function checkSize(n: number) {
  if (!Number.isSafeInteger(n) || n < 0 || n > limits.file)
    throw new RangeError('Choose a file up to 32 MiB.')
}
export const productionCsp =
  "default-src 'none'; script-src 'self'; style-src 'self'; worker-src 'self'; connect-src 'none'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-src 'none'; media-src 'none'; font-src 'none'; manifest-src 'none'; script-src-attr 'none'"
export const decoderCsp =
  productionCsp.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'") +
  "; frame-ancestors 'none'"
export const headers = {
  'Content-Security-Policy': productionCsp + "; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), display-capture=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Cache-Control': 'no-store',
}
