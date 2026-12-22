import type { Row } from './decoder'
import { exerciseBytes, lessonOffset, lessonVA } from './exercise'

const reference = exerciseBytes('count')
// Section-relative offsets and exact direct destinations from objdump.
// No general lifting, guessing at register contents or execution.
const expected: readonly [number, string, number?][] = [
  [0, 'lea'],
  [3, 'ret'],
  [4, 'test'],
  [6, 'je', 36],
  [8, 'mov'],
  [13, 'nop'],
  [16, 'add'],
  [18, 'sub'],
  [21, 'jne', 16],
  [23, 'cmp'],
  [26, 'jbe', 38],
  [28, 'mov'],
  [30, 'call', 0],
  [35, 'ret'],
  [36, 'mov'],
  [38, 'ret'],
]
export interface Line {
  text: string
  note: string
  rows: Row[]
}
export function interpret(bytes: Uint8Array, rows: Row[]): Line[] | undefined {
  if (bytes.length !== reference.length || !reference.every((value, i) => value === bytes[i])) return
  if (
    rows.length !== expected.length ||
    expected.some(([at, op, target], i) => {
      const row = rows[i]
      return (
        row.offset !== lessonOffset + at ||
        row.va !== lessonVA + BigInt(at) ||
        row.mnemonic !== op ||
        row.size !== (expected[i + 1]?.[0] ?? reference.length - lessonOffset) - at ||
        row.target !== (target === undefined ? undefined : lessonVA + BigInt(target))
      )
    })
  )
    return
  // Only fixed teaching forms reach this point. Values come from their
  // encoded immediate/displacement bytes. Names are explanatory choices.
  const constant = (offset: number) => bytes[lessonOffset + offset]
  const line = (text: string, note: string, ...indices: number[]): Line => ({
    text,
    note,
    rows: indices.map((i) => rows[i]),
  })
  return [
    line(
      'plus_three(x) → x + ' + constant(2),
      'LEA computes a sum. The helper returns the low 32 bits in EAX.',
      0,
      1,
    ),
    line(
      'if n == 0: return 0',
      'TEST checks EDI. The zero branch copies the zero input into EAX and returns.',
      2,
      3,
      14,
      15,
    ),
    line(
      'total = 0',
      'MOV initializes EAX. The following NOP is consistent with alignment padding.',
      4,
      5,
    ),
    line('repeat', 'The backward branch returns to the addition when the counter is nonzero.', 6, 8),
    line('    total = total + n', 'ADD uses EAX as the accumulator and EDI as the counter.', 6),
    line('    n = n − ' + constant(20), 'SUB updates the counter and sets the flags read by JNE.', 7),
    line('until n == 0', 'JNE repeats while the subtraction result is nonzero.', 8),
    line(
      'if total > ' + constant(25) + ':',
      'CMP and unsigned JBE skip the helper for values at or below the threshold.',
      9,
      10,
    ),
    line(
      '    total = plus_three(total)',
      'MOV passes the argument in EDI. The direct CALL targets the helper at section offset zero.',
      11,
      12,
    ),
    line('return total', 'Both nonzero paths return the accumulator in EAX.', 13, 15),
  ]
}
