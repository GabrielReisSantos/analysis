import { it, expect } from 'vitest'
import { arithmeticLesson } from '../../src/app/lesson'
import { codeMap } from '../../src/engines/re/mapping'
import { disassemble } from '../../src/engines/re/decoder'
import { intel } from '../../src/engines/re/iced'
import { functions } from '../../src/engines/re/functions'
import { references, linkLimit } from '../../src/engines/re/references'
import { structure } from '../../src/engines/structure'
import { extract } from '../../src/engines/strings'
import type { Finding } from '../../src/engines/findings'
import { peFixture } from '../fixtures/formats'

async function exercise(code: number[]) {
  const bytes = new Uint8Array(await arithmeticLesson().arrayBuffer())
  bytes.set(code, 288)
  const s = structure(bytes, 'ELF'),
    image = codeMap(bytes, s)
  if (typeof image === 'string') throw Error(image)
  const backend = intel()
  try {
    const rows = disassemble(
      { bytes: bytes.slice(288), bits: 64, va: 0x401000n, offset: 288 },
      backend,
    ).rows
    const strings = extract(bytes).rows,
      records = functions(image, s, rows, strings)
    return (findings: Finding[] = []) => references(image, rows, records, strings, findings)
  } finally {
    backend.free()
  }
}
it('connects direct callers, candidates and declared entry bytes', async () => {
  const get = await exercise([0xe8, 3, 0, 0, 0, 0xc3, 0x90, 0x90, 0xc3])
  const { links } = get()
  expect(links[0]).toMatchObject({
    kind: 'Call',
    from: { offset: 288, size: 5 },
    to: { offset: 296, size: 1 },
    caller: { kind: 'Entry' },
    callee: { kind: 'Candidate' },
  })
  expect(links.find((e) => e.kind === 'Declaration')).toMatchObject({
    from: { offset: 24, size: 8 },
    to: { offset: 288, size: 5 },
  })
})
it('keeps register and unmapped transfers unresolved', async () => {
  const get = await exercise([0xff, 0xd0, 0xeb, 0x70, 0xc3])
  expect(
    get()
      .links.slice(0, 2)
      .map((e) => [e.kind, e.to]),
  ).toEqual([
    ['Call', undefined],
    ['Branch', undefined],
  ])
})
it('associates exact retained strings and limits overlapping findings', async () => {
  const get = await exercise([0x48, 0x8d, 5, 1, 0, 0, 0, 0xc3, 65, 66, 67, 68, 0])
  expect(get().links[0]).toMatchObject({ kind: 'String', to: { offset: 296, size: 4, label: 'ABCD' } })
  const finding = { source: { offset: 288, size: 16 }, ruleId: 'BAS-001', title: 'Example' } as Finding
  expect(get([finding]).links.some((e) => e.kind === 'Finding overlap')).toBe(true)
  const many = await exercise(Array(16).fill(0x90))
  const capped = many(Array(512).fill(finding))
  expect(capped.limited).toBe(true)
  expect(capped.links).toHaveLength(linkLimit)
})
it('associates the declared IAT slot without claiming the external function was called', () => {
  const bytes = peFixture()
  bytes.writeUInt32LE(0x60000020, 428)
  bytes.set([0xff, 0x15, 0x3a, 0xfe, 0xff, 0xff, 0xc3], 1024)
  const s = structure(bytes, 'Windows PE'),
    image = codeMap(bytes, s)
  if (typeof image === 'string') throw Error(image)
  const backend = intel()
  try {
    const rows = disassemble(
      { bytes: bytes.slice(1024, 1031), offset: 1024, va: 0x140001200n, bits: 64 },
      backend,
    ).rows
    const records = functions(image, s, rows, [])
    const links = references(image, rows, records, [], []).links
    expect(links[0]).toMatchObject({ kind: 'Call', to: undefined })
    expect(links[1]).toMatchObject({
      kind: 'Import slot',
      to: { offset: 642, label: 'training.dll · ReadRecord' },
    })
    expect(links.find((e) => e.from.label === 'ReviewRecord')).toMatchObject({ to: { offset: 1024 } })
  } finally {
    backend.free()
  }
})
