import type { FormatAnalysis } from '../engines/formats/model'
import { entry, pdfName } from '../engines/formats/pdf/syntax'
const objectId = (o: { number: number; generation: number }) => o.number + ' ' + o.generation
export function PdfReferenceGraph({
  analysis,
  select,
}: {
  analysis: FormatAnalysis
  select: (id: string) => void
}) {
  const objects = analysis.pdf!.objects.filter((o) => o.active).slice(0, 32)
  const positions = new Map(
    objects.map((o, i) => [o.evidenceId, { x: 24 + (i % 4) * 190, y: 32 + Math.floor(i / 4) * 84 }]),
  )
  const edges = analysis.relationships
    .filter((r) => r.type === 'references' && r.to && positions.has(r.from) && positions.has(r.to))
    .slice(0, 64)
  return (
    <section>
      <h2>Object reference graph</h2>
      <p>
        First {objects.length} active objects and {edges.length} references. Select a node to inspect
        it. The list below retains unresolved references and all bounded results.
      </p>
      <div className="tablebox">
        <svg
          className="pdf-graph"
          role="group"
          aria-label="PDF object reference graph"
          width={800}
          height={Math.max(120, Math.ceil(objects.length / 4) * 84 + 32)}
          viewBox={'0 0 800 ' + Math.max(120, Math.ceil(objects.length / 4) * 84 + 32)}
        >
          {edges.map((r) => {
            const a = positions.get(r.from)!,
              b = positions.get(r.to!)!
            return (
              <path
                key={r.id}
                d={'M ' + (a.x + 76) + ' ' + (a.y + 24) + ' L ' + (b.x + 76) + ' ' + (b.y + 24)}
              >
                <title>
                  Object {analysis.pdf!.objects.find((o) => o.evidenceId === r.from)?.number} references
                  object {analysis.pdf!.objects.find((o) => o.evidenceId === r.to)?.number}
                </title>
              </path>
            )
          })}
          {objects.map((o) => {
            const p = positions.get(o.evidenceId)!
            return (
              <g
                key={o.evidenceId}
                role="button"
                tabIndex={0}
                aria-label={'Inspect PDF object ' + objectId(o)}
                onClick={() => select(o.evidenceId)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    select(o.evidenceId)
                  }
                }}
              >
                <rect x={p.x} y={p.y} width={152} height={48} rx={6} />
                <text x={p.x + 12} y={p.y + 20}>
                  Object {objectId(o)}
                </text>
                <text className="pdf-node-type" x={p.x + 12} y={p.y + 37}>
                  {(pdfName(entry(o.value, 'Type')) ?? o.value.kind).slice(0, 20)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </section>
  )
}
