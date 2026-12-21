import { useEffect, useRef, useState } from 'react'
import { titles, type Page } from '../app/model'
import { Icon } from '../components/Icon'
export function Palette({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [q, set] = useState(''),
    [index, move] = useState(0)
  const rows = (Object.keys(titles) as Page[]).filter((p) =>
    titles[p].toLowerCase().includes(q.toLowerCase()),
  )
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    ref.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [index])
  function go(p: Page) {
    location.hash = p
    close()
  }
  return (
    <dialog
      aria-label="Command palette"
      ref={ref}
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          move(Math.max(0, Math.min(rows.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1))))
        }
        if (e.key === 'Enter' && rows[index] && e.target instanceof HTMLInputElement) {
          e.preventDefault()
          go(rows[index])
        }
      }}
    >
      <div className="tools">
        <input
          autoFocus
          type="search"
          placeholder="Go to workspace…"
          aria-label="Find workspace"
          maxLength={100}
          value={q}
          onChange={(e) => {
            set(e.target.value)
            move(0)
          }}
        />
        <button onClick={close}>Close</button>
      </div>
      <div role="listbox" aria-label="Workspaces">
        {rows.map((p, i) => (
          <button role="option" aria-selected={i === index} key={p} onClick={() => go(p)}>
            <Icon name={p} />
            {titles[p]}
          </button>
        ))}
      </div>
      {!rows.length && <p>No matching workspace.</p>}
      <small>↑ ↓ Navigate · Enter Open · Esc Close</small>
    </dialog>
  )
}
