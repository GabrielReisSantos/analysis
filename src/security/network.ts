type Edition = 'Web' | 'Offline' | 'Development'
type Build = Readonly<{
  edition: Edition
  version: string
  commit: string | null
  dirty: boolean
  source: string
  id: string
}>
declare const __BUILD__: Build
export const build = Object.freeze(__BUILD__)
export type NetworkPolicy = Readonly<{
  edition: Edition
  mode: 'LOCAL_ONLY' | 'INTELLIGENCE_OPT_IN'
  assetOrigins: readonly string[]
  external: boolean
  optional: Readonly<{ ai: false; telemetry: false; updates: false; analytics: false }>
  storage: 'Volatile'
}>
export const policy: NetworkPolicy = Object.freeze({
  edition: build.edition,
  mode: __ENRICHMENT__ ? 'INTELLIGENCE_OPT_IN' : 'LOCAL_ONLY',
  assetOrigins: Object.freeze([location.origin]),
  external: __ENRICHMENT__,
  optional: Object.freeze({ ai: false, telemetry: false, updates: false, analytics: false }),
  storage: 'Volatile',
})
let count = 0,
  last: string | null = null
const services = new Set<string>()
export function recordServiceAttempt(provider: string) {
  services.add(provider)
  count++
  last = new Date().toISOString()
}
export function resetDiagnostics() {
  services.clear()
  count = 0
  last = null
}
// Never collect resource URLs, evidence, file identifiers, user agent or local port in exports.
export function diagnostics() {
  return {
    schema: 'bas-diagnostics/1',
    version: build.version,
    edition: build.edition,
    buildId: build.id,
    mode: policy.mode,
    storage: policy.storage,
    features: policy.optional,
    externalAllowed: policy.external,
    managed: { count, destinations: [...services], last },
    secureContext: window.isSecureContext,
  }
}
