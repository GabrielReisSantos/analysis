import { checkJsonBudget } from './json'
import type { Analysis } from '../workers/protocol'
import { limits } from '../security/policy'
import { findings } from './findings'
import type { Span } from './binary'

export const states = ['New', 'In progress', 'Under review', 'Completed', 'Inconclusive'] as const
export const sources = [
  'File Information',
  'Strings',
  'IOC Explorer',
  'Hex Explorer',
  'Reverse Engineering',
  'Function Explorer',
  'Cross-References',
  'Entropy',
  'File Structure',
  'PE Inspector',
  'ELF Inspector',
  'Findings',
  'Binary Comparison',
  'Decoder',
  'URL Intelligence',
] as const
export type Source = (typeof sources)[number]
export const confidence = ['High', 'Moderate', 'Low', 'Unrated'] as const
export type Evidence = Span & {
  id: string
  sha256: string
  module: Source
  category: string
  label: string
  observed: string
  time: string
  note: string
  confidence: (typeof confidence)[number]
  tags: string
  rules: string[]
  limitations: string
}
export type Reference = {
  sha256: string
  name: string
  size: number
  format: string
  findingCount: number
  findings: { rule: string; version: string; title: string; observed: string }[]
}
export type Investigation = {
  schema: 'bas-case/1'
  id: string
  title: string
  description: string
  analyst: string
  created: string
  updated: string
  status: (typeof states)[number]
  files: Reference[]
  evidence: Evidence[]
  notes: string
  conclusions: string
}
export const now = () => new Date().toISOString()
export const uid = () => crypto.randomUUID()
export function newCase(): Investigation {
  const created = now()
  return {
    schema: 'bas-case/1',
    id: uid(),
    title: 'Untitled investigation',
    description: '',
    analyst: '',
    created,
    updated: created,
    status: 'New',
    files: [],
    evidence: [],
    notes: '',
    conclusions: '',
  }
}
export const hash = (d: Analysis) => d.digests['SHA-256']
export function observations(file: File, data: Analysis) {
  return findings({
    size: file.size,
    mime: file.type,
    date: data.date,
    identity: data.identity,
    global: data.distribution.global,
    structure: data.structure,
    strings: data.strings,
  })
}
export function reference(file: File, data: Analysis): Reference {
  const list = observations(file, data)
  return {
    sha256: hash(data),
    name: file.name.slice(0, 512),
    size: file.size,
    format: data.identity.format,
    findingCount: list.length,
    findings: list.slice(0, limits.snapshot).map((f) => ({
      rule: f.ruleId,
      version: f.ruleVersion,
      title: f.title,
      observed: f.evidence.slice(0, 256),
    })),
  }
}
export function matches(ref: Reference, d: Analysis) {
  return ref.sha256 === hash(d) && ref.size === d.bytes.length
}
export function item(
  source: Source,
  sha256: string,
  span: Span,
  label: string,
  observed: string,
  limitations: string,
): Evidence {
  return {
    id: uid(),
    sha256,
    module: source,
    category: source,
    label: label.slice(0, 1024),
    observed: observed.slice(0, 1024),
    time: now(),
    note: '',
    confidence: 'Unrated',
    tags: '',
    rules: [],
    limitations: limitations.slice(0, 512),
    offset: span.offset,
    size: span.size,
  }
}
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
const digest = /^[a-f0-9]{64}$/
const rule = /^BAS-00[1-9]$/
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid case data or inconsistent references.')
}
function keys(o: object, list: string) {
  const names = list.split(' ')
  check(
    o &&
      typeof o === 'object' &&
      !Array.isArray(o) &&
      Object.keys(o).length === names.length &&
      names.every((k) => Object.hasOwn(o, k)),
  )
}
function str(x: unknown, max: number, pattern?: RegExp) {
  check(typeof x === 'string' && x.length <= max && (!pattern || pattern.test(x)))
}
function date(x: string) {
  str(x, 24)
  check(Number.isFinite(Date.parse(x)) && new Date(x).toISOString() === x)
}
function array(x: unknown, n: number) {
  check(Array.isArray(x) && x.length <= n)
}
function int(x: number, n: number) {
  check(Number.isSafeInteger(x) && x >= 0 && x <= n)
}
export function validateCase(c: Investigation) {
  keys(c, 'schema id title description analyst created updated status files evidence notes conclusions')
  if (c.schema !== 'bas-case/1') throw Error('Unsupported case schema. Expected bas-case/1.')
  str(c.id, 36, uuid)
  str(c.title, 160)
  str(c.analyst, 128)
  for (const x of [c.description, c.notes, c.conclusions]) str(x, limits.caseText)
  date(c.created)
  date(c.updated)
  check(c.updated >= c.created && states.includes(c.status))
  array(c.files, limits.references)
  array(c.evidence, limits.notes)
  const sizes = new Map<string, number>(),
    ids = new Set<string>()
  for (const f of c.files) {
    keys(f, 'sha256 name size format findingCount findings')
    str(f.sha256, 64, digest)
    check(!sizes.has(f.sha256))
    int(f.size, limits.file)
    sizes.set(f.sha256, f.size)
    str(f.name, 512)
    str(f.format, 80)
    int(f.findingCount, limits.findings)
    array(f.findings, limits.snapshot)
    check(f.findings.length === Math.min(f.findingCount, limits.snapshot))
    for (const x of f.findings) {
      keys(x, 'rule version title observed')
      str(x.rule, 7, rule)
      str(x.version, 16, /^\d+\.\d+$/)
      str(x.title, 100)
      str(x.observed, 256)
    }
  }
  for (const e of c.evidence) {
    keys(
      e,
      'id sha256 module category label observed time note confidence tags rules limitations offset size',
    )
    str(e.id, 36, uuid)
    check(!ids.has(e.id))
    ids.add(e.id)
    date(e.time)
    str(e.sha256, 64)
    str(e.category, 80)
    str(e.label, 1024)
    str(e.observed, 1024)
    str(e.tags, 256)
    str(e.note, limits.note)
    str(e.limitations, 512)
    check(sources.includes(e.module) && confidence.includes(e.confidence))
    array(e.rules, 9)
    for (const r of e.rules) str(r, 7, rule)
    int(e.offset, limits.file)
    int(e.size, limits.file)
    if (e.sha256) {
      const n = sizes.get(e.sha256)
      check(n !== undefined && e.size > 0 && e.offset + e.size <= n)
    } else check((e.module === 'Decoder' || e.module === 'URL Intelligence') && !e.size && !e.offset)
  }
  return c
}
export function serializeCase(c: Investigation) {
  const s = JSON.stringify(validateCase(c))
  if (new TextEncoder().encode(s).length > limits.caseBytes)
    throw Error('Case exceeds the export size limit.')
  return s
}
export function parseCase(text: string): Investigation {
  if (text.length > limits.caseBytes || new TextEncoder().encode(text).length > limits.caseBytes)
    throw Error('Case file is too large.')
  checkJsonBudget(text, limits.depth, limits.entries)
  let obj
  try {
    obj = JSON.parse(text)
  } catch {
    throw Error('Invalid JSON. Choose a BAS case export.')
  }
  return validateCase(obj)
}
