import { overlapsRanges } from '../indicators'
import type { Span } from '../../binary'
import { extract } from '../../strings'
import type { ByteLocation, FormatModel } from '../model'
import { FormatLimitError } from '../budget'
export type PdfDecodedLiteral = {
  source: ByteLocation
  artifactId: string
  method: string
  preview: string
}
/** One bounded literal-only Base64 pass. No evaluation, recursive decoding or document execution. */
export function decodePdfLiterals(
  model: FormatModel,
  rootBytes: Uint8Array,
  encodedByArtifact: ReadonlyMap<string, readonly Span[]> = new Map(),
) {
  const results: PdfDecodedLiteral[] = [],
    encoder = new TextEncoder()
  try {
    for (const owner of [...model.artifacts]) {
      const bytes = owner === model.root ? rootBytes : owner.bytes
      if (!bytes) continue
      model.budget.check()
      for (const row of extract(bytes).rows) {
        if (row.truncated) continue
        for (const m of row.value.matchAll(
          /(?<![A-Za-z0-9+/])[A-Za-z0-9+/]{24,4094}={0,2}(?![A-Za-z0-9+/=])/g,
        )) {
          model.budget.check()
          if (results.length >= 32) {
            model.warn('limit', 'Literal decoding limited to 32 artifacts')
            return results
          }
          const raw = m[0]
          if (raw.length % 4) continue
          let decoded: Uint8Array, text: string
          try {
            const binary = atob(raw)
            if (btoa(binary) !== raw) continue
            decoded = Uint8Array.from(binary, (c) => c.charCodeAt(0))
            text = new TextDecoder('utf-8', { fatal: true }).decode(decoded)
            if (
              !text.trim() ||
              [...text].some((c) => {
                const code = c.charCodeAt(0)
                return code === 127 || (code < 32 && ![9, 10, 13].includes(code))
              })
            )
              continue
          } catch {
            continue
          }
          const wide = row.encoding.startsWith('UTF-16'),
            offset =
              row.offset + (wide ? m.index * 2 : encoder.encode(row.value.slice(0, m.index)).length)
          const source = model.source(owner, offset, raw.length * (wide ? 2 : 1))
          if (overlapsRanges(encodedByArtifact.get(owner.id) ?? [], source)) continue
          const transformations = wide
            ? [
                {
                  method: row.encoding + ' literal extraction',
                  inputBytes: source.size,
                  outputBytes: raw.length,
                },
              ]
            : []
          transformations.push({
            method: 'Base64 literal decode',
            inputBytes: raw.length,
            outputBytes: decoded.length,
          })
          const child = model.child(
            owner.id,
            'Decoded Base64 literal',
            'Text',
            decoded,
            source,
            transformations,
          )
          model.record({
            artifactId: child.id,
            kind: 'decoded',
            label: 'Inert Base64 text candidate',
            original: text.slice(0, 4096),
            normalized: text.slice(0, 4096),
            location: model.source(child, 0, decoded.length),
            confidence: 'Moderate',
            limitations: [
              'Literal-only transformation. Decoded text does not establish purpose or execution.',
            ],
          })
          results.push({
            source,
            artifactId: child.id,
            method: 'Base64 literal decode',
            preview: text.slice(0, 4096),
          })
        }
      }
    }
  } catch (error) {
    if (!(error instanceof FormatLimitError)) throw error
    model.warn('limit', error.message)
  }
  return results
}
