# Verification

Use Node 24.14 or newer. From a clean checkout run the following in sequence. Browser suites use the compiled dist directory and a strict loopback preview on port 4173. Playwright replaces test-results on each run. Keep artifacts only from harmless synthetic fixtures.

```sh
npm ci --ignore-scripts
npx --no-install playwright install --with-deps chromium firefox webkit
npm run typecheck
npm run lint
npm run test:unit
npm run build
npm run test:e2e
npm run test:privacy
npm run verify
npm run test:performance
```

Run `node tests/review.mjs` after a production build with port 4174 free. This starts its own loopback preview and writes the [sample review](docs/SAMPLE_LIBRARY.md) to the ignored `review/1.5.1/` folder. Run browser commands sequentially.

The verify command repeats lint, unit, build (including TypeScript), browser and privacy checks. Performance runs separately in Chromium using CDP. To repeat the optional shell screenshot sweep, serve dist with `npm run preview -- --host 127.0.0.1 --port 4174 --strictPort` and run `node tests/inspect.mjs` in another terminal. No sensitive files should be used in automation, logs, screenshots or traces.

## 0.4.0 verification on 2026-12-21

Reproduced [the previous 157 checks](docs/V030_REVIEW.md) on clean develop before editing. The 0.4.0 production candidate passed type checking, lint, build and verify. All 242 checks passed on the Linux host below.

| Suite | Chromium 156.0.8078.4 | Firefox 157.0 | WebKit WPE 27.2 | Total |
| --- | ---: | ---: | ---: | ---: |
| Workflows | 26 | 26 | 26 | 78 |
| Privacy | 19 | 19 | 19 | 57 |
| Performance | 3 | — | — | 3 |
| Unit tests in Node | — | — | — | 104 |

The [unit additions](tests/unit/v040.test.ts) exercise case constraints and references, comparison totals and caps, transformation vectors, output bounds, report scope and escaping. [Browser workflows](tests/e2e/workflows.spec.ts) exercise reattachment, edits during a delayed case import, notes, filters, comparisons, decoder provenance, previews, exports, keyboard navigation and clearing. Print media is checked across engines. Chromium additionally produces a PDF in memory. Native printer dialogs and physical output were not tested.

[Privacy checks](tests/privacy/operations.spec.ts) observe the compiled application and a standalone report. A held file read reproduced a stale confirmation check on the earlier build. On all three engines, dismissing the import now preserves the edit made during the read. The integration run also exposed a transient case form during file opening in WebKit. Opening Overview directly removed that render. Three focused reruns passed with the existing CSP and the policy event assertions enabled. [Performance results](docs/PERFORMANCE_V040.md) include three two-file trials and 120 single-file trials.

The Chromium workflow tests save [synthetic screenshots](README.md#screenshots) under test-results, including 390, 768 and 1440 pixel widths. Copy them before the next browser suite. An additional Chromium review covered all 19 workspaces at those three widths using the built-in sample. No page errors or horizontal overflow in the document or main container were observed. Wide evidence tables scroll within their containers. The mobile comparison screenshot is scrolled to show both byte panes. Automated checks and visual inspection do not certify accessibility or actual devices.

## Historical 0.3.0 verification on 2026-12-21

Ubuntu 26.04.1 LTS x86-64, Node 24.14.0, npm 11.9.0, Playwright 1.64.1. TypeScript, ESLint, production build and the combined verification command passed. The 53 unit tests include the original suite and synthetic fixed-offset layouts, Node crypto reference vectors, byte-order and numeric checks, partial blocks, malformed and capped tables, string boundaries, all nine finding rules and bounded evidence links. Uniform byte frequencies measured 8 bits per byte, constant bytes measured 0 and a two-byte tail with distinct values measured 1.

| Headless engine | Workflow tests | Privacy tests | Clipboard |
| --- | ---: | ---: | --- |
| Chromium 156.0.8078.4 | 18 | 16 | Write and read-back with test context permission |
| Firefox 157.0 | 18 | 16 | Successful write response |
| WebKit WPE 27.2 | 18 | 16 | Successful write response |

The 54 workflow executions cover selection and drop, worker progress and results, three digest algorithms across the combined suites, Unicode text, hex and entropy, nonempty canvas pixels, downloads, reset, filters, notes, errors and evidence navigation. A controlled test holds one worker dispatch, simulates clipboard denial and substitutes a same-length file on rescan. The compiled worker rejects the changed source. The [privacy checks](PRIVACY.md) separately inspect requests, storage, policy and downloaded JSON. Both performance tests passed. See the [complete profile matrix](docs/PERFORMANCE_V030.md).

Responsive tests cover CSS widths 320, 390, 768, 1024, 1366, 1440 and 1920. The main investigation flows use 390 × 844 and 1440 × 900 on all three engines. Chromium screenshots were reviewed for field density, expanded evidence, navigation, mobile loading and cancellation. Controls were exercised with keyboard input, long file names and clipped strings. A color-token spot check against the elevated surface (#172536) gave contrast ratios of 13.27 for body text, 6.74 for muted text, 5.09 for secondary text and 8.18 for cyan. These checks do not cover every state, assistive technology or physical mobile devices.

## 1.5.2 URL Intelligence verification • 2026-12-23

The production-bundle run passed 225 unit, 141 end-to-end, 90 privacy and 15 security tests. The opt-in bundle passed all 18 enrichment tests across the same three browser engines. Four separate Chromium performance tests passed. The first full run exposed an ambiguous existing IOC selector; targeting its button resolved the three failures and the complete rerun passed. WebKit initially failed to launch until the temporary host-library launcher below was corrected. No browser security flags were disabled.

`npm run build:offline` and `npm run verify:editions` passed after the strict and opt-in builds. The verifier checks decoded HTML policy values and compiled URL constants. Temporary altered copies demonstrated rejection of wildcard connections, a strict policy substituted into the opt-in build and external adapter markers in the offline build. `npm run test:providers:live` completed 51 approved, unmocked UI checks plus 15 independent capability probes. crt.sh was unreadable in each engine and remains unsupported; the remaining tested services were browser-readable. See the [provider matrix](docs/URL_INTELLIGENCE.md#browser-checks) for exact scope and application decisions. Desktop/mobile synthetic dashboard captures at 1440 × 900 and 390 × 900 are retained locally under `review/1.5.2-url-intelligence/`.

## 1.6 workspace verification • 2026-12-23

Final gates passed 229 unit, 147 end-to-end, 90 privacy, 15 security, 18 enrichment and four performance checks. All three builds passed their exact policy/client guard. Initial full runs caught unchanged scroll/keyboard regressions and a WebKit focus-restoration race; the implementation was fixed. Visual review found and corrected narrow Hex wrapping and footer overlap, with geometric assertions added before the final passing run. No legacy assertions were weakened.

After a strict production build, run node tests/review-workbench.mjs with port 4174 free. It uses only the original arithmetic fixture, verifies policy/requests/errors/storage/overflow and writes four version-scoped desktop/split/mobile captures under review/. The 1.6 captures were inspected at 1440 × 900 and 390 × 900. Physical devices and hosted CI remain unverified. See [full milestone record](docs/PROGRESS_THROUGH_V160.md).

## 1.6.1 PDF checkpoint · 2026-12-23

The real invoice fixture and synthetic PDF edge cases exercise parsing, supported filters, xref/object streams, direct/nested actions, encryption detection, source coordinates, contextual occurrences, report privacy and inert text in the production worker. tests/e2e/pdf.spec.ts runs desktop/mobile invoice navigation and independent filter families in Chromium, Firefox and WebKit. tests/performance/pdf.spec.ts adds repeated invoice analysis/filter interaction and PDF cancellation/replacement checks. Final totals: 289 unit, 171 end-to-end, 90 privacy, 15 security, 18 opt-in enrichment and five separate performance checks, all passing. All three build-policy guards passed. The previous full run passed before visual review exposed raw compressed-data IOC candidates; that implementation was corrected and the complete final gates were repeated. The saved source/web checkpoint is unsigned development output, not deployment approval. Packaged/extracted offline release verification and hosted CI still require the release workflow.

After a strict production build, run node tests/review-pdf.mjs on free port 4174. It observes requests/errors/CSP/storage and captures the actual desktop/mobile overview, graph, actions and artifact bytes under review/1.6.1-pdf/. It uses only the permanent harmless invoice and never opens a native PDF viewer. Initial 1440/390 captures were visually inspected without document/main overflow.

## 1.6.2 PE/ELF metadata checkpoint · 2026-12-23

The [metadata increment](docs/PE_ELF_METADATA.md) adds nine targeted structural checks, including independent original GCC/readelf metadata and a callback array crossing discontiguous file mappings. Final gates passed 298 unit, 174 end-to-end, 90 privacy, 15 security, 18 opt-in enrichment and five separate performance checks: 600 total. All three edition guards passed. The focused real-worker source-navigation/visual test also passed again in Chromium, Firefox and WebKit. Four 1440/390 captures under review/1.6.2-metadata/ were inspected; tables scroll within their container. No new CSP permission or runtime dependency was introduced.

The exact saved source and opt-in bundle are recorded in review/checkpoints/metadata-1.6.2-verified/manifest.json. Earlier 1.6.1 and Stage 0 artifacts remain intact. This is unsigned local verification; hosted CI, physical devices, independent audit and extracted offline release verification are separate gates, not claimed complete. Work is paused at the user's request; no build/test/preview is left running.

## Environment details

The managed sandbox restricted browser startup and loopback binding. Local browser tests ran outside it. This Linux host lacked six WebKit runtime libraries. Ubuntu packages for libavif16, libbacktrace0, libevent-2.1-7t64, libmanette-0.2-0, libgav1-2 and libhidapi-hidraw0 were extracted under /tmp/bas-webkit without system installation. A local launcher selected those libraries and Playwright's own WPE MiniBrowser. While those temporary files remain available on this machine, use `export BAS_WEBKIT_EXECUTABLE=/tmp/bas-webkit/launch` before the browser commands. The stock `minibrowser-wpe/MiniBrowser` wrapper resets `LD_LIBRARY_PATH`; this temporary launcher exports `WEBKIT_EXEC_PATH`, `WEBKIT_INJECTED_BUNDLE_PATH` and `WEBKIT_INSPECTOR_RESOURCES_PATH`, adds the extracted libraries to `LD_LIBRARY_PATH` and directly executes Playwright’s `minibrowser-wpe/bin/MiniBrowser`. Elsewhere leave the optional executable variable unset and use the standard Playwright installation above.

See [privacy diagnostics](PRIVACY.md) for the blocked WebKit native select style and local blob requests. No application CSP exception was added. These tests establish results on the named Linux builds only. Safari, iOS, Android, other platforms, hosted CI and deployment settings remain unverified.

## Distribution verification

Use the WebKit environment above if needed. `npm run verify` now includes `npm run test:security`. The aggregate `npm run verify:release` runs web verification, `npm run test:enrichment`, benchmarks, `npm run package:offline` (includes build:offline and SBOM), `npm run verify:offline`, `npm run test:offline` and `npm run test:reproducibility`. Use a POSIX build host with Git, Node 24.14.0, npm 11.9.0 and Python 3.10+. `npm run verify:production` must fail closed on unsigned builds. See [0.4.1 results](docs/SECURITY_HARDENING_V041.md).

## URL and passive intelligence

The URL and passive privacy specs run against the web build and extracted ZIP. They observe requests, exercise evidence transfers, check masking and reject unwanted disclosure. The separate enrichment configuration builds into `dist-enrichment` and intercepts all external traffic with synthetic registry, certificate and live DNS responses. Tests check independent completion, cancellation, DNS scope, inert provider text, email policy display, historical evidence and actual JSON report contents. It covers explicit approval, minimum disclosure, ignored provider links, stale replies and denied CORS. Chromium and Firefox receive a simulated 302. Playwright WebKit rejects redirect fulfilment, so its failure case uses a blocked request. All engines assert the fetch redirect policy, omitted credentials and referrer handling. These suites make no live requests. The separate manual command `npm run test:providers:live` after `npm run build:enrichment` checks each reviewed registry, CT and DNS operation independently in the production-policy UI, followed by isolated IANA, crt.sh and public IP RDAP capability probes. All inputs are fixed harmless public examples. Run only with network approval and ports 4175 and 4186 free. It never uses case data. See [browser checks](docs/URL_INTELLIGENCE.md#browser-checks). Run browser commands sequentially on the shared preview port. Set `BAS_VERIFY_CANDIDATE=1` for `npm run verify:release` to place verification artifacts in `release/candidate/` while retaining the previous same-version distribution.
