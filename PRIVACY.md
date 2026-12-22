# Local Only by default

The strict local and Offline Edition builds have no lookup client. URL input stays in memory. The workspace masks queries, fragments and credentials in its results, while paths and nested hostnames can still reveal sensitive information. Editing the original reveals the full input. File-derived source views may show raw evidence. Passive JSON imports retain selected fields for this inspection. Explicit bookmarks and reports can take summaries outside the session.

Development and the [Pages web build](docs/URL_INTELLIGENCE.md) can send the approved public registrable domain to a pinned registry RDAP service, SSLMate CT and Google Public DNS. The combined preview separates passive requests from live DNS. IP registry matching uses bundled IANA data and optional local imports. No DNS answer is transmitted. DMARC adds the standard policy label. Each operation previews the exact destinations and requires public-domain confirmation and fresh approval. Providers can see the client IP, browser headers and application origin. Live DNS can reach authoritative nameservers. Use Local Only for confidential investigations.

File bytes, names, browser metadata, digests, extracted strings, indicators, ranges and notes stay in browser memory during analysis. The strict local and offline builds implement no upload, remote lookup, analytics, credential collection, external AI client, service worker, cookie, localStorage, sessionStorage or IndexedDB case storage. There is no user account.

The browser requests this origin’s application files and the local analysis worker. A worker asset may be fetched when a job starts. Asset requests contain no case parameters. Ordinary hosting access logs, IP addresses, browser caches, extensions, page translation, crash handling, operating-system memory and the system clipboard are outside BAS control. An independent [offline package](README-OFFLINE.md) uses numeric loopback.

The privacy dashboard reports implemented application operations. The opt-in build counts approved provider attempts without recording their query values in diagnostics. The dashboard cannot intercept all browser or device traffic. Learning tips are authored locally. The optional mentor downloads a small classifier worker from the same origin only on approval. The Offline Edition uses the packaged copy. Only a manually submitted question reaches the classifier. Leaving the mentor, removing the model or clearing the session releases the worker. Browsers may cache static assets. Draft observations stay in the mentor view until you leave.

Quick inspection replaces the previous record and notebook after confirming loss of analyst work. Create or edit an investigation to retain its references and evidence across file changes. Clear Session also terminates work, resets navigation and preferences, and releases file and result references. Reload drops application state. Garbage collection timing and secure memory erasure are outside JavaScript control. Copy, download and print deliberately move selected information outside the session. Exports may contain sensitive text and original contexts. Handle those files and clipboard contents separately.

## Evidence and exports

Related views use intersecting file ranges held in memory. URL fragments identify tools only. Findings JSON contains the application version and matching observations across all filtered pages. It omits the File object, full filename, byte buffer, notebook and surrounding strings. Evidence can include the suffix, short signature, section name or defanged indicator. The notebook exports the listed ranges, labels and notes. In Strings and IOC Explorer an explicit checked selection takes precedence over table filters. Without a checked selection, the results export uses all matching rows. IOC context can contain additional readable text. Review the selection before copying or downloading.

## Browser evidence and limits

The [production tests](tests/privacy/operations.spec.ts) monitor browser-context requests from startup through picker, drop, demo, analysis, rescans, searches, parsing, navigation, downloads, replacement and reset. The [allowlist](tests/privacy/allowed.ts) accepts same-origin, bodyless GETs for the root document, local mark and compiled JS/CSS paths. It rejects query strings, user information and unexpected origins. WebKit exposes its exact built worker script and local file reads as XHR. The latter use a same-origin blob URL with a UUID. These exceptions are WebKit-specific. Checks also cover unexpected sockets, policy violations, preconnect and DNS hints, active markup, cookies, web storage, IndexedDB, Cache Storage, service workers and stale case data.

No external analysis request or persistent case entry was observed in the tested flows. The default builds contain no telemetry, target DNS lookup, provider client or external font integration. The tests observe browser events and selected storage APIs. They cannot capture every system DNS operation, prove what a host logs, exclude all transient writes, detect every extension or guarantee secure deletion.

Linux WebKit WPE emitted a blocked inline style diagnostic when creating native select elements, including in an isolated reproduction without a style attribute. Tests require matching policy events on unstyled select elements for that specific WebKit console message. Other policy errors fail the check. The production policy still blocks inline styles.

## Cases, comparisons and reports

Clear comparison releases B and its difference results. Clear current file releases A and its dependent comparison. Both preserve case references, timeline entries, notes, decoder data and saved observations. Clear investigation removes those too while keeping workspace preferences. Clear Session also resets preferences and the session clock. Confirmations protect analyst work on destructive actions. Reloading or closing a tab can still lose unsaved work.

Case JSON includes identity references, names, bounded finding snapshots, bookmarked observations, tags, analyst text and timestamps. It excludes original buffers, decoder history, timeline, worker state, report selection and active verification status. Observed strings or transformations may themselves reveal source content. Only a fresh digest match enables byte navigation. Imported evidence remains untrusted.

Report preview includes checked evidence matching the report search. Evidence notes additionally require the notes section. File sections use the current file, comparison uses both files and timeline is session-wide with unselected evidence-linked events removed. Report metadata always includes case ID, version, generation timestamp, scope and optional analyst identity when enabled. Recognizable credential patterns are withheld. Review free text and exact serialized output before sharing. Print and downloaded files are outside session controls.

Production checks also monitor comparison, case export and re-import, decoder output, report downloads and a standalone HTML document in a separate page. Those workflows send no content to an external analysis service. BAS does not record real device telemetry or behavioural events.

## Review before export

The full case preview includes all saved observations and analyst text. Reports exclude analyst identity by default. Optional category masks and literal exclusions act on the frozen export, leaving originals intact. Inspect the complete output before approval. Sanitized diagnostics include policy and build information only. See [data lifecycle](docs/DATA_LIFECYCLE.md) and [network inventory](docs/NETWORK_PRIVACY.md).
