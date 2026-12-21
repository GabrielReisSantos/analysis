import { effects } from './effects'
import {
  InstructionInfoFactory,
  Decoder as Iced,
  DecoderError,
  Formatter,
  FormatterSyntax,
  OpKind,
} from 'iced-x86'
import type { Decoder } from './decoder'

// One formatter per job. Release all handles explicitly, including on errors.
export function intel(): Decoder & { free(): void } {
  const factory = new InstructionInfoFactory()
  const format = new Formatter(FormatterSyntax.Intel)
  format.spaceAfterOperandSeparator = true
  format.hexPrefix = '0x'
  format.hexSuffix = ''
  format.branchLeadingZeros = false
  return {
    name: 'iced-x86 1.22.0',
    free: () => {
      factory.free()
      format.free()
    },
    decode(bytes, bits, va) {
      const decoder = new Iced(bits, bytes, 0)
      try {
        decoder.ip = va
        const instruction = decoder.decode()
        try {
          if (instruction.isInvalid)
            return decoder.lastError === DecoderError.NoMoreBytes
              ? 'Incomplete instruction'
              : 'Invalid encoding'
          const near = [OpKind.NearBranch16, OpKind.NearBranch32, OpKind.NearBranch64].includes(
            instruction.op0Kind,
          )
          return {
            effects: effects(instruction, factory, format),
            size: instruction.length,
            mnemonic: format.formatMnemonic(instruction),
            operands: format.formatAllOperands(instruction),
            target: near ? instruction.nearBranchTarget : undefined,
          }
        } finally {
          instruction.free()
        }
      } finally {
        decoder.free()
      }
    },
  }
}
