import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { IntakeArt } from '../components/IntakeArt'
import { Details } from '../components/common'
import { titles, type Page } from '../app/model'
import { build } from '../security/network'
import { SecurityInfo, OfflineGuide, Transparency } from './SecurityInfo'

import type { Start } from '../app/library'

export function Welcome({ choose, page, start }: { choose: () => void; page: Page; start: Start }) {
  return (
    <div className="welcome">
      <h1>{page === 'overview' ? 'Binary Analysis Studio' : titles[page]}</h1>
      <p>
        {page === 'overview'
          ? 'Inspect files, explore raw bytes, and investigate indicators in your browser.'
          : page === 'reverse'
            ? 'Open an x86 or x64 PE or ELF image, or inspect a static addition exercise. No code runs.'
            : 'Open a file or choose an example for ' + titles[page] + '.'}
      </p>
      {build.edition === 'Offline' && (
        <p className="hint">
          Offline Edition · Local processing enabled · External integrations disabled. Unsigned
          development build.
        </p>
      )}
      <div className="intake">
        <IntakeArt />
        <h2>Drop a file here</h2>
        <p>
          Any file type <span>•</span> Up to 32 MiB
        </p>
        <div className={page === 'reverse' ? 'actions re-examples' : 'actions'}>
          <button className="primary" onClick={choose}>
            <Icon name="folder" size={19} />
            Choose File
          </button>
          <button
            onClick={() => {
              location.hash = 'samples'
            }}
          >
            <Icon name="sample" /> Sample Library
          </button>
        </div>
        {page === 'reverse' && (
          <div className="tools starter">
            <button onClick={() => start('addition')}>Try arithmetic example</button>
            <button onClick={() => start('procedure')}>Try call example</button>
            <button onClick={() => start('count')}>Try loop example</button>
          </div>
        )}
        {page === 'structure' && (
          <div className="tools starter">
            <button onClick={() => start('pe64')}>Load PE64 Example</button>
            <button onClick={() => start('linux', 'structure')}>Load ELF64 Example</button>
          </div>
        )}
        {['strings', 'ioc', 'entropy', 'hex', 'file', 'findings', 'notebook'].includes(page) && (
          <div className="tools starter">
            <button onClick={() => start('invoice', page)}>Inspect Suspicious Invoice</button>
            {page === 'strings' && <button onClick={() => start('unicode')}>Explore Unicode</button>}
          </div>
        )}
      </div>
      <div className="assurance">
        <Icon name="lock" size={16} />
        Your files stay on this device. No uploads or tracking.
      </div>
      {page === 'reverse' && (
        <p>
          <a href="#emulator">Open Educational Emulator</a>
        </p>
      )}
      <div className="shortcuts">
        <a href="#learning">
          <em>
            <Icon name="learning" size={23} />
          </em>
          <div>
            <strong>Learning Lab</strong>
            <small>Explore a sample with guided tips</small>
          </div>
          <Icon name="arrow" />
        </a>
        <a href="#docs">
          <em>
            <Icon name="docs" size={21} />
          </em>
          <div>
            <strong>Documentation</strong>
            <small>Learn the tools and keyboard shortcuts</small>
          </div>
          <Icon name="arrow" />
        </a>
      </div>
    </div>
  )
}

type Props = {
  s: import('../app/useInvestigation').Studio
  pair?: import('../engines/compare').Pair
  workers: number
  comparing: string
  clearFile: () => void
  clearPair: () => void
  clearCase: () => void
  page: Page
  learning: boolean
  learn: (v: boolean) => void
  demo: () => void
  clear: () => void
  since: number
  busy: boolean
  loaded: boolean
  version: string
}
export function Resources({
  page,
  learning,
  learn,
  demo,
  clear,
  since,
  busy,
  loaded,
  version,
  s,
  pair,
  workers,
  comparing,
  clearFile,
  clearPair,
  clearCase,
}: Props) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <article className="prose">
      <h1>{titles[page]}</h1>
      {page === 'privacy' && (
        <>
          <SecurityInfo />
          <Details
            entries={{
              Mode: 'LOCAL_ONLY',
              'Local analysis': busy ? 'Working' : loaded ? 'File in memory' : 'Ready',
              'Active workers': workers,
              'Loaded files': Number(loaded) + Number(!!pair),
              Investigation: (s.active ? s.c.title : 'Quick inspection') + ' · ' + s.c.status,
              'File references': s.c.files.length,
              'URL inspection': s.url ? 'One local observation' : 'None',
              'Passive records':
                (s.url?.passive?.rdap ? 1 : 0) +
                (s.url?.passive?.certs?.length ?? 0) +
                Object.keys(s.url?.passive?.live ?? {}).length +
                (s.url?.passive?.history ? 1 : 0),
              'Evidence items': s.c.evidence.length,
              'Analyst notes': s.c.evidence.filter((b) => b.note).length + Number(!!s.c.notes),
              'Temporary data':
                s.events.length +
                ' activities · ' +
                s.decoder.history.length +
                ' transformations · ' +
                (s.decoder.input.length + s.decoder.output.length) +
                ' decoder characters',
              'External network': __ENRICHMENT__ ? 'Approved lookups only' : 'No analysis endpoints',
              'External AI': 'Off',
              Provider: __ENRICHMENT__ ? 'Registry RDAP, SSLMate, Google DNS · opt-in' : 'None',
              'API credential': 'None',
              'Persistent case storage': 'None',
              'Stored models': 'None',
              'Session duration': Math.floor((now - since) / 1000) + ' seconds',
            }}
          />
          <h2>Manage local data</h2>
          <div className="clearRows">
            <div>
              <button onClick={clearPair} disabled={!pair && !comparing}>
                Clear comparison
              </button>
              <p>Release File B and difference results. Keep references and saved evidence.</p>
            </div>
            <div>
              <button onClick={clearFile} disabled={!loaded && !workers}>
                Clear current file
              </button>
              <p>
                Release the active file and dependent comparison. Keep case references, evidence and
                decoder text.
              </p>
            </div>
            <div>
              <button onClick={clearCase}>Clear investigation</button>
              <p>
                Remove files, evidence, activity, case details, URL inspection and decoder data. Keep
                workspace preferences.
              </p>
            </div>
            <div>
              <button onClick={clear}>Clear Session</button>
              <p>Reset the entire workspace, including preferences and session clock.</p>
            </div>
          </div>
        </>
      )}
      {page === 'docs' && (
        <>
          <h2>Local investigation guide</h2>
          <p>
            Choose or drop one file up to 32 MiB. In quick inspection, opening a new file replaces the
            current analysis and notebook. Export notes before switching. Files are read as bytes and
            never executed.
          </p>
          <h2>Inspect an address</h2>
          <p>
            Open <a href="#url">URL Intelligence</a> without a file or send an address from another
            tool. The input stays in memory. Edit original reveals credentials and query values. Use
            local imports for RDAP and certificate JSON. Bookmark only the observations you want to
            keep. Neither an old registration nor a historical certificate establishes that a site is
            safe.
          </p>
          <h2>Work across files</h2>
          <p>
            Create an <a href="#case">investigation</a> to keep bookmarks across file changes. Export
            the case JSON before closing the tab. Import restores unverified records. Reselect each
            original to check its SHA-256 and length before navigating to the bytes.
          </p>
          <p>
            In <a href="#comparison">Comparison</a>, A is the baseline. Select B to compare equal
            offsets. Insertions can shift every subsequent byte. Use the record table to compare
            retained values and inspect coverage warnings. Send a selected string or hex range to
            <a href="#decoder"> Decoder</a> to transform a copy. Editing input removes its source link.
          </p>
          <p>
            Select relevant items in <a href="#notebook">Notebook</a> and review the sections in
            <a href="#reports"> Reports</a>. Only checked evidence matching the report filter is
            included. Inspect the preview for sensitive material. The
            <a href="#timeline"> timeline</a> records your actions in this session only.
          </p>
          <h2>Identify and verify</h2>
          <p>
            File Information displays browser metadata alongside signature checks for PE, ELF, Mach-O,
            PDF, ZIP, GZIP, PNG, GIF, JPEG, WAV, RAR, 7z, JSON and text. File Structure shows selected
            PE and ELF fields, section ranges and permissions. Header matches do not establish validity.
            Compare the raw-byte digest against a trusted expected value.
          </p>
          <h2>Interpret findings</h2>
          <p>
            Open Findings to compare observed evidence with possible explanations. Filter by severity or
            category. The JSON report includes matching observations and excludes your notes. Select a
            linked range to compare overlapping records, then use Show all ranges to return to the full
            table.
          </p>
          <h2>Read executable headers</h2>
          <p>
            File Structure selects the PE or ELF inspector from the header. Inspect a field for its raw
            bytes, meaning and source offset. RVAs are measured from the image base. Virtual addresses
            need a validated mapping before they can identify file bytes. A certificate directory is not
            proof of trust.
          </p>
          <h2>Follow evidence</h2>
          <p>
            Filter Strings by encoding or category. IOC Explorer groups candidate values by encoding and
            shows the first context. Open an offset to inspect the exact bytes. Static candidates may be
            incidental. No lookups are performed.
          </p>
          <h2>Keyboard shortcuts</h2>
          <p>
            Use Ctrl or Cmd + K to open the command palette. Ctrl or Cmd + F uses browser search. Alt +
            Left follows browser history. Use Tab to reach a control, Enter to activate it and Escape to
            close the palette, inspector or mobile navigation. In Hex Explorer, arrows move by byte or
            row, Shift extends a range, and Home and End reach file boundaries. Jump accepts decimal or
            0x-prefixed offsets. Search text uses UTF-8. In Entropy, use the arrow keys to select a
            block.
          </p>
          <h2>Limits</h2>
          <p>
            String scans keep up to 10,000 runs, 1,024 characters per run, one million UTF-16 code units
            total and 3,000 unique candidates. UTF-16 without a byte order mark favors Latin text.
            Indicators use retained prefixes and token boundaries. Compressed data is not unpacked. Save
            only evidence you are allowed to keep.
          </p>
        </>
      )}
      {page === 'learning' && (
        <>
          <p>
            Learning mode adds explanations beside the results. Follow the synthetic invoice record
            through these checks.
          </p>
          <button
            className="primary"
            onClick={() => {
              learn(true)
              demo()
            }}
          >
            Start guided sample
          </button>
          <h2>1. What did you receive?</h2>
          <p>
            Open <a href="#file">File Information</a>. A filename inside a record can describe another
            file. Look for an actual PDF signature before assuming you have a document. Record its
            SHA-256 digest.
          </p>
          <h2>2. Which references recur?</h2>
          <p>
            Search <a href="#strings">Strings</a> for invoice, then sort <a href="#ioc">IOC Explorer</a>{' '}
            by count. Bookmark the recurring address. A reference does not prove a connection was made.
          </p>
          <h2>3. Where does the content change?</h2>
          <p>
            Inspect <a href="#entropy">Entropy</a> near byte 4096. Compare the bytes with the end of the
            record. In the <a href="#notebook">Notebook</a>, add a possible benign explanation to your
            evidence.
          </p>
          <details>
            <summary>Check your interpretation</summary>
            <p>
              The sample is a synthetic binary record. The address 192.0.2.42 belongs to a documentation
              range. Pseudorandom bytes account for the peak. Entropy alone cannot establish encryption
              or intent.
            </p>
          </details>
        </>
      )}
      {page === 'settings' && (
        <>
          <OfflineGuide />
          <h2>Workspace</h2>
          <label>
            <input type="checkbox" checked={learning} onChange={(e) => learn(e.target.checked)} />{' '}
            Learning mode
          </label>
          <p>Show educational explanations with each tool. Preferences last for this session only.</p>
          <h2>Analysis Mentor</h2>
          <p>
            Select a decoded instruction in Reverse Engineering and open Analysis Mentor for local
            lessons. The optional question classifier runs in memory. No external AI or language model
            is used.
          </p>
          <a href="#privacy">Review privacy controls</a>
        </>
      )}
      {page === 'about' && (
        <>
          <h2>Binary Analysis Studio · v{version}</h2>
          <p>Independent static file inspection by Gabriel Reis Santos.</p>
          <p>Offense by curiosity. Defense by design.</p>
          <Transparency />
          <p>MIT license · gabrielreissantos.com</p>
        </>
      )}
    </article>
  )
}
