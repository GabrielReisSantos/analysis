import { useRef, useState } from 'react'
import { saveText } from '../components/common'

export interface GraphNode {
  title: string
  description: string
  detail: string
  muted?: boolean
}
export interface GraphEdge {
  from: number
  to: number
  label: string
}
const stride = 132,
  width = 520,
  height = 440
const top = (i: number) => i * stride + 12
const clip = (s: string) => (s.length > 39 ? s.slice(0, 38) + '…' : s)
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
export function Graph({
  nodes,
  edges,
  active,
  pick,
  name,
}: {
  nodes: GraphNode[]
  edges: GraphEdge[]
  active: number
  pick: (i: number) => void
  name: string
}) {
  const full = Math.max(stride, nodes.length * stride)
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<
    { x: number; y: number; left: number; top: number; distance: number } | undefined
  >(undefined)
  const [camera, set] = useState({ x: 0, y: 0, scale: 1 })
  const fit = Math.min(1, height / full)
  const sw = width / camera.scale,
    sh = height / camera.scale
  const pan = (x: number, y: number, scale = camera.scale) => {
    const w = width / scale,
      h = height / scale
    set({
      x: w >= width ? (width - w) / 2 : clamp(x, 0, width - w),
      y: h >= full ? 0 : clamp(y, 0, full - h),
      scale,
    })
  }
  function zoom(factor: number) {
    const scale = clamp(camera.scale * factor, fit, 3)
    pan(camera.x + sw / 2 - width / (scale * 2), camera.y + sh / 2 - height / (scale * 2), scale)
  }
  function select(index: number) {
    pick(index)
    const y = top(index)
    if (y < camera.y || y + 98 > camera.y + sh) pan(camera.x, y - sh / 2 + 49)
  }
  function exportGraph() {
    const copy = svg.current!.cloneNode(true) as SVGSVGElement
    copy.setAttribute('viewBox', '0 0 ' + width + ' ' + full)
    copy.setAttribute('width', String(width))
    copy.setAttribute('height', String(full))
    copy.removeAttribute('class')
    for (const n of copy.querySelectorAll('[tabindex]')) n.removeAttribute('tabindex')
    saveText(new XMLSerializer().serializeToString(copy), name + '.svg', 'image/svg+xml')
  }
  return (
    <div>
      <div className="tools">
        <button aria-label="Zoom out" disabled={camera.scale <= fit} onClick={() => zoom(0.75)}>
          −
        </button>
        <span>{Math.round(camera.scale * 100)}%</span>
        <button aria-label="Zoom in" disabled={camera.scale >= 3} onClick={() => zoom(4 / 3)}>
          +
        </button>
        <button onClick={() => pan(0, 0, fit)}>Fit</button>
        <button onClick={() => pan(0, top(active) - height / 2 + 49, 1)}>Center selection</button>
        <button onClick={exportGraph}>Export SVG</button>
      </div>
      <div className="re-canvas">
        <svg
          ref={svg}
          className="re-graph"
          viewBox={[camera.x, camera.y, sw, sh].join(' ')}
          tabIndex={0}
          role="group"
          aria-label={name + ' graph'}
          fontFamily="monospace"
          fontSize="13"
          onKeyDown={(e) => {
            const delta = 50 / camera.scale
            if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
              e.preventDefault()
              pan(
                camera.x + (e.key === 'ArrowLeft' ? -delta : e.key === 'ArrowRight' ? delta : 0),
                camera.y + (e.key === 'ArrowUp' ? -delta : e.key === 'ArrowDown' ? delta : 0),
              )
            }
          }}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            drag.current = { x: e.clientX, y: e.clientY, left: camera.x, top: camera.y, distance: 0 }
          }}
          onPointerMove={(e) => {
            const start = drag.current
            if (!start || !e.buttons) return
            const x = e.clientX - start.x,
              y = e.clientY - start.y
            start.distance = Math.max(start.distance, Math.abs(x) + Math.abs(y))
            if (start.distance < 5) return
            e.currentTarget.setPointerCapture(e.pointerId)
            const ratio = sw / e.currentTarget.getBoundingClientRect().width
            pan(start.left - x * ratio, start.top - y * ratio)
          }}
          onPointerUp={() => {
            drag.current = undefined
          }}
          onPointerCancel={() => {
            drag.current = undefined
          }}
        >
          <rect x={0} y={0} width={width} height={full} fill="#090f18" />
          <defs>
            <marker
              id="re-arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10Z" fill="#49c9ff" />
            </marker>
          </defs>
          {edges.map((e, i) => {
            const y = top(e.from) + 96,
              end = top(e.to)
            const adjacent = e.to === e.from + 1 && e.label !== 'Taken'
            const lane = e.to <= e.from ? 30 + (i % 4) * 11 : 490 - (i % 4) * 11
            const x = lane < 260 ? 132 : 388
            return (
              <g key={i}>
                <path
                  d={
                    adjacent
                      ? 'M260 ' + y + ' V' + end
                      : 'M' +
                        x +
                        ' ' +
                        y +
                        ' v14 H' +
                        lane +
                        ' V' +
                        (end + 42) +
                        ' H' +
                        (lane < 260 ? 83 : 437)
                  }
                  fill="none"
                  stroke="#49c9ff"
                  strokeWidth="2"
                  markerEnd="url(#re-arrow)"
                />
                <text
                  x={adjacent ? 270 : x - 20}
                  y={y + (adjacent ? 23 : 29)}
                  fill="#9aadc2"
                  fontSize="11"
                >
                  {e.label}
                </text>
              </g>
            )
          })}
          {nodes.map((n, i) => (
            <g
              key={i}
              role="button"
              aria-label={n.title}
              aria-pressed={i === active}
              tabIndex={0}
              onClick={() => select(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  select(i)
                }
              }}
            >
              <rect
                x="83"
                y={top(i)}
                width="354"
                height="96"
                rx="8"
                fill={i === active ? '#103047' : '#101b28'}
                stroke={i === active ? '#49c9ff' : '#33475d'}
                strokeWidth="2"
              />
              <text x="98" y={top(i) + 24} fill={n.muted ? '#9aadc2' : '#42dcaf'}>
                {clip(n.title)}
              </text>
              <text x="98" y={top(i) + 50} fill="#e7eef7">
                {clip(n.description)}
              </text>
              <text x="98" y={top(i) + 76} fill="#9aadc2">
                {clip(n.detail)}
              </text>
            </g>
          ))}
        </svg>
        {nodes.length > 5 && (
          <svg
            viewBox={'0 0 26 ' + full}
            className="re-map"
            aria-hidden="true"
            preserveAspectRatio="none"
          >
            {nodes.map((_, i) => (
              <rect
                key={i}
                x="3"
                width="20"
                y={top(i)}
                height="96"
                fill={i === active ? '#49c9ff' : '#33475d'}
              />
            ))}
            <rect
              x="0"
              y={camera.y}
              width="26"
              height={Math.min(full, sh)}
              fill="#49c9ff"
              fillOpacity=".2"
            />
          </svg>
        )}
      </div>
      <small>Drag or use arrow keys to pan. Select a node for details.</small>
    </div>
  )
}
