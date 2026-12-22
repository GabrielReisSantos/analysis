export const topics = [
  'Instruction',
  'Registers and flags',
  'Function',
  'Control flow',
  'Cross-references',
  'Pseudocode',
  'API purposes',
  'Observation review',
] as const
export type Topic = (typeof topics)[number]
export const modelDigest = 'ffcb3e1b19cc0b8bb28f79995110070c6f4b5e99f2cb4200d9377155a452f826'
export type MentorRequest = { type: 'load'; digest: string } | { type: 'ask'; question: string }
export type MentorReply =
  { type: 'checking' | 'ready' | 'failed' } | { type: 'match'; topic: Topic | null }

const stop = new Set(
  'a an or and the how what where which does are is do in of this to at my can me explain show i for here'.split(
    ' ',
  ),
)
function tokens(text: string) {
  return new Set((text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((t) => !stop.has(t)))
}

// Instance-based learning. Only the reviewed label can leave the classifier.
export async function train(corpus: string, digest: string) {
  if (typeof corpus !== 'string' || corpus.length !== 2222 || digest !== modelDigest) throw Error()
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(corpus))
  if (Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('') !== digest)
    throw Error()
  const counts = new Map<string, number>()
  const samples = corpus
    .trim()
    .split('\n')
    .map((line) => {
      const [key, question] = line.split('|')
      const topic = topics.find((t) => t === key)
      if (!topic || !question) throw Error()
      const words = tokens(question)
      for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1)
      return { topic, words }
    })
  // Binary term frequencies with smoothed inverse document frequency.
  const vector = (words: Set<string>) => {
    const v = new Map<string, number>()
    let norm = 0
    for (const word of words) {
      const weight = 1 + Math.log((1 + samples.length) / (1 + (counts.get(word) ?? 0)))
      v.set(word, weight)
      norm += weight * weight
    }
    for (const [key, value] of v) v.set(key, value / Math.sqrt(norm))
    return v
  }
  const cases = samples.map((s) => ({ topic: s.topic, v: vector(s.words) }))
  return (question: string): Topic | null => {
    if (typeof question !== 'string' || question.length > 256) return null
    const input = vector(tokens(question))
    const nearest = cases
      .map(({ topic, v }) => {
        let similarity = 0
        for (const [key, weight] of v) similarity += weight * (input.get(key) ?? 0)
        return { topic, similarity }
      })
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 3)
    const votes = new Map<Topic, number>()
    for (const { topic, similarity } of nearest)
      votes.set(topic, (votes.get(topic) ?? 0) + similarity ** 2)
    const [best, other] = [...votes].sort((a, b) => b[1] - a[1])
    return nearest[0].similarity >= 0.25 && best[1] > (other?.[1] ?? 0) * 1.1 ? best[0] : null
  }
}
