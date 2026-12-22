import { it, expect, vi } from 'vitest'
import {
  TeachingCpu,
  initial,
  validTick,
  stepLimit,
  workLimitMs,
  validSnapshot,
} from '../../src/engines/teaching'
import { TeachingSession } from '../../src/workers/teaching'

it('wraps a byte, preserves flags, saves a copy and stops at HALT', () => {
  const cpu = new TeachingCpu()
  const tick = (step: number) => cpu.advance({ exercise: 0, step })
  const a = tick(1)!
  a.A = 1
  const b = tick(2)!
  expect(b.stack).toEqual([250])
  expect(tick(3)).toMatchObject({ A: 0, Z: true, C: true, N: false, IP: 3, SP: 1 })
  expect(tick(4)).toMatchObject({ B: 250, SP: 0, Z: true, C: true })
  expect(b.stack).toEqual([250])
  expect(tick(5)?.memory[2]).toBe(250)
  expect(tick(6)?.halted).toBe(true)
  expect(tick(7)).toBeNull()
})
it('counts down through both branch outcomes and transfers data', () => {
  const cpu = new TeachingCpu()
  const states = Array.from({ length: 13 }, (_, i) => cpu.advance({ step: i + 1, exercise: 1 })!)
  expect(states.map((s) => s.IP)).toEqual([1, 2, 3, 1, 2, 3, 1, 2, 3, 4, 5, 6, 6])
  expect(states[12]).toMatchObject({ A: 6, B: 6, halted: true, Z: true })
  expect(states[12].memory[4]).toBe(6)
})
it('bounds transitions, memory, stack and cumulative worker time', () => {
  const cpu = new TeachingCpu()
  for (let step = 1; step <= stepLimit; step++) {
    const state = cpu.advance({ step, exercise: 2 })!
    expect(state.memory).toHaveLength(16)
    expect(state.stack.length).toBeLessThanOrEqual(8)
    expect(state.halted).toBe(false)
  }
  expect(cpu.advance({ step: 65, exercise: 2 })).toBeNull()
  let t = 0
  const slow = new TeachingCpu(() => (t += workLimitMs / 2))
  expect(slow.advance({ step: 1, exercise: 1 })).not.toBeNull()
  expect(slow.advance({ step: 2, exercise: 1 })).toBeNull()
})
it('rejects program data, unknown lessons, replay and forged snapshots', () => {
  const cpu = new TeachingCpu()
  const request = { step: 1, exercise: 0 }
  for (const v of [
    null,
    [],
    true,
    {},
    new Uint8Array([0]),
    { ...request, bytes: [1] },
    { ...request, exercise: 0.1 },
    { ...request, exercise: 3 },
    { ...request, step: Infinity },
    { ...request, step: 0 },
  ]) {
    expect(validTick(v)).toBe(false)
    expect(cpu.advance(v)).toBeNull()
  }
  expect(cpu.advance(request)).toBeTruthy()
  expect(cpu.advance(request)).toBeNull()
  expect(cpu.advance({ exercise: 1, step: 2 })).toBeNull()
  for (const fields of [{ IP: -1 }, { A: 256 }, { memory: [] }, { SP: 1 }, { C: 4 }, { steps: 2 }]) {
    expect(
      validSnapshot({ ...initial(), steps: 1, ...fields } as ReturnType<typeof initial>, request),
    ).toBe(false)
  }
})
it('enforces a deadline and drops late replies after disposal', () => {
  vi.useFakeTimers()
  try {
    const w = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() }
    const result = vi.fn()
    const session = new TeachingSession(1, result, () => w as unknown as Worker)
    session.start(false, [])
    session.start(false, [])
    expect(w.postMessage).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(3000)
    expect(w.terminate).toHaveBeenCalledOnce()
    expect(result).toHaveBeenCalledWith('Time limit', undefined)
    w.onmessage({ data: { ...initial(), steps: 1 } })
    expect(result).toHaveBeenCalledOnce()
  } finally {
    vi.useRealTimers()
  }
})
it('breaks before the first instruction and refuses overlapping work while pausing', () => {
  const w = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() }
  const result = vi.fn()
  const session = new TeachingSession(0, result, () => w as unknown as Worker)
  session.start(true, [0])
  expect(result).toHaveBeenLastCalledWith('Breakpoint')
  expect(w.postMessage).not.toHaveBeenCalled()
  session.start(true, [])
  session.pause()
  const data = new TeachingCpu().advance({ step: 1, exercise: 0 })
  w.onmessage({ data })
  expect(result).toHaveBeenLastCalledWith('Paused', data)
  session.dispose()
})
