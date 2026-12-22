// Tiny teaching ISA. The only possible programs are these immutable lesson records.
// No decoding, executable buffers, system calls or external address space.
type Register = 'A' | 'B'
type Op =
  | ['SET' | 'ADD' | 'STORE' | 'LOAD', Register, number]
  | ['PUSH' | 'POP' | 'DEC', Register]
  | ['JNZ', number]
  | ['HALT']
interface Exercise {
  title: string
  guide: string
  result: string
  code: readonly (readonly [Op, string])[]
}
export const exercises: readonly Exercise[] = [
  {
    title: 'Carry and stack',
    guide:
      'Predict what happens when 250 + 6 must fit in one byte. Break at 3 and compare A with its saved copy.',
    result: 'A wrapped to zero with carry. B restored the saved 250 and memory cell 2 retained it.',
    code: [
      [['SET', 'A', 250], 'Place 250 in register A.'],
      [['PUSH', 'A'], 'Save a copy of A on the stack. SP counts occupied cells.'],
      [['ADD', 'A', 6], 'Add 6 to A. Keep the low eight bits and set carry if the sum exceeds 255.'],
      [['POP', 'B'], 'Move the last saved value into B. Flags stay unchanged.'],
      [['STORE', 'B', 2], 'Copy B into data cell 2.'],
      [['HALT'], 'Stop and compare the saved value with A.'],
    ],
  },
  {
    title: 'Count down',
    guide: 'Break at 2. Watch B count down and predict when the jump will stop repeating.',
    result: 'B reached zero, so the final jump fell through. Cell 4 and B both hold 6.',
    code: [
      [['SET', 'B', 3], 'Begin with three repetitions.'],
      [['ADD', 'A', 2], 'Accumulate another pair in A.'],
      [['DEC', 'B'], 'Subtract one from B. The zero flag tracks the result.'],
      [['JNZ', 1], 'Jump to instruction 1 if zero is clear. Otherwise continue to 4.'],
      [['STORE', 'A', 4], 'Save the accumulated sum in data cell 4.'],
      [['LOAD', 'B', 4], 'Read cell 4 into B.'],
      [['HALT'], 'Check the sum against three pairs.'],
    ],
  },
  {
    title: 'Instruction budget',
    guide:
      'Run a loop that would take more than 64 steps. Try Pause, then inspect the last transition.',
    result: 'The instruction budget stopped the loop before B reached zero.',
    code: [
      [['SET', 'B', 100], 'Start a longer count.'],
      [['DEC', 'B'], 'Subtract one from B.'],
      [['JNZ', 1], 'Repeat while the zero flag is clear. The step limit still applies.'],
      [['HALT'], 'This instruction is beyond the budget for this exercise.'],
    ],
  },
]
export const stepLimit = 64,
  stackLimit = 8,
  memorySize = 16,
  workLimitMs = 100
export type Snapshot = {
  A: number
  B: number
  IP: number
  SP: number
  Z: boolean
  C: boolean
  N: boolean
  stack: number[]
  memory: number[]
  steps: number
  halted: boolean
}
export function initial(): Snapshot {
  return {
    A: 0,
    B: 0,
    IP: 0,
    SP: 0,
    Z: false,
    C: false,
    N: false,
    stack: [],
    memory: Array<number>(memorySize).fill(0),
    steps: 0,
    halted: false,
  }
}
export type Tick = { exercise: number; step: number }
export type Reply = Snapshot | null
export function validTick(value: unknown): value is Tick {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 2)
    return false
  const { exercise, step } = value as Tick
  return (
    Number.isInteger(exercise) &&
    exercise >= 0 &&
    exercise < exercises.length &&
    Number.isInteger(step) &&
    step >= 1 &&
    step <= stepLimit
  )
}
export function validSnapshot(s: Snapshot, request: Tick) {
  const byte = (n: number) => Number.isInteger(n) && n >= 0 && n <= 255
  return (
    s.steps === request.step &&
    byte(s.A) &&
    byte(s.B) &&
    byte(s.IP) &&
    s.IP < exercises[request.exercise].code.length &&
    [s.Z, s.C, s.N, s.halted].every((v) => typeof v === 'boolean') &&
    Array.isArray(s.stack) &&
    s.stack.length <= stackLimit &&
    s.SP === s.stack.length &&
    s.stack.every(byte) &&
    Array.isArray(s.memory) &&
    s.memory.length === memorySize &&
    s.memory.every(byte)
  )
}

export class TeachingCpu {
  private state = initial()
  private id?: number
  private elapsed = 0
  constructor(private now = () => performance.now()) {}
  advance(request: unknown): Reply {
    if (
      !validTick(request) ||
      this.state.halted ||
      request.step !== this.state.steps + 1 ||
      this.elapsed >= workLimitMs
    )
      return null
    const start = this.now()
    this.id ??= request.exercise
    if (request.exercise !== this.id) return null
    const s = this.state
    const instruction = exercises[this.id].code[s.IP]
    if (!instruction) return null
    const [op, x, y] = instruction[0]
    s.steps++
    s.IP++
    switch (op) {
      case 'SET':
        s[x] = y
        break
      case 'ADD':
      case 'DEC': {
        const sum = op === 'ADD' ? s[x] + y : s[x] - 1
        s[x] = sum & 255
        s.Z = s[x] === 0
        s.C = sum > 255 || sum < 0
        s.N = s[x] >= 128
        break
      }
      case 'PUSH':
        if (s.SP >= stackLimit) return null
        s.stack.push(s[x])
        s.SP++
        break
      case 'POP':
        if (!s.SP) return null
        s[x] = s.stack.pop()!
        s.SP--
        break
      case 'STORE':
        if (y < 0 || y >= memorySize) return null
        s.memory[y] = s[x]
        break
      case 'LOAD':
        if (y < 0 || y >= memorySize) return null
        s[x] = s.memory[y]
        break
      case 'JNZ':
        if (!s.Z) s.IP = x
        break
      case 'HALT':
        s.halted = true
        s.IP--
        break
    }
    this.elapsed += this.now() - start
    if (!Number.isFinite(this.elapsed) || this.elapsed >= workLimitMs || !validSnapshot(s, request))
      return null
    return { ...s, stack: [...s.stack], memory: [...s.memory] }
  }
}
