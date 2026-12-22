import { useLayoutEffect, useRef, useState } from 'react'
import { requests, lookup, ProviderError, type Service } from '../security/registry'
import type { UrlReview } from '../engines/url'
import type { Passive } from '../engines/passive'

export default function Online({
  target,
  mode,
  save,
}: {
  target: UrlReview['result']
  mode: string
  save: (data: Passive) => void
}) {
  const dashboard = mode === 'dashboard'
  const live = mode === 'live'
  const passive = live ? [] : requests(target, false)
  const dns = live || dashboard ? requests(target, true) : []
  const choices = [...passive, ...dns]
  const [selected, select] = useState<Service[]>(() =>
    dashboard ? choices.map((c) => c.id) : choices.some((c) => c.id === 'RDAP') ? ['RDAP'] : [],
  )
  const [approved, confirm] = useState(false)
  const [status, set] = useState<Record<string, string>>({})
  const [busy, working] = useState(false)
  const active = useRef(new Set<AbortController>())
  useLayoutEffect(() => {
    const pending = active.current
    return () => {
      pending.forEach((c) => c.abort())
      pending.clear()
    }
  }, [])
  const plan = choices.filter((c) => selected.includes(c.id))
  function cancel() {
    active.current.forEach((c) => c.abort())
    active.current.clear()
    working(false)
    confirm(false)
    set((old) =>
      Object.fromEntries(Object.entries(old).map(([k, v]) => [k, v === 'Pending' ? 'Cancelled' : v])),
    )
  }
  function approve() {
    if (!approved || !plan.length || active.current.size) return
    confirm(false)
    working(true)
    set(Object.fromEntries(plan.map((c) => [c.id, 'Pending'])))
    for (const { id } of plan) {
      const controller = new AbortController()
      active.current.add(controller)
      const timer = setTimeout(() => controller.abort(), 10000)
      void lookup(target, id, controller.signal)
        .then((patch) => {
          if (controller.signal.aborted || !active.current.has(controller)) return
          save(patch)
          set((prev) => ({
            ...prev,
            [id]:
              patch.certs?.length === 0
                ? 'No records returned'
                : patch.live
                  ? 'Received · ' + patch.live[id].status
                  : 'Received',
          }))
        })
        .catch((error: unknown) => {
          const reason = controller.signal.aborted
            ? 'Timed out after 10 seconds'
            : error instanceof ProviderError
              ? error.message
              : 'Network, CORS or invalid response'
          if (active.current.has(controller))
            set((prev) => ({
              ...prev,
              [id]: 'Lookup unavailable · ' + reason + '. Earlier records retained.',
            }))
        })
        .finally(() => {
          clearTimeout(timer)
          controller.abort()
          if (active.current.delete(controller) && !active.current.size) working(false)
        })
    }
  }
  if (!choices.length) return <p>No eligible public domain for these providers. Use local records.</p>
  return (
    <div className="registry">
      {[passive, dns].map(
        (group, i) =>
          group.length > 0 && (
            <div key={i}>
              <h3>{i ? 'Live DNS · Google Public DNS' : 'Passive records · public domain only'}</h3>
              {i ? (
                <p>
                  The resolver may contact authoritative nameservers and log the requested name and your
                  IP address. DMARC requests the fixed _dmarc label. No other names or answer IPs are
                  sent by Studio.
                </p>
              ) : (
                <p>
                  {!group.some((c) => c.id === 'RDAP') &&
                    'No reviewed RDAP endpoint for this suffix. Use a matching import. '}
                  SSLMate returns one page of unexpired root-domain issuances. Account-free use is
                  limited to personal use or evaluation. No bulk queries or marketing.
                </p>
              )}
              <div className="choiceLine">
                {group.map((c) => (
                  <label key={c.id}>
                    <input
                      disabled={busy}
                      type="checkbox"
                      checked={selected.includes(c.id)}
                      onChange={(e) => {
                        confirm(false)
                        select(
                          e.target.checked ? [...selected, c.id] : selected.filter((x) => x !== c.id),
                        )
                      }}
                    />
                    {i ? c.id : c.provider}
                  </label>
                ))}
              </div>
            </div>
          ),
      )}
      <div className="requestList">
        {plan.length ? (
          plan.map((c) => (
            <div key={c.id}>
              <strong>
                {c.provider}
                {dns.includes(c) ? ' · ' + c.id : ''}
              </strong>
              <code>GET {c.url}</code>
            </div>
          ))
        ) : (
          <p>Select a source to preview the exact requests.</p>
        )}
      </div>
      <p>
        Shared domain <strong>{target.parts.registrable}</strong>. Providers also see your IP address,
        application origin and browser headers. No target path, credentials, target query, notes or
        cookies. No retries or redirects.
      </p>
      <label>
        <input
          type="checkbox"
          checked={approved}
          disabled={busy || !plan.length}
          onChange={(e) => confirm(e.target.checked)}
        />{' '}
        I confirm this domain is public and authorised for disclosure.
      </label>
      <div className="tools">
        <button disabled={busy || !approved || !plan.length} onClick={approve}>
          {plan.length === 1 ? 'Approve one lookup' : 'Approve ' + plan.length + ' lookups'}
        </button>
        {busy && <button onClick={cancel}>Cancel requests</button>}
      </div>
      <div role="status">
        {Object.entries(status).map(([key, v]) => (
          <p key={key}>
            {key} · {v}
          </p>
        ))}
      </div>
    </div>
  )
}
