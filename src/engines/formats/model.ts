import { checkSize } from '../../security/policy'
import { FormatBudget } from './budget'

export type CapabilityStatus = 'implemented' | 'partial' | 'experimental' | 'unsupported'
export type Coverage = 'complete' | 'partial' | 'unsupported' | 'not-inspected' | 'failed'
export type Capability = { id: string; label: string; status: CapabilityStatus; limitations: string[] }
export type ParserDescriptor = {
  id: string
  version: string
  name: string
  format: string
  capabilities: Capability[]
}
export type ByteLocation = {
  kind: 'file' | 'artifact' | 'decoded'
  artifactId: string
  offset: number
  size: number
}
export type EvidenceLocation = ByteLocation | { kind: 'derived'; evidenceIds: string[] }
export type Transformation = { method: string; inputBytes: number; outputBytes: number }
export type FormatArtifact = {
  id: string
  parentId?: string
  name: string
  format: string
  byteLength: number
  depth: number
  origin?: ByteLocation
  coordinateSpace: 'file' | 'artifact' | 'decoded'
  transformations: Transformation[]
  bytes?: Uint8Array
}
export type EvidenceKind =
  'raw' | 'structure' | 'extracted' | 'decoded' | 'derived' | 'indicator' | 'capability' | 'provenance'
export type FormatEvidence = {
  id: string
  artifactId: string
  parserId: string
  parserVersion: string
  kind: EvidenceKind
  label: string
  original: string
  normalized: string
  location: EvidenceLocation
  objectId?: string
  confidence: 'High' | 'Moderate' | 'Low' | 'Unrated'
  limitations: string[]
  findingIds: string[]
}
export type FormatRelationship = {
  id: string
  from: string
  to?: string
  type: 'contains' | 'references' | 'derived-from' | 'declares'
  unresolved?: string
}
export type FormatWarning = {
  code: 'invalid' | 'unsupported' | 'limit' | 'ambiguous'
  message: string
  location?: ByteLocation
}
export type FormatAnalysis = {
  pdf?: import('./pdf/model').PdfDetails
  pdfFindings?: import('./pdf/findings').PdfFinding[]
  indicators?: import('./indicators').FormatIndicator[]
  parser: ParserDescriptor
  rootId: string
  sha256: string
  coverage: Coverage
  artifacts: FormatArtifact[]
  evidence: FormatEvidence[]
  relationships: FormatRelationship[]
  warnings: FormatWarning[]
  resources: ReturnType<FormatBudget['snapshot']>
}

/** Coordinates belong to their owning byte buffer; decoded positions never become file offsets. */
export class FormatModel {
  readonly artifacts: FormatArtifact[]
  readonly evidence: FormatEvidence[] = []
  readonly relationships: FormatRelationship[] = []
  readonly warnings: FormatWarning[] = []
  private sequence = 0
  private artifactIndex = new Map<string, FormatArtifact>()
  private evidenceIds = new Set<string>()
  constructor(
    readonly parser: ParserDescriptor,
    readonly sha256: string,
    byteLength: number,
    readonly budget = new FormatBudget(),
  ) {
    if (!/^[a-f0-9]{64}$/.test(sha256)) throw new RangeError('Invalid root identity')
    checkSize(byteLength)
    budget.charge('artifacts')
    this.artifacts = [
      {
        id: sha256 + '/root',
        name: 'Original file',
        format: parser.format,
        byteLength,
        depth: 0,
        transformations: [],
        coordinateSpace: 'file',
      },
    ]
    this.artifactIndex.set(this.root.id, this.root)
  }
  get root() {
    return this.artifacts[0]
  }
  private id(kind: string) {
    return (
      this.sha256 +
      '/' +
      this.parser.id +
      '/' +
      this.parser.version +
      '/' +
      kind +
      '-' +
      ++this.sequence
    )
  }
  location(source: ByteLocation): ByteLocation {
    const owner = this.artifactIndex.get(source.artifactId)
    if (
      !owner ||
      ![source.offset, source.size].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      source.offset > owner.byteLength ||
      source.size > owner.byteLength - source.offset
    )
      throw new RangeError('Invalid evidence range')
    if (!['file', 'artifact', 'decoded'].includes(source.kind) || source.kind !== owner.coordinateSpace)
      throw new RangeError('Incorrect coordinate space')
    // coordinateSpace follows the validated parent chain; a selected child may have no local filter.
    return { ...source }
  }
  source(artifact: FormatArtifact, offset: number, size: number): ByteLocation {
    const owner = this.artifactIndex.get(artifact.id)
    if (!owner) throw new RangeError('Unknown artifact')
    return this.location({ kind: owner.coordinateSpace, artifactId: owner.id, offset, size })
  }

  child(
    parentId: string,
    name: string,
    format: string,
    bytes: Uint8Array,
    origin: ByteLocation,
    transformations: Transformation[] = [],
  ) {
    const parent = this.artifactIndex.get(parentId)
    if (!parent || origin.artifactId !== parentId || !(bytes instanceof Uint8Array))
      throw new RangeError('Invalid artifact parent')
    const location = this.location(origin)
    const depth = parent.depth + 1
    this.budget.depth(depth)
    this.budget.stream(origin.size, bytes.length)
    if (
      transformations.some(
        (t) =>
          !t.method ||
          t.method.length > 80 ||
          ![t.inputBytes, t.outputBytes].every((n) => Number.isSafeInteger(n) && n >= 0),
      )
    )
      throw new RangeError('Invalid transformation')
    let length = origin.size
    for (const step of transformations) {
      if (step.inputBytes !== length) throw new RangeError('Transformation input does not match source')
      length = step.outputBytes
    }
    if (length !== bytes.length) throw new RangeError('Transformation output does not match artifact')
    this.budget.charge('artifacts')
    this.budget.charge('extractedBytes', bytes.length)
    const child: FormatArtifact = {
      id: this.id('artifact'),
      parentId,
      name: name.slice(0, 256),
      format: format.slice(0, 80),
      byteLength: bytes.length,
      depth,
      origin: location,
      transformations: transformations.map((t) => ({ ...t })),
      coordinateSpace:
        parent.coordinateSpace === 'decoded' || transformations.length ? 'decoded' : 'artifact',
      bytes,
    }
    this.artifacts.push(child)
    this.artifactIndex.set(child.id, child)
    this.link(parentId, child.id, 'contains')
    return child
  }
  record(input: Omit<FormatEvidence, 'id' | 'parserId' | 'parserVersion' | 'findingIds'>) {
    if (!this.artifactIndex.has(input.artifactId)) throw new RangeError('Invalid evidence owner')
    let location: EvidenceLocation
    if (input.location.kind === 'derived') {
      const ids = [...new Set(input.location.evidenceIds)]
      if (!ids.length || ids.length > 32 || ids.some((id) => !this.evidenceIds.has(id)))
        throw new RangeError('Invalid derived evidence')
      location = { kind: 'derived', evidenceIds: ids }
    } else {
      if (input.location.artifactId !== input.artifactId)
        throw new RangeError('Evidence owner differs from location')
      location = this.location(input.location)
    }
    if (
      input.label.length > 256 ||
      input.original.length > 4096 ||
      input.normalized.length > 4096 ||
      input.limitations.length > 16 ||
      input.limitations.some((s) => s.length > 512)
    )
      throw new RangeError('Evidence text exceeds bounds')
    this.budget.charge('evidence')
    this.budget.charge(
      'textCharacters',
      input.label.length + input.original.length + input.normalized.length,
    )
    const record: FormatEvidence = {
      ...input,
      id: this.id('evidence'),
      parserId: this.parser.id,
      parserVersion: this.parser.version,
      location,
      limitations: [...input.limitations],
      findingIds: [],
    }
    this.evidence.push(record)
    this.evidenceIds.add(record.id)
    return record
  }
  link(from: string, to: string | undefined, type: FormatRelationship['type'], unresolved?: string) {
    const known = (id: string) => this.artifactIndex.has(id) || this.evidenceIds.has(id)
    if (!known(from) || (to ? !known(to) : !unresolved)) throw new RangeError('Invalid relationship')
    this.budget.charge('references')
    this.relationships.push({
      id: this.id('relationship'),
      from,
      to,
      type,
      unresolved: unresolved?.slice(0, 256),
    })
  }
  warn(code: FormatWarning['code'], message: string, location?: ByteLocation) {
    if (this.warnings.length >= 64) return
    this.warnings.push({
      code,
      message: message.slice(0, 512),
      location: location && this.location(location),
    })
  }
  result(coverage: Coverage): FormatAnalysis {
    return {
      parser: this.parser,
      rootId: this.root.id,
      sha256: this.sha256,
      coverage,
      artifacts: this.artifacts,
      evidence: this.evidence,
      relationships: this.relationships,
      warnings: this.warnings,
      resources: this.budget.snapshot(),
    }
  }
}
