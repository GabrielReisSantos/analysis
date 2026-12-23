import type { Workspace } from '../app/model'
import { ascii, hex } from '../engines/binary'
import { address } from '../engines/re/mapping'

export function AssemblyHex({ w, choose }: { w: Workspace; choose: (offset: number) => void }) {
  const { bytes } = w.data
  const start = Math.max(0, Math.floor(w.selected.offset / 16) * 16 - 32)
  const end = Math.min(bytes.length, start + 256)
  return (
    <section className="assembly-hex">
      <h2>Hex · synchronized bytes</h2>
      <p>
        File {address(w.selected.offset)} · {w.selected.size} B selected · 256-byte context
      </p>
      <div className="assembly-hex-rows">
        {Array.from({ length: Math.ceil((end - start) / 16) }, (_, row) => {
          const at = start + row * 16,
            values = bytes.subarray(at, Math.min(end, at + 16))
          return (
            <div className="assembly-hex-row" key={at}>
              <code>{address(at)}</code>
              <div>
                {Array.from(values, (v, i) => (
                  <button
                    key={i}
                    aria-label={'Inspect file byte ' + address(at + i)}
                    aria-pressed={
                      at + i >= w.selected.offset && at + i < w.selected.offset + w.selected.size
                    }
                    onClick={() => choose(at + i)}
                  >
                    {hex(v, 2)}
                  </button>
                ))}
              </div>
              <code>{Array.from(values, ascii).join('')}</code>
            </div>
          )
        })}
      </div>
    </section>
  )
}
