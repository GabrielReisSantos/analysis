import type { Job, Reply, Request } from './protocol'
import { limits, checkSize } from '../security/policy'

export class Controller {
  private generation = 0
  private worker?: Worker
  private timer?: ReturnType<typeof setTimeout>
  constructor(
    private create = () =>
      new Worker(new URL('./analyze.worker.ts', import.meta.url), { type: 'module' }),
  ) {}
  cancel() {
    this.generation++
    this.worker?.terminate()
    this.worker = undefined
    clearTimeout(this.timer)
  }
  start(file: File, job: Job, receive: (reply: Reply) => void, expected?: string) {
    this.cancel()
    const id = this.generation
    const handle = (reply: Reply) => {
      if (id !== this.generation || reply.id !== id) return
      if (reply.kind !== 'progress') this.cancel()
      receive(reply)
    }
    const fail = () =>
      handle({ id, kind: 'error', message: 'Worker unavailable. Check your browser and retry.' })
    try {
      checkSize(file.size)
      const worker = (this.worker = this.create())
      worker.onmessage = (e: MessageEvent<Reply>) => handle(e.data)
      worker.onerror = fail
      worker.onmessageerror = fail
      this.timer = setTimeout(
        () => handle({ id, kind: 'error', message: 'Analysis timed out. Try a smaller file.' }),
        limits.timeout,
      )
      worker.postMessage({ id, job, file, expected } satisfies Request)
    } catch {
      fail()
    }
  }
}
