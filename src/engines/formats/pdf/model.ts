import type { ByteLocation, Coverage } from '../model'
import type { PdfValue } from './syntax'
import type { PdfFilter } from './filters'
import type { Span } from '../../binary'

export type PdfStream = {
  source?: ByteLocation
  filters: PdfFilter[]
  artifactId?: string
  coverage: Coverage
  error?: string
}
export type PdfObject = {
  number: number
  generation: number
  evidenceId: string
  source: ByteLocation
  value: PdfValue
  active: boolean
  objectStream?: { container: number; index: number }
  stream?: PdfStream
}
export type PdfAction = {
  object: string
  kind: string
  automatic: boolean
  evidenceId: string
  target?: string
  text?: string
  artifactId?: string
  javascript?: 'comment-only' | 'empty' | 'non-comment-text' | 'unavailable' | 'incomplete'
}
export type PdfAttachment = {
  name: string
  description: string
  object: string
  streamObject: string
  artifactId?: string
  role: 'embedded' | 'provenance'
  coverage: Coverage
}
export type PdfDetails = {
  decodedLiterals: import('./literals').PdfDecodedLiteral[]
  artifactNameRanges: { artifactId: string; ranges: Span[] }[]
  version: string
  catalog?: string
  pages?: number
  declaredPages?: number
  encryptionSource?: ByteLocation
  encryption: 'present' | 'not-detected' | 'unknown'
  metadata: { label: string; value: string; source: ByteLocation }[]
  objects: PdfObject[]
  actions: PdfAction[]
  attachments: PdfAttachment[]
  encodedRanges: ByteLocation[]
  nameRanges: Span[]
  provenanceRanges: Span[]
  revisions: number
  xref: { tables: number; streams: number; entries: number; valid: boolean }
}
