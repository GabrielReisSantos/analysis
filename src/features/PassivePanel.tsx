import { type ReactNode, useLayoutEffect, useRef, useState, lazy, Suspense } from 'react'
import { Pick } from './Case'

import { readRecord, registration, certificates, historyOf, type Passive } from '../engines/passive'
import { ipRegistration } from '../engines/ipRegistry'
import { historical } from '../engines/domainRecords'
import type { UrlReview } from '../engines/url'
import { item } from '../engines/case'
import { defang } from '../engines/indicators'
import type { Studio } from '../app/useInvestigation'
import { limits } from '../security/policy'
import { Registration, Certificates, DnsView, Timeline, Reputation } from './RecordViews'
import { Assessment, DomainSummary, summaryOf } from './DomainSummary'
import { Copy } from '../components/common'

const Online = __ENRICHMENT__ ? lazy(() => import('./Online')) : null
const tabs = [
  'Overview',
  'URL Structure',
  'Registration',
  'Certificates',
  'DNS Records',
  'Email Security',
  'Reputation',
  'Historical Timeline',
  'Evidence',
  'Report',
] as const
type Tab = (typeof tabs)[number]
type ImportKind = 'ip' | 'rdap' | 'ct' | 'history'
export function PassivePanel({
  s,
  source,
  structure,
}: {
  s: Studio
  source: UrlReview
  structure: ReactNode
}) {
  const [mode, select] = useState('local')
  const [tab, go] = useState<Tab>('Overview')
  const [reading, read] = useState(false)
  const [error, warn] = useState('')
  const [json, paste] = useState('')
  const [kind, pick] = useState<ImportKind>('history')
  const generation = useRef(0)
  useLayoutEffect(
    () => () => {
      generation.current++
    },
    [],
  )
  const { result, passive, origin } = source
  const root = result.parts.registrable
  const data = passive ?? {}
  const { earliest, hostSeen } = historyOf(data)
  const summary = summaryOf(source)
  const overview = tab === 'Overview'
  const online = __ENRICHMENT__ && mode !== 'local'
  const host = defang(result.host)
  function update(patch?: Passive) {
    s.setUrl((prev) =>
      prev?.id === source.id
        ? {
            ...prev,
            passive: patch
              ? {
                  ...prev.passive,
                  ...patch,
                  ...((prev.passive?.network?.kind === 'history' && patch.history) ||
                  (prev.passive?.network?.kind === 'live' && (patch.live?.A || patch.live?.AAAA))
                    ? { network: undefined }
                    : {}),
                  ...(patch.live ? { live: { ...prev.passive?.live, ...patch.live } } : {}),
                }
              : undefined,
          }
        : prev,
    )
    s.record(
      patch?.rdap
        ? patch.rdap.source + ' reviewed'
        : patch?.network
          ? 'IP RDAP reviewed'
          : patch?.live
            ? 'Approved DNS response'
            : patch?.history
              ? 'Historical snapshot reviewed'
              : patch
                ? 'Certificate records reviewed'
                : 'Passive records cleared',
      origin?.sha256,
    )
  }
  function change(value: string) {
    generation.current++
    read(false)
    warn('')
    select(value)
  }
  async function load(input: File | string, type: ImportKind) {
    change('local')
    const n = generation.current
    read(true)
    try {
      if ((typeof input === 'string' ? input.length : input.size) > limits.intelligenceBytes)
        throw Error('Choose a JSON file of at most 1 MiB.')
      const bytes =
        typeof input === 'string'
          ? new TextEncoder().encode(input)
          : new Uint8Array(await input.arrayBuffer())
      if (n !== generation.current) return
      const x = readRecord(bytes)
      if (type === 'ip') {
        const rows = Object.values(data.live ?? {}).flatMap((d) => d.rows)
        const historicalRows = data.history?.rows ?? []
        update({ network: ipRegistration(x, rows, historicalRows) })
      } else
        update(
          type === 'rdap'
            ? { rdap: registration(x, result) }
            : type === 'ct'
              ? {
                  certs: certificates(x, result),
                  ctLoaded: new Date().toISOString(),
                  ctSource: 'Imported CT',
                }
              : { history: historical(x, root) },
        )
      paste('')
      if (tab === 'Evidence')
        go(
          type === 'ip'
            ? 'DNS Records'
            : type === 'rdap'
              ? 'Registration'
              : type === 'ct'
                ? 'Certificates'
                : 'Reputation',
        )
    } catch (e) {
      if (n === generation.current) warn(e instanceof Error ? e.message : 'Unable to read JSON.')
    } finally {
      if (n === generation.current) read(false)
    }
  }
  function bookmark(title: string, value: string, limitsText: string) {
    const evidence = item(
      'URL Intelligence',
      origin?.sha256 ?? '',
      origin ?? { offset: 0, size: 0 },
      title + ' · ' + host,
      [title, host, value].join(' · '),
      limitsText,
    )
    evidence.category = 'URL investigation'
    if (limitsText.includes('Heuristic')) evidence.confidence = 'Low'
    s.add(evidence)
  }
  const historicalSummary = [
    'Registration ' + (data.rdap?.registered || 'Unknown'),
    'Update ' + (data.rdap?.updated || 'Unknown'),
    'Expiration ' + (data.rdap?.expires || 'Unknown'),
    'CT records ' + (data.certs?.length ?? 'Unknown'),
    'Earliest CT observation ' + (earliest || 'Unknown'),
    'Exact hostname observed ' + (hostSeen || 'Unknown'),
    'Exact URL first seen Unknown',
    'DNS answers ' + (data.live || data.history?.rows.length ? summary.dns : 'Unknown'),
    'Reputation reports ' + (summary.reports.length || 'Unknown'),
  ].join(' · ')
  const provenance = [
    data.rdap?.source,
    data.ctSource,
    data.live ? 'Google Public DNS' : '',
    defang(data.history?.source ?? ''),
    'Unverified records. Historical dates cannot establish current TLS validity.',
  ]
    .filter(Boolean)
    .join(' · ')
  const bookmarkHistory = () => bookmark('Passive history', historicalSummary, provenance)
  const evidence = s.c.evidence.filter((e) => e.module === 'URL Intelligence')
  return (
    <div className="intelligenceCenter">
      <DomainSummary source={source} />
      <section className="panel passive">
        <div className="tools">
          <h2>Intelligence sources</h2>
          <div className="spacer" />
          <label>
            Mode{' '}
            <select
              aria-label="Intelligence mode"
              value={mode}
              onChange={(e) => change(e.target.value)}
            >
              <option value="local">Local Only</option>
              {__ENRICHMENT__ && <option value="dashboard">Passive records + Live DNS</option>}
              <option value="online">Passive Intelligence</option>
              {__ENRICHMENT__ && <option value="live">Optional Live DNS</option>}
            </select>
          </label>
        </div>
        {!root ? (
          <p>Registration and certificate imports require a hostname with a registrable domain.</p>
        ) : Online && online ? (
          <Suspense fallback={<p>Loading approval controls…</p>}>
            <Online key={mode} target={result} mode={mode} save={update} />
          </Suspense>
        ) : (
          <p>
            {__ENRICHMENT__
              ? 'No external lookups. Choose Passive Intelligence for registration and certificates or Optional Live DNS for resolver queries.'
              : mode === 'online'
                ? 'Passive Intelligence is import-only in this edition. Choose matching RDAP or certificate JSON, or paste a historical snapshot under Evidence.'
                : 'This edition makes no external lookups. Use local records or paste JSON under Evidence.'}
          </p>
        )}
        {root && !online && (
          <div className="tools">
            {__ENRICHMENT__ && (
              <>
                <button className="primary" onClick={() => change('dashboard')}>
                  Review all lookups
                </button>
                <button onClick={() => change('online')}>Review passive lookups</button>
                <button onClick={() => change('live')}>Review DNS queries</button>
              </>
            )}
            <Pick
              disabled={reading}
              label="Import RDAP JSON"
              accept=".json"
              choose={(f) => void load(f, 'rdap')}
            />
            <Pick
              disabled={reading}
              label="Import certificate JSON"
              accept=".json"
              choose={(f) => void load(f, 'ct')}
            />
            <Pick
              disabled={reading}
              label="Import IP RDAP JSON"
              accept=".json"
              choose={(f) => void load(f, 'ip')}
            />
            <button onClick={() => go('Evidence')}>Paste records</button>
          </div>
        )}
        {reading && <p role="status">Reading record…</p>}
        {error && <p role="alert">{error}</p>}
        {passive && (
          <div className="tools">
            <button onClick={bookmarkHistory}>Bookmark history</button>
            <button
              onClick={() => {
                change('local')
                update()
                paste('')
              }}
            >
              Clear records
            </button>
          </div>
        )}
      </section>
      <div className="domainTabs" role="group" aria-label="Investigation views">
        {tabs.map((name) => (
          <button key={name} aria-pressed={tab === name} onClick={() => go(name)}>
            {name}
          </button>
        ))}
      </div>
      {overview && <Assessment source={source} bookmark={bookmark} />}
      {tab === 'URL Structure' && structure}
      {(overview || tab === 'Registration' || tab === 'Certificates') && (
        <div className={overview ? 'casegrid' : 'stack'}>
          {(overview || tab === 'Registration') && (
            <section className="panel recordDetail">
              <h2>Domain registration</h2>
              <Registration data={data} />
            </section>
          )}
          {(overview || tab === 'Certificates') && (
            <section className="panel recordDetail">
              <h2>Certificate history</h2>
              <Certificates key={data.ctLoaded} data={data} />
            </section>
          )}
        </div>
      )}
      {((overview && (data.live || data.history?.rows.length)) ||
        tab === 'DNS Records' ||
        tab === 'Email Security') && <DnsView data={data} mail={tab === 'Email Security'} />}
      {tab === 'Reputation' && <Reputation data={data} />}
      {tab === 'Historical Timeline' && <Timeline data={data} />}
      {tab === 'Evidence' && (
        <section className="panel stack">
          <h2>Evidence sources</h2>
          <p>
            Original input · {source.origin?.path ?? 'Manual'} · {source.inspected}. Results are local
            projections. Imports and remote responses are unverified.
          </p>
          {data.rdap && (
            <p>
              {data.rdap.source} · {data.rdap.loaded}
            </p>
          )}
          {data.ctLoaded && (
            <p>
              {data.ctSource} · {data.ctLoaded}
            </p>
          )}
          {data.history && (
            <p>
              {defang(data.history.source)} · {data.history.loaded}
            </p>
          )}
          {Object.values(data.live ?? {}).map((x) => (
            <p key={x.query}>
              Google Public DNS · {x.query} · {x.at}
            </p>
          ))}
          {root && (
            <>
              <h3>Paste local evidence</h3>
              <p>
                Maximum 1 MiB of UTF-8 JSON. This replaces the selected record type and returns to Local
                Only. Certificate arrays can contain up to 200 records.
              </p>
              <label>
                Record format{' '}
                <select value={kind} onChange={(e) => pick(e.target.value as ImportKind)}>
                  <option value="history">Historical DNS and reputation</option>
                  <option value="rdap">RDAP domain</option>
                  <option value="ip">RDAP IP network · match loaded DNS</option>
                  <option value="ct">Certificate array</option>
                </select>
              </label>
              {kind === 'history' && (
                <details>
                  <summary>Historical snapshot format</summary>
                  <p>
                    Supply domain, source, optional observed_at and one or both of dns and observations.
                    Use ISO dates with timezones. Observation kinds include hosting, website, phishing,
                    malware and blocklist.
                  </p>
                  <pre>
                    {JSON.stringify(
                      {
                        domain: 'example.com',
                        source: 'Training record',
                        dns: [{ name: 'example.com', type: 'A', value: '192.0.2.1', ttl: 300 }],
                        observations: [
                          {
                            kind: 'hosting',
                            first_seen: '2020-01-01T00:00:00Z',
                            provider: 'Example',
                            asn: 'AS64496',
                            ip: '192.0.2.1',
                          },
                        ],
                      },
                      null,
                      2,
                    )}
                  </pre>
                </details>
              )}
              <textarea
                rows={6}
                autoComplete="off"
                spellCheck={false}
                aria-label="Local record JSON"
                maxLength={limits.intelligenceBytes + 1}
                value={json}
                onChange={(e) => paste(e.target.value)}
              />
              <div className="tools">
                <button disabled={reading || !json.trim()} onClick={() => void load(json, kind)}>
                  Load local record
                </button>
                <button onClick={() => paste('')}>Discard text</button>
              </div>
            </>
          )}
        </section>
      )}
      {tab === 'Report' && (
        <section className="panel stack">
          <h2>Investigation report</h2>
          <code>{result.display}</code>
          <p>{historicalSummary}</p>
          <p>{provenance}</p>
          <div className="tools">
            <Copy
              label="Copy masked summary"
              value={[result.display, historicalSummary, provenance].join('\n')}
            />
            {passive && <button onClick={bookmarkHistory}>Save history to notebook</button>}
          </div>
          <h3>URL bookmarks in this investigation · {evidence.length}</h3>
          {evidence.map((e) => (
            <label key={e.id}>
              <input
                type="checkbox"
                checked={s.included.includes(e.id)}
                onChange={(event) =>
                  s.include(
                    event.target.checked
                      ? [...s.included, e.id]
                      : s.included.filter((id) => id !== e.id),
                  )
                }
              />{' '}
              Include {e.label}
            </label>
          ))}
          <p>
            Bookmark the URL or individual findings. Select the records to include, then review the
            report scope and exclusions before export.
          </p>
          <div className="tools">
            <a href="#notebook">Review notebook</a>
            <a href="#reports">Open report generator</a>
          </div>
        </section>
      )}
    </div>
  )
}
