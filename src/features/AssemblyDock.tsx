import { useState } from 'react'
import type { Workspace } from '../app/model'
import type { Row, Listing } from '../engines/re/decoder'
import type { Link } from '../engines/re/references'
import { address } from '../engines/re/mapping'
import { Emulator } from './Emulator'

export function AssemblyDock({
  w,
  links,
  active,
  rows,
  matches,
  listing,
  status,
  locate,
  activity,
}: {
  w: Workspace
  links: Link[]
  active?: Row
  rows: Row[]
  matches: Row[]
  listing?: Listing
  status: string
  locate: (offset: number, open?: boolean) => void
  activity: (running: boolean) => void
}) {
  const [tab, choose] = useState('References')
  const [educational, load] = useState(false)
  const refs = links.filter(
    (e) => e.from.offset === w.selected.offset || (e.to && e.to.offset === w.selected.offset),
  )
  return (
    <>
      <div className="tools dock-tabs" role="group" aria-label="Investigation dock tabs">
        {['References', 'Search results', 'Diagnostics', 'Analysis progress', 'Execution history'].map(
          (t) => (
            <button
              key={t}
              aria-pressed={t === tab}
              onClick={() => {
                choose(t)
                if (t === 'Execution history') load(true)
              }}
            >
              {t}
            </button>
          ),
        )}
      </div>
      <div className="dock-content">
        {tab === 'References' && (
          <>
            <p>
              {refs.length} retained references to or from file {address(w.selected.offset)} · current
              decoded window
            </p>
            {refs.slice(0, 80).map((e, i) => (
              <div key={i} className="tools">
                <b>{e.kind}</b>
                <button onClick={() => locate(e.from.offset, true)}>
                  Source {address(e.from.offset)}
                </button>
                {e.to && (
                  <button
                    onClick={() =>
                      e.to?.kind === 'Instruction'
                        ? locate(e.to.offset, true)
                        : e.to && w.follow(e.to.kind === 'String' ? 'strings' : 'structure', e.to)
                    }
                  >
                    Destination {address(e.to.offset)}
                  </button>
                )}
                <small>{e.detail}</small>
              </div>
            ))}
            {!refs.length && (
              <p>
                No matching references retained. Absence does not establish that no references exist.
              </p>
            )}
            {refs.length > 80 && <p>Showing the first 80 references.</p>}
          </>
        )}
        {tab === 'Search results' && (
          <>
            <p>
              {matches.length} matching instructions in this window. Filter with Search instructions in
              Disassembly.
            </p>
            {matches.slice(0, 80).map((r) => (
              <button
                className="dock-result"
                key={r.offset}
                aria-pressed={r === active}
                onClick={() => locate(r.offset, true)}
              >
                {address(r.va)} · {r.mnemonic} {r.operands}
              </button>
            ))}
            {matches.length > 80 && (
              <p>Showing the first 80; the listing retains paginated access to every match.</p>
            )}
          </>
        )}
        {tab === 'Diagnostics' && (
          <>
            <p>
              {w.data.structure.warnings.length} parser diagnostics ·{' '}
              {listing?.stop ?? 'No decoder stop reported'}
            </p>
            {w.data.structure.warnings.map((d, i) => (
              <p key={i}>
                {d.code} · {d.message}
                {d.source && (
                  <button onClick={() => w.jump(d.source!)}>Inspect diagnostic bytes</button>
                )}
              </p>
            ))}
            <p>
              Linear sweep assumes its start boundary. Code/data, function extents and static
              reachability are uncertain.
            </p>
          </>
        )}
        {tab === 'Analysis progress' && (
          <div role="status">
            <p>
              {status || 'Decoder idle'} · {rows.length} decoded instructions
            </p>
            <p>
              {listing
                ? 'Window ends at file ' + address(listing.next)
                : 'No completed instruction window'}
              . Results are bounded; navigation cancels obsolete worker jobs.
            </p>
            <p>
              File identity · SHA-256 {w.data.digests['SHA-256']} · {w.data.bytes.length} B
            </p>
          </div>
        )}
        {educational && (
          <div hidden={tab !== 'Execution history'}>
            <Emulator embedded activity={activity} learning={w.learning} />
          </div>
        )}
      </div>
    </>
  )
}
