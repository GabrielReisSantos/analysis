import { useEffect, useRef, useState } from 'react'
import { titles, type Page } from '../app/model'
import { Icon } from '../components/Icon'
export type Command = { id: string; label: string; run: () => void }
export function Palette({
  close,
  commands,
  title = 'Command palette',
}: {
  close: () => void
  commands?: Command[]
  title?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [q, set] = useState(''),
    [index, move] = useState(0)
  const available: Command[] =
    commands ??
    (Object.keys(titles) as Page[]).map((p) => ({
      id: p,
      label: titles[p],
      run: () => {
        location.hash = p
      },
    }))
  const rows = available.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()))
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    ref.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [index])
  function go(p: Command) {
    p.run()
    close()
  }
  return (
    <dialog
      aria-label={title}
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
          placeholder={commands ? 'Find a workspace action…' : 'Go to workspace…'}
          aria-label={commands ? 'Find command' : 'Find workspace'}
          maxLength={100}
          value={q}
          onChange={(e) => {
            set(e.target.value)
            move(0)
          }}
        />
        <button onClick={close}>Close</button>
      </div>
      <div role="listbox" aria-label={commands ? 'Commands' : 'Workspaces'}>
        {rows.map((p, i) => (
          <button role="option" aria-selected={i === index} key={p.id} onClick={() => go(p)}>
            {!commands && <Icon name={p.id as Page} />}
            {p.label}
          </button>
        ))}
      </div>
      {!rows.length && <p>No matching workspace.</p>}
      <small>↑ ↓ Navigate · Enter Open · Esc Close</small>
    </dialog>
  )
}
