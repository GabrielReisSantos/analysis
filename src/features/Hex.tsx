import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ascii, bytesHex, hex, inspect, parseOffset, type Span } from '../engines/binary'
import { pattern } from '../engines/search'
import type { Workspace } from '../app/model'
import { limits } from '../security/policy'
import { Copy, Pager, Save } from '../components/common'
import { EvidenceLinks } from '../components/EvidenceLinks'
import { Icon } from '../components/Icon'

export function Hex({ w, resume }: { w: Workspace; resume?: number }) {
  const {
    data: { bytes },
    selected,
    select,
  } = w
  const [width, change] = useState(() => (innerWidth < 700 ? 8 : 16))
  const [query, setQuery] = useState(''),
    [mode, setMode] = useState<'Text' | 'Hex'>('Text')
  const [target, setTarget] = useState(''),
    [show, toggle] = useState(true)
  const last = useRef(''),
    anchor = useRef(selected.offset),
    drag = useRef(false)
  const end = selected.offset + selected.size - 1
  const [cursor, move] = useState(selected.offset)
  const local = useRef<Span | undefined>(undefined)
  const pos = local.current === selected ? cursor : selected.offset
  const pageSize = limits.rows * width,
    page = Math.floor(pos / pageSize),
    base = page * pageSize
  const selectedBytes = bytes.subarray(selected.offset, end + 1)
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (local.current !== selected) anchor.current = selected.offset
    const el = grid.current?.querySelector<HTMLElement>('[data-current=true]')
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected, pos, width])
  if (!bytes.length)
    return (
      <>
        <h1>Hex Explorer</h1>
        <p>No bytes to inspect.</p>
      </>
    )
  function choose(n: number, extend = false) {
    const offset = Math.min(bytes.length - 1, Math.max(0, n))
    if (!extend) anchor.current = offset
    const range = {
      offset: Math.min(anchor.current, offset),
      size: Math.abs(offset - anchor.current) + 1,
    }
    move(offset)
    local.current = range
    select(range)
  }
  function keyboard(e: KeyboardEvent) {
    const next: Record<string, number> = {
      ArrowLeft: pos - 1,
      ArrowRight: pos + 1,
      ArrowUp: pos - width,
      ArrowDown: pos + width,
      Home: 0,
      End: bytes.length - 1,
      PageUp: pos - pageSize,
      PageDown: pos + pageSize,
    }
    if (Object.hasOwn(next, e.key)) {
      e.preventDefault()
      choose(next[e.key], e.shiftKey)
    }
  }
  function find(back: boolean) {
    try {
      const needle = pattern(query, mode),
        key = mode + query
      const from = selected.offset + (last.current === key ? (back ? -1 : 1) : 0)
      last.current = key
      w.run({ kind: 'search', needle, from, back })
    } catch {
      w.notice('Enter text or a complete sequence of hex byte pairs.')
    }
  }
  function cell(n: number, text: boolean) {
    return (
      <button
        key={n}
        tabIndex={-1}
        data-current={!text && n === pos}
        aria-label={(text ? 'ASCII ' : 'Byte ') + hex(n)}
        className={n >= selected.offset && n <= end ? 'chosen' : ''}
        onMouseDown={(e) => {
          if (e.button === 0) {
            e.preventDefault()
            grid.current?.focus()
            drag.current = true
            choose(n, e.shiftKey)
          }
        }}
        onMouseEnter={(e) => {
          if (drag.current && e.buttons === 1) choose(n, true)
        }}
        onMouseUp={() => (drag.current = false)}
        onClick={(e) => {
          if (e.detail === 0) choose(n, e.shiftKey)
        }}
      >
        {text ? ascii(bytes[n]) : hex(bytes[n], 2)}
      </button>
    )
  }
  return (
    <>
      <div className="tools">
        <h1>Hex Explorer</h1>
        {resume === selected.offset && <a href="#reverse">Resume disassembly</a>}
        <button onClick={() => w.follow('reverse', selected)}>Inspect as instructions</button>
        <div className="spacer" />
        <button onClick={() => toggle(!show)} aria-expanded={show}>
          <Icon name="panel" />
          Data Inspector
        </button>
      </div>
      <div className="tools">
        <label>
          Row{' '}
          <select value={width} onChange={(e) => change(Number(e.target.value))}>
            {[8, 16, 32].map((n) => (
              <option value={n} key={n}>
                {n} bytes
              </option>
            ))}
          </select>
        </label>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const n = parseOffset(target, bytes.length)
            if (n === null) w.notice('Offset outside file or invalid.')
            else {
              choose(n)
              w.notice('')
            }
          }}
        >
          <input
            aria-label="Offset"
            maxLength={16}
            placeholder="0x00 or decimal"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
          <button>Jump</button>
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            find(false)
          }}
        >
          <select
            aria-label="Search type"
            value={mode}
            onChange={(e) => setMode(e.target.value as typeof mode)}
          >
            <option>Text</option>
            <option>Hex</option>
          </select>
          <input
            aria-label="Find bytes"
            maxLength={limits.query}
            placeholder="Find bytes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" onClick={() => find(true)}>
            Find previous
          </button>
          <button>Find next</button>
        </form>
      </div>
      <div className={'hexlayout' + (show ? ' withInspector' : '')}>
        <div>
          <div
            className="grid"
            ref={grid}
            tabIndex={0}
            role="group"
            aria-label="Byte grid"
            onKeyDown={keyboard}
          >
            <div className="row legend">
              <span>Offset</span>
              <div>
                {Array.from({ length: width }, (_, i) => (
                  <b key={i}>{hex(i, 2)}</b>
                ))}
              </div>
              <div>ASCII</div>
            </div>
            {Array.from(
              { length: Math.min(limits.rows, Math.ceil((bytes.length - base) / width)) },
              (_, i) => {
                const offset = base + i * width,
                  indices = Array.from(
                    { length: Math.min(width, bytes.length - offset) },
                    (_, j) => offset + j,
                  )
                return (
                  <div key={offset} className="row">
                    <span>{hex(offset)}</span>
                    <div>
                      {indices.map((n) => cell(n, false))}
                      {Array.from({ length: width - indices.length }, (_, i) => (
                        <b key={i} />
                      ))}
                    </div>
                    <div>{indices.map((n) => cell(n, true))}</div>
                  </div>
                )
              },
            )}
          </div>
          <Pager page={page} size={pageSize} total={bytes.length} set={(p) => choose(p * pageSize)} />
        </div>
        {show && (
          <aside className="panel inspect">
            <h2>Data Inspector</h2>
            <p className="mono">
              0x{hex(selected.offset)} – 0x{hex(end)}
              <br />
              {selected.size} bytes selected
            </p>
            <small>Interpreted from the first byte</small>
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Little-endian</th>
                  <th>Big-endian</th>
                </tr>
              </thead>
              <tbody>
                {inspect(bytes, selected.offset).map(([k, l, b]) => (
                  <tr key={k}>
                    <th>{k}</th>
                    <td>{l}</td>
                    <td>{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="tools">
              <button onClick={() => w.decode(selected)}>Send to Decoder</button>
              <Save w={w} span={selected} label={'Byte range at 0x' + hex(selected.offset)} />
              {selected.size <= limits.copy ? (
                <>
                  <Copy value={bytesHex(selectedBytes)} label="Copy hex" />
                  <Copy value={Array.from(selectedBytes, ascii).join('')} label="Copy ASCII" />
                </>
              ) : (
                <small>Copy up to 64 KiB.</small>
              )}
            </div>
            <EvidenceLinks w={w} span={selected} />
          </aside>
        )}
      </div>
      <p>Use arrow keys to navigate. Shift-click or drag to select a range.</p>
      {w.learning && (
        <p className="hint">
          Each pair of hexadecimal digits is one byte. ASCII replaces non-printable values with dots.
          Endianness determines how a group of bytes forms a number.
        </p>
      )}
    </>
  )
}
