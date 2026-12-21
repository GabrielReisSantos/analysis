// Design contract only. This module has no runtime entry point or collector.
export type BehaviourSource =
  | 'Sysmon'
  | 'Process Monitor'
  | 'EDR'
  | 'Sandbox JSON'
  | 'DNS log'
  | 'Firewall log'
  | 'Network metadata'
export type EventCategory =
  | 'Process creation'
  | 'Process termination'
  | 'File creation'
  | 'File modification'
  | 'Registry observation'
  | 'DNS query'
  | 'Network connection'
  | 'Security alert'
export type Provenance = Readonly<{
  source: BehaviourSource
  reportSha256: string
  recordIndex: number
  parserVersion: string
  originalTimestamp: string
  timezone?: string
}>
export type BehaviourEvent = Readonly<{
  kind: 'imported-behaviour'
  id: string
  timestampUTC: string | null
  hostRef: string
  processRef?: string
  parentProcessRef?: string
  category: EventCategory
  observed: string
  provenance: Provenance
  confidence: 'Low' | 'Moderate' | 'High' | 'Unrated'
  limitations: readonly string[]
}>
export type Correlation = Readonly<{
  eventId: string
  fileSha256: string
  evidenceId: string
  basis: 'Digest match' | 'Shared indicator' | 'Analyst association'
  limitations: readonly string[]
}>
export interface Correlator {
  candidates(
    events: readonly BehaviourEvent[],
    evidence: readonly Readonly<{ id: string; sha256: string; observed: string }>[],
    signal: AbortSignal,
  ): Iterable<Correlation>
}
