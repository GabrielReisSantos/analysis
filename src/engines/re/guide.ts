import addition from '../../data/lessons/addition.s?raw'
import procedure from '../../data/lessons/procedure.s?raw'
import conditional from '../../data/lessons/conditional.c?raw'
import count from '../../data/lessons/count.c?raw'
import linux from '../../data/lessons/linux.c?raw'
import hashes from '../../data/lessons/sha256.json' with { type: 'json' }
import type { Row } from './decoder'

type Question = {
  at: number
  prompt: string
  answers: string[]
  correct: number
  hints: [string, string]
}
type Lesson = {
  routines: [start: number, name: string][]
  source: string
  size: number
  mapping: [offset: number, mnemonic: string, line: number, target?: number][]
  quiz: Question[]
}
// Section offsets and source lines from GNU as and GCC object listings.
// Optimized C can attribute several instructions to one line, including braces.
const sum: Lesson = {
  routines: [[0, 'sum']],
  source: addition,
  size: 16,
  mapping: [
    [0, 'mov', 4],
    [5, 'add', 5],
    [8, 'cmp', 6],
    [11, 'jne', 7, 15],
    [13, 'xor', 8],
    [15, 'ret', 10],
  ],
  quiz: [
    {
      at: 0,
      prompt: 'What does MOV do here?',
      answers: ['Adds 2', 'Copies 2 into EAX', 'Clears ECX'],
      correct: 1,
      hints: ['Read the operands from right to left.', 'MOV copies the source value.'],
    },
    {
      at: 5,
      prompt: 'Which register receives the sum?',
      answers: ['EAX', 'ECX', 'EDI'],
      correct: 0,
      hints: ['Find the destination operand.', 'Intel syntax puts the destination first.'],
    },
    {
      at: 11,
      prompt: 'Which path follows the comparison with 5?',
      answers: ['Jump to RET', 'Fall through to XOR'],
      correct: 1,
      hints: ['Trace the two constants.', '2 + 3 equals 5. JNE jumps on inequality.'],
    },
    {
      at: 15,
      prompt: 'What value is in EAX at return?',
      answers: ['0', '3', '5'],
      correct: 2,
      hints: ['Trace only writes to EAX.', 'XOR clears ECX and leaves EAX unchanged.'],
    },
  ],
}
const lessons = {
  pe32: sum,
  pe64: sum,
  addition: sum,
  procedure: {
    routines: [
      [0, 'start'],
      [6, 'sum'],
    ],
    source: procedure,
    size: 16,
    mapping: [
      [0, 'call', 4, 6],
      [5, 'ret', 5],
      [6, 'mov', 7],
      [11, 'add', 8],
      [14, 'ret', 9],
      [15, 'nop', 10],
    ],
    quiz: [
      {
        at: 0,
        prompt: 'Which function is called?',
        answers: ['start', 'sum'],
        correct: 1,
        hints: ['Follow the direct target.', 'Look at the label at section offset 6.'],
      },
      {
        at: 14,
        prompt: 'What does the helper return in EAX?',
        answers: ['5', '2', '3'],
        correct: 0,
        hints: ['Identify the two writes to EAX.', 'Add the immediate to the initial 2.'],
      },
    ],
  },
  linux: {
    routines: [
      [0, 'twice'],
      [4, 'score'],
    ],
    source: linux,
    size: 13,
    mapping: [
      [0, 'lea', 2],
      [3, 'ret', 3],
      [4, 'call', 5, 0],
      [9, 'add', 5],
      [12, 'ret', 6],
    ],
    quiz: [
      {
        at: 4,
        prompt: 'Which function does score call?',
        answers: ['score', 'twice'],
        correct: 1,
        hints: ['The target is below the call address.', 'Look at the first routine in .text.'],
      },
      {
        at: 9,
        prompt: 'What does score(3) return?',
        answers: ['7', '6', '4'],
        correct: 0,
        hints: ['The helper doubles the input.', 'ADD increments the doubled result.'],
      },
    ],
  },
  conditional: {
    routines: [[0, 'classify']],
    source: conditional,
    size: 17,
    mapping: [
      [0, 'cmp', 2],
      [3, 'ja', 2, 11],
      [5, 'mov', 4],
      [10, 'ret', 4],
      [11, 'mov', 3],
      [16, 'ret', 5],
    ],
    quiz: [
      {
        at: 3,
        prompt: 'For n = 8, which branch is selected?',
        answers: ['Fall through', 'Jump to 0x40100B'],
        correct: 1,
        hints: ['JA checks unsigned above.', 'Compare 8 with 7.'],
      },
      {
        at: 5,
        prompt: 'What does classify(7) return?',
        answers: ['1', '2'],
        correct: 0,
        hints: ['Consider the equality case.', 'JA skips the jump when the values are equal.'],
      },
    ],
  },
  count: {
    routines: [
      [0, 'plus_three'],
      [4, 'count'],
    ],
    source: count,
    size: 39,
    mapping: [
      [0, 'lea', 2],
      [3, 'ret', 3],
      [4, 'test', 7],
      [6, 'je', 7, 36],
      [8, 'mov', 6],
      [13, 'nop', 6],
      [16, 'add', 8],
      [18, 'sub', 7],
      [21, 'jne', 7, 16],
      [23, 'cmp', 11],
      [26, 'jbe', 11, 38],
      [28, 'mov', 12],
      [30, 'call', 12, 0],
      [35, 'ret', 12],
      [36, 'mov', 6],
      [38, 'ret', 14],
    ],
    quiz: [
      {
        at: 21,
        prompt: 'After the first decrement from 3, which path does JNE take?',
        answers: ['Repeat the addition', 'Leave the loop'],
        correct: 0,
        hints: [
          'SUB sets the zero flag from its result.',
          'The new counter is 2. JNE jumps for nonzero results.',
        ],
      },
      {
        at: 30,
        prompt: 'Which function is called when the total exceeds 5?',
        answers: ['count', 'plus_three'],
        correct: 1,
        hints: ['Read the direct target.', 'The helper begins at the start of .text.'],
      },
      {
        at: 35,
        prompt: 'What does count(3) return?',
        answers: ['3', '6', '9'],
        correct: 2,
        hints: ['Sum 3, 2 and 1.', 'The sum exceeds 5, so add the helper constant.'],
      },
    ],
  },
} satisfies Record<string, Lesson>

export function guide(digest: string, rows: Row[]) {
  const id = (Object.keys(lessons) as (keyof typeof lessons)[]).find((k) => hashes[k][0] === digest)
  if (!id) return
  const lesson: Lesson = lessons[id]
  const offset = id === 'pe32' || id === 'pe64' ? 512 : 288
  const va = id === 'pe64' ? 0x140001000n : 0x401000n
  if (
    rows.length !== lesson.mapping.length ||
    lesson.mapping.some(([at, op, , target], i) => {
      const row = rows[i]
      return (
        row.offset !== offset + at ||
        row.size !== (lesson.mapping[i + 1]?.[0] ?? lesson.size) - at ||
        row.va !== va + BigInt(at) ||
        row.mnemonic !== op ||
        row.target !== (target === undefined ? undefined : va + BigInt(target))
      )
    })
  )
    return
  return {
    ...lesson,
    id,
    offset,
    starts: lesson.routines.map(([at, name]) => ({ va: va + BigInt(at), name })),
  }
}
export type Guide = NonNullable<ReturnType<typeof guide>>
