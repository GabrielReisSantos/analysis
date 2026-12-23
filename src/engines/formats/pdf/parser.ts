import { decodePdfLiterals } from './literals'
import { pdfFindings } from './findings'
import { collectFormatIndicators, mergeRanges } from '../indicators'
import type { Span } from '../../binary'
import { FormatBudget, FormatLimitError } from '../budget'
import { FormatModel, type FormatArtifact, type ParserDescriptor, type ByteLocation } from '../model'
import type { FormatInput, FormatParser } from '../registry'
import { decodePdfFilters, PdfFilterError, type PdfFilter } from './filters'
import {
  PdfLexer,
  PdfSyntaxError,
  entry,
  pdfName,
  pdfNumber,
  pdfText,
  referenceKey,
  type PdfValue,
  type PdfToken,
} from './syntax'
import type { PdfDetails, PdfObject, PdfStream } from './model'

export const pdfDescriptor: ParserDescriptor = {
  id: 'bas-pdf',
  version: '1',
  name: 'Bounded static PDF parser',
  format: 'PDF',
  capabilities: [
    {
      id: 'identification',
      label: 'Header/version identification',
      status: 'implemented',
      limitations: ['Header declaration, not complete PDF conformance validation.'],
    },
    {
      id: 'structure',
      label: 'Objects, references and document structure',
      status: 'partial',
      limitations: [
        'Bounded objects, traditional/xref streams, object streams and revision traversal. Recovery and unsupported structures remain explicit.',
      ],
    },
    {
      id: 'streams',
      label: 'Inert stream decoding',
      status: 'partial',
      limitations: [
        'Flate, ASCII85, ASCIIHex and RunLength chains; bounded 8-bit PNG predictors. Encryption, image codecs, LZW and other predictors are unsupported.',
      ],
    },
    {
      id: 'artifacts',
      label: 'Embedded artifact extraction',
      status: 'partial',
      limitations: [
        'Validated file specifications and stream bytes within shared limits; content is never opened or executed.',
      ],
    },
    {
      id: 'actions',
      label: 'Actions and JavaScript inspection',
      status: 'partial',
      limitations: [
        'Structural actions and inert source text. Comment-only inspection is not general JavaScript analysis.',
      ],
    },
    {
      id: 'authenticity',
      label: 'C2PA/signature authenticity verification',
      status: 'unsupported',
      limitations: [
        'Provenance declarations are identified only; signatures, certificates and trust are not verified.',
      ],
    },
  ],
}
type XrefEntry = { type: number; object: number; generation: number; offset: number; index: number }
const int = (v: number | undefined, max = 2147483647): v is number =>
  v !== undefined && Number.isSafeInteger(v) && v >= 0 && v <= max
const word = (t: PdfToken, value: string) => t.kind === 'word' && t.value === value
const idOf = (o: PdfObject) => o.number + ' ' + o.generation
const decodePreview = (bytes: Uint8Array) => new TextDecoder('utf-8').decode(bytes.subarray(0, 4096))

export function classifyScript(text: string): 'comment-only' | 'empty' | 'non-comment-text' {
  let i = 0,
    comment = false
  while (i < text.length) {
    if (/\s/.test(text[i]) || text.charCodeAt(i) === 0xfeff) {
      i++
      continue
    }
    if (text.startsWith('//', i)) {
      comment = true
      const e = text.slice(i + 2).search(/[\r\n\u2028\u2029]/)
      i = e < 0 ? text.length : i + 2 + e
      continue
    }
    if (text.startsWith('/*', i)) {
      const e = text.indexOf('*/', i + 2)
      if (e < 0) return 'non-comment-text'
      comment = true
      i = e + 2
      continue
    }
    return 'non-comment-text'
  }
  return comment ? 'comment-only' : 'empty'
}

/** Local, read-only parsing. Nothing in an action, name, reference or stream becomes executable. */
export async function parsePdf(input: FormatInput, budget = new FormatBudget()) {
  const model = new FormatModel(pdfDescriptor, input.sha256, input.bytes.length, budget)
  const bytes = input.bytes
  const details: PdfDetails = {
    version: 'Unknown',
    decodedLiterals: [],
    artifactNameRanges: [],
    encryption: 'unknown',
    metadata: [],
    objects: [],
    actions: [],
    attachments: [],
    nameRanges: [],
    encodedRanges: [],
    provenanceRanges: [],
    revisions: 0,
    xref: { tables: 0, streams: 0, entries: 0, valid: false },
  }
  const indexed = new Map<number, XrefEntry>(),
    cached = new Map<string, PdfObject>(),
    byArtifact = new Map<string, Uint8Array>([[model.root.id, bytes]])
  const trailers: PdfValue[] = [],
    xrefVisited = new Set<number>(),
    decoded = new Set<PdfObject>()
  const namesByArtifact = new Map<string, Span[]>()
  let recovery = false
  const warn = (
    code: 'invalid' | 'unsupported' | 'limit' | 'ambiguous',
    message: string,
    source?: ByteLocation,
  ) => model.warn(code, message, source)
  const artifact = (id: string) => model.artifacts.find((a) => a.id === id)!
  const lexer = (owner: FormatArtifact, start = 0, end = owner.byteLength) =>
    new PdfLexer(byArtifact.get(owner.id)!, budget, start, end, (span) => {
      let ranges = namesByArtifact.get(owner.id)
      if (!ranges) {
        ranges = []
        namesByArtifact.set(owner.id, ranges)
      }
      ranges.push(span)
    })
  const numeric = (token: PdfToken, max = 2147483647) =>
    token.kind === 'number' && int(token.value, max) ? token.value : undefined
  function resolveLength(value: PdfValue | undefined, seen = new Set<number>()): number | undefined {
    if (value?.kind === 'number') return int(value.value, bytes.length) ? value.value : undefined
    if (value?.kind !== 'ref' || seen.has(value.object) || seen.size >= 16) return
    seen.add(value.object)
    const ref = indexed.get(value.object)
    if (!ref || ref.type !== 1 || ref.generation !== value.generation) return
    const l = lexer(model.root, ref.offset),
      a = numeric(l.take()),
      b = numeric(l.take(), 65535)
    if (a !== value.object || b !== value.generation || !word(l.take(), 'obj')) return
    const data = l.value()
    if (!word(l.take(), 'endobj')) return
    return resolveLength(data, seen)
  }
  function filters(value: PdfValue): PdfFilter[] {
    const f = entry(value, 'Filter'),
      p = entry(value, 'DecodeParms')
    const list = f?.kind === 'array' ? f.values : f ? [f] : []
    return list.map((v, i) => {
      const name = pdfName(v)
      if (!name) throw new PdfFilterError('invalid', 'PDF filter is not a name')
      const params = p?.kind === 'array' ? p.values[i] : p
      if (params && params.kind !== 'dict' && params.kind !== 'null')
        throw new PdfFilterError('unsupported', 'Unsupported indirect filter parameters')
      const option = (key: string) => {
        const item = entry(params, key)
        if (item && !int(pdfNumber(item), 65536))
          throw new PdfFilterError('invalid', 'Invalid filter parameter')
        return pdfNumber(item)
      }
      return {
        name,
        predictor: option('Predictor'),
        columns: option('Columns'),
        colors: option('Colors'),
        bits: option('BitsPerComponent'),
      }
    })
  }
  function parseIndirect(at: number, owner = model.root, end = owner.byteLength): PdfObject {
    const cache = owner.id + '@' + at,
      old = cached.get(cache)
    if (old) return old
    budget.charge('objects')
    const l = lexer(owner, at, end),
      number = numeric(l.take()),
      generation = numeric(l.take(), 65535)
    if (number === undefined || generation === undefined || !word(l.take(), 'obj'))
      throw new PdfSyntaxError('Cross-reference does not point to its declared object', at)
    const value = l.value(),
      after = l.take()
    let stream: PdfStream | undefined,
      last = after.offset + after.size
    if (word(after, 'stream') && value.kind === 'dict') {
      const data = byArtifact.get(owner.id)!
      let start = after.offset + after.size
      if (data[start] === 13) {
        start++
        if (data[start] === 10) start++
      } else if (data[start] === 10) start++
      else throw new PdfSyntaxError('PDF stream keyword has no end-of-line', start)
      const length = resolveLength(entry(value, 'Length'))
      if (length === undefined || length > end - start) {
        stream = {
          filters: [],
          coverage: 'unsupported',
          error: 'Unresolved or unsafe stream length; no boundary was guessed.',
        }
        warn('unsupported', stream.error!, model.source(owner, value.offset, value.size))
        recovery = true
      } else {
        const source = model.source(owner, start, length)
        let finish = start + length
        if (data[finish] === 13) {
          finish++
          if (data[finish] === 10) finish++
        } else if (data[finish] === 10) finish++
        l.jump(finish)
        if (!word(l.take(), 'endstream'))
          throw new PdfSyntaxError('Declared PDF stream length does not reach endstream', finish)
        const endobj = l.take()
        if (!word(endobj, 'endobj'))
          throw new PdfSyntaxError('Missing endobj after stream', endobj.offset)
        last = endobj.offset + endobj.size
        try {
          stream = { source, filters: filters(value), coverage: 'not-inspected' }
        } catch (error) {
          stream = {
            source,
            filters: [],
            coverage: 'unsupported',
            error: error instanceof PdfFilterError ? error.message : 'Invalid filter declaration',
          }
          warn('unsupported', stream.error!, source)
        }
      }
    } else if (!word(after, 'endobj'))
      throw new PdfSyntaxError('Missing endobj after PDF value', after.offset)
    const source = model.source(owner, at, last - at)
    const record = model.record({
      artifactId: owner.id,
      kind: 'structure',
      label: 'PDF object ' + number + ' ' + generation,
      objectId: number + ' ' + generation,
      original: decodePreview(
        byArtifact.get(owner.id)!.subarray(value.offset, value.offset + Math.min(value.size, 1024)),
      ),
      normalized: pdfName(entry(value, 'Type')) ?? value.kind,
      location: source,
      confidence: 'High',
      limitations: ['Parsed bytes; object declarations do not establish execution or authenticity.'],
    })
    const object: PdfObject = {
      number,
      generation,
      value,
      source,
      evidenceId: record.id,
      active: false,
      stream,
    }
    cached.set(cache, object)
    details.objects.push(object)
    model.link(owner.id, record.id, 'declares')
    return object
  }
  async function decodeStream(object: PdfObject) {
    if (decoded.has(object) || !object.stream?.source || object.stream.coverage === 'unsupported')
      return
    decoded.add(object)
    const stream = object.stream
    if (details.encryption === 'present') {
      stream.coverage = 'unsupported'
      stream.error = 'Encrypted content is not decoded.'
      return
    }
    try {
      const source = stream.source!,
        owner = artifact(source.artifactId),
        data = byArtifact.get(owner.id)!.subarray(source.offset, source.offset + source.size)
      const result = await decodePdfFilters(data, stream.filters, budget)
      const child = model.child(
        owner.id,
        'PDF stream ' + idOf(object),
        'PDF stream',
        result.bytes,
        source,
        result.transformations,
      )
      stream.artifactId = child.id
      stream.coverage = 'complete'
      byArtifact.set(child.id, result.bytes)
    } catch (error) {
      stream.coverage =
        error instanceof PdfFilterError && error.code === 'unsupported' ? 'unsupported' : 'failed'
      stream.error =
        error instanceof PdfFilterError || error instanceof FormatLimitError
          ? error.message
          : 'Stream decoding failed'
      warn(
        error instanceof FormatLimitError
          ? 'limit'
          : stream.coverage === 'unsupported'
            ? 'unsupported'
            : 'invalid',
        stream.error,
        stream.source,
      )
    }
  }
  function putXref(ref: XrefEntry) {
    budget.charge('references')
    if (!indexed.has(ref.object)) indexed.set(ref.object, ref)
  }
  async function readXref(at: number) {
    if (xrefVisited.has(at)) {
      warn('invalid', 'Circular or duplicate cross-reference revision')
      return
    }
    if (xrefVisited.size >= 16) {
      warn('limit', 'Cross-reference revision limit reached')
      return
    }
    if (!int(at, bytes.length - 1)) {
      warn('invalid', 'Cross-reference pointer is outside the file')
      return
    }
    xrefVisited.add(at)
    details.revisions++
    const l = lexer(model.root, at),
      first = l.take()
    let trailer: PdfValue
    if (word(first, 'xref')) {
      details.xref.tables++
      for (;;) {
        const t = l.take()
        if (word(t, 'trailer')) {
          trailer = l.value()
          break
        }
        const start = numeric(t),
          count = numeric(l.take(), budget.limits.references)
        if (start === undefined || count === undefined || start + count > 2147483647)
          throw new PdfSyntaxError('Invalid cross-reference subsection', t.offset)
        for (let i = 0; i < count; i++) {
          const offset = numeric(l.take()),
            generation = numeric(l.take(), 65535),
            state = l.take()
          if (
            offset === undefined ||
            generation === undefined ||
            (!word(state, 'n') && !word(state, 'f')) ||
            (word(state, 'n') && offset >= bytes.length)
          )
            throw new PdfSyntaxError('Invalid cross-reference entry', state.offset)
          putXref({ object: start + i, generation, type: word(state, 'n') ? 1 : 0, offset, index: 0 })
        }
      }
    } else {
      const object = parseIndirect(at)
      if (pdfName(entry(object.value, 'Type')) !== 'XRef')
        throw new PdfSyntaxError('startxref does not identify a cross-reference section', at)
      details.xref.streams++
      trailer = object.value
      await decodeStream(object)
      const data = object.stream?.artifactId && byArtifact.get(object.stream.artifactId)
      if (!data) throw new PdfSyntaxError('Cross-reference stream is unavailable', at)
      const widths = entry(trailer, 'W'),
        size = pdfNumber(entry(trailer, 'Size')),
        ranges = entry(trailer, 'Index')
      if (
        widths?.kind !== 'array' ||
        widths.values.length !== 3 ||
        !int(size, budget.limits.references)
      )
        throw new PdfSyntaxError('Invalid cross-reference stream parameters', at)
      const w = widths.values.map((v) => pdfNumber(v))
      if (!w.every((n) => int(n, 8)) || !w.some(Boolean))
        throw new PdfSyntaxError('Invalid cross-reference field widths', at)
      const values = ranges?.kind === 'array' ? ranges.values.map(pdfNumber) : [0, size]
      if (values.length % 2 || !values.every((n) => int(n, 2147483647)))
        throw new PdfSyntaxError('Invalid cross-reference index', at)
      let totalEntries = 0
      for (let r = 0; r < values.length; r += 2) {
        totalEntries += values[r + 1]!
        if (totalEntries > budget.limits.references || values[r]! + values[r + 1]! > size)
          throw new PdfSyntaxError('Cross-reference index exceeds declared size or budget', at)
      }
      let cursor = 0
      const read = (length: number) => {
        if (length > data.length - cursor)
          throw new PdfSyntaxError('Truncated cross-reference stream', at)
        let n = 0n
        for (let i = 0; i < length; i++) n = n * 256n + BigInt(data[cursor++])
        if (n > BigInt(Number.MAX_SAFE_INTEGER))
          throw new PdfSyntaxError('Unsafe cross-reference integer', at)
        return Number(n)
      }
      for (let r = 0; r < values.length; r += 2)
        for (let i = 0; i < values[r + 1]!; i++) {
          budget.check()
          const type = w[0] ? read(w[0]!) : 1,
            a = read(w[1]!),
            b = read(w[2]!)
          if (![0, 1, 2].includes(type)) {
            warn('unsupported', 'Unknown cross-reference entry type')
            continue
          }
          if (type === 1 && !int(a, bytes.length - 1))
            throw new PdfSyntaxError('Unsafe object offset in cross-reference stream', at)
          if ((type !== 2 && b > 65535) || (type === 2 && b >= budget.limits.objects))
            throw new PdfSyntaxError('Unsafe cross-reference generation or compressed index', at)
          putXref({
            type,
            object: values[r]! + i,
            generation: type === 2 ? 0 : b,
            offset: a,
            index: type === 2 ? b : 0,
          })
        }
      if (cursor !== data.length) warn('ambiguous', 'Extra bytes remain in the cross-reference stream')
    }
    if (trailer.kind !== 'dict')
      throw new PdfSyntaxError('Cross-reference trailer is not a dictionary', at)
    trailers.push(trailer)
    if (entry(trailer, 'Encrypt') && entry(trailer, 'Encrypt')?.kind !== 'null') {
      details.encryption = 'present'
      const e = entry(trailer, 'Encrypt')!
      details.encryptionSource = model.source(model.root, e.offset, e.size)
    }
    const hybrid = pdfNumber(entry(trailer, 'XRefStm')),
      prev = pdfNumber(entry(trailer, 'Prev'))
    if (hybrid !== undefined) await readXref(hybrid)
    if (prev !== undefined) await readXref(prev)
  }
  function walk(value: PdfValue, fn: (v: PdfValue) => void) {
    const queue = [value]
    for (let i = 0; i < queue.length; i++) {
      budget.check()
      const v = queue[i]
      fn(v)
      if (v.kind === 'array') queue.push(...v.values)
      if (v.kind === 'dict') for (const e of v.entries) queue.push(e.value)
      if (queue.length > budget.limits.tokens) throw new FormatLimitError('tokens')
    }
  }
  try {
    const header = new TextDecoder('ascii').decode(bytes.subarray(0, 8))
    if (!/^%PDF-\d\.\d$/.test(header))
      throw new PdfSyntaxError('Unsupported PDF header position or version declaration', 0)
    details.version = header.slice(5)
    const tailStart = Math.max(0, bytes.length - 65536),
      tail = new TextDecoder('latin1').decode(bytes.subarray(tailStart))
    const markers = [...tail.matchAll(/startxref\s+(\d+)\s+%%EOF/g)]
    const last = markers.at(-1),
      xref = last ? Number(last[1]) : undefined
    if (xref !== undefined)
      try {
        await readXref(xref)
        details.xref.valid = trailers.length > 0
      } catch (error) {
        warn(
          error instanceof FormatLimitError ? 'limit' : 'invalid',
          'Cross-reference analysis incomplete; bounded linear recovery is unverified.',
        )
        recovery = true
      }
    else {
      warn('invalid', 'No supported startxref/EOF pair was found')
      recovery = true
    }
    if (details.encryption !== 'present')
      details.encryption = details.xref.valid ? 'not-detected' : 'unknown'
    // Validate indexed bodies independently so one broken object cannot erase other evidence.
    const offsets = [...indexed.values()]
      .filter((e) => e.type === 1)
      .sort((a, b) => a.offset - b.offset)
    for (const ref of offsets)
      try {
        const object = parseIndirect(ref.offset)
        if (object.number !== ref.object || object.generation !== ref.generation)
          warn('invalid', 'Object identity differs from its cross-reference entry', object.source)
      } catch (error) {
        if (error instanceof FormatLimitError) throw error
        warn(
          error instanceof PdfSyntaxError && error.limited ? 'limit' : 'invalid',
          'An indexed PDF object could not be parsed',
        )
      }
    // A strict lexical sweep discovers unindexed bodies without scanning through known stream data.
    const sweep = lexer(model.root)
    while (sweep.peek().kind !== 'eof') {
      budget.check()
      const first = sweep.peek(),
        second = sweep.peek(1),
        third = sweep.peek(2)
      if (numeric(first) !== undefined && numeric(second, 65535) !== undefined && word(third, 'obj')) {
        try {
          const o = parseIndirect(first.offset)
          sweep.jump(o.source.offset + o.source.size)
          if (o.stream && !o.stream.source) break
        } catch (error) {
          if (error instanceof FormatLimitError) throw error
          warn('invalid', 'Linear recovery stopped at an ambiguous object boundary')
          recovery = true
          break
        }
      } else sweep.take()
    }
    for (const object of details.objects) await decodeStream(object)
    // Compressed objects live in their decoded stream coordinate space, never at invented file offsets.
    for (const container of [...details.objects]) {
      if (pdfName(entry(container.value, 'Type')) !== 'ObjStm' || !container.stream?.artifactId)
        continue
      const owner = artifact(container.stream.artifactId),
        n = pdfNumber(entry(container.value, 'N')),
        first = pdfNumber(entry(container.value, 'First'))
      if (!int(n, budget.limits.objects) || !int(first, owner.byteLength)) {
        warn('invalid', 'Invalid object stream header', container.source)
        continue
      }
      const head = lexer(owner, 0, first),
        items: { number: number; offset: number }[] = []
      for (let i = 0; i < n; i++) {
        const number = numeric(head.take()),
          offset = numeric(head.take(), owner.byteLength)
        if (number === undefined || offset === undefined || first + offset >= owner.byteLength)
          throw new PdfSyntaxError('Invalid compressed object index', 0)
        items.push({ number, offset: first + offset })
      }
      if (
        head.take().kind !== 'eof' ||
        new Set(items.map((item) => item.number)).size !== items.length
      ) {
        warn('invalid', 'Invalid or duplicate object-stream header entries', container.source)
        continue
      }
      for (let i = 0; i < items.length; i++) {
        budget.charge('objects')
        const item = items[i],
          end = items[i + 1]?.offset ?? owner.byteLength
        if (end <= item.offset) {
          warn('invalid', 'Overlapping compressed object offsets', container.source)
          continue
        }
        const l = lexer(owner, item.offset, end),
          value = l.value(),
          source = model.source(owner, item.offset, value.offset + value.size - item.offset)
        if (l.take().kind !== 'eof') {
          warn('invalid', 'Extra bytes after compressed object value', source)
          continue
        }
        const evidence = model.record({
          artifactId: owner.id,
          kind: 'structure',
          label: 'Compressed PDF object ' + item.number,
          objectId: item.number + ' 0',
          original: decodePreview(
            byArtifact
              .get(owner.id)!
              .subarray(source.offset, source.offset + Math.min(source.size, 1024)),
          ),
          normalized: pdfName(entry(value, 'Type')) ?? value.kind,
          location: source,
          confidence: 'High',
          limitations: ['Object stream declaration; original-file byte offset is unavailable.'],
        })
        const object: PdfObject = {
          number: item.number,
          generation: 0,
          objectStream: { container: container.number, index: i },
          evidenceId: evidence.id,
          source,
          value,
          active: false,
        }
        details.objects.push(object)
        cached.set(owner.id + '@' + item.offset, object)
        model.link(owner.id, evidence.id, 'declares')
      }
    }
    const active = new Map<string, PdfObject>()
    for (const object of details.objects) {
      const ref = indexed.get(object.number)
      const owner = artifact(object.source.artifactId)
      const matches =
        !details.xref.valid ||
        (ref &&
          ref.generation === object.generation &&
          (ref.type === 1
            ? object.source.kind === 'file' && ref.offset === object.source.offset
            : ref.type === 2 &&
              object.objectStream?.index === ref.index &&
              object.objectStream.container === ref.offset &&
              owner.origin &&
              details.objects.some(
                (c) => c.number === ref.offset && c.stream?.artifactId === owner.id,
              )))
      if (matches) {
        const key = idOf(object),
          previous = active.get(key)
        if (!previous || object.source.offset > previous.source.offset) active.set(key, object)
      }
    }
    for (const object of active.values()) object.active = true
    const resolve = (v: PdfValue | undefined): PdfObject | undefined =>
      v?.kind === 'ref' ? active.get(referenceKey(v)) : undefined
    for (const object of details.objects)
      walk(object.value, (v) => {
        if (v.kind === 'ref') {
          const target = resolve(v)
          model.link(
            object.evidenceId,
            target?.evidenceId,
            'references',
            target ? undefined : referenceKey(v),
          )
        }
      })
    const rootRef = trailers.map((t) => entry(t, 'Root')).find(Boolean)
    const catalog =
      resolve(rootRef) ??
      [...active.values()].find((o) => pdfName(entry(o.value, 'Type')) === 'Catalog')
    if (catalog) details.catalog = idOf(catalog)
    if (!rootRef && catalog)
      warn(
        'ambiguous',
        'Catalog was recovered from object declarations without an authoritative root reference',
        catalog.source,
      )
    const pages = resolve(entry(catalog?.value, 'Pages'))
    details.declaredPages = pdfNumber(entry(pages?.value, 'Count'))
    if (pages) {
      const queue = [pages],
        seen = new Set<string>()
      let count = 0
      for (let i = 0; i < queue.length; i++) {
        const o = queue[i],
          key = idOf(o)
        if (seen.has(key)) {
          warn('invalid', 'Circular or repeated page-tree reference', o.source)
          continue
        }
        seen.add(key)
        if (pdfName(entry(o.value, 'Type')) === 'Page') count++
        const kids = entry(o.value, 'Kids')
        if (kids?.kind === 'array')
          for (const kid of kids.values) {
            const child = resolve(kid)
            if (child) queue.push(child)
            else warn('invalid', 'Unresolved page-tree child', o.source)
          }
        if (queue.length > budget.limits.objects) throw new FormatLimitError('objects')
      }
      details.pages = count
      if (details.declaredPages !== undefined && count !== details.declaredPages)
        warn('ambiguous', 'Parsed page count differs from the declared page-tree count', pages.source)
    }
    const contentStreams = new Set<PdfObject>()
    for (const object of active.values())
      if (pdfName(entry(object.value, 'Type')) === 'Page') {
        const contents = entry(object.value, 'Contents')
        for (const value of contents?.kind === 'array' ? contents.values : contents ? [contents] : []) {
          const target = resolve(value)
          if (target?.stream?.artifactId) contentStreams.add(target)
        }
      }
    for (const object of contentStreams) {
      const owner = artifact(object.stream!.artifactId!),
        l = lexer(owner)
      try {
        while (l.peek().kind !== 'eof') {
          const token = l.take()
          if (word(token, 'BI')) {
            warn('unsupported', 'Inline image content syntax is not inspected', object.source)
            break
          }
        }
      } catch (error) {
        if (error instanceof FormatLimitError) throw error
        warn('unsupported', 'Page content token inspection is partial', object.source)
      }
    }
    const info = trailers.map((t) => resolve(entry(t, 'Info'))).find(Boolean)
    if (details.encryption !== 'present' && info?.value.kind === 'dict')
      for (const e of info.value.entries) {
        const text = pdfText(e.value)
        if (text !== undefined)
          details.metadata.push({
            label: e.key.value.slice(0, 256),
            value: text.slice(0, 4096),
            source: model.source(artifact(info.source.artifactId), e.value.offset, e.value.size),
          })
      }
    const automatic = new Set<string>(),
      directAutomatic = new Set<string>()
    const mark = (v: PdfValue | undefined, owner: PdfObject, seen = new Set<string>()) => {
      if (!v) return
      budget.check()
      if (v.kind === 'ref') {
        const key = referenceKey(v)
        if (seen.has(key)) return
        if (seen.size >= budget.limits.references) throw new FormatLimitError('references')
        seen.add(key)
        automatic.add(key)
        const target = resolve(v)
        if (target) mark(target.value, target, seen)
      } else if (v.kind === 'dict') {
        directAutomatic.add(owner.source.artifactId + '@' + v.offset)
        const next = entry(v, 'Next')
        if (next) mark(next, owner, seen)
        if (!entry(v, 'S')) for (const e of v.entries) mark(e.value, owner, seen)
      } else if (v.kind === 'array') for (const x of v.values) mark(x, owner, seen)
    }
    for (const object of active.values())
      walk(object.value, (v) => {
        mark(entry(v, 'OpenAction'), object)
        mark(entry(v, 'AA'), object)
      })
    for (const object of active.values()) {
      walk(object.value, (value) => {
        const kind = pdfName(entry(value, 'S'))
        if (
          !kind ||
          !['JavaScript', 'Launch', 'URI', 'GoToR', 'SubmitForm', 'ImportData'].includes(kind)
        )
          return
        const owner = artifact(object.source.artifactId)
        const location = model.source(owner, value.offset, value.size)
        const actionEvidence = model.record({
          artifactId: owner.id,
          kind: 'capability',
          label: 'PDF ' + kind + ' action',
          objectId: idOf(object),
          original: kind,
          normalized: kind,
          location,
          confidence: 'High',
          limitations: ['Declared action capability; no action was executed.'],
        })
        model.link(object.evidenceId, actionEvidence.id, 'contains')
        const target = entry(value, kind === 'JavaScript' ? 'JS' : kind === 'URI' ? 'URI' : 'F'),
          streamObject = resolve(target)
        let artifactId = streamObject?.stream?.artifactId,
          text: string | undefined,
          incomplete = false
        if (target?.kind === 'string' && details.encryption !== 'present') {
          const child = model.child(
            owner.id,
            'PDF action string ' + idOf(object),
            'Text',
            target.bytes,
            model.source(owner, target.offset, target.size),
            [
              {
                method: 'PDF string decoding',
                inputBytes: target.size,
                outputBytes: target.bytes.length,
              },
            ],
          )
          artifactId = child.id
          byArtifact.set(child.id, target.bytes)
        }
        if (artifactId) {
          const data = byArtifact.get(artifactId)!
          incomplete = data.length > 65536
          budget.charge('textCharacters', Math.min(data.length, 65536))
          text = pdfText({
            kind: 'string',
            transformed: true,
            bytes: data.subarray(0, 65536),
            offset: 0,
            size: Math.min(data.length, 65536),
          })
        }
        details.actions.push({
          object: idOf(object),
          kind,
          automatic: automatic.has(idOf(object)) || directAutomatic.has(owner.id + '@' + value.offset),
          evidenceId: actionEvidence.id,
          target:
            target?.kind === 'ref'
              ? referenceKey(target)
              : kind === 'URI' && details.encryption !== 'present'
                ? pdfText(target)
                : undefined,
          artifactId,
          text,
          javascript:
            kind !== 'JavaScript'
              ? undefined
              : text === undefined
                ? 'unavailable'
                : incomplete
                  ? 'incomplete'
                  : classifyScript(text),
        })
      })
      if (pdfName(entry(object.value, 'Type')) === 'Filespec') {
        const name =
            pdfText(entry(object.value, 'UF')) ??
            pdfText(entry(object.value, 'F')) ??
            'Unnamed embedded file',
          ef = entry(object.value, 'EF'),
          streamObject = resolve(entry(ef, 'UF') ?? entry(ef, 'F'))
        const role =
          pdfName(entry(object.value, 'AFRelationship')) === 'C2PA_Manifest' ? 'provenance' : 'embedded'
        const stream = streamObject?.stream
        if (stream?.artifactId) artifact(stream.artifactId).name = name.slice(0, 256)
        if (role === 'provenance' && stream?.source?.kind === 'file')
          details.provenanceRanges.push({ offset: stream.source.offset, size: stream.source.size })
        details.attachments.push({
          name: name.slice(0, 256),
          description: (pdfText(entry(object.value, 'Desc')) ?? '').slice(0, 4096),
          object: idOf(object),
          streamObject: streamObject ? idOf(streamObject) : 'Unresolved',
          artifactId: stream?.artifactId,
          role,
          coverage: stream?.coverage ?? 'not-inspected',
        })
      }
    }
    details.xref.entries = indexed.size
  } catch (error) {
    const limited =
      error instanceof FormatLimitError || (error instanceof PdfSyntaxError && error.limited)
    warn(
      limited ? 'limit' : 'invalid',
      error instanceof FormatLimitError || error instanceof PdfSyntaxError
        ? error.message
        : 'PDF structural analysis failed safely',
    )
    recovery = true
  }
  for (const [artifactId, list] of namesByArtifact) {
    list.sort((a, b) => a.offset - b.offset)
    const ranges = list.filter((span, i) => !i || list[i - 1].offset !== span.offset)
    namesByArtifact.set(artifactId, ranges)
    details.artifactNameRanges.push({ artifactId, ranges })
  }
  details.nameRanges = namesByArtifact.get(model.root.id) ?? []
  if (recovery)
    warn('ambiguous', 'Recovery or incomplete structures limit object/reference interpretation')
  details.provenanceRanges.sort((a, b) => a.offset - b.offset)
  details.encodedRanges = details.objects.flatMap((o) =>
    o.stream?.source &&
    (o.stream.filters.length || o.stream.coverage === 'unsupported' || details.encryption === 'present')
      ? [o.stream.source]
      : [],
  )
  const encodedByArtifact = new Map<string, Span[]>()
  for (const source of details.encodedRanges) {
    const ranges = encodedByArtifact.get(source.artifactId) ?? []
    ranges.push(source)
    encodedByArtifact.set(source.artifactId, ranges)
  }
  for (const [id, ranges] of encodedByArtifact) encodedByArtifact.set(id, mergeRanges(ranges))
  details.decodedLiterals =
    details.encryption === 'present' ? [] : decodePdfLiterals(model, bytes, encodedByArtifact)
  const indicators = collectFormatIndicators(model, bytes, {
    names: details.nameRanges,
    namesByArtifact,
    encodedByArtifact,
    provenanceRanges: details.provenanceRanges,
    provenanceArtifacts: new Set(
      details.attachments
        .filter((a) => a.role === 'provenance' && a.artifactId)
        .map((a) => a.artifactId!),
    ),
  })
  return {
    ...model.result('partial'),
    pdf: details,
    indicators,
    pdfFindings: pdfFindings(details, model),
  }
}
export const pdfParser: FormatParser = { descriptor: pdfDescriptor, parse: parsePdf }
