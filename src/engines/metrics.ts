import { limits, checkSize } from '../security/policy'
export async function digest(bytes: Uint8Array<ArrayBuffer>, alg = 'SHA-256') {
  checkSize(bytes.length)
  const raw = await crypto.subtle.digest(alg, bytes)
  return Array.from(new Uint8Array(raw), (n) => n.toString(16).padStart(2, '0')).join('')
}
export async function hashes(bytes: Uint8Array<ArrayBuffer>) {
  checkSize(bytes.length)
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto requires HTTPS or localhost.')
  const result: Record<string, string> = {}
  for (const alg of ['SHA-256', 'SHA-384', 'SHA-512']) {
    result[alg] = await digest(bytes, alg)
  }
  return result
}
export function shannon(hist: Uint32Array, n: number) {
  let h = 0
  if (n)
    for (let i = 0; i < 256; i++)
      if (hist[i]) {
        const p = hist[i] / n
        h -= p * Math.log2(p)
      }
  return h
}
export function entropy(bytes: Uint8Array, blockSize: number) {
  checkSize(bytes.length)
  if (!limits.blocks.some((n) => n === blockSize)) throw new RangeError('Invalid block size')
  const hist = new Uint32Array(256),
    local = new Uint32Array(256)
  const blocks = new Float64Array(Math.ceil(bytes.length / blockSize))
  let min = blocks.length ? 8 : 0,
    max = 0
  for (let b = 0; b < blocks.length; b++) {
    const start = b * blockSize,
      end = Math.min(start + blockSize, bytes.length)
    local.fill(0)
    for (let i = start; i < end; i++) {
      hist[bytes[i]]++
      local[bytes[i]]++
    }
    const h = shannon(local, end - start)
    blocks[b] = h
    min = Math.min(h, min)
    max = Math.max(h, max)
  }
  return { global: shannon(hist, bytes.length), blocks, blockSize, min, max }
}
