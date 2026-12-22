import {
  initial,
  stepLimit,
  validSnapshot,
  validTick,
  type Reply,
  type Tick,
} from '../engines/teaching'
export type CpuStatus =
  | 'Ready'
  | 'Running'
  | 'Paused'
  | 'Breakpoint'
  | 'Halted'
  | 'Instruction limit'
  | 'Time limit'
  | 'Unavailable'
export const ended = (s: CpuStatus) =>
  ['Halted', 'Instruction limit', 'Time limit', 'Unavailable'].includes(s)

export class TeachingSession {
  private worker?: Worker
  private watchdog?: ReturnType<typeof setTimeout>
  private delay?: ReturnType<typeof setTimeout>
  private deadline?: ReturnType<typeof setTimeout>
  private last = initial()
  private pending = false
  private running = false
  private closed = false
  constructor(
    private id: number,
    private report: (status: CpuStatus, frame?: NonNullable<Reply>) => void,
    private create = () =>
      new Worker(new URL('./teaching.worker.ts', import.meta.url), { type: 'module' }),
  ) {}
  dispose() {
    this.closed = true
    this.worker?.terminate()
    this.worker = undefined
    clearTimeout(this.watchdog)
    clearTimeout(this.delay)
    clearTimeout(this.deadline)
  }
  private finish(status: CpuStatus, frame?: NonNullable<Reply>) {
    this.dispose()
    this.report(status, frame)
  }
  pause() {
    if (this.closed || !this.running) return
    this.running = false
    clearTimeout(this.delay)
    clearTimeout(this.deadline)
    if (!this.pending) this.report('Paused')
  }
  start(run: boolean, breakpoints: readonly number[]) {
    if (this.closed || this.pending || this.running) return
    this.running = run
    if (run) {
      if (breakpoints.includes(this.last.IP)) {
        this.running = false
        this.report('Breakpoint')
        return
      }
      this.deadline = setTimeout(() => this.finish('Time limit'), 25000)
      this.report('Running')
    }
    this.tick(breakpoints)
  }
  private tick(breakpoints: readonly number[]) {
    if (this.closed || this.pending) return
    const request: Tick = { exercise: this.id, step: this.last.steps + 1 }
    if (!validTick(request)) return this.finish('Unavailable')
    this.pending = true
    try {
      const worker = (this.worker ??= this.create())
      const failed = () => {
        if (!this.closed) this.finish('Unavailable')
      }
      worker.onerror = worker.onmessageerror = failed
      this.watchdog = setTimeout(() => this.finish('Time limit'), 3000)
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (this.closed || !this.pending) return
        clearTimeout(this.watchdog)
        this.pending = false
        if (!data || !validSnapshot(data, request)) return failed()
        this.last = data
        if (data.halted) return this.finish('Halted', data)
        if (data.steps === stepLimit) return this.finish('Instruction limit', data)
        if (this.running && breakpoints.includes(data.IP)) {
          this.running = false
          clearTimeout(this.deadline)
          return this.report('Breakpoint', data)
        }
        if (!this.running) return this.report('Paused', data)
        this.report('Running', data)
        this.delay = setTimeout(() => this.tick(breakpoints), 250)
      }
      worker.postMessage(request)
    } catch {
      this.finish('Unavailable')
    }
  }
}
