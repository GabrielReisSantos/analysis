import type { Span } from '../binary'
import type { Bits } from './mapping'

export type Effects = {
  operation: string
  flow: string
  operands: { type: string; access: string; text: string }[]
  registers: { name: string; access: string }[]
  flags: Record<'Written' | 'Read' | 'Undefined' | 'Cleared' | 'Set', string[]>
  memory: { type: string; expression: string; access: string }[]
  ipRelative?: bigint
}
export interface Instruction {
  effects?: Effects
  size: number
  mnemonic: string
  operands: string
  target?: bigint
}
export type Stop = 'Unsupported encoding' | 'Incomplete instruction' | 'Invalid encoding'
export interface Decoder {
  readonly name: string
  decode(bytes: Uint8Array, bits: Bits, va: bigint): Instruction | Stop
}
export type Row = Instruction & Span & { va: bigint }
export type Request = { bytes: Uint8Array; offset: number; va: bigint; bits: Bits }
export type Listing = { decoder: string; rows: Row[]; stop?: Stop; next: number }
export const instructionLimit = 1024
export const byteLimit = 15 * instructionLimit

// A backend can see at most one architectural instruction at a time.
// An undecodable prefix never authorizes skipping into its operands.
export function disassemble(req: Request, backend: Decoder): Listing {
  const { bytes, offset, va, bits } = req
  if (
    !(bytes instanceof Uint8Array) ||
    !bytes.length ||
    bytes.length > byteLimit ||
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    !Number.isSafeInteger(offset + bytes.length) ||
    ![32, 64].includes(bits) ||
    typeof va !== 'bigint' ||
    va < 0n ||
    va + BigInt(bytes.length) > 1n << BigInt(bits)
  )
    throw new RangeError()
  const rows: Row[] = []
  let pos = 0
  while (pos < bytes.length && rows.length < instructionLimit) {
    const ip = va + BigInt(pos)
    const slice = bytes.subarray(pos, pos + 15)
    const result = backend.decode(slice, bits, ip)
    if (typeof result === 'string')
      return { decoder: backend.name, rows, stop: result, next: offset + pos }
    if (
      !Number.isInteger(result.size) ||
      result.size < 1 ||
      result.size > slice.length ||
      !result.mnemonic ||
      result.mnemonic.length > 32 ||
      result.operands.length > 256
    )
      throw new RangeError('Invalid decoder response')
    rows.push({ ...result, offset: offset + pos, va: ip })
    pos += result.size
  }
  return { decoder: backend.name, rows, next: offset + pos }
}
