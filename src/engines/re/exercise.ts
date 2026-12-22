// The complete local record is deliberately not a loadable program.
// Count contains the 39-byte .text section documented in RE_PSEUDOCODE.md.
const examples = {
  linux: [0x8d, 4, 0x3f, 0xc3, 0xe8, 0xf7, 0xff, 0xff, 0xff, 0x83, 0xc0, 1, 0xc3],
  conditional: [0x83, 0xff, 7, 0x77, 6, 0xb8, 1, 0, 0, 0, 0xc3, 0xb8, 2, 0, 0, 0, 0xc3],
  addition: [0xb8, 2, 0, 0, 0, 0x83, 0xc0, 3, 0x83, 0xf8, 5, 0x75, 2, 0x31, 0xc9, 0xc3],
  procedure: [0xe8, 1, 0, 0, 0, 0xc3, 0xb8, 2, 0, 0, 0, 0x83, 0xc0, 3, 0xc3, 0x90],
  count: [
    0x8d, 0x47, 0x03, 0xc3, 0x85, 0xff, 0x74, 0x1c, 0xb8, 0, 0, 0, 0, 0x0f, 0x1f, 0, 0x01, 0xf8, 0x83,
    0xef, 1, 0x75, 0xf9, 0x83, 0xf8, 5, 0x76, 0x0a, 0x89, 0xc7, 0xe8, 0xdd, 0xff, 0xff, 0xff, 0xc3,
    0x89, 0xf8, 0xc3,
  ],
}
export const lessonOffset = 288
export const lessonVA = 0x401000n
export function exerciseBytes(name: keyof typeof examples) {
  const code = examples[name]
  const bytes = new Uint8Array(lessonOffset + code.length)
  const v = new DataView(bytes.buffer)
  const half = (at: number, n: number) => v.setUint16(at, n, true)
  const word = (at: number, n: number) => v.setUint32(at, n, true)
  bytes.set([127, 69, 76, 70, 2, 1, 1])
  half(16, 2)
  half(18, 62)
  word(20, 1)
  word(24, Number(lessonVA) + (name === 'linux' ? 4 : 0))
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
  word(208, Number(lessonVA))
  word(216, lessonOffset)
  word(224, code.length)
  bytes.set(new TextEncoder().encode('\0.shstrtab\0.text\0'), 256)
  bytes.set(code, lessonOffset)
  return bytes
}
