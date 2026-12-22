import corpus from '../engines/re/mentor.txt?raw'
import { train, type MentorRequest, type MentorReply } from '../engines/re/topics'

let classify: Awaited<ReturnType<typeof train>> | undefined
const send = (reply: MentorReply) => postMessage(reply)
self.onmessage = async ({ data }: MessageEvent<MentorRequest>) => {
  try {
    if (data.type === 'load' && !classify) {
      send({ type: 'checking' })
      classify = await train(corpus, data.digest)
      send({ type: 'ready' })
    } else if (data.type === 'ask' && classify) {
      send({ type: 'match', topic: classify(data.question) })
    } else send({ type: 'failed' })
  } catch {
    send({ type: 'failed' })
  }
}
