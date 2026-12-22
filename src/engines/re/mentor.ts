import type { Row } from './decoder'
import { controlFlow } from './control'
import type { FunctionRecord } from './functions'
import type { Link } from './references'
import { interpret } from './pseudocode'
import { address } from './mapping'
import { explain } from './semantics'
import type { Topic } from './topics'

export interface Context {
  bytes: Uint8Array
  rows: Row[]
  active: Row
  records: FunctionRecord[]
  links: Link[]
  limited: boolean
}
export const apiGuide = [
  ['ReadFile', 'Requests input from a file or I/O device. A request may be asynchronous.'],
  [
    'WriteFile',
    'Requests a write to a file or I/O device. Completion and success require separate evidence.',
  ],
  ['CloseHandle', 'Releases an open object handle. Other handles can still refer to the object.'],
  [
    'GetLastError',
    'Retrieves the calling thread’s last error code. Its meaning depends on the preceding API contract.',
  ],
] as const

export function lesson(
  topic: Topic,
  { active: r, records, links, rows, bytes, limited }: Context,
): string[] {
  const owner = records.find(
    (f) => f.va !== undefined && f.extent && f.va <= r.va && r.va < f.extent.end,
  )
  const e = r.effects
  switch (topic) {
    case 'Instruction':
      return [
        e ? explain(e) : 'No reviewed description for this encoding.',
        'Check the destination, sources and instruction boundary before inferring intent.',
      ]
    case 'Registers and flags':
      return [
        'A register read consumes an input. A write describes a possible change. Flags can feed later conditional branches. Compare the documented effects below with the next instruction.',
      ]
    case 'Function':
      return owner?.extent && owner.va !== undefined
        ? [
            owner.kind + ' at ' + address(owner.va) + ' · ' + owner.provenance,
            'Linear estimate of ' +
              owner.extent.count +
              ' instructions in ' +
              owner.extent.size +
              ' bytes. Stopped at ' +
              owner.extent.reason +
              '. Other paths or shared code can change that estimate.',
          ]
        : [
            'No enclosing linear estimate here. Look for an entry point or declared symbol in Functions before assigning a boundary.',
          ]
    case 'Control flow': {
      const start = owner?.va ?? r.va
      const graph = controlFlow(rows, records, start)
      const block = graph.blocks.find((b) => b.rows.includes(r))
      return [
        'From ' +
          address(start) +
          ', ' +
          graph.blocks.filter((b) => b.reachable).length +
          ' of ' +
          graph.blocks.length +
          ' blocks are reachable by modeled edges.' +
          (graph.incomplete ? ' The graph is incomplete.' : ''),
        block
          ? 'The selected block ends with ' +
            block.exit.toLowerCase() +
            '. ' +
            block.edges
              .map(
                (edge) =>
                  edge.label +
                  ' → ' +
                  (edge.target === undefined ? 'unknown' : address(edge.target)) +
                  (edge.to === undefined ? ' (unresolved)' : ''),
              )
              .join(' · ')
          : 'The selection is outside the bounded graph.',
        'A block groups consecutive instructions. Follow each outgoing edge separately. Reachability here does not establish execution.',
      ]
    }
    case 'Cross-references': {
      const from = links.filter((l) => l.from.kind === 'Instruction' && l.from.offset === r.offset)
      const to = links.filter((l) => l.to?.kind === 'Instruction' && l.to.offset === r.offset)
      return [
        to.length +
          ' incoming and ' +
          from.length +
          ' outgoing references in this window.' +
          (limited ? ' Reference limit reached.' : ''),
        ...[...from, ...to]
          .slice(0, 6)
          .map(
            (l) =>
              l.kind +
              ' · file ' +
              address(l.from.offset) +
              ' → ' +
              (l.to ? address(l.to.offset) : 'unresolved'),
          ),
        'Follow an incoming edge to its source or an outgoing edge to its destination in Cross-References. Shared bytes alone cannot prove a call.',
      ]
    }
    case 'Pseudocode': {
      const lines = interpret(bytes, rows)?.filter((line) => line.rows.includes(r))
      return lines?.length
        ? [
            ...lines.map((line) => line.text + ' · ' + line.note),
            'Educational interpretation of the verified example. Original source and variable names cannot be recovered here.',
          ]
        : ['No verified interpretation here. Try the complete loop example from its first instruction.']
    }
    case 'API purposes': {
      const matches = apiGuide.filter(([name]) =>
        records.some(
          (f) =>
            f.kind === 'Import' &&
            f.name.slice(0, 12).toLowerCase() === 'kernel32.dll' &&
            f.name.slice(12) === ' · ' + name,
        ),
      )
      return [
        matches.length
          ? 'Matching import names in this image · ' + matches.map(([name]) => name).join(', ')
          : 'No matching KERNEL32.dll imports identified.',
        'Windows reference only. Import names alone establish neither identity nor use.',
        ...apiGuide.map(([name, meaning]) => name + ' · ' + meaning),
      ]
    }
    case 'Observation review':
      return [
        'Write a claim about the selection. Check the evidence and consider a benign explanation before saving a finding.',
      ]
  }
}

export function review(text: string, row: Row) {
  if (!text.trim() || text.length > 500) return []
  const tips: string[] = []
  if (/\b(executed|ran|runs|always|never|definitely|proves?|wrote|sent|connected)\b/i.test(text))
    tips.push(
      'Runtime or certainty claim detected. Static bytes cannot confirm that an action took place.',
    )
  if (/\b(malicious|safe|benign|malware|steals?|infected)\b/i.test(text))
    tips.push('A verdict requires independent supporting evidence. Record an alternative purpose.')
  if (/\b(calls?|called)\b/i.test(text) && !['Call', 'IndirectCall'].includes(row.effects?.flow ?? ''))
    tips.push(
      'The selected instruction is not decoded as a call. Cite a separate call site if relevant.',
    )
  if (!text.toLowerCase().includes(row.mnemonic.toLowerCase()))
    tips.push('Name the selected mnemonic to make the observation reproducible.')
  if (!text.toLowerCase().includes(address(row.offset).toLowerCase()))
    tips.push('Include the file offset ' + address(row.offset) + ' for the original bytes.')
  return tips.length
    ? tips
    : ['No checklist warnings. Verify the claim independently before recording it.']
}
