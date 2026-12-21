export const limits = Object.freeze({
  headers: 256,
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
export const network = Object.freeze({
  mode: 'Local Only',
  destinations: [] as readonly string[],
  provider: 'None',
  requests: 0,
})
export const productionCsp =
  "default-src 'none'; script-src 'self'; style-src 'self'; worker-src 'self'; connect-src 'none'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'"
