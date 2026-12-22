import { TeachingCpu, type Tick, type Reply } from '../engines/teaching'
const cpu = new TeachingCpu()
self.onmessage = ({ data }: MessageEvent<Tick>) => {
  const reply: Reply = cpu.advance(data)
  postMessage(reply)
}
