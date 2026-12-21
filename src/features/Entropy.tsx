import { useEffect, useRef, useState } from 'react'
import type { Workspace } from '../app/model'
import { hex } from '../engines/binary'
import { limits } from '../security/policy'
import { EvidenceLinks } from '../components/EvidenceLinks'
import { Save } from '../components/common'

export function Chart({ w, direct = false }: { w: Workspace; direct?: boolean }) {
  const { blocks, blockSize } = w.data.distribution
  const [hover, setHover] = useState<number>()
  const selected = Math.min(blocks.length - 1, Math.floor(w.selected.offset / blockSize))
  const current = hover !== undefined && hover < blocks.length ? hover : selected
  const peaks = useRef(new Uint32Array(0))
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    function draw(el: HTMLCanvasElement) {
      const c = el.getContext('2d')
      if (!c) return
      const width = (el.width = Math.max(1, Math.floor(el.clientWidth * devicePixelRatio)))
      const height = (el.height = Math.max(1, Math.floor(el.clientHeight * devicePixelRatio)))
      c.fillStyle = '#203548'
      for (let i = 0; i < 5; i++) c.fillRect(0, ((height - 1) * i) / 4, width, 1)
      // Keep narrow peaks visible even when multiple blocks share a pixel.
      const columns = Math.min(width, blocks.length)
      const indices = (peaks.current = new Uint32Array(columns))
      for (let x = 0; x < columns; x++) {
        const lo = Math.floor((x * blocks.length) / columns),
          hi = Math.floor(((x + 1) * blocks.length) / columns)
        let max = 0
        indices[x] = lo
        for (let j = lo; j < hi; j++)
          if (blocks[j] > max) {
            max = blocks[j]
            indices[x] = j
          }
        const y = height * (1 - max / 8)
        c.fillStyle = lo <= current && hi > current ? '#32c7fc' : '#14729c'
        c.fillRect((x * width) / columns, y, width / columns + 0.5, height - y)
        c.fillStyle = '#61ddff'
        c.fillRect((x * width) / columns, Math.min(height - 2, y), width / columns + 0.5, 2)
      }
      c.fillStyle = '#ffcb65'
      c.fillRect(((current + 0.5) * width) / blocks.length - 1, 0, 2, height)
    }
    const observer = new ResizeObserver(() => draw(el))
    observer.observe(el)
    draw(el)
    return () => observer.disconnect()
  }, [blocks, current])
  if (!blocks.length) return <p>No blocks in this empty file.</p>
  const span = (i: number) => ({
    offset: i * blockSize,
    size: Math.min(blockSize, w.file.size - i * blockSize),
  })
  const pick = (n: number) => {
    const s = span(n)
    if (direct) w.jump(s)
    else w.select(s)
  }
  function at(x: number) {
    const rect = canvas.current!.getBoundingClientRect()
    const n = peaks.current.length
    const column = Math.max(0, Math.min(n - 1, Math.floor(((x - rect.left) * n) / rect.width)))
    return peaks.current[column] ?? 0
  }
  const range = span(current)
  return (
    <>
      <div className="plot">
        <div>
          <span>8</span>
          <span>6</span>
          <span>4</span>
          <span>2</span>
          <span>0</span>
        </div>
        <canvas
          aria-label="Entropy by block"
          ref={canvas}
          onMouseMove={(e) => setHover(at(e.clientX))}
          onMouseLeave={() => setHover(undefined)}
          onClick={(e) => pick(at(e.clientX))}
        />
      </div>
      <input
        type="range"
        min="0"
        max={blocks.length - 1}
        value={selected}
        aria-label="Selected entropy block"
        onChange={(e) => {
          setHover(undefined)
          w.select(span(Number(e.target.value)))
        }}
      />
      <div className="tools mono">
        <span>
          Block {current + 1} / {blocks.length}
        </span>
        <span>
          0x{hex(range.offset)} – 0x{hex(range.offset + range.size - 1)}
        </span>
        <strong>{blocks[current].toFixed(4)} bits/B</strong>
      </div>
      <div className="tools">
        <button onClick={() => w.jump(span(selected))}>Open block in Hex</button>
        <Save w={w} span={span(selected)} label={'Entropy block ' + (selected + 1)} />
      </div>
      {!direct && <EvidenceLinks w={w} span={span(selected)} />}
    </>
  )
}
export function Entropy({ w }: { w: Workspace }) {
  const d = w.data.distribution
  return (
    <>
      <h1>Entropy</h1>
      <div className="tools">
        <label>
          Block size{' '}
          <select
            value={d.blockSize}
            onChange={(e) => w.run({ kind: 'entropy', block: Number(e.target.value) })}
          >
            {limits.blocks.map((n) => (
              <option key={n} value={n}>
                {n} bytes
              </option>
            ))}
          </select>
        </label>
        <span>Global {d.global.toFixed(4)}</span>
        <span>Min {d.min.toFixed(4)}</span>
        <span>Max {d.max.toFixed(4)}</span>
      </div>
      <div className="panel">
        <Chart w={w} />
      </div>
      <p>
        Shannon entropy ranges from 0 to 8 bits per byte. Compression, encryption and ordinary binary
        data can all produce high values. Entropy alone cannot establish malicious intent.
      </p>
      {w.learning && (
        <p className="hint">
          A repeated byte scores zero. A uniform spread across all 256 byte values scores eight. Try
          smaller blocks to locate changes. The chart displays the peak where blocks share a pixel.
        </p>
      )}
    </>
  )
}
