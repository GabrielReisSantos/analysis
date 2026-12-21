// Original teaching record with a section table only. There are no loadable
// segments. The bytes illustrate adding two small constants in Intel syntax.
export function arithmeticLesson(withCall = false) {
  const bytes = new Uint8Array(304)
  const v = new DataView(bytes.buffer)
  const half = (at: number, n: number) => v.setUint16(at, n, true)
  const word = (at: number, n: number) => v.setUint32(at, n, true)
  bytes.set([127, 69, 76, 70, 2, 1, 1])
  half(16, 2)
  half(18, 62)
  word(20, 1)
  word(24, 0x401000)
  word(40, 64)
  half(52, 64)
  half(58, 64)
  half(60, 3)
  half(62, 1)
  word(128, 1)
  word(132, 3)
  word(152, 256)
  word(160, 17)
  word(192, 11)
  word(196, 1)
  word(200, 6)
  word(208, 0x401000)
  word(216, 288)
  word(224, 16)
  bytes.set(new TextEncoder().encode('\0.shstrtab\0.text\0'), 256)
  bytes.set([0xb8, 2, 0, 0, 0, 0x83, 0xc0, 3, 0x83, 0xf8, 5, 0x75, 2, 0x31, 0xc9, 0xc3], 288)
  if (withCall) bytes.set([0xe8, 1, 0, 0, 0, 0xc3, 0xb8, 2, 0, 0, 0, 0x83, 0xc0, 3, 0xc3, 0x90], 288)
  return new File([bytes], withCall ? 'procedure.elf' : 'addition.elf', {
    type: 'application/octet-stream',
    lastModified: 0,
  })
}
