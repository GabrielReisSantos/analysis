import type { Workspace } from '../app/model'
import { hex } from '../engines/binary'
import type { Field } from '../engines/structure'
import { Save } from '../components/common'

export function StructureView({ w }: { w: Workspace }) {
  const { fields, sections, programs, warnings } = w.data.structure
  const format = w.data.identity.format
  function table(rows: Field[]) {
    return (
      <div className="tablebox">
        <table>
          <thead>
            <tr>
              <th>Field</th>
              <th>Value</th>
              <th>Source offset</th>
              <th>Evidence</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((f) => (
              <tr key={f.offset}>
                <td>{f.label}</td>
                <td className="mono">{f.value}</td>
                <td>
                  <button className="link mono" onClick={() => w.jump(f)}>
                    0x{hex(f.offset)}
                  </button>
                </td>
                <td>
                  <Save w={w} span={f} label={f.label} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  return (
    <>
      <h1>File Structure</h1>
      <p>
        {format} ·{' '}
        {['ELF', 'Windows PE'].includes(format)
          ? 'Selected header fields and sections. Directory contents and signature trust are not evaluated.'
          : 'Only leading bytes are available for this format.'}
      </p>
      {warnings.length > 0 && (
        <div className="warn">
          {warnings.map((s, i) => (
            <p className="warn" key={i}>
              {s}
            </p>
          ))}
        </div>
      )}
      {fields.length > 0 && table(fields)}
      {programs.length > 0 && (
        <>
          <h2>Program headers</h2>
          {table(programs)}
        </>
      )}
      {sections.length > 0 && (
        <>
          <h2>Sections</h2>
          <p>
            {format === 'ELF' ? 'A means allocated.' : 'R means readable.'} W means writable and X means
            executable. Entropy is measured on file bytes.
          </p>
          <div className="tablebox">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Flags</th>
                  <th>Details</th>
                  <th>Header</th>
                  <th>File range</th>
                  <th>Bits/B</th>
                </tr>
              </thead>
              <tbody>
                {sections.map((s) => (
                  <tr key={s.offset}>
                    <td>
                      <bdi>{s.label}</bdi>
                    </td>
                    <td className="mono">{s.permissions}</td>
                    <td>{s.value}</td>
                    <td>
                      <button className="link mono" onClick={() => w.jump(s)}>
                        0x{hex(s.offset)}
                      </button>
                    </td>
                    <td>
                      {s.raw ? (
                        <button className="link mono" onClick={() => w.jump(s.raw!)}>
                          0x{hex(s.raw.offset)} · {s.raw.size} B
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{s.entropy?.toFixed(4) ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
