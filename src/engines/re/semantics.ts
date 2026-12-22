import type { Effects } from './decoder'

const guide: Record<string, string> = {
  Mov: 'Copy the source into the destination.',
  Movzx: 'Copy the source and fill the new high bits with zeros.',
  Movsx: 'Copy the source and extend its sign bit.',
  Movsxd: 'Copy the source and extend its sign bit to the wider destination.',
  Lea: 'Compute the address expression without reading the data at that address.',
  Add: 'Add the source to the destination and store the result in the destination.',
  Sub: 'Subtract the source from the destination and store the difference.',
  Inc: 'Increase the destination by one. The carry flag is preserved.',
  Dec: 'Decrease the destination by one. The carry flag is preserved.',
  Cmp: 'Compare by subtracting the second operand from the first and updating flags. The difference is discarded.',
  Test: 'Set flags from a bitwise AND without storing the result.',
  And: 'Keep only bits set in both operands.',
  Or: 'Set each result bit if either input bit is set.',
  Xor: 'Set each result bit where the two input bits differ.',
  Not: 'Invert every bit in the destination.',
  Neg: 'Replace the operand with its two’s complement negation.',
  Push: 'Move the stack pointer down and place the operand on the stack.',
  Pop: 'Read the stack item into the destination and advance the stack pointer.',
  Nop: 'Perform no data operation.',
  Ja: 'Jump when both CF and ZF are clear. After CMP this means the first unsigned operand was greater.',
  Jbe: 'Jump when CF or ZF is set. After CMP this means the first unsigned operand was smaller or equal.',
  Je: 'Take the branch when ZF is set. Otherwise continue at the next instruction.',
  Jne: 'Take the branch when ZF is clear. Otherwise continue at the next instruction.',
  Jmp: 'Transfer control to the destination without saving a return address.',
  Ret: 'Take the return address from the stack. The actual destination depends on runtime state.',
  Call: 'Save a return address and transfer control to a procedure.',
  Ud2: 'Request an invalid-opcode exception. This is a defined instruction encoding.',
}
export function explain(e: Effects) {
  if (Object.hasOwn(guide, e.operation)) return guide[e.operation]
  if (e.flow === 'ConditionalBranch')
    return 'Control may transfer to the target or continue at the next instruction, depending on the condition.'
  return 'No reviewed plain-language summary for this instruction. Consult the Intel instruction reference for this form.'
}

export const reference = [
  [
    'RAX / EAX / AX / AL',
    'Overlapping 64, 32, 16 and low 8 bits of one general register. In 64-bit mode, writing EAX clears the upper half of RAX.',
  ],
  [
    'RBX, RCX, RDX, R8–R15',
    'General registers. Their roles depend on the program and calling convention. R8–R15 require 64-bit mode.',
  ],
  [
    'RSP / ESP · RBP / EBP',
    'Stack pointer and a register often used as a frame pointer. Frame pointers are optional.',
  ],
  [
    'RIP / EIP',
    'Instruction pointer. A relative branch uses the address just past its own bytes as a base.',
  ],
  [
    'ZF · SF',
    'Zero and sign. For an arithmetic result, ZF indicates zero and SF reflects its highest bit.',
  ],
  ['CF · OF', 'Carry or borrow for unsigned arithmetic and overflow for signed arithmetic.'],
  ['PF · AF', 'Even parity in the low byte and carry or borrow across the low nibble.'],
  ['DF', 'Direction of index updates in string instructions.'],
] as const
