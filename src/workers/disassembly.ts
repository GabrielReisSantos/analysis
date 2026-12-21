import type { Listing, Request } from '../engines/re/decoder'

export class Disassembly {
  private active?: Worker
  private timer?: ReturnType<typeof setTimeout>
  constructor(
    private create = () =>
      new Worker(new URL('./disassemble.worker.ts', import.meta.url), { type: 'module' }),
  ) {}
  cancel() {
    this.active?.terminate()
    this.active = undefined
    clearTimeout(this.timer)
  }
  start(request: Request, receive: (result: Listing | null) => void) {
    this.cancel()
    try {
      const current = (this.active = this.create())
      const finish = (result: Listing | null) => {
        if (this.active !== current) return
        this.cancel()
        receive(result)
      }
      current.onmessage = (event: MessageEvent<Listing | null>) => finish(event.data)
      current.onmessageerror = current.onerror = () => finish(null)
      this.timer = setTimeout(() => finish(null), 10000)
      current.postMessage(request)
    } catch {
      this.cancel()
      receive(null)
    }
  }
}
