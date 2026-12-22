import { addresses } from '../engines/ipRegistry'
import type { DnsRow } from '../engines/domainRecords'
import type { Passive } from '../engines/passive'
import { defang } from '../engines/indicators'

export function IpRecords({
  rows,
  record,
}: {
  rows: DnsRow[]
  record: NonNullable<Passive['network']>['record'] | undefined
}) {
  const ips = addresses(rows)
  if (!ips.length) return null
  return (
    <>
      <h4>Public IP registration · local matching</h4>
      <p>
        IANA RDAP bootstrap shows the regional registry for the address block. Ownership and hosting
        remain unverified. Import a matching IP network record under Evidence for details. IP addresses
        stay local.
      </p>
      {ips.slice(0, 20).map((a) => (
        <p key={a.ip}>
          <code>{defang(a.ip)}</code> · {a.registry} · {defang(a.block)} · IANA{' '}
          {a.publication.slice(0, 10)}
        </p>
      ))}
      {ips.length > 20 && <small>First 20 of {ips.length} addresses shown.</small>}
      {record && (
        <div className="ref">
          <strong>Imported IP RDAP · unverified</strong>
          <p>
            {defang(record.name)} · {defang(record.handle)} · {record.country || 'Country unknown'}
          </p>
          <p>
            {defang(record.start)} – {defang(record.end)}
          </p>
          <p>
            Retrieved {record.retrieved || 'unknown'} · Loaded {record.loaded}
          </p>
        </div>
      )}
    </>
  )
}
