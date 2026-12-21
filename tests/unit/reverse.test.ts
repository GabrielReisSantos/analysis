import { expect, it, vi } from 'vitest'
import { arithmeticLesson } from '../../src/app/lesson'
import { identify } from '../../src/engines/identification'
import { structure } from '../../src/engines/structure'
import { codeMap, resolve, vaAt, parseAddress } from '../../src/engines/re/mapping'
import { byteLimit, disassemble, instructionLimit, type Request } from '../../src/engines/re/decoder'
import { intel } from '../../src/engines/re/iced'
import { Disassembly } from '../../src/workers/disassembly'
import { peFixture, elfFixture } from '../fixtures/formats'

const map = (b: Uint8Array) => codeMap(b, structure(b, identify(b, '').format))
function image(bytes: Uint8Array) {
  const result = map(bytes)
  if (typeof result === 'string') throw Error(result)
  return result
}
function executable(wide = true) {
  const b = peFixture(wide),
    at = wide ? 392 : 376
  b.writeUInt32LE(0x60000020, at + 36)
  b.writeUInt32LE(128, at + 8)
  return b
}
function decode(bytes: Uint8Array, bits: 32 | 64 = 64, va = 0x401000n, offset = 0) {
  const backend = intel()
  try {
    return disassemble({ bytes, va, offset, bits }, backend)
  } finally {
    backend.free()
  }
}
it.each([true, false])(
  'preserves PE mappings and excludes raw padding and virtual tails (wide %s)',
  (wide) => {
    const b = executable(wide),
      base = wide ? 0x140000000n : 0x400000n
    const m = image(b)
    expect(m.bits).toBe(wide ? 64 : 32)
    expect(m.base).toBe(base)
    expect(m.entry).toBe(base + 4096n)
    expect(m.sections[0]).toMatchObject({ offset: 512, size: 128 })
    expect(resolve(m, 'File', 512n)?.offset).toBe(512)
    expect(resolve(m, 'VA', base + 4097n)?.offset).toBe(513)
    expect(resolve(m, 'RVA', 4223n)?.offset).toBe(639)
    expect(resolve(m, 'RVA', 4224n)).toBeUndefined()
    expect(vaAt(m.sections[0], 639)).toBe(base + 4223n)
    b.writeUInt32LE(2048, (wide ? 392 : 376) + 8)
    expect(image(b).sections[0].size).toBe(1024)
  },
)
it.each([true, false])('reads exact ELF addresses and rejects wrong architecture (wide %s)', (wide) => {
  const b = elfFixture(wide),
    section = 128 + 3 * (wide ? 64 : 40)
  b.writeUInt32LE(1, section + 4)
  b.writeUInt32LE(6, section + 8)
  const va = wide ? 0xfedcba9876500000n : 0x8048000n
  if (wide) b.writeBigUInt64LE(va, section + 16)
  else b.writeUInt32LE(Number(va), section + 12)
  const m = image(b)
  expect(resolve(m, 'VA', va + 3n)?.offset).toBe(643)
  expect(resolve(m, 'RVA', 3n)).toBeUndefined()
  b.writeUInt32LE(8, section + 4)
  expect(image(b).sections).toEqual([])
  b.writeUInt16LE(183, 18)
  expect(typeof map(b)).toBe('string')
})
it('refuses truncated, non-code, overlapping, out-of-bounds or inconsistent images', () => {
  expect(image(peFixture()).sections).toEqual([])
  expect(typeof map(elfFixture(true, false))).toBe('string')
  expect(typeof map(new Uint8Array([0x90]))).toBe('string')
  for (const size of [0, 2, 64, 140, 200, 390, 400, 431])
    expect(typeof map(executable().subarray(0, size))).toBe('string')
  const b = executable()
  b.writeUInt16LE(2, 134)
  b.copy(b, 432, 392, 432)
  expect(image(b).sections).toEqual([])
  b.writeUInt16LE(1, 134)
  b.writeUInt32LE(1500, 412)
  expect(image(b).sections).toEqual([])
  b.writeUInt16LE(332, 132)
  expect(typeof map(b)).toBe('string')
  expect(parseAddress(' 0xFEDCBA9876500000 ')).toBe(0xfedcba9876500000n)
  for (const value of ['', '0x', '-1', '1.2', 'F'.repeat(17)])
    expect(parseAddress(value)).toBeUndefined()
})
it('matches GNU objdump 2.46 Intel output for the original arithmetic record', async () => {
  const b = new Uint8Array(await arithmeticLesson().arrayBuffer())
  const m = image(b),
    s = m.sections[0]
  expect(s).toEqual({ name: '.text', offset: 288, size: 16, va: 0x401000n })
  const { rows, next, stop } = decode(b.slice(s.offset), 64, s.va, s.offset)
  expect(stop).toBeUndefined()
  expect(next).toBe(304)
  expect(rows.map((r) => [r.offset, r.size, r.mnemonic, r.operands])).toEqual([
    [288, 5, 'mov', 'eax, 2'],
    [293, 3, 'add', 'eax, 3'],
    [296, 3, 'cmp', 'eax, 5'],
    [299, 2, 'jne', 'short 0x40100F'],
    [301, 2, 'xor', 'ecx, ecx'],
    [303, 1, 'ret', ''],
  ])
  expect(rows[3].target).toBe(0x40100fn)
})
it('uses mode-specific decoding, exact IPs and stop reasons without advancing through invalid bytes', () => {
  const b = Uint8Array.of(0x48, 0x89, 0xe5)
  expect(decode(b, 64).rows[0].operands).toBe('rbp, rsp')
  expect(decode(b, 32).rows[0].mnemonic).toBe('dec')
  expect(decode(Uint8Array.of(0xeb, 0xfe), 64, 0xfedcba9876500000n).rows[0].target).toBe(
    0xfedcba9876500000n,
  )
  expect(decode(Uint8Array.of(0x90, 0xe8))).toMatchObject({ next: 1, stop: 'Incomplete instruction' })
  expect(decode(Uint8Array.of(0x60, 0x90))).toMatchObject({
    rows: [],
    next: 0,
    stop: 'Invalid encoding',
  })
})
it('enforces input, decoder progress and instruction budgets', () => {
  expect(decode(new Uint8Array(byteLimit).fill(0x90)).rows).toHaveLength(instructionLimit)
  expect(() => decode(new Uint8Array(byteLimit + 1))).toThrow()
  expect(() => decode(new Uint8Array(2), 32, 0xffffffffn)).toThrow()
  for (const size of [-1, 0, 2, NaN])
    expect(() =>
      disassemble(
        { bytes: Uint8Array.of(0x90), bits: 64, va: 0n, offset: 0 },
        { name: 'broken', decode: () => ({ size, mnemonic: 'nop', operands: '' }) },
      ),
    ).toThrow()
})
it('terminates replaced and timed-out decoder workers, ignoring stale callbacks', () => {
  vi.useFakeTimers()
  try {
    const make = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() })
    const a = make(),
      b = make(),
      pending = [a, b]
    const c = new Disassembly(() => pending.shift() as unknown as Worker)
    const request: Request = { bytes: Uint8Array.of(0x90), bits: 32, va: 0n, offset: 0 }
    const receive = vi.fn()
    c.start(request, receive)
    c.start(request, receive)
    expect(a.terminate).toHaveBeenCalledOnce()
    a.onmessage({ data: {} })
    expect(receive).not.toHaveBeenCalled()
    vi.advanceTimersByTime(10001)
    expect(receive).toHaveBeenCalledWith(null)
    expect(b.terminate).toHaveBeenCalledOnce()
    b.onmessage({ data: {} })
    expect(receive).toHaveBeenCalledOnce()
  } finally {
    vi.useRealTimers()
  }
})
