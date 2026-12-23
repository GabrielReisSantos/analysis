import { useEffect, useRef, useState, type ReactNode } from 'react'
import { panelBounds, panelSize, type Panel } from '../engines/re/workspace'
import { Palette, type Command } from './Palette'
import '../styles/workbench.css'

export function Workbench({
  left,
  right,
  explorer,
  inspector,
  dock,
  split,
  children,
  commands,
  back,
  forward,
}: {
  left: boolean
  right: boolean
  explorer: ReactNode
  inspector: ReactNode
  dock: ReactNode
  split: ReactNode
  children: ReactNode
  commands: Command[]
  back: () => void
  forward: () => void
}) {
  const [sizes, resize] = useState({ left: 220, right: 280, bottom: 120 })
  const [bottom, showBottom] = useState(true)
  const [layout, setLayout] = useState('Single')
  const [font, setFont] = useState('13')
  const [density, setDensity] = useState('Compact')
  const [palette, showPalette] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const allCommands: Command[] = [
    ...commands,
    {
      id: 'split',
      label: layout === 'Single' ? 'Split with synchronized Hex' : 'Use a single center view',
      run: () => setLayout(layout === 'Single' ? 'Split Hex' : 'Single'),
    },
    {
      id: 'dock',
      label: bottom ? 'Collapse bottom panel' : 'Expand bottom panel',
      run: () => showBottom(!bottom),
    },
  ]
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault()
        showPalette(true)
      }
      if (
        e.altKey &&
        ['ArrowLeft', 'ArrowRight'].includes(e.key) &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
      ) {
        e.preventDefault()
        ;(e.key === 'ArrowLeft' ? back : forward)()
      }
      if (!palette && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault()
        root.current
          ?.closest('main')
          ?.querySelector<HTMLInputElement>('[aria-label="Hexadecimal address"]')
          ?.focus()
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  }, [back, forward, palette])
  return (
    <div
      ref={root}
      className="workbench"
      data-left={sizes.left}
      data-right={sizes.right}
      data-bottom={sizes.bottom}
      data-explorer={left}
      data-inspector={right}
      data-font={font}
      data-density={density}
    >
      {palette && (
        <Palette commands={allCommands} title="Workspace commands" close={() => showPalette(false)} />
      )}
      <div className="tools workbench-toolbar">
        <button onClick={() => showPalette(true)} title="Ctrl+Shift+P">
          Workspace commands
        </button>
        <label>
          Layout{' '}
          <select
            aria-label="Workspace layout"
            value={layout}
            onChange={(e) => setLayout(e.target.value)}
          >
            <option>Single</option>
            <option>Split Hex</option>
          </select>
        </label>
        <label>
          Text{' '}
          <select
            aria-label="Analysis text size"
            value={font}
            onChange={(e) => setFont(e.target.value)}
          >
            {['12', '13', '14', '16'].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Density{' '}
          <select
            aria-label="Workspace density"
            value={density}
            onChange={(e) => setDensity(e.target.value)}
          >
            <option>Compact</option>
            <option>Comfortable</option>
          </select>
        </label>
        <button aria-expanded={bottom} onClick={() => showBottom(!bottom)}>
          Bottom panel
        </button>
      </div>
      <div className="workbench-grid">
        {left && (
          <>
            <aside className="workbench-explorer" aria-label="Analysis explorer">
              {explorer}
            </aside>
            <Sizer
              panel="left"
              value={sizes.left}
              change={(value) => resize((s) => ({ ...s, left: value }))}
            />
          </>
        )}
        <div className="workbench-center" data-split={layout === 'Split Hex'}>
          <div className="workbench-primary">{children}</div>
          {layout === 'Split Hex' && (
            <section className="workbench-split" aria-label="Synchronized Hex split">
              {split}
            </section>
          )}
        </div>
        {right && (
          <>
            <Sizer
              panel="right"
              value={sizes.right}
              change={(value) => resize((s) => ({ ...s, right: value }))}
            />
            <aside className="workbench-inspector" aria-label="Instruction information">
              {inspector}
            </aside>
          </>
        )}
      </div>
      <>
        {bottom && (
          <Sizer
            panel="bottom"
            value={sizes.bottom}
            change={(value) => resize((s) => ({ ...s, bottom: value }))}
          />
        )}
        <section hidden={!bottom} className="workbench-dock" aria-label="Investigation details">
          {dock}
        </section>
      </>
    </div>
  )
}

function Sizer({ panel, value, change }: { panel: Panel; value: number; change: (n: number) => void }) {
  const origin = useRef<{ position: number; value: number } | undefined>(undefined)
  const vertical = panel !== 'bottom'
  const direction = panel === 'left' ? 1 : -1
  const [min, max] = panelBounds[panel]
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={'Resize ' + panel + ' panel'}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      className={'workbench-sizer ' + panel}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        origin.current = { position: vertical ? e.clientX : e.clientY, value }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!origin.current) return
        const delta = (vertical ? e.clientX : e.clientY) - origin.current.position
        change(panelSize(panel, origin.current.value + direction * delta))
      }}
      onPointerUp={(e) => {
        origin.current = undefined
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId)
      }}
      onLostPointerCapture={() => {
        origin.current = undefined
      }}
      onKeyDown={(e) => {
        const negative = vertical ? 'ArrowLeft' : 'ArrowUp',
          positive = vertical ? 'ArrowRight' : 'ArrowDown'
        if (![negative, positive, 'Home', 'End'].includes(e.key)) return
        e.preventDefault()
        change(
          panelSize(
            panel,
            e.key === 'Home'
              ? min
              : e.key === 'End'
                ? max
                : value + (e.key === positive ? 20 : -20) * direction,
          ),
        )
      }}
    />
  )
}

export function InstructionMenu({ commands, close }: { commands: Command[]; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button')?.focus()
  }, [])
  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Instruction actions"
      className="instruction-menu"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          close()
          return
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
        e.preventDefault()
        const buttons = Array.from(e.currentTarget.querySelectorAll('button'))
        const at = buttons.indexOf(e.target as HTMLButtonElement)
        const next =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? buttons.length - 1
              : (at + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
        buttons[next]?.focus()
      }}
    >
      {commands.map((c) => (
        <button
          key={c.id}
          role="menuitem"
          onClick={() => {
            close()
            c.run()
          }}
        >
          {c.label}
        </button>
      ))}
      <button role="menuitem" onClick={close}>
        Close instruction actions
      </button>
    </div>
  )
}
