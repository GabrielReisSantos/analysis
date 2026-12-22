import { useState } from 'react'
import { manifest, type Start } from '../app/library'
import { titles } from '../app/model'
import { Icon } from '../components/Icon'
import '../styles/library.css'

export function Library({ start }: { start: Start }) {
  const [query, search] = useState('')
  const [selected, select] = useState(manifest[0])
  const matches = manifest.filter((s) =>
    [
      s.name,
      s.format,
      s.architecture,
      s.difficulty,
      s.description,
      s.objectives,
      ...s.workspaces.map((p) => titles[p]),
    ]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  const item = matches.includes(selected) ? selected : matches[0]
  return (
    <>
      <div className="tools">
        <h1>Sample Library</h1>
        <div className="spacer" />
        <span className="green">Bundled locally · No downloads</span>
      </div>
      <p>Choose an original exercise. Inspect static bytes or practice on a separate teaching CPU.</p>
      <div className="library panel">
        <section aria-label="Available samples">
          <input
            type="search"
            aria-label="Search samples"
            value={query}
            maxLength={80}
            placeholder="Search lessons, formats or tools"
            onChange={(e) => search(e.target.value)}
          />
          <div className="sample-list">
            {matches.map((s) => (
              <button key={s.id} aria-pressed={s === item} onClick={() => select(s)}>
                <Icon name={s.workspaces[0]} />
                <span>{s.name}</span>
                <small>{s.minutes} min</small>
              </button>
            ))}
          </div>
        </section>
        {item ? (
          <article aria-live="polite">
            <small>
              {item.difficulty} · {item.minutes} min · {item.format} · {item.architecture}
            </small>
            <div className="sample-start">
              <h2>{item.name}</h2>
              <button className="primary" onClick={() => start(item.id)}>
                Start Analysis <Icon name="arrow" />
              </button>
            </div>
            <p>{item.description}</p>
            <h3>Learning objectives</h3>
            <p>{item.objectives}</p>
            <h3>Expected observations</h3>
            <p>{item.expected}</p>
            <h3>Recommended workspace</h3>
            <p>{titles[item.workspaces[0]]}</p>
            <details key={item.id}>
              <summary>Source and integrity</summary>
              <p>{item.source}</p>
              {item.sha256.map((digest, i) => (
                <code key={digest}>
                  SHA-256 {item.sha256.length > 1 ? (i ? 'B' : 'A') : ''} · {digest}
                </code>
              ))}
              {item.workspaces.includes('reverse') && (
                <p>
                  Open Guided Mode in Reverse Engineering to inspect the source alongside the
                  instructions.
                </p>
              )}
            </details>
          </article>
        ) : (
          <p role="status">No matching samples. Try a format such as ELF or clear your search.</p>
        )}
      </div>
    </>
  )
}

export function Examples({ start, reason }: { start: Start; reason: string }) {
  return (
    <section className="panel re-recovery">
      <h2>Choose a compatible image</h2>
      <p>{reason}</p>
      <p>
        Static decoding supports little-endian x86 and x64 images in PE32, PE32+, ELF32 or ELF64 format.
        It needs a unique mapping from executable sections to file bytes.
      </p>
      <div className="tools">
        <button onClick={() => start('pe64', 'reverse')}>Load PE64 Example</button>
        <button onClick={() => start('linux')}>Load ELF64 Example</button>
        <a href="#emulator">Open Educational Emulator</a>
        <a href="#structure">Return to File Structure</a>
      </div>
    </section>
  )
}
