import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { IntakeArt } from '../components/IntakeArt'
import { Details } from '../components/common'
import { titles, type Page } from '../app/model'
import { network } from '../security/policy'

export function Welcome({ choose, demo, page }: { page: Page; choose: () => void; demo: () => void }) {
  return (
    <div className="welcome">
      <h1>{page === 'overview' ? 'Binary Analysis Studio' : titles[page]}</h1>
      <p>
        {page === 'overview'
          ? 'Inspect files, explore raw bytes, and investigate indicators in your browser.'
          : 'Open a file or try the synthetic sample to use ' + titles[page] + '.'}
      </p>
      <div className="intake">
        <IntakeArt />
        <h2>Drop a file here</h2>
        <p>
          Any file type <span>•</span> Up to 32 MiB
        </p>
        <div className="actions">
          <button className="primary" onClick={choose}>
            <Icon name="folder" size={19} />
            Choose File
          </button>
          <button onClick={demo}>
            <Icon name="sample" />
            Try Sample
          </button>
        </div>
      </div>
      <div className="assurance">
        <Icon name="lock" size={16} />
        Your files stay on this device. No uploads or tracking.
      </div>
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
export function Resources({ page, learning, learn, demo, clear, since, busy, loaded, version }: Props) {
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
          <Details
            entries={{
              Mode: network.mode,
              'Local analysis': busy ? 'Working' : loaded ? 'File in memory' : 'Ready',
              'Active workers': busy ? 1 : 0,
              'External AI': 'Off',
              Provider: network.provider,
              'API credential': 'None',
              'Persistent case storage': 'None',
              'Stored models': 'None',
              'Analysis requests': network.requests,
              'External destinations': network.destinations.join(', ') || 'None',
              'Session duration': Math.floor((now - since) / 1000) + ' seconds',
            }}
          />
          <p>
            The app loads its own assets, including a worker, from this site. Analysis runs in memory.
            The production policy blocks document connections. The worker has no network operations. No
            model downloads, uploads or AI calls are implemented.
          </p>
          <p>
            This panel describes application activity. It cannot monitor extensions, the operating
            system, browser traffic or hosting logs. Downloads and clipboard contents remain outside
            session control. Clearing releases references without guaranteeing memory erasure.
          </p>
          <button onClick={clear}>Clear Session</button>
        </>
      )}
      {page === 'docs' && (
        <>
          <h2>Local investigation guide</h2>
          <p>
            Choose or drop one file up to 32 MiB. Opening a new file replaces the current case and
            notebook. Export notes before switching. Files are read as bytes and never executed.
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
            Use Tab to reach a control, Enter to activate it and Escape to close mobile navigation. In
            Hex Explorer, arrows move by byte or row, Shift extends a range, and Home and End reach file
            boundaries. Jump accepts decimal or 0x-prefixed offsets. Search text uses UTF-8. In Entropy,
            use the arrow keys to select a block.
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
          <h2>Workspace</h2>
          <label>
            <input type="checkbox" checked={learning} onChange={(e) => learn(e.target.checked)} />{' '}
            Learning mode
          </label>
          <p>Show educational explanations with each tool. Preferences last for this session only.</p>
          <h2>Analysis Mentor</h2>
          <p>
            Built-in guidance is available through Learning mode. External providers and local language
            models are unavailable in this build.
          </p>
          <a href="#privacy">Review privacy controls</a>
        </>
      )}
      {page === 'about' && (
        <>
          <h2>Binary Analysis Studio · v{version}</h2>
          <p>Independent static file inspection by Gabriel Reis Santos.</p>
          <p>Offense by curiosity. Defense by design.</p>
          <p>MIT license · gabrielreissantos.com</p>
        </>
      )}
    </article>
  )
}
