# Verification through 1.6.0

## 1.6.0 • Professional RE workspace • 2026-12-23

Extended the existing decoder, function/reference/graph views, mentor and isolated teaching CPU. New Workbench, AssemblyExplorer, AssemblyHex and AssemblyDock provide searchable sections/functions/imports/exports/symbols/strings/bookmarks, eight bounded source-location tabs, synchronized 256-byte Hex context, instruction/function/evidence inspector, retained comment drafts, dock tabs, keyboard/pointer resizing, text/density controls, contextual commands and instruction menus. No runtime dependencies or network permissions added. Uploaded bytes remain static.

Final verification passed: 229 unit, 147 end-to-end, 90 privacy, 15 security, 18 enrichment and four performance tests (503 checks). Chromium, Firefox and WebKit covered all browser suites; performance used Chromium. Strict, offline and opt-in builds passed their actual-output policy/client checks. Vite's existing main-bundle size warning remains for later measured splitting.

Failures found and corrected: a new test initially counted the initial CPU state as an executed frame; existing unchanged tests caught listing scroll retention and Functions keyboard order; full WebKit exposed a delayed context-menu focus restoration race. Screenshot inspection found narrow Hex addresses wrapping and footer text overlapping copy controls. Corrected the layout and added geometric regressions before the final full passing run. No existing regression assertions were weakened.

Ran node tests/review-workbench.mjs against the compiled strict build. Reviewed 1440 × 900 desktop and split layouts, plus 390 × 900 mobile and inspector captures under review/1.6.0/. The reusable review checks CSP, requests, errors, storage and overflow. Captures contain only the original built-in arithmetic fixture. No physical-device or screen-reader certification is claimed.

Limitations: decoder windows remain bounded and paginated; generic pseudocode still requires the exact original loop fixture. Workspace location/preferences and unsaved drafts are volatile; 128 unsaved drafts are retained, and new drafts are refused until saved drafts free capacity. Graph/inference limitations remain. No commits, pushes, merge or deployment. See [workspace guide](RE_WORKSPACE.md).

## 1.5.2 • Browser-only URL Intelligence • 2026-12-23

Continued on develop in `/home/pc1/Projects/analysis`; no commits, pushes or deployment. The live Pages document returned a meta policy with `connect-src 'none'`, explaining unavailable external intelligence despite readable provider APIs. Existing consent-gated dashboard and reverse source navigation were retained. Pages now checks all three actual build artifacts before staging the opt-in edition. Standard and offline builds still deny connections and omit the external adapter. Malformed, mismatched and oversized replies produce safe errors while retaining earlier evidence; empty DNS replies are distinguished from unavailable data. No backend, Worker, additional domain, key, account or proxy is introduced.

Verification passed: typecheck/lint, 225 unit, 141 end-to-end, 90 privacy, 15 security, 18 enrichment and four performance tests. All browser suites covered Chromium, Firefox and WebKit; performance used Chromium. All three builds passed their policy/adapter check. Temporary copies with a wildcard policy, strict policy in the opt-in artifact or an external adapter marker in the offline artifact were rejected. Reviewed synthetic dashboard screenshots at 1440 × 900 and 390 × 900 under `review/1.5.2-url-intelligence/`.

Real, unmocked production-policy UI checks passed independently for six registry routes, SSLMate CT and all ten Google DNS operations in each browser (51 approved requests). Separate capability probes read IANA bootstrap and ARIN/RIPE/APNIC with HTTP 200 and `Access-Control-Allow-Origin: *` in each browser. crt.sh remained unreadable in all three (Firefox observed HTTP 502 without CORS); it is unsupported. An earlier Chromium DNS A probe failed transiently; the final A checks passed in all three. IANA remains pinned locally; live IP RDAP remains disabled under domain-only consent, with local allocation data and matching imports available. CT is limited to one unexpired root-domain page. Other registry suffixes require imports; mobile devices, hosted CI and deployment remain unverified. See [provider matrix](docs/URL_INTELLIGENCE.md#browser-checks).

Initial verification exposed an ambiguous legacy IOC test selector, corrected to target the button; the full rerun passed. WebKit initially lacked host libraries and its stock wrapper reset the temporary library path; the temporary launcher described in [TESTING.md](TESTING.md) enabled all WebKit checks without changing browser security. The artifact verifier was corrected for Vite's escaped HTML quotes and split URL constants, then passed actual-output and rejection checks. Vite's existing bundle-size warning remains. Live production remains unchanged.

## 1.5.1 • Local development • 2026-12-22

[Sample Library](docs/SAMPLE_LIBRARY.md) adds 11 offline entries and Guided Mode for seven verified PE and ELF records. All seven code sections matched independently built objects. Reviewed 17 screenshots in `review/1.5.1/` at five viewport sizes from 390 × 844 to 1920 × 1080. Tested selection, section search, source lines, quiz scoring and continuation after 1,024 instructions.

Local verification on develop passed 223 unit, 141 end-to-end, 87 privacy, 15 security, 12 enrichment and four performance tests. The original keyboard regression needed the new Start Analysis step. WebKit used the temporary launcher described in [TESTING.md](TESTING.md). Two clean builds matched all 23 outputs. In temporary staging the unsigned offline package passed 246 extracted browser tests, 44 HTTP checks and five inventory checks. Prior releases were left intact. Vite still warns about bundle size. See [known limitations](KNOWN_LIMITATIONS.md). No publication.

[Earlier milestones and verification history](docs/PROGRESS_THROUGH_V150.md)
