import { useEffect, useState } from 'react'
import { address, type CodeSection, type Image } from '../engines/re/mapping'
import type { Row } from '../engines/re/decoder'
import type { Span } from '../engines/binary'

export function Sections({
  image,
  section,
  query,
  search,
  visit,
  jump,
}: {
  image: Image
  section?: CodeSection
  query: string
  search: (q: string) => void
  visit: (offset: number) => void
  jump: (span: Span) => void
}) {
  const shown = image.mapped.filter((s) =>
    (s.name + ' ' + address(s.va) + ' ' + address(s.offset))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  return (
    <>
      <h2>Sections · {image.mapped.length}</h2>
      <input
        type="search"
        aria-label="Search sections"
        placeholder="Name or address"
        value={query}
        maxLength={80}
        onChange={(e) => search(e.target.value)}
      />
      <div className="re-sections">
        <table aria-label="Mapped sections">
          <thead>
            <tr>
              <th>Section / VA</th>
              <th>Bytes</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => {
              const code = image.sections.includes(s)
              return (
                <tr key={s.offset}>
                  <td>
                    <button
                      aria-pressed={s === section}
                      onClick={() => (code ? visit(s.offset) : jump(s))}
                    >
                      <bdi>{s.name}</bdi> <small>{code ? 'Code' : 'Data'}</small>
                      <code>{address(s.va)}</code>
                    </button>
                  </td>
                  <td>{s.size.toLocaleString()}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!shown.length && <p>No matching sections.</p>}
      </div>
    </>
  )
}

const register =
  /^(?:[re]?(?:ax|bx|cx|dx|sp|bp|si|di|ip)|[abcd][hl]|[sb]pl|[sd]il|r(?:[89]|1[0-5])[dwb]?|[xyz]mm\d+|[kbt]mm?\d+|[cdefgs]s|(?:cr|dr|mm|k|st)\d+)$/i
export function Syntax({ row }: { row: Row }) {
  return (
    <>
      <strong>{row.mnemonic}</strong>{' '}
      {row.operands.split(/(\b\w+\b)/).map((token, i) =>
        register.test(token) ? (
          <b className="re-register" key={i}>
            {token}
          </b>
        ) : /^\d/.test(token) ? (
          <b className="re-number" key={i}>
            {token}
          </b>
        ) : (
          token
        ),
      )}
    </>
  )
}

export function FullScreen() {
  const [full, set] = useState(false)
  useEffect(() => {
    function exit(e: KeyboardEvent) {
      if (e.key === 'Escape') set(false)
    }
    function changed() {
      set(!!document.fullscreenElement)
    }
    document.addEventListener('keydown', exit)
    document.addEventListener('fullscreenchange', changed)
    return () => {
      document.removeEventListener('keydown', exit)
      document.removeEventListener('fullscreenchange', changed)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    }
  }, [])
  return (
    <button
      className="re-full"
      aria-pressed={full}
      onClick={() => {
        set(!full)
        if (full && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
        else if (!full && document.fullscreenEnabled)
          void document.documentElement.requestFullscreen().catch(() => {})
      }}
    >
      {full ? 'Exit full screen' : 'Full screen'}
    </button>
  )
}
