import { useState } from 'react'
import { hex, human } from '../engines/binary'
import type { Workspace } from '../app/model'
import { Copy, Details, Save, download } from '../components/common'
import { Icon } from '../components/Icon'
import { limits } from '../security/policy'
import { EvidenceLinks } from '../components/EvidenceLinks'
import { overlaps } from '../app/model'
import { Chart } from './Entropy'
export function Overview({ w }: { w: Workspace }) {
  const { file, data, learning } = w,
    { identity, distribution, strings } = data
  return (
    <>
      <h1>
        <bdi>{file.name}</bdi>
      </h1>
      <p>
        {identity.format} · {human(file.size)} · {new Date(data.date).toLocaleString()}
      </p>
      {identity.warning && <p className="warn">{identity.warning}</p>}
      {identity.mismatch && <p className="warn">File extension differs from the detected format.</p>}
      {learning && (
        <p className="hint">
          A signature is a recognizable byte pattern. Check the original bytes and compare a known hash
          before relying on the filename.
        </p>
      )}
      <div className="tools case-links">
        <a href="#findings">{w.findings.length} findings →</a>
        <a href="#structure">
          {identity.format === 'ELF'
            ? 'ELF Inspector'
            : identity.format === 'Windows PE'
              ? 'PE Inspector'
              : 'File Structure'}{' '}
          →
        </a>
      </div>
      <div className="metrics">
        {(
          [
            ['file', identity.format, 'File format'],
            ['strings', strings.rows.length, 'Strings'],
            ['ioc', strings.indicators.length, 'Candidate IOCs'],
            ['entropy', distribution.global.toFixed(3), 'Bits per byte'],
          ] as const
        ).map(([k, v, label]) => (
          <a href={'#' + k} key={k}>
            <Icon name={k} />
            <strong>{v}</strong>
            {label}
          </a>
        ))}
      </div>
      <div className="panel">
        <div className="tools">
          <h2>Entropy distribution</h2>
          <div className="spacer" />
          <a href="#entropy">Explore blocks →</a>
        </div>
        <Chart w={w} direct />
      </div>
      <div className="panel">
        <div className="tools">
          <h2>SHA-256</h2>
          <Copy value={data.digests['SHA-256']} />
          <a href="#file">All hashes →</a>
        </div>
        <code>{data.digests['SHA-256']}</code>
      </div>
      {(strings.clipped || strings.limited || strings.indicatorLimit) && (
        <p className="warn">Partial extraction. Review limits in Strings.</p>
      )}
      <div className="tools">
        <a className="button" href="#hex">
          Inspect bytes
        </a>
        <a href="#notebook">{w.bookmarks.length} bookmarks</a>
      </div>
    </>
  )
}
export function FileInfo({ w }: { w: Workspace }) {
  const {
    file,
    data: { identity: i, digests },
  } = w
  const [expected, set] = useState('')
  const value = expected.trim().toLowerCase()
  const match = Object.entries(digests).find(([, v]) => v === value)
  return (
    <>
      <h1>File Information</h1>
      <Details
        entries={{
          Name: <bdi>{file.name}</bdi>,
          Extension: i.extension || 'None',
          Size: file.size.toLocaleString() + ' bytes · ' + human(file.size),
          'Reported MIME': file.type || 'Unspecified',
          'Last modified': new Date(file.lastModified).toLocaleString(),
          Format: i.format,
          Confidence: i.confidence,
          'Leading bytes': i.signature ? (
            <button
              className="link mono"
              onClick={() => w.jump({ offset: 0, size: Math.min(16, file.size) })}
            >
              {i.signature}
            </button>
          ) : (
            'Empty'
          ),
          'Extension mismatch': i.mismatch === null ? 'Not evaluated' : i.mismatch ? 'Yes' : 'No',
          Architecture: i.arch,
          'Byte order': i.endian,
          'Metadata scope': ['ELF', 'Windows PE'].includes(i.format) ? (
            <a href="#structure">View available fields and sections</a>
          ) : i.confidence === 'Header' ? (
            'Selected header fields only'
          ) : (
            'Identification only'
          ),
          Limitations: i.warning || 'No complete format or trust verification.',
        }}
      />
      <h2>File integrity</h2>
      {w.learning && (
        <p className="hint">
          Hashes summarize all original bytes. A match with a trusted source can show that the bytes
          agree. It cannot establish safety.
        </p>
      )}
      {Object.entries(digests).map(([k, v]) => (
        <div key={k} className="digest">
          <strong>{k}</strong>
          <code>{v}</code>
          <Copy value={v} label={'Copy ' + k} />
        </div>
      ))}
      <label>
        Expected hash{' '}
        <input
          className="wide"
          placeholder="Paste SHA-256, SHA-384 or SHA-512"
          maxLength={160}
          value={expected}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {value && (
        <p role="status" className={match ? 'green' : 'warn'}>
          {match
            ? match[0] + ' matches'
            : /^[a-f0-9]+$/.test(value) && [64, 96, 128].includes(value.length)
              ? 'Hash mismatch'
              : 'Enter 64, 96 or 128 hexadecimal digits.'}
        </p>
      )}
      {file.size > 0 && (
        <Save w={w} span={{ offset: 0, size: Math.min(16, file.size) }} label="Leading bytes" />
      )}
    </>
  )
}
export function Notebook({ w }: { w: Workspace }) {
  const [related, relate] = useState(w.related)
  const shown = w.bookmarks.filter((b) => !related || overlaps(b, related))
  return (
    <>
      <h1>Notebook</h1>
      <p>
        Saved in memory until you clear the session or open another file. Exports may contain sensitive
        evidence.
      </p>
      {!shown.length ? (
        <p>Bookmark a string, indicator or byte range to add a note.</p>
      ) : (
        <button
          onClick={() =>
            download(
              shown.map(({ offset, size, label, note }) => ({ offset, size, label, note })),
              'bookmarks',
            )
          }
        >
          {related ? 'Export matching bookmarks JSON' : 'Export notebook JSON'}
        </button>
      )}
      {related && <button onClick={() => relate(undefined)}>Show all ranges</button>}
      {shown.map((b) => (
        <div className="panel" key={b.offset + '-' + b.size}>
          <div className="tools">
            <button onClick={() => w.jump(b)}>
              0x{hex(b.offset)} · {b.size} B
            </button>
            <button onClick={() => w.remove(b)}>Remove</button>
          </div>
          <code>{b.label}</code>
          <EvidenceLinks w={w} span={b} />
          <textarea
            aria-label="Analyst note"
            placeholder="Analyst note"
            maxLength={limits.note}
            value={b.note}
            onChange={(e) => w.save(b, b.label, e.target.value)}
          />
        </div>
      ))}
    </>
  )
}
