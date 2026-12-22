import type { UrlAction } from './Reverse'
import { useState } from 'react'
import { overlaps, same, type Workspace } from '../app/model'
import { Pager } from '../components/common'
import { address } from '../engines/re/mapping'
import type { Link, Point } from '../engines/re/references'
import { limits } from '../security/policy'

export const linkLabel = (edge: Link) =>
  edge.kind +
  ' · ' +
  address(edge.from.offset) +
  ' → ' +
  (edge.to ? address(edge.to.offset) : 'unresolved') +
  ' · ' +
  edge.detail
export function References({
  w,
  links,
  urlAction,
  initialOffset,
  limited,
  visit,
}: {
  w: Workspace
  links: Link[]
  urlAction: UrlAction
  initialOffset?: number
  limited: boolean
  visit: (offset: number) => void
}) {
  const [direction, choose] = useState('All')
  const [type, filter] = useState('All')
  const [selectedPage, show] = useState<number>()
  const page =
    selectedPage ??
    Math.max(
      0,
      Math.floor(links.findIndex((e) => e.kind === 'String' && e.from.offset === initialOffset) / 12),
    )
  const [query, search] = useState('')
  const [history, remember] = useState({ items: [w.selected], index: 0 })
  const selection = history.items[history.index]
  function move(items: typeof history.items, index: number) {
    remember({ items, index })
    show(0)
    w.select(items[index])
  }
  function focus(point: Point) {
    const items = [
      ...history.items.slice(0, history.index + 1),
      { offset: point.offset, size: point.size },
    ].slice(-limits.history)
    move(items, items.length - 1)
    choose('Both')
    filter('All')
    search('')
  }
  function jump(point: Point) {
    if (point.kind === 'Instruction') visit(point.offset)
    else if (point.kind === 'Finding') w.follow('findings', point)
    else if (point.kind === 'String') w.follow('strings', point)
    else w.jump(point)
  }
  const term = query.trim().toLowerCase()
  const values = links.filter((edge) => {
    const from = overlaps(edge.from, selection),
      to = edge.to && overlaps(edge.to, selection)
    const hit =
      direction === 'All' || (direction === 'To' ? to : direction === 'From' ? from : to || from)
    return (
      hit &&
      (type === 'All' || (type === 'Unresolved' ? !edge.to : edge.kind === type)) &&
      (!term ||
        [edge.from.label, edge.to?.label, edge.caller?.name, edge.callee?.name, edge.detail].some((s) =>
          s?.toLowerCase().includes(term),
        ))
    )
  })
  return (
    <section className="panel re-references">
      <div className="tools">
        <h2>Cross-References · {values.length}</h2>
        <div className="spacer" />
        <input
          type="search"
          aria-label="Search references"
          placeholder="Address, name or operation"
          value={query}
          maxLength={limits.query}
          onChange={(e) => {
            search(e.target.value)
            show(0)
          }}
        />
        <select
          aria-label="Reference direction"
          value={direction}
          onChange={(e) => {
            choose(e.target.value)
            show(0)
          }}
        >
          <option value="All">All directions</option>
          <option value="To">To selection</option>
          <option value="From">From selection</option>
          <option value="Both">Either direction</option>
        </select>
        <select
          aria-label="Reference kind"
          value={type}
          onChange={(e) => {
            filter(e.target.value)
            show(0)
          }}
        >
          {[
            'All',
            'Call',
            'Branch',
            'Import slot',
            'Declaration',
            'String',
            'Data',
            'Finding overlap',
            'Unresolved',
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="tools">
        Selected file range · {address(selection.offset)} · {selection.size} B
        <button disabled={!history.index} onClick={() => move(history.items, history.index - 1)}>
          Previous evidence
        </button>
        <button
          disabled={history.index === history.items.length - 1}
          onClick={() => move(history.items, history.index + 1)}
        >
          Next evidence
        </button>
      </div>
      <p>
        Current decoded window and mapped declarations. Function membership is estimated. A mapped byte
        does not prove execution.
      </p>
      {limited && <p className="warn">Reference limit reached. Further links omitted.</p>}
      {!values.length && <p>No matching references in this window.</p>}
      {values.slice(page * 12, page * 12 + 12).map((edge, i) => {
        const label = linkLabel(edge)
        const saved = w.bookmarks.some(
          (b) => b.module === 'Cross-References' && same(b, edge.from) && b.label === label,
        )
        return (
          <article className="panel" key={i}>
            <div className="tools">
              <strong>{edge.kind}</strong>
              <span>{edge.to ? 'Mapped' : 'Unresolved'}</span>
              <div className="spacer" />
              {edge.to?.kind === 'String' && urlAction(edge.to, edge.from)}
              <button
                disabled={saved}
                onClick={() =>
                  w.saveLink(edge.from, label, edge.from.label + ' → ' + (edge.to?.label ?? 'Unknown'))
                }
              >
                {saved ? 'Saved' : 'Bookmark reference'}
              </button>
            </div>
            <div className="re-columns">
              {[edge.from, edge.to].map((point, n) =>
                point ? (
                  <div key={n}>
                    <code>
                      <bdi>{point.label}</bdi>
                    </code>
                    <p>
                      File {address(point.offset)} · {point.size} B
                    </p>
                    <div className="tools">
                      <button onClick={() => jump(point)}>
                        {n ? 'Jump to destination' : 'Jump to source'}
                      </button>
                      <button onClick={() => focus(point)}>
                        {n ? 'Select destination' : 'Select source'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p key={n}>Unknown destination</p>
                ),
              )}
            </div>
            <p>{edge.detail}</p>
            {(edge.caller?.offset !== undefined || edge.callee?.offset !== undefined) && (
              <div className="tools">
                {edge.caller?.offset !== undefined && (
                  <button onClick={() => visit(edge.caller!.offset!)}>
                    Caller · <bdi>{edge.caller.name}</bdi>
                  </button>
                )}
                {edge.callee?.offset !== undefined && (
                  <button onClick={() => visit(edge.callee!.offset!)}>
                    Callee · <bdi>{edge.callee.name}</bdi>
                  </button>
                )}
              </div>
            )}
          </article>
        )
      })}
      {values.length > 12 && <Pager page={page} total={values.length} size={12} set={show} />}
    </section>
  )
}
