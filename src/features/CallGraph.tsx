import { useMemo, useState } from 'react'
import { same, type Workspace } from '../app/model'
import { callIndex, neighborhood } from '../engines/re/calls'
import type { FunctionRecord } from '../engines/re/functions'
import type { Link } from '../engines/re/references'
import { address } from '../engines/re/mapping'
import { Graph } from './Graph'
import { linkLabel } from './References'

export function CallGraph({
  records,
  links,
  w,
  locate,
  limited,
}: {
  records: FunctionRecord[]
  links: Link[]
  w: Workspace
  locate: (offset: number, open?: boolean) => void
  limited: boolean
}) {
  const index = useMemo(() => callIndex(records, links), [records, links])
  const [root, focus] = useState(
    () =>
      [...index.nodes.values()].find((n) => n.offset === w.selected.offset)?.id ??
      index.edges.find((e) => e.link.from.offset === w.selected.offset)?.from ??
      [...index.nodes.values()].find(
        (n) =>
          n.offset !== undefined &&
          n.record?.extent &&
          n.offset <= w.selected.offset &&
          w.selected.offset < n.offset + n.record.extent.size,
      )?.id ??
      index.edges[0]?.from ??
      index.nodes.keys().next().value ??
      '',
  )
  const [query, search] = useState(''),
    [filter, setFilter] = useState('All')
  const [depth, change] = useState(2)
  const [selected, select] = useState(root)
  function pick(id: string) {
    select(id)
    const at = index.nodes.get(id)?.offset
    if (at !== undefined) locate(at)
  }
  const [collapsed, toggle] = useState(new Set<string>())
  const graph = neighborhood(index, root, depth, filter, collapsed)
  const active = Math.max(
    0,
    graph.nodes.findIndex((n) => n.id === selected),
  )
  const node = graph.nodes[active]
  const options = [...index.nodes.values()].filter((n) =>
    (n.name + ' ' + (n.va !== undefined ? address(n.va) : ''))
      .toLowerCase()
      .includes(query.toLowerCase()),
  )
  const shown = options.slice(0, 100)
  const related = graph.edges.filter((e) => e.from === active || e.to === active)
  function center(id: string) {
    focus(id)
    pick(id)
    toggle(new Set())
    search('')
  }
  if (!node)
    return <p className="hint">No mapped functions, imports or call sites in the current analysis.</p>
  return (
    <section className="panel re-flow">
      <div className="tools">
        <h2>Call Graph</h2>
        <input
          type="search"
          value={query}
          maxLength={128}
          onChange={(e) => search(e.target.value)}
          aria-label="Search call nodes"
          placeholder="Find name or VA"
        />
        <select
          aria-label="Focus function"
          value={shown.some((n) => n.id === root) ? root : ''}
          onChange={(e) => center(e.target.value)}
        >
          <option value="" disabled>
            {options.length ? 'Choose a match' : 'No matching nodes'}
          </option>
          {shown.map((n) => (
            <option key={n.id} value={n.id}>
              {n.name} · {n.va === undefined || n.kind === 'Candidate' ? n.kind : address(n.va)}
            </option>
          ))}
        </select>
        <label>
          Depth{' '}
          <select value={depth} onChange={(e) => change(Number(e.target.value))}>
            {[1, 2, 3, 4].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        <select
          aria-label="Relationship filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {['All', 'Direct', 'Import slot', 'Unresolved'].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {options.length > 100 && (
        <p>Showing the first 100 matches. Narrow the search to find other nodes.</p>
      )}
      <p>
        Current window · caller membership is estimated. A slot links to a declared import. Runtime
        destinations remain unknown.
      </p>
      {(limited || graph.limited) && (
        <p className="warn">Partial view. Reference or display budget reached.</p>
      )}
      <div className="re-columns">
        <Graph
          key={JSON.stringify([root, depth, filter, ...collapsed])}
          name="Call"
          nodes={graph.nodes.map((n) => ({
            title: n.name.replace(/[\p{Cc}\p{Cf}]/gu, '�'),
            description: n.kind + (collapsed.has(n.id) ? ' · collapsed' : ''),
            detail:
              n.va !== undefined
                ? address(n.va)
                : n.offset !== undefined
                  ? 'File ' + address(n.offset)
                  : 'Address unknown',
            muted: n.kind === 'Unresolved',
          }))}
          edges={graph.edges}
          active={active}
          pick={(i) => pick(graph.nodes[i].id)}
        />
        <div className="panel">
          <h2>
            <bdi>{node.name}</bdi>
          </h2>
          <p>{node.record?.provenance ?? node.kind}</p>
          <div className="tools">
            <button disabled={node.id === root} onClick={() => center(node.id)}>
              Focus here
            </button>
            <button
              onClick={() => {
                const next = new Set(collapsed)
                if (next.has(node.id)) next.delete(node.id)
                else next.add(node.id)
                toggle(next)
              }}
            >
              {collapsed.has(node.id) ? 'Expand' : 'Collapse'}
            </button>
            {node.offset !== undefined && (
              <button onClick={() => locate(node.offset!, true)}>Open disassembly</button>
            )}
            {node.record && (
              <button onClick={() => w.jump(node.record!.source)}>Declaration or source</button>
            )}
          </div>
          {!related.length && <p>No visible relationships for this node.</p>}
          <div className="re-relationships">
            {related.map(({ from, to, relation }, i) => {
              const target = from === active ? to : from
              const edge = relation.link
              const label = linkLabel(edge)
              const saved = w.bookmarks.some(
                (b) => b.module === 'Cross-References' && same(b, edge.from) && b.label === label,
              )
              return (
                <div key={i}>
                  <button onClick={() => pick(graph.nodes[target].id)}>
                    {from === active ? 'Outgoing' : 'Incoming'} · <bdi>{graph.nodes[target].name}</bdi>
                  </button>
                  <p>
                    {relation.kind} · file {address(edge.from.offset)}
                  </p>
                  <div className="tools">
                    <button onClick={() => locate(edge.from.offset, true)}>Call site</button>
                    <button
                      disabled={saved}
                      onClick={() =>
                        w.saveLink(
                          edge.from,
                          label,
                          edge.from.label + ' → ' + (edge.to?.label ?? 'Unknown'),
                        )
                      }
                    >
                      {saved ? 'Saved' : 'Bookmark edge'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
