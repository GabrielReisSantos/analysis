import type { FormatAnalysis } from '../engines/formats/model'

export function FormatCoverage({ analysis }: { analysis: FormatAnalysis }) {
  return (
    <details className="format-coverage">
      <summary>Format parsing coverage · {analysis.coverage}</summary>
      <p>
        {analysis.parser.name} · parser {analysis.parser.id} / {analysis.parser.version}. Recognizing a
        signature does not establish parsing or extraction support.
      </p>
      <div className="tablebox">
        <table aria-label="Format capabilities">
          <thead>
            <tr>
              <th>Capability</th>
              <th>Status</th>
              <th>Limitations</th>
            </tr>
          </thead>
          <tbody>
            {analysis.parser.capabilities.map((c) => (
              <tr key={c.id}>
                <td>{c.label}</td>
                <td>{c.status}</td>
                <td>{c.limitations.join(' ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {analysis.artifacts.length} artifacts · {analysis.evidence.length} retained format observations.
        Resource counters are charged work, not a guarantee of browser heap usage.
      </p>
      {analysis.warnings.map((w, i) => (
        <p key={i}>
          {w.code} · {w.message}
        </p>
      ))}
    </details>
  )
}
