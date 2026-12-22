import { IpRecords } from './IpRecords'
import { useState } from 'react'
import { Copy, Details, Pager } from '../components/common'
import { defang } from '../engines/indicators'
import { age, calendarAge, remaining, historyOf, type Passive } from '../engines/passive'
import { mailPolicies, type DnsRow } from '../engines/domainRecords'
import { limits } from '../security/policy'

export function Registration({ data }: { data: Passive }) {
  const r = data.rdap
  if (!r)
    return (
      <p>No RDAP record loaded. Registration date, registrar, expiration and status are unknown.</p>
    )
  const start = Date.parse(r.registered),
    end = Date.parse(r.expires)
  return (
    <>
      <p>
        {r.source} · Loaded {r.loaded}
      </p>
      <Details
        entries={{
          'Registered domain': defang(r.domain),
          Registered: r.registered || 'Unknown',
          'Domain age': calendarAge(r.registered) + ' · ' + age(r.registered),
          Expiration: r.expires || 'Unknown',
          'Time until expiration': remaining(r.expires),
          'Last update': r.updated || 'Unknown',
          Registrar: defang(r.registrar) || 'Unknown',
          Registry: defang(r.registry) || 'Unknown',
          Status: r.status.map(defang).join(', ') || 'Unknown',
          DNSSEC: r.dnssec,
          Nameservers: r.nameservers.map(defang).join(', ') || 'Unknown',
          Retrieved: r.retrieved || 'Unknown',
          'Ownership duration': 'Unknown',
          'Website age': 'Unknown',
          'Exact URL first seen': 'Unknown',
        }}
      />
      {start <= Date.now() && end > start && (
        <div className="ageBar">
          <small>
            Recorded registration term · {new Date(start).getUTCFullYear()} to{' '}
            {new Date(end).getUTCFullYear()}
          </small>
          <progress
            aria-label="Elapsed registration term"
            max={end - start}
            value={Math.min(Date.now(), end) - start}
          />
        </div>
      )}
      <p>
        Age uses the UTC registration anniversary, clamped to the last day of shorter months. A domain
        can change hands or be re-registered. Dates do not establish ownership or launch time.
      </p>
      <Copy
        label="Copy registration"
        value={[defang(r.domain), r.registered, defang(r.registrar), r.expires, r.source].join(' · ')}
      />
    </>
  )
}

export function Certificates({ data }: { data: Passive }) {
  const [page, set] = useState(0)
  const certs = data.certs ?? []
  const { earliest, hostSeen } = historyOf(data)
  const current = Math.min(page, Math.max(0, Math.ceil(certs.length / 10) - 1))
  return (
    <>
      {data.ctLoaded && (
        <p>
          {data.ctSource} · {data.ctLoaded} · Distinct records · {certs.length}
        </p>
      )}
      {data.ctSource === 'SSLMate CT' && (
        <p>
          First page of unexpired root-domain issuances only. Discovery time records when SSLMate saw an
          issuance. Expired and subdomain-only certificates may be missing.
        </p>
      )}
      {!certs.length ? (
        <p>
          No certificate records loaded. Issuers, validity dates and first observations remain unknown.
        </p>
      ) : (
        <>
          <Details
            entries={{
              'Earliest certificate observation': earliest || 'Unknown',
              'Hostname first seen': hostSeen || 'Unknown',
              'Exact URL first seen': 'Unknown',
            }}
          />
          <p>
            Historical certificates cannot establish current TLS validity or website legitimacy. Only
            explicit observations name a first-seen date. Wildcards do not date a hostname.
          </p>
          {certs.slice(current * 10, current * 10 + 10).map((c, i) => (
            <details className="ref" key={c.index} open={i === 0}>
              <summary>
                {data.ctSource} #{c.index} · {c.match} · {defang(c.issuer) || 'Unknown issuer'}
              </summary>
              <Details
                entries={{
                  Issuer: defang(c.issuer) || 'Unknown',
                  Subject: defang(c.subject) || 'Unknown',
                  'Relevant names': c.names.map(defang).join(', ') || 'Unknown',
                  Wildcard: c.wildcard ? 'Present' : 'None in record',
                  'Valid from': c.start || 'Unknown',
                  'Valid until': c.end || 'Unknown',
                  'Certificate age': age(c.start) + ' · since validity start',
                  'Time until expiration': remaining(c.end),
                  'Serial number': defang(c.serial) || 'Unknown',
                  'SHA-256': c.fingerprint || 'Unknown',
                  Observed: c.seen || 'Unknown',
                }}
              />
              {c.fingerprint && <Copy value={c.fingerprint} label="Copy fingerprint" />}
            </details>
          ))}
          {certs.length > 10 && <Pager page={current} total={certs.length} set={set} size={10} />}
        </>
      )}
    </>
  )
}
export function Timeline({ data }: { data: Passive }) {
  const { events } = historyOf(data)
  const [filter, set] = useState(''),
    [reverse, sort] = useState(false),
    [page, move] = useState(0)
  const visible = events.filter((e) =>
    [e.source, e.event, e.time].join(' ').toLowerCase().includes(filter.trim().toLowerCase()),
  )
  if (reverse) visible.reverse()
  const current = Math.min(page, Math.max(0, Math.ceil(visible.length / limits.page) - 1))
  return (
    <section className="panel">
      <div className="tools">
        <h2>Historical evidence timeline · {events.length}</h2>
        <input
          aria-label="Filter timeline"
          placeholder="Filter dates, events or sources"
          value={filter}
          maxLength={100}
          onChange={(e) => {
            set(e.target.value)
            move(0)
          }}
        />
        <button
          onClick={() => {
            sort(!reverse)
            move(0)
          }}
        >
          {reverse ? 'Oldest first' : 'Newest first'}
        </button>
      </div>
      <p>
        UTC timestamps from available records. Validity boundaries can be in the future. Renewals
        require explicit evidence.
      </p>
      {!visible.length && <p>No matching dated events.</p>}
      <ol className="domainEvents">
        {visible.slice(current * limits.page, (current + 1) * limits.page).map((e, i) => (
          <li key={i}>
            <time dateTime={e.time}>{e.time}</time>
            <strong>{e.event}</strong>
            <span>{defang(e.source)}</span>
          </li>
        ))}
      </ol>
      {visible.length > limits.page && <Pager page={current} set={move} total={visible.length} />}
    </section>
  )
}

function Answers({ rows, mail }: { rows: DnsRow[]; mail: boolean }) {
  if (mail) {
    const policies = mailPolicies(rows)
    return policies.length ? (
      <>
        {policies.map((p, i) => (
          <div key={i} className="ref">
            <strong>{p.title}</strong>
            <p>
              <code>{defang(p.value)}</code>
            </p>
            <p>{p.meaning}</p>
          </div>
        ))}
      </>
    ) : (
      <p>No SPF or DMARC policy in these answers. Coverage is incomplete.</p>
    )
  }
  if (!rows.length) return <p>No matching answers available.</p>
  return (
    <div className="dnsScroll">
      <table>
        <thead>
          <tr>
            {['Name', 'Type', 'Value', 'TTL (s)', 'Priority'].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{defang(r.name)}</td>
              <td>{r.type}</td>
              <td>
                <code>{defang(r.value)}</code>
              </td>
              <td>{r.ttl ?? '—'}</td>
              <td>{r.priority ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Copy
        label="Copy defanged answers"
        value={rows
          .map((r) => [defang(r.name), r.type, defang(r.value), r.ttl, r.priority].join('  '))
          .join('\n')
          .slice(0, limits.copy)}
      />
    </div>
  )
}

export function DnsView({ data, mail }: { data: Passive; mail: boolean }) {
  const live = Object.values(data.live ?? {})
  return (
    <section className="panel">
      <h2>{mail ? 'Email Security' : 'DNS Records'}</h2>
      <p>
        {mail
          ? 'SPF describes authorised sending systems. DMARC requests handling when neither SPF nor DKIM aligns with the From domain. Review TXT and DMARC separately. No mail or DKIM selector checks are performed.'
          : 'Only the registrable domain and its DMARC policy owner are in scope. DNSSEC reflects the resolver’s authenticated-data flag. No independent validation or additional host lookups.'}
      </p>
      <h3>Passive records</h3>
      {data.history?.rows.length ? (
        <>
          <p>
            {defang(data.history.source)} · {data.history.at || 'Observation time unknown'}
          </p>
          <Answers rows={data.history.rows} mail={mail} />
          {!mail && (
            <IpRecords
              rows={data.history.rows}
              record={data.network?.kind === 'history' ? data.network.record : undefined}
            />
          )}
        </>
      ) : (
        <p>No historical DNS records loaded.</p>
      )}
      <h3>Live DNS</h3>
      {!live.length ? (
        <p>
          No live answers. Live queries require explicit approval and may reach authoritative
          nameservers.
        </p>
      ) : (
        <>
          {live.map((x) => (
            <p key={x.query}>
              Google Public DNS · {x.query} · {x.status} · DNSSEC{' '}
              {x.authenticated === null ? 'unknown' : x.authenticated ? 'AD set' : 'AD not set'} ·{' '}
              {x.at}
            </p>
          ))}
          <Answers rows={live.flatMap((x) => x.rows)} mail={mail} />
          {!mail && (
            <IpRecords
              rows={live.flatMap((x) => x.rows)}
              record={data.network?.kind === 'live' ? data.network.record : undefined}
            />
          )}
        </>
      )}
      {mail && (
        <p>
          Policy text is interpreted locally. Includes, redirects and reporting addresses are never
          contacted. A record alone cannot prove enforcement or sender authenticity.
        </p>
      )}
    </section>
  )
}

export function Reputation({ data }: { data: Passive }) {
  const h = data.history
  return (
    <section className="panel">
      <h2>Reputation &amp; historical presence</h2>
      <p>
        Missing reports do not establish safety. IP, ASN and country describe earlier observations only.
        Provider claims are unverified.
      </p>
      {h && (
        <p>
          {defang(h.source)} · Loaded {h.loaded}
        </p>
      )}
      {!h?.entries.length ? (
        <p>
          No previous hosting, website presence, phishing, malware or blocklist records available. Paste
          an authorised historical snapshot under Evidence.
        </p>
      ) : (
        h.entries.map((o, i) => (
          <details className="ref" key={i} open={i === 0}>
            <summary>
              {o.kind} · {defang(o.description) || 'Recorded observation'}
            </summary>
            <Details
              entries={{
                'First seen': o.first || 'Unknown',
                'Last seen': o.last || 'Unknown',
                Provider: defang(o.provider) || 'Unknown',
                ASN: o.asn || 'Unknown',
                'Approximate country': defang(o.country) || 'Unknown',
                'Historical IP': defang(o.ip) || 'Unknown',
              }}
            />
          </details>
        ))
      )}
    </section>
  )
}
