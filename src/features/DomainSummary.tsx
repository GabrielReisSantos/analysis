import type { UrlReview } from '../engines/url'
import { calendarAge, historyOf } from '../engines/passive'
import { defang } from '../engines/indicators'
import { Details, Copy } from '../components/common'

function quantity(count: number, noun: string) {
  return count + ' ' + noun + (count === 1 ? '' : 's')
}

export function summaryOf(source: UrlReview) {
  const { result: r, passive: data = {} } = source
  const root = r.parts.registrable
  const { rdap, certs, history } = data
  const reports =
    history?.entries.filter((x) => ['malware', 'phishing', 'blocklist'].includes(x.kind)) ?? []
  const dns = Object.values(data.live ?? {}).reduce(
    (n, x) => n + x.rows.length,
    history?.rows.length ?? 0,
  )
  const coverage = [
    ['Registration', !!rdap],
    ['Certificates', !!certs?.length],
    ['DNS', dns > 0],
    ['Reputation', !!reports.length],
    ['Historical presence', history?.entries.some((o) => o.kind === 'hosting' || o.kind === 'website')],
  ] as const
  const missing = coverage.filter(([, ok]) => !ok).map(([name]) => name)
  const age = calendarAge(rdap?.registered ?? '')
  const findings = r.observations.map((x) => ({
    ...x,
    source: 'Local parser',
    time: source.inspected,
    confidence: 'Heuristic · low confidence in intent',
  }))
  if (rdap?.registered)
    findings.push({
      title: 'Registration recency',
      explanation:
        'Recorded age ' + age + '. Registration does not establish ownership duration or website age.',
      source: rdap.source,
      time: rdap.loaded,
      confidence: 'Recorded field · confidence unverified',
    })
  if (certs?.length)
    findings.push({
      title: 'Certificate observations',
      explanation:
        quantity(certs.length, 'distinct record') +
        '. Earliest observation ' +
        (historyOf(data).earliest || 'unknown') +
        '. History cannot establish current TLS validity.',
      source: data.ctSource ?? 'Imported CT',
      time: data.ctLoaded ?? '',
      confidence: 'Historical record · unverified source coverage',
    })
  const live = Object.values(data.live ?? {})
  if (live.length)
    findings.push({
      title: 'Live DNS evidence',
      explanation:
        live.map((set) => set.query + ' · ' + set.status).join(', ') +
        '. Answers can change and do not establish control of a website.',
      source: 'Google Public DNS',
      time:
        live
          .map((set) => set.at)
          .sort()
          .at(-1) ?? '',
      confidence: 'Resolver response · unverified',
    })
  if (history?.entries.length)
    findings.push({
      title: 'Historical observations',
      explanation:
        quantity(history.entries.length, 'observation') +
        ' including ' +
        quantity(reports.length, 'reputation report') +
        '. ' +
        [...new Set(history.entries.map((e) => e.kind))].join(', ') +
        '. Review the source and dates before acting.',
      source: defang(history.source),
      time: history.loaded,
      confidence: 'Source claim · unverified',
    })
  return { root, missing, coverage, age, findings, dns, reports }
}

export function DomainSummary({ source }: { source: UrlReview }) {
  const { age, dns, reports, missing, coverage } = summaryOf(source)
  const data = source.passive
  const stats = [
    ['Registrable domain', defang(source.result.parts.registrable) || 'Unknown'],
    ['Registration age', age],
    ['Registration status', defang(data?.rdap?.status[0] ?? '') || 'Unknown'],
    ['Certificate history', data?.certs ? quantity(data.certs.length, 'record') : 'Unknown'],
    ['DNS records', dns ? quantity(dns, 'answer') : data?.live ? 'No matching answers' : 'Unavailable'],
    ['Reputation', reports.length ? quantity(reports.length, 'report') : 'Unknown'],
    ['Target contact', data?.live ? 'No direct contact' : 'None'],
    ['Evidence coverage', coverage.length - missing.length + ' / ' + coverage.length + ' categories'],
  ]
  return (
    <dl className="domainStats">
      {stats.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
          {label === 'Evidence coverage' && (
            <progress
              aria-label="Evidence categories available"
              value={coverage.length - missing.length}
              max={coverage.length}
            />
          )}
        </div>
      ))}
    </dl>
  )
}
export function Assessment({
  source,
  bookmark,
}: {
  source: UrlReview
  bookmark: (title: string, value: string, limits: string) => void
}) {
  const { result: r } = source
  const { findings, missing } = summaryOf(source)
  return (
    <div className="casegrid">
      <section className="panel">
        <h2>Observed structure</h2>
        <p>Directly parsed · High confidence in the supplied text · {source.inspected}</p>
        <Details
          entries={{
            Hostname: defang(r.host),
            'Registrable domain': defang(r.parts.registrable) || 'Unavailable',
            Subdomain: defang(r.parts.subdomain) || 'None',
            'Public suffix': defang(r.parts.suffix) || 'Unavailable',
            'Protocol / port': r.scheme + ' / ' + r.port,
            Path: r.path,
            Credentials: r.credentials ? 'Present · withheld' : 'None',
            Query: r.count + ' inspected · ' + r.sensitive + ' sensitive names',
          }}
        />
        <Copy value={defang(r.host)} label="Copy defanged host" />
        <h3>Nested URLs</h3>
        {r.nested.length ? (
          r.nested.map((v, i) => <code key={i}>{v}</code>)
        ) : (
          <p>No embedded destination found within the inspection limits.</p>
        )}
        <h3>Evidence gaps</h3>
        <p>
          {missing.length
            ? missing.join(' · ')
            : 'All categories have records. Completeness is unknown.'}
        </p>
        <p>Missing intelligence does not establish safety. Coverage counts categories with records.</p>
      </section>
      <section className="panel">
        <h2>Investigation findings · {findings.length}</h2>
        {!findings.length && (
          <p>No matching heuristic or historical observation. This does not establish safety.</p>
        )}
        {findings.map((f) => (
          <div className="ref" key={f.title}>
            <strong>{f.title}</strong>
            <p>{f.explanation}</p>
            <small>
              {f.confidence} · {f.source} · {f.time}
            </small>
            <div>
              <button
                onClick={() =>
                  bookmark(f.title, f.explanation, [f.confidence, f.source, f.time].join(' · '))
                }
              >
                Bookmark finding
              </button>
            </div>
          </div>
        ))}
        <h3>Recommended checks</h3>
        <ul>
          <li>Compare the registrable domain with trusted organisational records.</li>
          {r.sensitive || r.credentials ? (
            <li>Keep the original private. Review exposed credentials or tokens for revocation.</li>
          ) : null}
          {r.nested.length || r.shortener ? (
            <li>Verify the sender and intended destination out of band. Avoid opening links.</li>
          ) : null}
          <li>
            Compare registration, certificate and report dates. Confirm source coverage before drawing
            conclusions.
          </li>
        </ul>
      </section>
    </div>
  )
}
