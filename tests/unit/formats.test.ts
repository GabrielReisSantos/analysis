import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { FormatBudget } from '../../src/engines/formats/budget'
import { FormatModel, type ByteLocation } from '../../src/engines/formats/model'
import { descriptor, structuralAdapter } from '../../src/engines/formats/registry'
import { structure } from '../../src/engines/structure'
import { identify } from '../../src/engines/identification'
import { peFixture, elfFixture } from '../fixtures/formats'

const sha256 = 'a'.repeat(64)
const make = (budget = new FormatBudget()) => new FormatModel(descriptor('PDF'), sha256, 1000, budget)
describe('shared aggregate format budgets', () => {
  it('charges cumulative child extraction before exceeding global limits and rejects unsafe counts', () => {
    const b = new FormatBudget({ extractedBytes: 10 })
    b.charge('extractedBytes', 6)
    b.charge('extractedBytes', 4)
    expect(() => b.charge('extractedBytes', 1)).toThrow('extractedBytes')
    expect(b.snapshot().extractedBytes).toBe(10)
    for (const n of [-1, 0.5, NaN, Number.MAX_SAFE_INTEGER + 1])
      expect(() => b.charge('objects', n)).toThrow()
    expect(() => new FormatBudget({ artifacts: Infinity })).toThrow()
    expect(() => new FormatBudget({ artifacts: 129 })).toThrow()
  })
  it('bounds time, cancellation, depth, output size and expansion independently', () => {
    let time = 0
    const c = new AbortController(),
      b = new FormatBudget({ milliseconds: 10, streamBytes: 100, depth: 2 }, () => time, c.signal)
    b.stream(1, 100)
    b.depth(2)
    expect(() => b.stream(1, 101)).toThrow('streamBytes')
    expect(() => b.stream(0, 1)).toThrow('expansionRatio')
    expect(() => b.depth(3)).toThrow('depth')
    time = 11
    expect(() => b.check()).toThrow('milliseconds')
    time = 0
    c.abort()
    expect(() => b.check()).toThrow('cancelled')
  })
})
describe('artifact ownership and coordinate spaces', () => {
  it('keeps decoded offsets within a separate artifact and rejects invented root-file mappings', () => {
    const m = make(),
      origin = m.source(m.root, 400, 4)
    const child = m.child(m.root.id, 'decoded stream', 'Text', new Uint8Array(12), origin, [
      { method: 'FlateDecode', inputBytes: 4, outputBytes: 12 },
    ])
    const location = m.source(child, 3, 5)
    expect(location).toEqual({ kind: 'decoded', artifactId: child.id, offset: 3, size: 5 })
    expect(() => m.child(m.root.id, 'wrong', 'Text', new Uint8Array(12), origin)).toThrow('output')
    expect(() =>
      m.child(m.root.id, 'wrong', 'Text', new Uint8Array(12), origin, [
        { method: 'FlateDecode', inputBytes: 5, outputBytes: 12 },
      ]),
    ).toThrow('input')
    const grandchild = m.child(
      child.id,
      'selected decoded bytes',
      'Text',
      new Uint8Array(3),
      m.source(child, 2, 3),
    )
    expect(m.source(grandchild, 0, 3).kind).toBe('decoded')
    expect(grandchild.transformations).toEqual([])
    expect(child.origin).toEqual({ kind: 'file', artifactId: m.root.id, offset: 400, size: 4 })
    expect(() => m.location({ ...location, kind: 'file' })).toThrow('coordinate')
    expect(() => m.location({ ...origin, kind: 'decoded' })).toThrow('coordinate')
    expect(() => m.source(child, 10, 5)).toThrow('range')
    expect(() => m.source(m.root, Number.MAX_SAFE_INTEGER, 1)).toThrow('range')
    expect(() => m.child('missing', 'x', 'Unknown', new Uint8Array(), origin)).toThrow('parent')
  })
  it('requires real supporting evidence and preserves repeated child occurrences independently', () => {
    const m = make(),
      origin = m.source(m.root, 0, 10)
    const a = m.child(m.root.id, 'same', 'Binary', new Uint8Array(10), origin)
    const b = m.child(m.root.id, 'same', 'Binary', new Uint8Array(10), origin)
    expect(a.id).not.toBe(b.id)
    const input = {
      artifactId: a.id,
      kind: 'raw' as const,
      label: 'A',
      original: 'raw',
      normalized: 'raw',
      confidence: 'High' as const,
      limitations: [],
      location: m.source(a, 0, 3),
    }
    const e = m.record(input)
    const derived = m.record({
      ...input,
      kind: 'derived',
      location: { kind: 'derived', evidenceIds: [e.id] },
    })
    expect(derived.location).toEqual({ kind: 'derived', evidenceIds: [e.id] })
    expect(() =>
      m.record({ ...input, location: { kind: 'derived', evidenceIds: ['invented'] } }),
    ).toThrow('derived')
    expect(() => m.record({ ...input, location: m.source(b, 0, 3) })).toThrow('owner')
    expect(() => m.link(e.id, 'invented', 'references')).toThrow('relationship')
    expect(() =>
      m.location({ kind: 'artifact', artifactId: a.id, offset: -1, size: 1 } satisfies ByteLocation),
    ).toThrow()
    expect(m.result('partial').artifacts).toHaveLength(3)
  })
})
describe('incremental parser adapters and the exact permanent invoice', () => {
  it.each([peFixture(), elfFixture()])(
    'preserves every existing structural field and raw offset',
    (bytes) => {
      const id = identify(bytes, 'fixture'),
        old = structure(bytes, id.format)
      const result = structuralAdapter({ bytes, sha256, format: id.format, structure: old })
      const fields = [
        ...old.fields,
        ...old.sections,
        ...old.programs,
        ...old.directories,
        ...old.symbols,
      ]
      expect(result.evidence).toHaveLength(fields.length)
      expect(result.evidence.map((e) => e.location)).toEqual(
        fields.map((f) => ({
          kind: 'file',
          artifactId: result.rootId,
          offset: f.offset,
          size: f.size,
        })),
      )
      expect(result.parser.capabilities.find((c) => c.id === 'structure')?.status).toBe('partial')
      expect(result.coverage).toBe('partial')
    },
  )
  it('retains independently valid old-parser observations when the shared projection reaches its cap', () => {
    const bytes = peFixture(),
      identity = identify(bytes, 'fixture'),
      old = structure(bytes, identity.format)
    const result = structuralAdapter(
      { bytes, sha256, format: identity.format, structure: old },
      new FormatBudget({ evidence: 2 }),
    )
    expect(result.evidence).toHaveLength(2)
    expect(result.warnings.some((w) => w.code === 'limit')).toBe(true)
    expect(old.fields.length).toBeGreaterThan(2)
    expect(result.coverage).toBe('partial')
  })
  it('preserves the user-supplied synthetic PDF exactly and does not confuse identification with parsing', () => {
    const bytes = readFileSync(new URL('../fixtures/invoice-lab.pdf', import.meta.url))
    expect(bytes.length).toBe(28065)
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(
      'aa2c4be6ad1cd8ffeebdec713cac255e26aa588e5077d12f32d8f1228a272b59',
    )
    expect(bytes.subarray(0, 8).toString()).toBe('%PDF-1.3')
    const result = structuralAdapter({
      bytes,
      sha256,
      format: 'PDF',
      structure: structure(bytes, 'PDF'),
    })
    expect(result.coverage).toBe('unsupported')
    expect(result.parser.capabilities.find((c) => c.id === 'structure')?.status).toBe('unsupported')
    expect(result.evidence).toEqual([])
  })
})
