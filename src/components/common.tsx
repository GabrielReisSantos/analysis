import { useState, type ReactNode } from 'react'
import { Icon } from './Icon'
import { type Workspace } from '../app/model'
import type { Span } from '../engines/binary'
import { limits } from '../security/policy'

export function Copy({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [status, set] = useState('')
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          set('Copied')
        } catch {
          set('Copy denied')
        }
        setTimeout(() => set(''), 1800)
      }}
    >
      <Icon name="copy" size={15} />
      {status || label}
    </button>
  )
}
export function Save({ w, span, label }: { w: Workspace; span: Span; label: string }) {
  const saved = w.bookmark(span)
  return (
    <button
      disabled={!span.size}
      onClick={() => (saved ? (location.hash = 'notebook') : w.save(span, label))}
    >
      <Icon name={saved ? 'check' : 'bookmark'} size={15} />
      {saved ? 'Saved' : 'Bookmark'}
    </button>
  )
}
export function Details({ entries }: { entries: Record<string, ReactNode> }) {
  return (
    <dl>
      {Object.entries(entries).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}
export function download(data: unknown, name: string) {
  saveText(JSON.stringify(data, null, 2), name + '.json', 'application/json')
}
export function saveText(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
  } finally {
    URL.revokeObjectURL(url)
  }
}
export function Pager({
  page,
  total,
  set,
  size = limits.page as number,
}: {
  page: number
  total: number
  set: (n: number) => void
  size?: number
}) {
  const pages = Math.max(1, Math.ceil(total / size))
  return (
    <div className="tools pager">
      <button disabled={page <= 0} onClick={() => set(page - 1)}>
        Previous
      </button>
      <span>
        Page {page + 1} of {pages}
      </span>
      <button disabled={page >= pages - 1} onClick={() => set(page + 1)}>
        Next
      </button>
    </div>
  )
}
