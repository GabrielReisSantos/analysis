import { elfFixture, peFixture } from './formats.ts'

// A two-iteration count and a call to a three-unit increment. No loadable program.
export function staticReference(format: 'PE' | 'ELF', wide: boolean) {
  const pe = format === 'PE'
  const file = pe ? peFixture(wide) : elfFixture(wide)
  const code = Buffer.from('31c083c00183f80275f8e801000000c38d4003c3', 'hex')
  const offset = pe ? 512 : 640
  file.fill(0, offset)
  if (pe) {
    const header = wide ? 392 : 376
    file.fill(0, header - 128, header)
    file.write('.text\0\0\0', header)
    file.writeUInt32LE(code.length, header + 8)
    file.writeUInt32LE(0x60000020, header + 36)
  } else {
    const header = 128 + 3 * (wide ? 64 : 40)
    const va = wide ? 0x401000 : 0x8048000
    file.writeUInt32LE(va, 24)
    file.write('.text\0', 499)
    file.fill(0, header + 4, header + (wide ? 64 : 40))
    file.writeUInt32LE(1, header + 4)
    file.writeUInt32LE(6, header + 8)
    file.writeUInt32LE(va, header + (wide ? 16 : 12))
    file.writeUInt32LE(offset, header + (wide ? 24 : 16))
    file.writeUInt32LE(code.length, header + (wide ? 32 : 20))
  }
  code.copy(file, offset)
  return file
}
