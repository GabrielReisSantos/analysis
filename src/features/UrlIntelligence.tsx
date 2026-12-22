import { hex } from '../engines/binary'
import { PassivePanel } from './PassivePanel'
import { useState } from 'react'
import type { Studio } from '../app/useInvestigation'
import { item } from '../engines/case'
import { pslVersion } from '../engines/url'
import { defang } from '../engines/indicators'
import { Details, Copy } from '../components/common'
import { limits } from '../security/policy'

export function UrlIntelligence({ s, back }: { s: Studio; back: () => void }) {
  const [draft, set] = useState('')
  const source = s.url
  const result = source?.result
  const origin = source?.origin
  const reference = origin?.reverse
  const routine = reference?.routine
  function save() {
    if (!source || !result) return
    const e = item(
      'URL Intelligence',
      origin?.sha256 ?? '',
      origin ?? { offset: 0, size: 0 },
      'URL inspection · ' + defang(result.host),
      result.display,
      'Derived from ' +
        (origin?.path ?? 'manual input') +
        ' · PSL ' +
        pslVersion +
        ' · No target contact. Credentials, query values and fragments withheld. ' +
        (result.display.length > 1024 ? 'Prefix only. ' : '') +
        result.observations.map((x) => x.title).join(', '),
    )
    e.category = 'URL observation'
    s.add(e)
  }
  return (
    <div className="urlReview">
      <div className="tools">
        <h1>URL Intelligence</h1>
        <span className="chip">Local parsing</span>
        <div className="spacer" />
        {origin?.page && <button onClick={back}>Back to Source</button>}
        {source && !draft && <button onClick={save}>Bookmark URL</button>}
      </div>
      {!source && (
        <p>
          Inspect a URL or domain as text. No website visits, previews or redirects. Results are
          defanged.
        </p>
      )}
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault()
          if (s.inspect(draft)) set('')
        }}
      >
        <input
          aria-label="URL or hostname"
          placeholder="Paste an address or defanged URL"
          className="mono"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={draft}
          onChange={(e) => set(e.target.value)}
        />
        <button className="primary" disabled={!draft.trim() || draft.length > limits.url}>
          Inspect URL
        </button>
        <button
          type="button"
          onClick={() => {
            s.setUrl(undefined)
            s.notice('')
            set('')
          }}
        >
          Clear URL
        </button>
      </form>
      {draft.length > limits.url && <p role="alert">Address exceeds the 8,192 character limit.</p>}
      {source && result ? (
        <>
          <section className="panel addressStrip">
            <div>
              <h3>Normalised address · {source.origin?.path ?? 'Manual input'}</h3>
              {origin?.sha256 && (
                <details className="ref">
                  <summary>
                    Source bytes · 0x{hex(origin.offset)} · {origin.size} B
                  </summary>
                  <code>SHA-256 · {origin.sha256}</code>
                  {origin.fileSize !== undefined && <p>File length · {origin.fileSize} B</p>}
                  {reference && (
                    <p>
                      Instruction · 0x{hex(reference.instruction.offset)} · {reference.instruction.size}{' '}
                      B
                    </p>
                  )}
                  {routine && (
                    <p>
                      Estimated function · <bdi>{defang(routine.name)}</bdi> · 0x{hex(routine.offset)}
                    </p>
                  )}
                </details>
              )}
              <code>{result.display}</code>
              <small>Credentials, query values and fragments withheld. Paths may be sensitive.</small>
            </div>
            <div className="tools">
              <Copy value={result.display} label="Copy defanged URL" />
              <button onClick={() => set(source.original)}>
                Edit original · reveals sensitive text
              </button>
            </div>
          </section>
          {!draft && (
            <PassivePanel
              key={source.id + s.c.updated}
              s={s}
              source={source}
              structure={
                <div className="casegrid">
                  <section>
                    <h2>Hostname breakdown</h2>
                    <Details
                      entries={{
                        'Registrable domain': result.parts.registrable
                          ? defang(result.parts.registrable)
                          : 'Unavailable',
                        'Public suffix': result.parts.suffix
                          ? defang(result.parts.suffix) +
                            (result.parts.privateRule
                              ? ' · private'
                              : result.parts.known
                                ? ' · ICANN'
                                : ' · fallback rule')
                          : 'Unavailable',
                        Subdomain: defang(result.parts.subdomain) || 'None',
                        'ASCII host': defang(result.host),
                        'Unicode host': <bdi>{defang(result.unicode)}</bdi>,
                        'Lookalike letters':
                          result.confusables.join(' · ') || 'None in the local mapping',
                        Scheme: result.scheme,
                        Port: result.port,
                        Path: result.path,
                        'Path extension': result.extension || 'None',
                        'Input length': result.length + ' characters',
                        Shortener: result.shortener ? 'Known shortening service' : 'No local match',
                        'User information': result.credentials ? 'Present · withheld' : 'None',
                        'Query fields':
                          result.count +
                          ' inspected · ' +
                          result.sensitive +
                          ' sensitive names · all values hidden',
                        Fragment: result.fragment
                          ? result.fragmentLength + ' characters · withheld'
                          : 'None',
                      }}
                    />
                    {result.parameters.length > 0 && (
                      <details className="ref" open>
                        <summary>Query parameters</summary>
                        {result.parameters.map((p, i) => (
                          <p key={i}>
                            <code>{p.name}</code> = [masked]{p.sensitive ? ' · sensitive name' : ''}
                          </p>
                        ))}
                      </details>
                    )}
                    <Original value={source.original} />
                    <p>Only the masked representation is bookmarked.</p>
                    <p>
                      Public Suffix List {pslVersion}. Private suffixes are included. Unknown suffixes
                      use the last label as a fallback. Registration and ownership are unverified.
                    </p>
                  </section>
                  <div className="stack">
                    <section className="panel">
                      <h2>Observations · {result.observations.length}</h2>
                      {result.observations.map((x) => (
                        <div className="ref" key={x.title}>
                          <strong>{x.title}</strong>
                          <p>{x.explanation}</p>
                        </div>
                      ))}
                      {!result.observations.length && (
                        <p>No local heuristic matched. This does not establish safety.</p>
                      )}
                    </section>
                    <section className="panel">
                      <h2>Nested URLs</h2>
                      {result.nested.length ? (
                        result.nested.map((v, i) => <code key={i}>{v}</code>)
                      ) : (
                        <p>No embedded destination found within the inspection limits.</p>
                      )}
                      <small>
                        Up to 32 query fields per URL, two levels and six destinations. Values over
                        2,048 characters are skipped.
                      </small>
                    </section>
                  </div>
                </div>
              }
            />
          )}
        </>
      ) : (
        <section className="panel">
          <h2>URL &amp; Domain Intelligence Center</h2>
          <p>
            Start with a hostname or address. Review its structure, registration, certificate history,
            DNS, email security and recorded reputation.{' '}
            {__ENRICHMENT__
              ? 'Public record and DNS queries require a separate approval after inspection.'
              : 'This edition works with local and imported evidence.'}
          </p>
          <h3>Read the host from right to left</h3>
          <p>
            In <code>hxxps[:]//accounts[.]example[.]co[.]uk/login</code> the suffix is co[.]uk and the
            registrable domain is example[.]co[.]uk. The owner can choose the accounts label. A familiar
            name in a subdomain or path alone cannot establish identity.
          </p>
          <p>
            Paste a value above or use Investigate URL from Strings, IOC Explorer, Notebook or a mapped
            Reverse Engineering reference. Decoder and Findings also support URL inspection. Each
            observation explains the cue and its limitations.
          </p>
        </section>
      )}
    </div>
  )
}

function Original({ value }: { value: string }) {
  const [visible, show] = useState(false)
  const hash = value.indexOf('#')
  return (
    <div className="ref">
      <button aria-expanded={visible} onClick={() => show(!visible)}>
        {visible ? 'Hide original' : 'Reveal original and fragment · sensitive'}
      </button>
      {visible && (
        <Details
          entries={{
            Original: <bdi>{value}</bdi>,
            Fragment: hash < 0 ? 'None' : <bdi>{value.slice(hash + 1)}</bdi>,
          }}
        />
      )}
    </div>
  )
}
