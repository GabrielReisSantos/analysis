import {
  FlowControl,
  MemorySize,
  Mnemonic,
  OpAccess,
  OpKind,
  Register,
  RflagsBits,
  type InstructionInfoFactory,
  type Formatter,
  type Instruction,
} from 'iced-x86'
import { address } from './mapping'
import type { Effects } from './decoder'

function access(value: OpAccess) {
  return (
    [
      'None',
      'Read',
      'Conditional read',
      'Write',
      'Conditional write',
      'Read and write',
      'Read and conditional write',
      'Address only',
    ][value] ?? 'Unknown'
  )
}
function flags(mask: number) {
  const values: string[] = []
  for (let bit = 1; bit <= RflagsBits.C3; bit *= 2) if (mask & bit) values.push(RflagsBits[bit])
  return values
}

// Keep handles in the worker. Even implicit register and memory uses describe
// architectural effects, never observed register contents or effective addresses.
export function effects(ins: Instruction, factory: InstructionInfoFactory, format: Formatter): Effects {
  const info = factory.info(ins)
  try {
    const operands = Array.from({ length: ins.opCount }, (_, i) => {
      const index = format.getFormatterOperand(ins, i)
      return {
        type: OpKind[ins.opKind(i)],
        access: access(info.opAccess(i)),
        text: index === undefined ? 'Implicit' : format.formatOperand(ins, index),
      }
    })
    const regs = info.usedRegisters()
    try {
      const mem = info.usedMemory()
      try {
        return {
          operation: Mnemonic[ins.mnemonic],
          flow: FlowControl[ins.flowControl],
          operands,
          registers: regs.map((r) => ({ name: Register[r.register], access: access(r.access) })),
          flags: {
            Read: flags(ins.rflagsRead),
            Written: flags(ins.rflagsWritten),
            Set: flags(ins.rflagsSet),
            Cleared: flags(ins.rflagsCleared),
            Undefined: flags(ins.rflagsUndefined),
          },
          memory: mem.map((m) => {
            const terms: string[] = []
            if (m.base !== Register.None) terms.push(Register[m.base])
            if (m.index !== Register.None)
              terms.push(Register[m.index] + (m.scale === 1 ? '' : ' × ' + m.scale))
            const displacement = BigInt.asIntN(64, m.displacement)
            let expression = terms.join(' + ')
            if (!terms.length) expression = address(m.displacement)
            else if (displacement)
              expression +=
                displacement < 0n ? ' − ' + address(-displacement) : ' + ' + address(displacement)
            return {
              access: access(m.access),
              type: MemorySize[m.memorySize],
              expression:
                (m.segment === Register.None ? '' : Register[m.segment] + ':') + '[' + expression + ']',
            }
          }),
          ipRelative:
            ins.isIpRelMemoryOperand && ![Register.FS, Register.GS].includes(ins.segmentPrefix)
              ? ins.ipRelMemoryAddress
              : undefined,
        }
      } finally {
        for (const m of mem) m.free()
      }
    } finally {
      for (const r of regs) r.free()
    }
  } finally {
    info.free()
  }
}
