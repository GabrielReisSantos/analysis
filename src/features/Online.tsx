import { useLayoutEffect, useRef, useState } from 'react'
import { requests, lookup, type Service } from '../security/registry'
import type { UrlReview } from '../engines/url'
import type { Passive } from '../engines/passive'

export default function Online({
  target,
  live,
  save,
}: {
  target: UrlReview['result']
  live: boolean
  save: (data: Passive) => void
}) {
  const choices = requests(target, live)
  const [selected, select] = useState<Service[]>(() =>
    choices.some((c) => c.id === 'RDAP') ? ['RDAP'] : [],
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
            [id]: patch.certs?.length === 0 ? 'No records returned' : 'Received',
          }))
        })
        .catch(() => {
          if (active.current.has(controller))
            set((prev) => ({
              ...prev,
              [id]: 'Lookup unavailable or response invalid. Earlier records retained.',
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
      <h3>{live ? 'Live DNS · Google Public DNS' : 'Passive records · public domain only'}</h3>
      <p>
        {live
          ? 'These are live queries. The resolver may contact authoritative nameservers and log the requested name and your IP address. DMARC requests the fixed _dmarc label. No related names are queried by Studio.'
          : 'Select existing records. Verisign supports .com and .net. SSLMate returns one page of unexpired issuances for the root only. Its account-free service is limited to personal or evaluation use. No bulk queries or marketing.'}
      </p>
      <div className="choiceLine">
        {choices.map((c) => (
          <label key={c.id}>
            <input
              disabled={busy}
              type="checkbox"
              checked={selected.includes(c.id)}
              onChange={(e) => {
                confirm(false)
                select(e.target.checked ? [...selected, c.id] : selected.filter((x) => x !== c.id))
              }}
            />
            {live ? c.id : c.provider}
          </label>
        ))}
      </div>
      <div className="requestList">
        {plan.length ? (
          plan.map((c) => (
            <div key={c.id}>
              <strong>
                {c.provider}
                {live ? ' · ' + c.id : ''}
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
