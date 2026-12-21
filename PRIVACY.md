# Local Only

File bytes, names, browser metadata, digests, extracted strings, indicators, ranges and notes stay in browser memory during analysis. BAS implements no upload, remote lookup, analytics, credential collection, AI client, service worker, cookie, localStorage, sessionStorage or IndexedDB case storage. There is no user account.

The browser requests this origin’s application files and the local analysis worker. A worker asset may be fetched when a job starts. Asset requests contain no case parameters. Ordinary hosting access logs, IP addresses, browser caches, extensions, page translation, crash handling, operating-system memory and the system clipboard are outside BAS control. No offline installation is provided.

The privacy dashboard reports implemented application operations. No outbound analysis channel exists in this build. The dashboard cannot intercept all browser or device traffic. Learning tips are authored locally. No prompts, keys or models exist to clear.

Opening another valid file discards the previous record and notebook. Clear Session also terminates work, resets navigation and preferences, and releases file and result references. Reload drops application state. Garbage collection timing and secure memory erasure are outside JavaScript control. Copy and JSON export deliberately move selected information outside the session. Exports may contain sensitive text and original contexts. Handle those files and clipboard contents separately.

## Evidence and exports

Related views use intersecting file ranges held in memory. URL fragments identify tools only. Findings JSON contains the application version and matching observations across all filtered pages. It omits the File object, full filename, byte buffer, notebook and surrounding strings. Evidence can include the suffix, short signature, section name or defanged indicator. The notebook exports the listed ranges, labels and notes. In Strings and IOC Explorer an explicit checked selection takes precedence over table filters. Without a checked selection, the results export uses all matching rows. IOC context can contain additional readable text. Review the selection before copying or downloading.

## Browser evidence and limits

The [production tests](tests/privacy/operations.spec.ts) monitor browser-context requests from startup through picker, drop, demo, analysis, rescans, searches, parsing, navigation, downloads, replacement and reset. The [allowlist](tests/privacy/allowed.ts) accepts same-origin, bodyless GETs for the root document, local mark and compiled JS/CSS paths. It rejects query strings, user information and unexpected origins. WebKit exposes its exact built worker script and local file reads as XHR. The latter use a same-origin blob URL with a UUID. These exceptions are WebKit-specific. Checks also cover unexpected sockets, policy violations, preconnect and DNS hints, active markup, cookies, web storage, IndexedDB, Cache Storage, service workers and stale case data.

No external analysis request or persistent case entry was observed in the tested flows. Source inspection found no telemetry, DNS lookup, provider or external font integration. The tests observe browser events and selected storage APIs. They cannot capture every system DNS operation, prove what a host logs, exclude all transient writes, detect every extension or guarantee secure deletion.

Linux WebKit WPE emitted a blocked inline style diagnostic when creating native select elements, including in an isolated reproduction without a style attribute. Tests require matching policy events on unstyled select elements for that specific WebKit console message. Other policy errors fail the check. The production policy still blocks inline styles.
