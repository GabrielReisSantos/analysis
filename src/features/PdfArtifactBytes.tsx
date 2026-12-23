import { useEffect, useRef, useState } from 'react'
import type { Workspace } from '../app/model'
import type { FormatAnalysis, ByteLocation } from '../engines/formats/model'
import { hex } from '../engines/binary'
import { Pager, Save } from '../components/common'
export function ArtifactBytes({
  analysis,
  location,
  w,
  close,
}: {
  analysis: FormatAnalysis
  location: ByteLocation
  w: Workspace
  close: () => void
}) {
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    panel.current?.scrollIntoView({ block: 'start' })
    panel.current?.focus()
  }, [])
  const owner = analysis.artifacts.find((a) => a.id === location.artifactId)!,
    bytes = owner.id === analysis.rootId ? w.data.bytes : owner.bytes!
  const [page, setPage] = useState(0),
    start = location.offset + page * 256,
    end = Math.min(start + 256, location.offset + location.size)
  const lines = []
  for (let at = start; at < end; at += 16) {
    const row = bytes.subarray(at, Math.min(at + 16, end))
    lines.push(
      hex(at) +
        '  ' +
        [...row]
          .map((b) => hex(b, 2))
          .join(' ')
          .padEnd(47) +
        '  ' +
        [...row].map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join(''),
    )
  }
  let ancestor = owner
  while (ancestor.origin && ancestor.origin.kind !== 'file')
    ancestor = analysis.artifacts.find((a) => a.id === ancestor.parentId)!
  const encoded = ancestor.origin?.kind === 'file' ? ancestor.origin : undefined
  return (
    <section ref={panel} tabIndex={-1} className="panel pdf-bytes" aria-label="Artifact byte inspector">
      <div className="tools">
        <h2>Artifact bytes · {owner.name}</h2>
        <button onClick={close}>Close byte inspector</button>
      </div>
      <p>
        {location.kind} offset 0x{hex(location.offset)} · {location.size} B · parent{' '}
        {analysis.artifacts.find((a) => a.id === owner.parentId)?.name ?? 'None'}
      </p>
      <p>
        {owner.transformations
          .map((t) => t.method + ' (' + t.inputBytes + ' → ' + t.outputBytes + ' B)')
          .join(' → ') || 'Copied bytes; see parent lineage.'}
      </p>
      {location.kind === 'file' ? (
        <div className="tools">
          <button onClick={() => w.jump(location)}>Open original Hex</button>
          <Save w={w} span={location} label="PDF source bytes" />
        </div>
      ) : (
        <p>
          These are artifact coordinates.{' '}
          {encoded && (
            <button onClick={() => w.jump(encoded)}>
              Open encoded parent in Hex · 0x{hex(encoded.offset)}
            </button>
          )}
        </p>
      )}
      <pre className="pdf-hex">{lines.join('\n') || 'Empty selection'}</pre>
      {location.size > 256 && <Pager page={page} total={location.size} size={256} set={setPage} />}
      <details>
        <summary>Inert text preview · first 4,096 bytes of this selection</summary>
        <pre className="sourceText">
          {new TextDecoder().decode(
            bytes.subarray(
              location.offset,
              Math.min(location.offset + 4096, location.offset + location.size),
            ),
          )}
        </pre>
      </details>
    </section>
  )
}
