# Security policy

This development build supports static inspection and passive record review. Keep the browser updated and use a trusted origin or isolated loopback environment. Follow organizational handling rules. Never use live malware, customer files or real credentials during development. For a security issue, use a private repository security report if available or contact the maintainer privately through gabrielreissantos.com. Share minimum synthetic reproduction steps. Do not post private samples, secrets or evidence in public issues.

The [teaching CPU](docs/TEACHING_CPU.md) uses a separate worker that accepts only an exercise index and the next step number. The emulator has no file, host command or network operations. Normal file selection still opens the static workspace.

## Production controls

Strict local and offline HTML include a restrictive meta Content Security Policy before scripts and stylesheet imports. The [Pages web build](docs/URL_INTELLIGENCE.md) derives its document connection policy from the same [fixed HTTPS origins](src/security/providers.ts) as the registry, CT and DNS adapters. IANA data is pinned locally. Remote referrals and DNS answers cannot add destinations. Its worker remains restricted in preview. The approval view is loaded on demand, with an explicit request list, response validation, cancellation and no redirects. Development also exposes these controls for synthetic tests. Strict local and offline bundles exclude the online adapter.

| Directive | Reason |
| --- | --- |
| default-src 'none' | Deny unlisted resource classes |
| script-src 'self' | Load bundled JavaScript from this origin only |
| style-src 'self' | Load built CSS without inline style permission |
| worker-src 'self' | Load the compiled same-origin analysis worker |
| img-src 'self' | Local logo and favicon |
| connect-src 'none' | In local and offline editions deny document fetch, XHR, sockets and beacon connections |
| base-uri 'none', form-action 'none', object-src 'none' | Reject base changes, form submissions and embedded plug-ins |

A no-referrer meta policy limits referrer disclosure. Development HMR uses Vite’s own server without the production meta policy. Verify the built output. A document meta policy cannot supply all HTTP response protections, constrain top-level navigation, prevent origin compromise or automatically impose a worker response policy. Worker source contains no network operations. The optional mentor accepts only an explicit question and returns a fixed topic identifier or no match. The worker verifies its example corpus against a pinned digest. This cannot protect against replacement of the application itself. See [deployment](DEPLOYMENT.md).

## Review checklist

Use only fixed worker entry points. Never execute, inject or auto-open content. Reject unsafe offsets, cap iteration and DOM work, test truncated and overlapping structures, keep error text independent of file contents, and enforce cancellation before replacing a case. Validate lockfile changes and immutable Actions references. Verify on harmless fixtures, inspect requests and storage, and confirm the hosted response before approving any release. There has been no independent security audit.

## 0.3 control review

The picker and worker enforce the 32 MiB cap. The shared reader validates safe integers and checks length against remaining file bytes. The parsers apply additional table, name, symbol, diagnostic and cumulative entropy budgets. Virtual addresses are never used directly as array indexes. File analysis workers have a 60-second timeout and generation number. The disassembly worker is terminated after 10 seconds or on cancellation, replacement or navigation. Only this worker receives permission to compile the pinned WebAssembly module in preview and offline responses. It receives at most 15,360 bytes from the analyzed buffer as data. See the [decoder review](docs/RE_DECODER.md). Secondary jobs verify the original SHA-256 before returning new evidence. Failure messages avoid disclosing file contents. A digest match provides continuity within a case and says nothing about provenance.

Evidence is displayed as inert text. BAS does not execute files, load named libraries, follow indicators or inspect signature trust. The browser grants access to the selected file. Copy requests a clipboard write only on user action. No clipboard read permission is required by BAS. Downloads use a locally created Blob with the selected content type, a fixed output name and immediate URL revocation. Reports, notes and clipboard contents may be sensitive. See [privacy](PRIVACY.md) for verification limits.

CI and dependency review have read-only repository access. Checkout does not retain Git credentials. Dependencies are locked with integrity metadata and installed with scripts disabled. The security workflow checks registry, license, checksum and install hooks and runs npm audit. Workflow steps use full action SHAs. Pull requests receive no configured application secrets. The separate Pages workflow requires manual dispatch against the exact reviewed main SHA. Verification runs before artifact upload. Only the deploy job has Pages write and OIDC permissions. Repository settings, environment protection and hosted headers still require independent confirmation. No hosted job was triggered by this review.

## Investigation controls

The import boundary checks file size before reading, uses fatal UTF-8 decoding, bounds nesting and entry counts before parsing, then validates exact keys, enums, identifiers, times, lengths, digest syntax and range ownership. Invalid documents leave the current case intact. JSON has no code path or object merge into configuration. A SHA-256 match binds a local file to a reference. It cannot authenticate the imported narrative, filename, timestamps, findings or observed values. Inspect bytes independently before relying on imported claims.

The second controller has its own generation and timeout. Replacing A cancels B. The comparison worker rereads and verifies A, then compares it with B. Only bounded range metadata and B's own analysis return to the page. Input budgets do not bound total browser memory. Decoder transformations use fixed platform operations on bounded data. The decoder has no eval, active preview, remote resolver or runtime provider.

The report engine selects sections before serialization. Checked evidence must also match the report filter. It escapes standalone HTML, escapes Markdown syntax, quotes CSV cells and prefixes formula-like cells with an apostrophe. HTML has a separate default-deny meta policy permitting only inline presentation styles. The application document keeps its original stricter policy. Reports use fixed styles, no script, no remote assets and no automatic navigation. Print uses the frozen preview and print CSS. Browser headers, footers, spool files and destination handling remain outside BAS.

No credential store exists. The report engine withholds fields matching common credential patterns. Arbitrary secret strings, unknown formats or values split across fields can evade detection. Case exports and direct evidence exports intentionally retain analyst text. Review all exports locally, keep them out of source control and use trusted readers. Treat spreadsheets and downstream Markdown renderers as separate trust boundaries.

## Distribution controls

See [response controls](docs/SECURITY_HEADERS.md) for the full production policy, including denial of frames, fonts, media, manifest and script attributes. Preview and packaged responses restrict workers too. Review [signing](docs/RELEASE_SIGNING.md) before trusting downloaded code and follow [incident response](docs/INCIDENT_RESPONSE.md) on any discrepancy.
