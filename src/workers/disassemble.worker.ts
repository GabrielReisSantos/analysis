import { disassemble, type Request } from '../engines/re/decoder'
import { intel } from '../engines/re/iced'

self.onmessage = ({ data }: MessageEvent<Request>) => {
  try {
    const backend = intel()
    try {
      postMessage(disassemble(data, backend))
    } finally {
      backend.free()
    }
  } catch {
    postMessage(null)
  }
}
