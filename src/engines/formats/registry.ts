import { pdfParser } from './pdf/parser'
import { FormatLimitError } from './budget'
import type { Structure } from '../structure'
import { FormatModel, type ParserDescriptor, type FormatAnalysis } from './model'
import type { FormatBudget } from './budget'

export interface FormatInput {
  bytes: Uint8Array
  sha256: string
  format: string
  structure: Structure
}
export interface FormatParser {
  descriptor: ParserDescriptor
  parse: (input: FormatInput, budget?: FormatBudget) => Promise<FormatAnalysis>
}

export function descriptor(format: string): ParserDescriptor {
  const supported = format === 'Windows PE' || format === 'ELF'
  return {
    id: supported ? (format === 'ELF' ? 'bas-elf' : 'bas-pe') : 'bas-identification',
    version: '1',
    name: supported ? format + ' structural adapter' : 'Identification only',
    format,
    capabilities: [
      {
        id: 'identification',
        label: 'Format identification',
        status: 'partial',
        limitations: ['A signature or parsed header does not establish full format validity.'],
      },
      {
        id: 'structure',
        label: 'Structural parsing',
        status: supported ? 'partial' : 'unsupported',
        limitations: supported
          ? ['Existing bounded header/section/directory/symbol coverage; not a complete loader.']
          : ['No format-specific parser is active for this format.'],
      },
      {
        id: 'artifacts',
        label: 'Embedded artifact extraction',
        status: 'unsupported',
        limitations: ['No embedded content is extracted by this adapter.'],
      },
    ],
  }
}

/** Wrap existing parsers without changing their field interpretation or source ranges. */
export function structuralAdapter(input: FormatInput, budget?: FormatBudget) {
  const parser = descriptor(input.format)
  const model = new FormatModel(parser, input.sha256, input.bytes.length, budget)
  if (!['Windows PE', 'ELF'].includes(input.format)) {
    model.warn(
      'unsupported',
      'Format identification only. Dedicated structural analysis is not implemented.',
    )
    return model.result('unsupported')
  }
  try {
    for (const field of [
      ...input.structure.fields,
      ...input.structure.sections,
      ...input.structure.programs,
      ...input.structure.directories,
      ...input.structure.symbols,
    ]) {
      model.budget.charge('objects')
      const text = field.value.slice(0, 4096)
      const evidence = model.record({
        artifactId: model.root.id,
        kind: 'structure',
        label: field.label.slice(0, 256),
        original: text,
        normalized: text,
        confidence: 'High',
        limitations: ['Parsed declaration; authenticity and runtime behavior are not established.'],
        location: model.source(model.root, field.offset, field.size),
      })
      model.link(model.root.id, evidence.id, 'declares')
    }
  } catch (error) {
    if (!(error instanceof FormatLimitError)) throw error
    model.warn('limit', error.message)
  }
  for (const warning of input.structure.warnings)
    model.warn(
      warning.code,
      warning.message,
      warning.source && model.source(model.root, warning.source.offset, warning.source.size),
    )
  return model.result('partial')
}

const parsers: ReadonlyMap<string, FormatParser> = new Map<string, FormatParser>([
  ['PDF', pdfParser],
  ...['Windows PE', 'ELF'].map((format): [string, FormatParser] => [
    format,
    {
      descriptor: descriptor(format),
      parse: async (input: FormatInput, budget?: FormatBudget) => structuralAdapter(input, budget),
    },
  ]),
])
export async function analyzeFormat(input: FormatInput, budget?: FormatBudget) {
  const parser = parsers.get(input.format)
  return parser ? parser.parse(input, budget) : structuralAdapter(input, budget)
}
