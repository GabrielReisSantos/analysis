// Fixed positions are independent of the production readers. No machine code.
export function peFixture(plus = true) {
  const a = Buffer.alloc(1536)
  const w = (p: number, n: number) => a.writeUInt32LE(n, p)
  a.write('MZ')
  w(60, 128)
  a.write('PE', 128)
  a.writeUInt16LE(plus ? 34404 : 332, 132)
  a[134] = 1
  w(136, 1700000000)
  a.writeUInt16LE(plus ? 240 : 224, 148)
  const o = 152
  a.writeUInt16LE(plus ? 523 : 267, o)
  w(o + 16, 0x1000)
  w(o + 32, 4096)
  w(o + 36, 512)
  w(o + 56, 8192)
  w(o + 60, 512)
  a[o + 68] = 3
  if (plus) a.writeBigUInt64LE(0x140000000n, o + 24)
  else w(o + 28, 0x400000)
  const dir = plus ? 264 : 248
  w(dir - 4, 16)
  w(dir, 0x1100)
  w(dir + 4, 128)
  w(dir + 8, 0x1000)
  w(dir + 12, 40)
  const section = dir + 128
  a.write('.record', section)
  w(section + 8, 1024)
  w(section + 12, 4096)
  w(section + 16, 1024)
  w(section + 20, 512)
  w(section + 36, 0x40000040)
  w(512, 0x1040)
  w(524, 0x1060)
  w(528, 0x1040)
  w(576, 0x1080)
  if (plus) a.writeBigUInt64LE(0x8000000000000007n, 584)
  else w(580, 0x80000007)
  a.write('training.dll', 608)
  a.write('ReadRecord', 642)
  w(784, 10)
  w(788, 2)
  w(792, 1)
  w(796, 0x1140)
  w(800, 0x1148)
  w(804, 0x114c)
  w(832, 0x1200)
  w(836, 0x1170)
  w(840, 0x1150)
  a.write('ReviewRecord', 848)
  a.write('training.Other', 880)
  return a
}
export function elfFixture(wide = true, le = true) {
  const b = Buffer.alloc(1024),
    v = new DataView(b.buffer, b.byteOffset, b.length)
  b.set([127, 69, 76, 70, wide ? 2 : 1, le ? 1 : 2, 1])
  const w = (p: number, n: number) => v.setUint32(p, n, le)
  const half = (p: number, n: number) => v.setUint16(p, n, le)
  const addr = (p: number, n: number) => (wide ? v.setBigUint64(p, BigInt(n), le) : w(p, n))
  half(16, 3)
  half(18, wide ? 62 : 3)
  w(20, 1)
  addr(wide ? 40 : 32, 128)
  const stride = wide ? 64 : 40
  half(wide ? 52 : 40, wide ? 64 : 52)
  half(wide ? 58 : 46, stride)
  half(wide ? 60 : 48, 4)
  half(wide ? 62 : 50, 1)
  function section(i: number, name: number, type: number, offset: number, size: number) {
    const at = 128 + i * stride
    w(at, name)
    w(at + 4, type)
    addr(at + (wide ? 24 : 16), offset)
    addr(at + (wide ? 32 : 20), size)
    return at
  }
  section(1, 1, 3, 480, 32)
  section(2, 11, 3, 550, 32)
  const sym = section(3, 19, wide ? 11 : 2, 640, wide ? 48 : 32)
  w(sym + (wide ? 40 : 24), 2)
  addr(sym + (wide ? 56 : 36), wide ? 24 : 16)
  b.write('\0.shstrtab\0.strtab\0.symtab\0', 480)
  b.write('\0example_symbol\0', 550)
  const s = wide ? 664 : 656
  w(s, 1)
  b[s + (wide ? 4 : 12)] = 18
  if (wide) v.setBigUint64(s + 8, 0xfedcba9876543210n, le)
  else w(s + 4, 0x1234)
  return b
}
