import workerUrl from './mentor.worker.ts?worker&url'
import { modelDigest, topics, type MentorRequest, type MentorReply } from '../engines/re/topics'

export const modelAsset = workerUrl

export class MentorSession {
  private worker?: Worker
  private timer?: ReturnType<typeof setTimeout>
  private pending = false
  private ready = false
  constructor(private create = () => new Worker(modelAsset, { type: 'module' })) {}
  remove() {
    clearTimeout(this.timer)
    this.worker?.terminate()
    this.worker = undefined
    this.ready = this.pending = false
  }
  private send(request: MentorRequest, receive: (r: MentorReply) => void) {
    const current = this.worker
    const fail = () => {
      if (!current || this.worker !== current) return
      this.remove()
      receive({ type: 'failed' })
    }
    if (!current) return
    this.pending = true
    this.timer = setTimeout(fail, 10000)
    current.onmessageerror = current.onerror = fail
    current.onmessage = ({ data }: MessageEvent<MentorReply>) => {
      if (this.worker !== current || !this.pending) return
      if (request.type === 'load' && data?.type === 'checking') return receive(data)
      if (
        request.type === 'load'
          ? data?.type !== 'ready'
          : data?.type !== 'match' || (data.topic !== null && !topics.includes(data.topic))
      )
        return fail()
      clearTimeout(this.timer)
      this.pending = false
      this.ready = true
      receive(data)
    }
    try {
      current.postMessage(request)
    } catch {
      fail()
    }
  }
  load(receive: (r: MentorReply) => void) {
    this.remove()
    try {
      this.worker = this.create()
    } catch {
      return receive({ type: 'failed' })
    }
    this.send({ type: 'load', digest: modelDigest }, receive)
  }
  ask(question: string, receive: (r: MentorReply) => void) {
    if (!this.ready || this.pending || !question.trim() || question.length > 256) return false
    this.send({ type: 'ask', question }, receive)
    return true
  }
}
