import { useEffect, useState } from 'react'
import { Details, download } from '../components/common'
import { build, diagnostics, policy } from '../security/network'

export function SecurityInfo() {
  const [online, set] = useState(navigator.onLine)
  const managed = diagnostics().managed
  useEffect(() => {
    const change = () => set(navigator.onLine)
    window.addEventListener('online', change)
    window.addEventListener('offline', change)
    return () => {
      window.removeEventListener('online', change)
      window.removeEventListener('offline', change)
    }
  }, [])
  return (
    <>
      <div className="trustIntro">
        <div>
          <small>Binary Analysis Studio · {build.edition} Edition</small>
          <h2>Local processing enabled</h2>
          <p>
            {__ENRICHMENT__
              ? 'RDAP, CT and live DNS require explicit approval of each request list.'
              : 'External integrations disabled.'}{' '}
            Files are read in this browser. Original sample uploads, telemetry, analytics and automatic
            updates are disabled.
          </p>
        </div>
        <button onClick={() => download(diagnostics(), 'privacy-diagnostics')}>
          Export sanitised diagnostics
        </button>
      </div>
      <p>
        Diagnostics include build and policy identifiers, secure context status and application request
        counters. They exclude case data, URLs and file identifiers.
      </p>
      <h2>Application and build</h2>
      <Details
        entries={{
          'Application version': build.version,
          Distribution: build.edition + ' Edition',
          'Build identifier': build.id,
          'Source revision':
            (build.commit ?? 'Unavailable') + (build.dirty ? ' · modified or unverified tree' : ''),
          'Build integrity':
            build.edition === 'Offline'
              ? 'Unsigned development build · check SHA256SUMS before launch'
              : 'Self-reported build information · no signature verified',
          'Build input SHA-256': <code>{build.source}</code>,
          'Browser context':
            (window.isSecureContext ? 'Secure context' : 'Insecure context') +
            ' · ' +
            location.protocol,
        }}
      />
      <h2>Network policy and activity</h2>
      <Details
        entries={{
          'Configured policy': policy.mode,
          'Static assets':
            policy.assetOrigins.join(', ') + ' · document, scripts, styles, logo and worker',
          'Managed requests': managed.count,
          Destinations: managed.destinations.join(', ') || 'None',
          'Last request': managed.last ?? 'None',
          'Browser connectivity': (online ? 'Online' : 'Offline') + ' · advisory only',
        }}
      />
      <p>
        Managed counts cover application service calls only.{' '}
        {__ENRICHMENT__
          ? 'Counts include blocked provider attempts.'
          : 'This build has no service client.'}{' '}
        Browser asset requests are separate. A worker script may load when analysis starts. Connectivity
        cannot establish physical isolation.
      </p>
      <p>
        Release tests observe browser requests and storage separately. They do not monitor this session.
        Extensions, operating system activity and hosting logs are outside this panel.
      </p>
      <details>
        <summary>Review privacy documentation</summary>
        <p>
          File bytes, extracted text, case material and previews remain in memory. Export, copy and
          print deliberately create external copies. Clearing releases references without guaranteeing
          erasure. See PRIVACY.md for browser and device limitations.
        </p>
      </details>
      <details>
        <summary>Review security documentation</summary>
        <p>
          Use a trusted copy and an updated browser. The production document restricts resources and
          connections. A compromised origin can replace its code and policy. Verify the archive before
          running it and review SECURITY.md for disclosure guidance.
        </p>
      </details>
      <a href="#settings">Open offline edition instructions →</a>
      <h2>Current session</h2>
    </>
  )
}
export function OfflineGuide() {
  return (
    <section className="panel guide">
      <h2>Offline Edition</h2>
      <p>
        Version {build.version} · Unsigned development build. No approved release is available here. BAS
        never checks for updates.
      </p>
      <p>
        Use a current browser and an existing Python 3.10+ installation on Linux, macOS or Windows. No
        Node.js, npm, account or internet connection is needed at runtime.
      </p>
      <ol>
        <li>
          Compare the ZIP SHA-256 with a trusted manifest before extraction. Verify a detached signature
          and independently confirm its key fingerprint when supplied. A matching checksum alone cannot
          authenticate a publisher.
        </li>
        <li>
          Extract into a new directory. Verify the inventory with{' '}
          <code>python3 -I -B launcher/serve.py --verify</code>. On Windows use <code>py -3</code> in
          place of python3.
        </li>
        <li>
          Run the same command without <code>--verify</code>. Open the printed 127.0.0.1 address, then
          press Ctrl+C in the terminal to stop.
        </li>
      </ol>
      <p>
        Offline describes distribution. For isolated work use a separately controlled, disconnected
        device and reviewed transfer media. Browser extensions and system services can still access
        data.
      </p>
    </section>
  )
}
export function Transparency() {
  return (
    <>
      <h2>About and transparency</h2>
      <p>
        {build.edition} Edition · {build.id}. Independent local analysis engines use browser APIs.
        React, React DOM and Scheduler provide the interface. The local disassembly worker uses
        iced-x86 1.22.0. No selected file is run or uploaded.
      </p>
      <p>Open-source repository</p>
      <code>https://github.com/GabrielReisSantos/analysis</code>
      <p>
        Review SECURITY.md and PRIVACY.md, or open <a href="#privacy">Security and Privacy</a>. For
        responsible disclosure use a private repository security report if available. Share synthetic
        reproduction steps only. Never post private evidence in an issue.
      </p>
    </>
  )
}
