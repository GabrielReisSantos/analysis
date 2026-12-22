import { it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { manifest } from '../../src/app/library'
import { files } from '../../src/app/fixtures'
import { exercises } from '../../src/engines/teaching'
import { extract } from '../../src/engines/strings'
import { entropy } from '../../src/engines/metrics'
import { differences } from '../../src/engines/compare'
import { identify } from '../../src/engines/identification'
import { structure } from '../../src/engines/structure'
import { codeMap, resolve } from '../../src/engines/re/mapping'
import { disassemble } from '../../src/engines/re/decoder'
import { intel } from '../../src/engines/re/iced'
import { functions } from '../../src/engines/re/functions'
import { references } from '../../src/engines/re/references'
import { callIndex } from '../../src/engines/re/calls'
import { controlFlow } from '../../src/engines/re/control'
import { guide } from '../../src/engines/re/guide'

const sha = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex')
it('covers every fixture exactly once', () => {
  expect(manifest.map((s) => s.id).sort()).toEqual([...Object.keys(files), 'emulator'].sort())
})
it.each(manifest)('pins $name and checks independently reviewed results', async (s) => {
  expect(s.workspaces.length).toBeGreaterThan(0)
  if (s.id === 'emulator') {
    expect([sha(JSON.stringify(exercises))]).toEqual(s.sha256)
    return
  }
  const bytes = await Promise.all(files[s.id]().map((f) => f.bytes()))
  expect(bytes.map(sha)).toEqual(s.sha256)
  const [b] = bytes
  if (s.id === 'comparison') {
    expect(differences(b, bytes[1])).toEqual({
      changed: 3,
      count: 2,
      ranges: [
        { offset: 9, size: 1 },
        { offset: 32, size: 2 },
      ],
    })
    return
  }
  if (s.id === 'invoice') {
    const scan = extract(b)
    expect(scan.rows).toContainEqual(expect.objectContaining({ offset: 77, value: 'invoice-2048.pdf' }))
    expect(scan.indicators.find((i) => i.value === '192.0.2.42')?.count).toBe(33)
    expect(entropy(b, 4096).blocks[1]).toBeGreaterThan(7.8)
    return
  }
  if (s.id === 'unicode') {
    const { rows } = extract(b)
    expect(rows).toContainEqual(
      expect.objectContaining({ encoding: 'UTF-8', offset: 0, value: 'Résumé · Αθήνα' }),
    )
    expect(rows).toContainEqual(
      expect.objectContaining({ encoding: 'UTF-16LE', offset: 66, value: 'Invoice approved' }),
    )
    return
  }
  // GNU objdump -hf -d -Mintel, object .text extracted with objcopy.
  const pe = s.id === 'pe64' || s.id === 'pe32'
  const identity = identify(b, '')
  expect(identity.arch).toBe(pe ? s.architecture : s.architecture + ' / 64 bit')
  const headers = structure(b, identity.format)
  const image = codeMap(b, headers)
  if (typeof image === 'string') throw Error(image)
  expect(image.format).toBe(s.format)
  const va = s.id === 'pe64' ? 0x140001000n : 0x401000n
  const offset = pe ? 512 : 288
  const [size, expected] = (
    {
      linux: [13, '10a13bf421a5e6bd4e3b4d7a270bd973e8c4c4bc5763f3043dbfbe15af267575'],
      count: [39, '3d4928c81f888638a10dd6aaecdc3cb6f0898d32252199408e93665d05a5fe43'],
      conditional: [17, '4acdee925fc1f365f3a5ecb649daf152e8fd198395f419d4e9eb1bdc278e0c8e'],
      procedure: [16, '31ca8cfcd1930de40789f8ae3aaccccbfb9760431d1e9233fb5552269443765a'],
      addition: [16, '4decfbb31b255e65ca1795dd85721811eef842dd0af8bf271b91c0a3ecacaa9f'],
    } as const
  )[s.id === 'pe64' || s.id === 'pe32' ? 'addition' : s.id]
  expect(image.sections).toMatchObject([{ offset, va, size }])
  expect(image.entry).toBe(va + (s.id === 'linux' ? 4n : 0n))
  expect(resolve(image, 'VA', va + BigInt(size))).toBeUndefined()
  if (pe) {
    expect(image.mapped[1]).toMatchObject({ name: '.idata', offset: 1024, va: va + 4096n, size: 160 })
    expect(
      headers.symbols.some(
        (f) =>
          f.value === 'ReadRecord' &&
          f.symbol?.kind === 'Import' &&
          f.symbol.library === 'training.dll',
      ),
    ).toBe(true)
  }
  const text = b.slice(offset, offset + size)
  expect(sha(text)).toBe(expected)
  const d = intel()
  try {
    const { rows, stop } = disassemble({ bytes: text, bits: image.bits, offset, va }, d)
    expect(stop).toBeUndefined()
    const lesson = guide(sha(b), rows)!
    expect(lesson.id).toBe(s.id)
    const sourceHashes = {
      conditional: '86c632ae572b75f80eef1bf10f0953648e905044d2afd8b3aaaeb991c7bcc908',
      linux: 'a58b668283885d7337d07eb2f9d8514e78e901fd9f9dddfa55c5747e07a9a192',
      procedure: '151c5944fd635bd4f56aa5f02f77a3ae216c7322b253a30b0e457caf154aa44f',
      count: '70dbca477b7f4c495d940c6ecaf597ee9bdef381a40d0076b660a0a11f90c53d',
      addition: '145af4d93280abf608cf822a57710b31efb8672a6a6a43e9c9e63e1d6060dd25',
    }
    expect(sha(lesson.source)).toBe(
      sourceHashes[s.id === 'pe64' || s.id === 'pe32' ? 'addition' : s.id],
    )
    if (s.id === 'count') {
      const graph = controlFlow(rows, [], va + 4n)
      expect(
        graph.blocks.find((b) => b.rows.at(-1)?.mnemonic === 'jne')?.edges.map((e) => e.target),
      ).toEqual([va + 16n, va + 23n])
      expect(graph.incomplete).toBe(false)
    }
    for (const row of rows) expect(resolve(image, 'VA', row.va)?.offset).toBe(row.offset)
    for (const q of lesson.quiz) {
      expect(rows.some((r) => r.offset === offset + q.at)).toBe(true)
      expect(q.answers[q.correct]).toBeTruthy()
    }
    const records = functions(image, headers, rows, [])
    const { links } = references(image, rows, records, [], [])
    const pairs = links
      .filter((l) => l.kind === 'Call' || l.kind === 'Branch')
      .map((l) => [l.from.offset - offset, l.to!.offset - offset])
    if (s.id === 'count')
      expect(pairs).toEqual([
        [6, 36],
        [21, 16],
        [26, 38],
        [30, 0],
      ])
    else if (s.id === 'linux' || s.id === 'procedure') {
      expect(pairs).toEqual(s.id === 'linux' ? [[4, 0]] : [[0, 6]])
      expect(callIndex(records, links).edges.map((e) => e.kind)).toEqual(['Direct'])
    } else {
      expect(pairs).toEqual(s.id === 'conditional' ? [[3, 11]] : [[11, 15]])
      expect(controlFlow(rows, records, va).blocks.map((b) => b.edges.map((e) => e.to))).toEqual(
        s.id === 'conditional' ? [[2, 1], [], []] : [[2, 1], [2], []],
      )
    }
    expect(guide(sha(b), rows.slice(1))).toBeUndefined()
    const changed = b.slice()
    changed[offset] ^= 1
    expect(guide(sha(changed), rows)).toBeUndefined()
    rows[0].size++
    expect(guide(sha(b), rows)).toBeUndefined()
  } finally {
    d.free()
  }
})
