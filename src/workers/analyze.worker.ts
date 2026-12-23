import { contextualPdfStrings } from '../engines/formats/indicators'
import { analyzeFormat } from '../engines/formats/registry'
import { checkPair, differences } from '../engines/compare'
import { structure } from '../engines/structure'
import type { Reply, Request } from './protocol'
import { checkSize } from '../security/policy'
import { identify } from '../engines/identification'
import { hashes, entropy, digest } from '../engines/metrics'
import { extract } from '../engines/strings'
import { search } from '../engines/search'

const send = (reply: Reply, transfer: Transferable[] = []) => postMessage(reply, { transfer })
self.onmessage = async ({ data: { id, file, job, expected } }: MessageEvent<Request>) => {
  const progress = (progress: number, label: string) => send({ id, kind: 'progress', label, progress })
  try {
    checkSize(file.size)
    progress(5, 'Reading local file')
    const bytes = new Uint8Array(await file.arrayBuffer())
    checkSize(bytes.length)
    if (bytes.length !== file.size) throw new Error()
    if (job.kind !== 'analyze' && (!expected || (await digest(bytes)) !== expected)) {
      return send({
        id,
        kind: 'error',
        message: 'The source changed. Reopen the file to start a new analysis.',
      })
    }
    if (job.kind === 'search') {
      progress(35, 'Searching bytes')
      return send({
        id,
        kind: 'match',
        offset: search(bytes, job.needle, job.from, job.back),
        size: job.needle.length,
      })
    }
    if (job.kind === 'entropy') {
      progress(35, 'Measuring blocks')
      const data = entropy(bytes, job.block)
      return send({ id, kind: 'distribution', data }, [data.blocks.buffer])
    }
    if (job.kind === 'extract') {
      progress(35, 'Extracting strings')
      const identity = identify(bytes, file.name)
      let data = extract(bytes, job.minimum, identity.format === 'PDF')
      if (identity.format === 'PDF') {
        const result = await analyzeFormat({
          bytes,
          sha256: expected!,
          format: 'PDF',
          structure: structure(bytes, 'PDF'),
        })
        if (result.pdf)
          data = contextualPdfStrings(
            data,
            result.pdf.nameRanges,
            result.pdf.provenanceRanges,
            result.pdf.encodedRanges.filter((s) => s.artifactId === result.rootId),
          )
      }
      return send({ id, kind: 'strings', data, minimum: job.minimum })
    }
    progress(15, 'Identifying format')
    const identity = identify(bytes, file.name)
    progress(25, 'Calculating hashes')
    if (!globalThis.crypto?.subtle)
      return send({ id, kind: 'error', message: 'Web Crypto requires HTTPS or localhost.' })
    const digests = await hashes(bytes)
    progress(45, 'Measuring entropy')
    const distribution = entropy(bytes, 1024)
    progress(65, 'Extracting strings and indicators')
    let strings = extract(bytes, 4, identity.format === 'PDF')
    let delta
    if (job.baseline) {
      progress(85, 'Comparing original bytes')
      checkPair(job.baseline.file.size, file.size)
      const a = new Uint8Array(await job.baseline.file.arrayBuffer())
      if ((await digest(a)) !== job.baseline.sha256)
        return send({ id, kind: 'error', message: 'Baseline changed. Reopen File A.' })
      delta = differences(a, bytes)
    }
    progress(90, 'Parsing format structures')
    const parsedStructure = structure(bytes, identity.format)
    const formatAnalysis = await analyzeFormat({
      bytes,
      sha256: digests['SHA-256'],
      format: identity.format,
      structure: parsedStructure,
    })
    if (formatAnalysis.pdf)
      strings = contextualPdfStrings(
        strings,
        formatAnalysis.pdf.nameRanges,
        formatAnalysis.pdf.provenanceRanges,
        formatAnalysis.pdf.encodedRanges.filter((s) => s.artifactId === formatAnalysis.rootId),
      )
    progress(95, 'Preparing workspace')
    send(
      {
        id,
        kind: 'analysis',
        delta,
        data: {
          structure: parsedStructure,
          formatAnalysis,
          bytes,
          identity,
          digests,
          distribution,
          strings,
          minimum: 4,
          date: new Date().toISOString(),
        },
      },
      [
        ...new Set([
          bytes.buffer,
          distribution.blocks.buffer,
          ...formatAnalysis.artifacts.flatMap((a) =>
            a.bytes && a.bytes.buffer instanceof ArrayBuffer ? [a.bytes.buffer] : [],
          ),
        ]),
      ],
    )
  } catch {
    send({ id, kind: 'error', message: 'Analysis failed. Check file access and try again.' })
  }
}
