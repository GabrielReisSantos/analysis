import type { Workspace } from '../app/model'
import { download } from '../components/common'
import { hex } from '../engines/binary'
export function PdfFindings({ w }: { w: Workspace }) {
  const model = w.data.formatAnalysis!,
    findings = model.pdfFindings ?? []
  return (
    <section aria-label="PDF format findings">
      <div className="tools">
        <h2>PDF observations · {findings.length}</h2>
        <a href="#structure">Inspect PDF evidence →</a>
        <button
          onClick={() =>
            download(
              { schema: 'bas-pdf-findings/1', sha256: model.sha256, parser: model.parser, findings },
              'pdf-findings',
            )
          }
        >
          Export PDF findings JSON
        </button>
      </div>
      <p>
        Capabilities and declarations are separate from analyst conclusions. These observations do not
        establish malicious behavior.
      </p>
      {findings.map((f, i) => (
        <details className="finding" key={i}>
          <summary>
            <span className={'level ' + f.severity}>{f.severity}</span>
            <strong>{f.title}</strong>
            <code>{f.ruleId}</code>
          </summary>
          <div>
            <h3>Observed evidence</h3>
            <p>{f.explanation}</p>
            <p>Benign possibility · {f.alternative}</p>
            <p>{f.limitations}</p>
            <p>
              {f.confidence} confidence · {f.ruleId} v{f.ruleVersion}
            </p>
            {f.source && (
              <p>
                {f.source.kind} 0x{hex(f.source.offset)} + {f.source.size} B{' '}
                {f.source.kind === 'file' && (
                  <button onClick={() => w.jump(f.source!)}>Inspect original bytes</button>
                )}
              </p>
            )}
            {f.source?.kind !== 'file' && (
              <p>
                Inspect the named artifact in PDF Inspector; decoded positions are not original file
                offsets.
              </p>
            )}
          </div>
        </details>
      ))}
    </section>
  )
}
