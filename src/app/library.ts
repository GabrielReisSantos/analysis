import hashes from '../data/lessons/sha256.json' with { type: 'json' }
import type { Page } from './model'
import type { files } from './fixtures'

export type SampleId = keyof typeof files | 'emulator'
export type Start = (id: SampleId, destination?: Page) => void
export interface Sample {
  id: SampleId
  name: string
  description: string
  difficulty: 'Beginner' | 'Intermediate'
  minutes: number
  format: string
  architecture: string
  objectives: string
  expected: string
  source: string
  workspaces: Page[]
  sha256: string[]
}
const code = ['reverse', 'structure', 'hex'] satisfies Page[]
const elf = { format: 'ELF64', architecture: 'x86-64', workspaces: code }
const pe = {
  workspaces: ['structure', 'reverse', 'hex'] satisfies Page[],
  source: 'Original PE layout · GNU as · addition.s',
}
const data = { architecture: 'Data only', format: 'Binary record' }
const entries: Omit<Sample, 'sha256'>[] = [
  {
    ...data,
    id: 'invoice',
    name: 'Suspicious Invoice',
    difficulty: 'Beginner',
    minutes: 5,
    description:
      'Follow a billing reference through a synthetic record with mixed text and random bytes.',
    objectives: 'Compare strings, entropy and repeated indicators. Check the claimed file type.',
    expected:
      'A PDF filename at byte 77, a repeated 192.0.2.42 address and an entropy peak near byte 4096.',
    source: 'Original deterministic training record · sample.ts',
    workspaces: ['overview', 'strings', 'entropy', 'ioc', 'hex'],
  },
  {
    ...pe,
    id: 'pe64',
    name: 'Windows PE64',
    format: 'PE32+',
    architecture: 'x86-64',
    difficulty: 'Beginner',
    minutes: 6,
    description: 'Inspect a 64-bit Windows image with one fictional import.',
    objectives: 'Map the entry RVA to .text. Find the import table in .idata.',
    expected: 'Entry VA 0x140001000 maps to byte 512. The image declares ReadRecord from training.dll.',
  },
  {
    ...pe,
    id: 'pe32',
    name: 'Windows PE32',
    format: 'PE32',
    architecture: 'x86',
    difficulty: 'Beginner',
    minutes: 5,
    description: 'Compare the same register exercise in a 32-bit Windows image.',
    objectives: 'Compare machine identifiers, image bases and pointer widths with PE64.',
    expected: 'The 32-bit image base is 0x400000. Entry RVA 0x1000 still maps to byte 512.',
  },
  {
    ...elf,
    id: 'linux',
    name: 'Linux ELF64',
    difficulty: 'Intermediate',
    minutes: 7,
    description: 'Trace a compiled scoring function and its helper.',
    objectives: 'Locate the entry point, inspect Functions and follow the direct call.',
    expected: 'score starts at 0x401004 and calls twice at 0x401000. Input 3 gives 7.',
    source: 'Original Linux C · GCC 15.2 · linux.c',
  },
  {
    ...elf,
    id: 'addition',
    name: 'Arithmetic Example',
    difficulty: 'Beginner',
    minutes: 3,
    description: 'Read six instructions one register at a time.',
    objectives: 'Match MOV and ADD operands to bytes and inspect flag changes.',
    expected: 'EAX receives 2 then 3 is added. The comparison finds equality.',
    source: 'Original Intel assembly · GNU as · addition.s',
  },
  {
    ...elf,
    id: 'conditional',
    name: 'Conditional Logic',
    difficulty: 'Beginner',
    minutes: 4,
    description: 'Trace an unsigned comparison through two return paths.',
    objectives: 'Locate JA and compare the two successors in Control Flow.',
    expected: 'Input 8 takes the branch to 0x40100B and returns 2. Input 7 returns 1.',
    source: 'Original C · GCC 15.2 · conditional.c',
  },
  {
    ...elf,
    id: 'procedure',
    name: 'Multiple Functions',
    difficulty: 'Intermediate',
    minutes: 6,
    description: 'Follow a caller and a small addition routine.',
    objectives: 'Compare a direct cross-reference with the corresponding Call Graph edge.',
    expected: 'One call targets 0x401006. The helper adds 3 to 2.',
    source: 'Original Intel assembly · GNU as · procedure.s',
  },
  {
    ...elf,
    id: 'count',
    name: 'Loop Example',
    difficulty: 'Intermediate',
    minutes: 8,
    description: 'Compare a compiled loop with its verified educational pseudocode.',
    objectives: 'Find the backward branch and decide when the helper runs.',
    expected: 'JNE returns to 0x401010. For count(3), the sum is 6 and plus_three returns 9.',
    source: 'Original C · GCC 15.2 · count.c',
  },
  {
    ...data,
    id: 'unicode',
    name: 'Unicode Example',
    format: 'Mixed text',
    difficulty: 'Beginner',
    minutes: 3,
    description: 'Read two messages encoded in different ways.',
    objectives: 'Compare byte lengths and identify a little-endian byte order mark.',
    expected: 'UTF-8 starts at byte 0. A UTF-16LE mark at 64 precedes Invoice approved.',
    source: 'Original mixed encoding record · fixtures.ts',
    workspaces: ['strings', 'hex'],
  },
  {
    ...data,
    id: 'comparison',
    name: 'Binary Comparison',
    difficulty: 'Beginner',
    minutes: 4,
    description: 'Compare two revisions of the same 64-byte record.',
    objectives: 'Step through the changed ranges and compare their lengths.',
    expected: 'Three changed bytes in two ranges, at offsets 9 and 32.',
    source: 'Original paired revisions · fixtures.ts',
    workspaces: ['comparison', 'hex'],
  },
  {
    id: 'emulator',
    name: 'Educational Emulator',
    format: 'Teaching ISA',
    architecture: '8-bit',
    difficulty: 'Beginner',
    minutes: 8,
    description: 'Step through three fixed exercises on a simulated CPU.',
    objectives: 'Track carry, inspect a stack and set a breakpoint in a loop.',
    expected: '250 + 6 wraps to zero. The last exercise reaches the 64-step limit.',
    source: 'Original teaching instructions · teaching.ts · JSON exercise digest',
    workspaces: ['emulator'],
  },
]
export const manifest: Sample[] = entries.map((entry) => ({ ...entry, sha256: hashes[entry.id] }))
export const sampleById = (id: SampleId) => manifest.find((entry) => entry.id === id)!
