import { peFixture } from './formats'
/** Original inert TLS layout; callback targets are data, never executed. */
export function tlsFixture(plus = true, large = false) {
  const bytes = large ? Buffer.alloc(4096) : Buffer.alloc(1536)
  peFixture(plus).copy(bytes)
  const width = plus ? 8 : 4,
    base = plus ? 0x140000000n : 0x400000n,
    dir = plus ? 264 : 248
  const pointer = (at: number, n: bigint) =>
    plus ? bytes.writeBigUInt64LE(n, at) : bytes.writeUInt32LE(Number(n), at)
  if (large) {
    bytes.writeUInt32LE(3072, dir + 128 + 8)
    bytes.writeUInt32LE(3072, dir + 128 + 16)
  }
  bytes.writeUInt32LE(0x1200, dir + 9 * 8)
  bytes.writeUInt32LE(4 * width + 8, dir + 9 * 8 + 4)
  pointer(1024, base + 0x1320n)
  pointer(1024 + width, base + 0x1324n)
  pointer(1024 + 2 * width, base + 0x1328n)
  pointer(1024 + 3 * width, base + 0x1240n)
  pointer(1088, base + 0x1300n)
  pointer(1088 + width, 0n)
  bytes.write('DATA', 1312)
  return { bytes, width, base, dir, pointer }
}
