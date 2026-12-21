# Development log

## 0.7.0 • Local development • 2026-12-21

Control Flow added bounded block analysis and SVG export. Reviewed desktop and mobile layouts. See the [roadmap](docs/RE_ROADMAP.md). Full verification passed 190 unit, 99 end-to-end, 72 privacy, 12 security, 12 enrichment, three performance, 186 extracted browser, 40 HTTP and five inventory cases. Two clean builds matched all 19 outputs. Local work only.

## 0.6.1 • Local development • 2026-12-21

Cross-References added evidence history and exact source ranges. A visual review caught and corrected a caller label on plain branches. See the [roadmap](docs/RE_ROADMAP.md). Full verification passed 187 unit, 96 end-to-end, 72 privacy, 12 security, 12 enrichment, three performance, 183 extracted browser, 40 HTTP and five inventory cases. Two clean builds matched all 19 outputs. Local work only.

## 0.6.0 • Local development • 2026-12-21

Function Explorer added declared symbols, entry points, direct-call candidates and evidence-backed annotations. See the [roadmap](docs/RE_ROADMAP.md). Full verification passed 183 unit, 93 end-to-end, 72 privacy, 12 security, 12 enrichment, three performance, 180 extracted browser, 40 HTTP and five inventory cases. Two clean builds matched all 19 outputs. Local work only.

## 0.5.1 • Local development • 2026-12-21

Instruction inspector added typed operands, register and memory access, flag effects and Learning mode guidance. No runtime values. [Roadmap](docs/RE_ROADMAP.md) continues with Function Explorer.

- Full verification passed 178 unit, 90 end-to-end, 72 privacy, 12 security, 12 enrichment, three performance, 177 extracted browser, 40 HTTP and five inventory cases. Two clean builds matched all 19 outputs. Reviewed the learning layout in Chromium. No new dependency or CSP change.

## 0.5.0 • Local development • 2026-12-21

[Reverse Engineering](docs/RE_ROADMAP.md) at `/#reverse` adds section-limited x86/x64 disassembly, exact addresses, paged search, navigation, Hex Explorer and evidence comments. Try the static arithmetic record. The [approved iced-x86 adapter](docs/RE_DECODER.md) is worker-only. Hosted worker headers remain unverified.

- Passed 175 unit, 87 web workflow, 72 privacy, 12 security, 12 mocked provider and three performance checks. Fixed the preview cache header and the offline inventory limit. After a Firefox comment round-trip failure, made keyboard focus synchronous and passed six repetitions. All 174 extracted browser, 40 HTTP and five tamper checks passed. Two clean builds matched all 19 outputs. Reviewed desktop and mobile, verified development mode and compared the lesson with GNU objdump 2.46.
- Continued locally from develop at 36f8909. No publication.

## Earlier work • 2026-12-21

The [URL & Domain Intelligence Center](docs/URL_INTELLIGENCE.md) adds ten views, calendar ages, scoped certificate history, DNS and mail policy interpretation, historical evidence, a filterable timeline and report-ready findings. Paste an address at `/#url`. Use **Review passive lookups** or **Review DNS queries** on the development server or opt-in preview. The standard and offline bundles omit online clients. Registration is limited to .com and .net, CT to a partial page of unexpired root issuances. Hosting and reputation history require supplied records. No live target or domain was queried during verification.

- `BAS_VERIFY_CANDIDATE=1 npm run verify:release` passed on Linux with Chromium, Firefox and WebKit. 166 unit, 78 end-to-end, 69 privacy, nine security, 12 mocked provider, three performance, 159 extracted browser, 38 HTTP and five inventory checks passed. The development server also passed a separate offline-intercepted Chromium smoke test. Reviewed desktop and mobile layouts.
- After correcting singular count labels, reran lint, type checks, 166 unit and 24 focused browser checks and the development smoke test. Two fresh builds matched all 17 outputs. Candidate ZIP SHA-256 `4f07fefe5f1cdf9bd0251f23f45a9a8d8bbcd1f1cea1700a6f7a1d617bc77ff3`.
- Preserved version 0.4.3 and its archived distribution. New unsigned verification artifacts are isolated in `release/candidate/`. No commits, pushes or deployment.

## 0.4.3 • Local development • 2026-12-21

Added [passive intelligence](docs/URL_INTELLIGENCE.md) to `/#url`. Matching RDAP and certificate JSON work offline. The separate web variant requires one approval per registry lookup. CT remains import-only. No target traffic was observed. Live provider availability and CORS are unverified. Desktop and mobile layouts reviewed.

- After 144 unit and 24 focused browser checks passed, bumped the version. Full `npm run verify:release` passed on Linux with Chromium, Firefox and WebKit using the documented WPE launcher. 144 unit, 78 end-to-end, 66 privacy, nine security, six mocked provider, three performance, 156 extracted browser, 38 HTTP and five inventory checks passed. WebKit exercised blocked requests and asserted redirect refusal because its test driver cannot fulfil a 302.
- Two fresh installs reproduced 17 outputs. Unsigned `release/Binary-Analysis-Studio-v0.4.3-offline.zip` SHA-256 `6ee8e7977b11d1a6e7539280fa7e24f30398d24a12876272320447d652ae4434`. Production gate rejected the unsigned build as expected. No commits, pushes or deployment.

## Previous state • 0.4.2 • 2026-12-21

Standalone URL analysis and five evidence transfers passed the 134-test unit run, lint, build and six focused browser checks on each of web and freshly extracted offline assets. The version changed after those checks. Local suffix data is fixed to 20260129.1928-1.

## Previous state • 0.4.1 • 2026-12-21

[Local distribution verification](docs/SECURITY_HARDENING_V041.md) passed. 263 web and unit checks, 147 packaged browser cases, 38 HTTP cases and five tamper cases. Repeated outputs matched the uncommitted source snapshot. Unsigned and ineligible for production. No deployment.

## Previous state • 0.4.0 • 2026-12-21

Starting from develop at 9ea6c62, reproduced all 157 prior checks and recorded the [implementation review](docs/V030_REVIEW.md). Added ephemeral investigations, verified file reattachment, a second analysis controller, synchronized comparison, bounded decoding, evidence management, activity history, configurable reports, privacy controls and a command palette. Defined [read-only behavioural contracts](docs/BEHAVIOURAL_ANALYSIS_ARCHITECTURE.md) without a provider.

- The production candidate passed type checking, lint, build, 104 unit checks, 78 browser workflows, 57 privacy checks and three Chromium performance tests. See [verification](TESTING.md) and [benchmarks](docs/PERFORMANCE_V040.md). The optional Linux WebKit launcher remains supported. No dependency graph change.
- Ready for controlled staging review with synthetic data. Imported observations require independent review, report redaction is heuristic and physical devices, hosted controls and independent security testing remain open. No commit, push, merge or deployment performed for this milestone.
- Suggested commit message is `feat: add local investigation cases, binary comparison and scoped reports`. Next is 0.5.0 read-only behavioural evidence analysis.

## Previous state • 0.3.0 • 2026-12-21

Local development milestone on develop, starting from 0b78f7b. No commit, push, merge, repository settings change or deployment was performed during this milestone. No new application packages, provider integrations or external analysis services.

- Reviewed the previous implementation and corrected findings documented in [V020_REVIEW](docs/V020_REVIEW.md). Added bounded PE and ELF inspectors, versioned observations, related evidence navigation and filtered exports.
- Verified type checking, lint, production build, 53 unit tests, 54 workflow executions, 48 privacy executions and two performance tests. All three browser engines ran. See [testing](TESTING.md) for the temporary Linux WebKit launcher and [measurements](docs/PERFORMANCE_V030.md) for the 120-run benchmark.
- Ready for a controlled staging review with synthetic data. Hosted controls, real devices, assistive technology and independent security review remain open. No production authorization. See [limits](KNOWN_LIMITATIONS.md).
- Next prioritize bounded two-file comparison and previewable investigation reports. Suggested commit message is `feat: add bounded PE and ELF inspection and evidence-linked findings`.

## Earlier milestones

### Foundation in progress • 0.1.0

Clean develop branch at 12cd8b1. Added persistent guidance, roadmap, pinned toolchain and production-only CSP. Install with scripts disabled succeeded and npm reported zero vulnerabilities. The only lockfile install hook belongs to optional macOS fsevents. Chose a terminate-on-completion worker with generation checks, transferable byte buffers and no service or persistent data layer. Added synthetic sample and engine modules. Browser shell, checks and documentation are pending. No release or deployment.

### 0.1.0 foundation checkpoint

The shell, file picker, drop target, local worker, reset, hash routes, sample and learning guidance are wired. Type checking, ESLint and production build passed after fixing an unnecessary regex escape. Chromium launched outside the sandbox on loopback. Visually inspected onboarding at 1440 × 900 and 390 × 844 plus the loaded sample, indicators and hex grid. Worker loads successfully under the production policy. Automated regressions and responsive refinements remain.

### 0.2.0 integration checkpoint

Engine and controller tests passed (26). The first compiled Chromium run passed 11/12 and exposed signature overflow in the preceding view at 320px. Width checks now wait for the destination heading. The initial benchmark read a table before hash navigation rendered it. Added an explicit wait for visible rows. Rechecking both cases with the production bundle.

### Historical 0.2.0 handoff • 2026-12-21

At this checkpoint the foundation and core analysis were ready for local testing. File Structure had an initial implementation.

- Implemented file identification, metadata, native hashes, bounded multiencoding strings, candidate IOCs, hex inspection, entropy, linked selections, bookmarks, notes, JSON evidence export, sample guidance and privacy view. File Structure adds initial PE and ELF metadata, offset links, sections and program headers. See CHANGELOG.md for the milestone breakdown.
- Clean npm ci succeeded with scripts disabled and zero known vulnerabilities reported. Final npm run verify passed ESLint, TypeScript, Vite, 34 unit tests, 14 Chromium workflow tests and 2 privacy tests. The performance test passed across all five sizes. Latest 32 MiB measurement was 457 ms. The original sweep is preserved for comparison in the 0.3 measurements. No remaining observed local test failures.
- Original inspection found a clean minimal Git repository on develop, no project instructions or toolchain and an existing MIT license. Kept the license and extended the README and ignore rules. Reviewed dependency metadata and pinned official GitHub Actions. CI, security review and manual Pages workflow definitions exist but have not run on GitHub.
- The worker is an availability boundary. Untrusted observations can mislead. The browser controls memory, and meta CSP does not cover every response. No AI or credential paths are present. See SECURITY.md, THREAT_MODEL.md and KNOWN_LIMITATIONS.md.

Local handoff review verified Markdown links, parsed all three workflow YAML files, checked full 40-character action pins, exercised the lockfile review script and confirmed the built CNAME and root asset paths. Git diff whitespace checks passed. Hosted behavior still requires verification.
