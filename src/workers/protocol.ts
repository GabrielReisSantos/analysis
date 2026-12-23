import type { Structure } from '../engines/structure'
import type { entropy, hashes } from '../engines/metrics'
import type { identify } from '../engines/identification'
import type { extract } from '../engines/strings'
export type Extraction = ReturnType<typeof extract>
export type Distribution = ReturnType<typeof entropy>
export type Analysis = {
  formatAnalysis?: import('../engines/formats/model').FormatAnalysis
  structure: Structure
  bytes: Uint8Array<ArrayBuffer>
  identity: ReturnType<typeof identify>
  digests: Awaited<ReturnType<typeof hashes>>
  distribution: Distribution
  strings: Extraction
  minimum: number
  date: string
}
export type Job =
  | { kind: 'analyze'; baseline?: { file: File; sha256: string } }
  | { kind: 'extract'; minimum: number }
  | { kind: 'entropy'; block: number }
  | { kind: 'search'; needle: Uint8Array; from: number; back: boolean }
export type Request = { id: number; file: File; job: Job; expected?: string }
export type Result =
  | { kind: 'analysis'; data: Analysis; delta?: import('../engines/compare').Delta }
  | { kind: 'distribution'; data: Distribution }
  | { kind: 'strings'; data: Extraction; minimum: number }
  | { kind: 'match'; offset: number; size: number }
export type Reply = { id: number } & (
  Result | { kind: 'progress'; progress: number; label: string } | { kind: 'error'; message: string }
)
