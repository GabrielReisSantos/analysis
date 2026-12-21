import { it, expect, vi } from 'vitest'
import { Controller } from '../../src/workers/controller'
import { limits } from '../../src/security/policy'

function fake() {
  const worker = {
    postMessage: vi.fn(),
    terminate: vi.fn(),
    onmessage: vi.fn<(e: MessageEvent) => void>(),
  }
  const c = new Controller(() => worker as unknown as Worker)
  return {
    c,
    worker,
    send: () =>
      worker.onmessage(
        new MessageEvent('message', {
          data: { id: worker.postMessage.mock.calls.at(-1)![0].id, kind: 'match' },
        }),
      ),
  }
}
it('terminates on cancel, failure and completion, ignoring late replies', () => {
  const { c, worker, send } = fake(),
    receive = vi.fn()
  c.start(new File([], 'a'), { kind: 'analyze' }, receive)
  const late = worker.onmessage
  c.cancel()
  send()
  expect(receive).not.toHaveBeenCalled()
  expect(worker.terminate).toHaveBeenCalledOnce()
  c.start(new File([], 'b'), { kind: 'analyze' }, receive)
  late(new MessageEvent('message', { data: { id: 1, kind: 'match' } }))
  expect(receive).not.toHaveBeenCalled()
  send()
  expect(receive).toHaveBeenCalledOnce()
  expect(worker.terminate).toHaveBeenCalledTimes(2)
})
it('times out a silent worker and returns only a fixed error', () => {
  vi.useFakeTimers()
  try {
    const { c, worker } = fake(),
      receive = vi.fn()
    c.start(new File([], 'private-marker'), { kind: 'analyze' }, receive)
    vi.advanceTimersByTime(limits.timeout)
    expect(worker.terminate).toHaveBeenCalledOnce()
    expect(receive.mock.calls[0][0].message).toMatch(/timed out/)
    expect(JSON.stringify(receive.mock.calls)).not.toContain('private-marker')
  } finally {
    vi.useRealTimers()
  }
})
it('isolates malformed worker events from sensitive error content', () => {
  const { c, worker } = fake(),
    receive = vi.fn()
  c.start(new File([], 'test'), { kind: 'analyze' }, receive)
  const handler = (worker as unknown as Worker).onmessageerror!
  handler.call(
    worker as unknown as Worker,
    new MessageEvent('messageerror', { data: 'private-marker' }),
  )
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(receive.mock.calls[0][0].kind).toBe('error')
  expect(JSON.stringify(receive.mock.calls)).not.toContain('private-marker')
})
