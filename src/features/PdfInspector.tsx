import { ArtifactBytes } from './PdfArtifactBytes'
import { PdfReferenceGraph } from './PdfReferenceGraph'
import { useState } from 'react'
import type { Workspace } from '../app/model'
import type { ByteLocation } from '../engines/formats/model'
import type { PdfDetails, PdfObject } from '../engines/formats/pdf/model'
import { entry, pdfName } from '../engines/formats/pdf/syntax'
import { hex } from '../engines/binary'
import { defang } from '../engines/indicators'
import { Copy, Details, Pager } from '../components/common'
import { FormatCoverage } from './FormatCoverage'
import '../styles/pdf.css'
const tabs = [
  'Overview',
  'Metadata',
  'Objects',
  'References',
  'Streams',
  'Actions & JavaScript',
  'Attachments',
  'Decoded text',
  'Indicators',
] as const
type Tab = (typeof tabs)[number]
export function PdfSummary({ pdf, link = true }: { pdf: PdfDetails; link?: boolean }) {
  return (
    <section className="panel pdf-summary" aria-label="PDF summary">
      <div className="tools">
        <h2>PDF {pdf.version}</h2>
        {link && <a href="#structure">Open PDF Inspector →</a>}
      </div>
      <p>
        {pdf.pages ?? 'Unknown'} parsed pages · {pdf.objects.length} objects · {pdf.actions.length}{' '}
        actions · {pdf.attachments.length} attachments
      </p>
      <p>Encryption · {pdf.encryption}. Actions are declarations; no document code was executed.</p>
    </section>
  )
}
function objectId(o: PdfObject) {
  return o.number + ' ' + o.generation
}
export function PdfInspector({ w, initial = 'Overview' }: { w: Workspace; initial?: Tab }) {
  const analysis = w.data.formatAnalysis!,
    pdf = analysis.pdf!
  const [tab, setTab] = useState<Tab>(initial),
    [query, search] = useState(''),
    [page, setPage] = useState(0)
  const [object, chooseObject] = useState<string>(),
    [location, inspect] = useState<ByteLocation>()
  const change = (value: Tab) => {
    setTab(value)
    search('')
    setPage(0)
    chooseObject(undefined)
  }
  const match = (...v: unknown[]) => v.join(' ').toLowerCase().includes(query.toLowerCase())
  const rows =
    tab === 'Objects'
      ? pdf.objects.filter(
          (o) =>
            match(objectId(o), pdfName(entry(o.value, 'Type')), o.active ? 'active' : 'inactive') &&
            (!object || objectId(o) === object),
        )
      : []
  const indicators = (analysis.indicators ?? []).filter((i) =>
    match(i.original, i.category, i.classification, i.purpose),
  )
  const streams = pdf.objects.filter(
    (o) =>
      o.stream &&
      match(
        objectId(o),
        o.stream.filters.map((f) => f.name),
        o.stream.coverage,
      ),
  )
  const relationships = analysis.relationships.filter((r) => r.type === 'references')
  const total =
    tab === 'Objects'
      ? rows.length
      : tab === 'Indicators'
        ? indicators.length
        : tab === 'References'
          ? relationships.length
          : tab === 'Streams'
            ? streams.length
            : 0
  const index = Math.min(page, Math.max(0, Math.ceil(total / 25) - 1))
  const source = (s: ByteLocation, label = 'Inspect bytes') => (
    <button onClick={() => inspect(s)}>
      {label} · {s.kind} 0x{hex(s.offset)} + {s.size} B
    </button>
  )
  const selectObject = (evidenceId: string | undefined) => {
    const o = pdf.objects.find((o) => o.evidenceId === evidenceId)
    if (o) {
      change('Objects')
      chooseObject(objectId(o))
    }
  }
  return (
    <div className="pdf-inspector">
      <div className="tools">
        <h1>PDF Inspector</h1>
        <a href="#findings">Findings →</a>
        <a href="#reports">Report →</a>
      </div>
      <p>
        Inert structural inspection · parser {analysis.parser.id} / {analysis.parser.version}. Decoded
        positions belong to their named artifact.
      </p>
      <div className="tools tabs" aria-label="PDF views">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => change(t)}>
            {t}
          </button>
        ))}
      </div>
      {analysis.warnings.length > 0 && (
        <details className="panel warn">
          <summary>{analysis.warnings.length} coverage warnings</summary>
          {analysis.warnings.map((w, i) => (
            <p key={i}>
              {w.code} · {w.message}
            </p>
          ))}
        </details>
      )}
      {tab === 'Overview' && (
        <>
          <PdfSummary pdf={pdf} link={false} />
          <Details
            entries={{
              'Catalog object': pdf.catalog ?? 'Unresolved',
              'Parsed / declared pages':
                (pdf.pages ?? 'Unknown') + ' / ' + (pdf.declaredPages ?? 'Unknown'),
              'Cross-reference sections':
                pdf.xref.tables +
                ' tables · ' +
                pdf.xref.streams +
                ' streams · ' +
                pdf.revisions +
                ' revisions',
              'Cross-reference coverage': pdf.xref.valid
                ? 'Parsed supported sections; see warnings'
                : 'Recovery only; active-object interpretation is uncertain',
              Encryption: pdf.encryption,
              Artifacts: analysis.artifacts.length + ' including original file',
              Evidence: analysis.evidence.length + ' retained observations',
            }}
          />
          <p>
            Page counts describe inspected structures. No visual rendering, action execution, signature
            trust or C2PA authenticity verification is performed.
          </p>
          <FormatCoverage analysis={analysis} />
        </>
      )}
      {tab === 'Metadata' && (
        <section>
          <h2>Declared document metadata</h2>
          {pdf.metadata.map((m, i) => (
            <div className="panel" key={i}>
              <strong>{m.label}</strong>
              <p>{m.value}</p>
              {source(m.source)}
            </div>
          ))}
          {!pdf.metadata.length && (
            <p>
              No supported document information dictionary was resolved. XMP interpretation is not
              implemented.
            </p>
          )}
        </section>
      )}
      {['Objects', 'Streams', 'Indicators'].includes(tab) && (
        <div className="tools">
          <input
            type="search"
            aria-label="Search PDF records"
            value={query}
            maxLength={256}
            placeholder="Filter these records"
            onChange={(e) => {
              search(e.target.value)
              setPage(0)
            }}
          />
          <span>{total} records</span>
          {object && <button onClick={() => chooseObject(undefined)}>Show all objects</button>}
        </div>
      )}
      {tab === 'Objects' &&
        rows.slice(index * 25, (index + 1) * 25).map((o) => (
          <details className="panel" key={o.evidenceId} open={object === objectId(o) || undefined}>
            <summary>
              Object {objectId(o)} · {pdfName(entry(o.value, 'Type')) ?? o.value.kind} ·{' '}
              {o.active ? 'active' : 'inactive / superseded'}
            </summary>
            <p>
              {o.objectStream
                ? 'Object stream ' + o.objectStream.container + ' · index ' + o.objectStream.index
                : 'Indirect object'}{' '}
              · {o.source.kind} coordinates
            </p>
            {source(o.source)}
            {o.value.kind === 'dict' && (
              <dl>
                {o.value.entries.slice(0, 32).map((e, i) => (
                  <div key={i}>
                    <dt>/{e.key.value}</dt>
                    <dd>
                      {e.value.kind === 'ref'
                        ? e.value.object + ' ' + e.value.generation + ' R'
                        : e.value.kind === 'name'
                          ? '/' + e.value.value
                          : e.value.kind}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {o.stream && (
              <p>
                Stream · {o.stream.coverage} ·{' '}
                {o.stream.filters.map((f) => f.name).join(' → ') || 'No filters'} {o.stream.error}
              </p>
            )}
          </details>
        ))}
      {tab === 'References' && (
        <>
          <PdfReferenceGraph analysis={analysis} select={selectObject} />
          <h2>Object relationship list</h2>
          <p>
            Each row is a directed parsed reference. Unresolved targets remain visible. This list also
            provides keyboard navigation between objects.
          </p>
          <div className="tablebox">
            <table aria-label="PDF object references">
              <thead>
                <tr>
                  <th>From object</th>
                  <th>Relationship</th>
                  <th>To object / unresolved reference</th>
                </tr>
              </thead>
              <tbody>
                {relationships.slice(index * 25, (index + 1) * 25).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <button onClick={() => selectObject(r.from)}>
                        {analysis.evidence.find((e) => e.id === r.from)?.objectId ?? 'Unknown'}
                      </button>
                    </td>
                    <td>references →</td>
                    <td>
                      {r.to ? (
                        <button onClick={() => selectObject(r.to)}>
                          {analysis.evidence.find((e) => e.id === r.to)?.objectId ?? 'Artifact'}
                        </button>
                      ) : (
                        r.unresolved + ' · unresolved'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {tab === 'Streams' &&
        streams.slice(index * 25, (index + 1) * 25).map((o) => {
          const s = o.stream!,
            artifact = analysis.artifacts.find((a) => a.id === s.artifactId)
          return (
            <section className="panel" key={o.evidenceId}>
              <h2>Stream {objectId(o)}</h2>
              <p>
                {s.filters.map((f) => f.name).join(' → ') || 'Unfiltered bytes'} · {s.coverage}
              </p>
              {s.source && source(s.source, 'Encoded source')}
              {artifact &&
                source(
                  {
                    kind: artifact.coordinateSpace,
                    artifactId: artifact.id,
                    offset: 0,
                    size: artifact.byteLength,
                  },
                  'Inspect extracted stream',
                )}
              <p>
                {s.error ??
                  (artifact ? artifact.byteLength + ' extracted bytes' : 'No extracted content')}
              </p>
            </section>
          )
        })}
      {tab === 'Actions & JavaScript' && (
        <>
          <h2>Declared actions</h2>
          <p>
            Structural capabilities do not prove malicious behavior. Source text stays inert.
            Comment-only means the complete bounded text contains only comments and whitespace.
          </p>
          {pdf.actions.map((a, i) => (
            <section className="panel" key={i}>
              <h3>
                {a.kind} · object {a.object}
              </h3>
              <p>
                {a.automatic ? 'Referenced by an automatic trigger' : 'No resolved automatic trigger'}
                {a.target ? ' · target ' + defang(a.target) : ''}
              </p>
              {a.javascript && <p>JavaScript inspection · {a.javascript}</p>}
              {a.text !== undefined && (
                <pre className="sourceText">
                  {a.text.slice(0, 4096)}
                  {a.text.length > 4096 ? '\n[Display clipped; inspect artifact bytes]' : ''}
                </pre>
              )}
              {a.artifactId && (
                <button
                  onClick={() => {
                    const owner = analysis.artifacts.find((x) => x.id === a.artifactId)!
                    inspect({
                      kind: owner.coordinateSpace,
                      artifactId: owner.id,
                      offset: 0,
                      size: owner.byteLength,
                    })
                  }}
                >
                  Inspect source artifact
                </button>
              )}
            </section>
          ))}
          {!pdf.actions.length && (
            <p>No supported actions were resolved within inspected structures.</p>
          )}
        </>
      )}
      {tab === 'Attachments' && (
        <>
          <h2>Embedded artifacts</h2>
          <p>
            Declared files remain local bytes. Names and C2PA declarations are untrusted metadata.
            Content Credentials authenticity is unverified.
          </p>
          {pdf.attachments.map((a, i) => (
            <section className="panel" key={i}>
              <h3>{a.name}</h3>
              <p>
                {a.role === 'provenance'
                  ? 'Declared C2PA provenance · authenticity unverified'
                  : 'Embedded file'}{' '}
                · {a.coverage}
              </p>
              <p>
                Filespec {a.object} → stream {a.streamObject}
              </p>
              <p>{a.description}</p>
              {a.artifactId && (
                <button
                  onClick={() => {
                    const owner = analysis.artifacts.find((x) => x.id === a.artifactId)!
                    inspect({
                      kind: owner.coordinateSpace,
                      artifactId: owner.id,
                      offset: 0,
                      size: owner.byteLength,
                    })
                  }}
                >
                  Inspect attachment bytes
                </button>
              )}
            </section>
          ))}
          {!pdf.attachments.length && <p>No supported embedded file specifications were resolved.</p>}
        </>
      )}
      {tab === 'Decoded text' && (
        <section>
          <h2>Literal-only decoded text</h2>
          <p>
            A bounded Base64 text pass preserves each encoded source and child artifact. No code is
            evaluated and transformations are not applied recursively.
          </p>
          {pdf.decodedLiterals.map((d, i) => (
            <div className="panel" key={i}>
              <strong>{d.method}</strong>
              <pre className="sourceText">{d.preview}</pre>
              {source(d.source, 'Encoded literal')}
              <button
                onClick={() => {
                  const owner = analysis.artifacts.find((a) => a.id === d.artifactId)!
                  inspect({
                    kind: owner.coordinateSpace,
                    artifactId: owner.id,
                    offset: 0,
                    size: owner.byteLength,
                  })
                }}
              >
                Inspect decoded literal
              </button>
            </div>
          ))}
          {!pdf.decodedLiterals.length && <p>No supported literal text candidates were decoded.</p>}
        </section>
      )}
      {tab === 'Indicators' && (
        <>
          <h2>Contextual indicators</h2>
          <p>
            PDF names are structural tokens. Reserved, documentation and provenance references are
            labelled separately. No destination is contacted; analyst confirmation remains separate.
          </p>
          {indicators.slice(index * 25, (index + 1) * 25).map((i) => (
            <details className="panel" key={i.id}>
              <summary>
                <span className="pdf-tag">{i.classification}</span> {i.category} ·{' '}
                <code>{i.defanged}</code>
              </summary>
              <p>{i.purpose}</p>
              <p>
                Artifact · {analysis.artifacts.find((a) => a.id === i.artifactId)?.name} ·{' '}
                {i.occurrences.length} retained occurrences
              </p>
              <Copy value={i.defanged} label="Copy defanged value" />
              {i.occurrences.slice(0, 25).map((o, j) => (
                <div key={j}>{source(o.source, 'Occurrence ' + (j + 1))}</div>
              ))}
              {i.occurrences.length > 25 && (
                <p>
                  First 25 locations shown; all retained locations are available in the PDF analysis
                  report.
                </p>
              )}
            </details>
          ))}
        </>
      )}
      {total > 25 && <Pager page={index} total={total} set={setPage} size={25} />}
      {['Objects', 'Streams', 'Indicators', 'References'].includes(tab) && !total && (
        <p>No matching records were retained. Review coverage warnings.</p>
      )}
      {location && (
        <ArtifactBytes
          key={location.artifactId + '@' + location.offset}
          analysis={analysis}
          location={location}
          w={w}
          close={() => inspect(undefined)}
        />
      )}
    </div>
  )
}
