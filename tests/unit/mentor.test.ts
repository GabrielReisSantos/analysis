import { it, expect, vi } from 'vitest'
import corpus from '../../src/engines/re/mentor.txt?raw'
import { train, modelDigest, topics } from '../../src/engines/re/topics'
import { lesson, review, type Context } from '../../src/engines/re/mentor'
import { MentorSession } from '../../src/workers/mentor'

it('classifies unseen questions across all topics and abstains on unknown input', async () => {
  const predict = await train(corpus, modelDigest)
  expect(
    [
      'explain this instruction',
      'which flags change',
      'function size',
      'branch paths',
      'incoming references',
      'explain the loop',
      'ReadFile',
      'review a finding',
    ].map(predict),
  ).toEqual(topics)
  expect(predict('<script>unknown</script>')).toBeNull()
  expect(predict('flags'.repeat(52))).toBeNull()
})
it('rejects any changed model, digest or unexpected size', async () => {
  await expect(train(corpus.replace('copy', 'xxxx'), modelDigest)).rejects.toThrow()
  await expect(train(corpus, 'abc')).rejects.toThrow()
  await expect(train(corpus.repeat(100), modelDigest)).rejects.toThrow()
})
it('bounds feedback and keeps hostile labels out of the lesson', () => {
  const active = { va: 0n, size: 1, offset: 0, mnemonic: 'nop', operands: '' }
  const context: Context = {
    bytes: new Uint8Array([144]),
    active,
    rows: [active],
    links: [],
    limited: false,
    records: ['kernel32.dll · ReadFile', '<img> · WriteFile'].map((name) => ({
      name,
      kind: 'Import',
      source: active,
      provenance: 'fixture',
    })),
  }
  expect(lesson('API purposes', context)[0]).toMatch(/ · ReadFile$/)
  for (const t of topics) expect(lesson(t, context).join(' ')).not.toContain('<img>')
  expect(review('ran '.repeat(130), active)).toEqual([])
  expect(review('This ran and calls a malicious API', active)).toHaveLength(5)
})
it('drops cancelled replies and refuses arbitrary worker output', () => {
  const make = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() })
  const a = make(),
    b = make()
  const queue = [a, b]
  const session = new MentorSession(() => queue.shift() as unknown as Worker)
  const show = vi.fn()
  session.load(show)
  session.remove()
  session.load(show)
  a.onmessage({ data: { type: 'ready' } })
  expect(show).not.toHaveBeenCalled()
  expect(a.terminate).toHaveBeenCalled()
  b.onmessage({ data: { type: 'ready' } })
  expect(session.ask('x'.repeat(257), show)).toBe(false)
  expect(session.ask('flags', show)).toBe(true)
  expect(session.ask('flags', show)).toBe(false)
  b.onmessage({ data: { type: 'match', topic: '<img>' } })
  expect(show).toHaveBeenLastCalledWith({ type: 'failed' })
  expect(b.terminate).toHaveBeenCalled()
})
it('terminates stalled model transfers', () => {
  vi.useFakeTimers()
  try {
    const w = { postMessage: vi.fn(), terminate: vi.fn() }
    const session = new MentorSession(() => w as unknown as Worker)
    const show = vi.fn()
    session.load(show)
    vi.advanceTimersByTime(10000)
    expect(show).toHaveBeenCalledWith({ type: 'failed' })
    expect(w.terminate).toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})
