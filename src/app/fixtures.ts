import { exerciseBytes, lessonOffset } from '../engines/re/exercise.ts'
import { sample } from './sample.ts'

// Two synthetic PE records with a deliberately fictional import. The only
// code is the same register exercise assembled in both instruction modes.
function windows(wide: boolean) {
  const b = new Uint8Array(1536)
  const v = new DataView(b.buffer)
  const half = (pos: number, n: number) => v.setUint16(pos, n, true)
  const word = (pos: number, n: number) => v.setUint32(pos, n, true)
  const put = (pos: number, s: string) => b.set(new TextEncoder().encode(s), pos)
  put(0, 'MZ')
  word(60, 128)
  put(128, 'PE')
  half(132, wide ? 0x8664 : 0x14c)
  half(134, 2)
  half(148, wide ? 240 : 224)
  const opt = 152
  half(opt, wide ? 523 : 267)
  word(opt + 4, 512)
  word(opt + 8, 512)
  word(opt + 16, 4096)
  word(opt + 20, 4096)
  if (wide) v.setBigUint64(opt + 24, 0x140000000n, true)
  else {
    word(opt + 24, 8192)
    word(opt + 28, 0x400000)
  }
  word(opt + 32, 4096)
  word(opt + 36, 512)
  word(opt + 56, 12288)
  word(opt + 60, 512)
  half(opt + 68, 3)
  const dirs = wide ? 264 : 248
  word(dirs - 4, 16)
  word(dirs + 8, 8192)
  word(dirs + 12, 40)
  function section(at: number, name: string, size: number, va: number, offset: number, flags: number) {
    put(at, name)
    word(at + 8, size)
    word(at + 12, va)
    word(at + 16, 512)
    word(at + 20, offset)
    word(at + 36, flags)
  }
  const code = exerciseBytes('addition').subarray(lessonOffset)
  section(dirs + 128, '.text', code.length, 4096, 512, 0x60000020)
  section(dirs + 168, '.idata', 160, 8192, 1024, 0x40000040)
  b.set(code, 512)
  word(1024, 0x2040)
  word(1036, 0x2060)
  word(1040, 0x2050)
  word(1088, 0x2080)
  word(1104, 0x2080)
  put(1120, 'training.dll')
  put(1154, 'ReadRecord')
  return b
}
function unicode() {
  const b = new Uint8Array(128)
  b.set(new TextEncoder().encode('Résumé · Αθήνα'))
  b.set([0xff, 0xfe], 64)
  const v = new DataView(b.buffer)
  Array.from('Invoice approved').forEach((ch, i) => v.setUint16(66 + i * 2, ch.charCodeAt(0), true))
  return b
}
function revision(updated: boolean) {
  const b = new Uint8Array(64)
  b.set(new TextEncoder().encode(updated ? 'Revision B' : 'Revision A'))
  b.set(updated ? [9, 10] : [1, 2], 32)
  return b
}
function record(bytes: Uint8Array<ArrayBuffer>, name: string) {
  return new File([bytes], name, { type: 'application/octet-stream', lastModified: 0 })
}
export const files = {
  invoice: () => [sample()],
  pe64: () => [record(windows(true), 'training64.exe')],
  pe32: () => [record(windows(false), 'training32.exe')],
  linux: () => [record(exerciseBytes('linux'), 'score.elf')],
  addition: () => [record(exerciseBytes('addition'), 'addition.elf')],
  conditional: () => [record(exerciseBytes('conditional'), 'classify.elf')],
  procedure: () => [record(exerciseBytes('procedure'), 'procedure.elf')],
  count: () => [record(exerciseBytes('count'), 'count.elf')],
  unicode: () => [record(unicode(), 'messages.bin')],
  comparison: () => [
    record(revision(false), 'revision-a.bin'),
    record(revision(true), 'revision-b.bin'),
  ],
}
