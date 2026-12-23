# Roadmap

The [master format-analysis request](docs/MASTER_DEVELOPMENT_ROADMAP.md) is the active priority after verified 1.6. The earlier RE sequence below is deferred. Work incrementally; identification, parsing, extraction and detection are separate capability claims. No uncontrolled rewrite or production change.

The verified PDF checkpoint 1.6.1 covers a bounded partial implementation of 1a–1c, with exact invoice acceptance and all local gates passing. The 1.6.2 checkpoint adds checked TLS/ELF declaration metadata and passed 600 local checks. Remaining Stage 1d work is paused at user request; the full Stage 1 gate is not complete. See [PDF coverage](docs/PDF_ANALYSIS.md).

## Active implementation stages

| Milestone | Scope and acceptance gate |
| --- | --- |
| 0a · Architecture baseline | Inventory worker/parser/state/report/security boundaries and existing tests. Preserve exact invoice fixture and measured before-state. Publish capability matrix and trust/coordinate decisions. |
| 0b · Shared contracts | Typed parser descriptors/results, artifact parentage, raw/decoded/derived evidence locations, parser versions, capabilities and coverage. Validate IDs, ownership, lengths and aggregate resource budgets with unit tests. Adapt PE/ELF without replacing their engines. |
| 0c · Baseline integration | Worker pipeline returns real format-analysis results. Preserve old workflows, case identity and strict imports. No fabricated offsets or new network permissions. Verify malformed/cancelled/stale results in browser. |
| 1a · PDF structure | Dedicated bounded lexer/object/reference/catalog/page/metadata/action/trailer/xref analysis. Diagnose invalid/ambiguous/incremental structures and cycles. Encryption presence is detection only. Preserve every inspected source location. |
| 1b · PDF content | Bounded Flate, ASCII85, ASCIIHex and RunLength chains; object/xref streams where validated; embedded artifacts and provenance. Distinct decoded coordinates and parent stream ancestry. No JS execution or active rendering. |
| 1c · PDF investigation | Functional overview, objects/references/graphs, streams/JS/actions/attachments, findings/IOCs/Hex and format-aware reports. Exact invoice acceptance: 1.3, one page, no encryption, action 10 → 9, benign comment-only JS, two named artifacts and reserved indicators. PDF names are structured evidence rather than Linux paths; C2PA declarations are unverified provenance. |
| 1d · PE/ELF integration | Preserve current directory/symbol/mapping behavior; measure and extend supported metadata, permissions, entropy, overlays/resources/TLS/managed declarations and ELF dynamic/security properties with independent fixtures. Unsupported structures remain explicit. |
| 1 gate | Full existing/new unit and production-bundle Chromium/Firefox/WebKit checks; privacy/CSP, malformed/cycle/bomb/cancel coverage, separate performance, rendered desktop/mobile review, format-aware reports and accurate capability/limitation documentation. No Stage 2 until this gate passes. |
| 2 · Office | Bounded OLE chains/storage, OOXML content types/relationships, inert VBA/RTF and embedded children. External declarations never trigger requests. Fixtures for corruption/cycles and provenance. |
| 3 · Containers | ZIP/TAR/GZIP/ISO inventories and selective bounded extraction. Global nesting/count/size/ratio budgets, traversal/symlink/duplicate controls. Other compression formats require reliable reviewed browser support. No password attacks. |
| 4 · Source/web | Conservative syntax-aware inert analysis for supported script/JSON/XML/HTML formats; source maps for literal-only decoding, no evaluation or live HTML. Unsupported syntax has coverage warnings. |
| 5 · Email | Bounded MIME/EML headers/body/attachment trees, inert HTML, preserved header order and authentication claims. MSG only after reliable OLE support. No links or remote images loaded. |
| 6 · Windows artifacts | Bounded read-only LNK/MSI/REG/hive structures and precise evidence, no following targets, installing, registry changes or execution claims. Reliable support first; unsupported parts stay explicit. |

Every submilestone audits relevant code, defines measurable acceptance, implements real behavior, adds harmless fixtures and tests, reviews privacy/security/resources, runs three browser engines and appropriate performance checks, inspects desktop/mobile screenshots and updates affected documentation. At session boundaries leave a stable tested repository and a precise checkpoint; planned capabilities never appear implemented in the UI.

Cross-cutting work includes occurrence-preserving IOC classification, separate analyst conclusions, artifact-aware search/graphs/reports, explicit portable case migrations, legacy versus secure hash labels, cancellation and reproducible packages. Persistence remains an explicit choice, never the default. Preserve all prior evidence and export behavior during incremental migration. See [architecture](docs/FORMAT_ANALYSIS_ARCHITECTURE.md) for audited gaps and interface decisions.

The foundation, local analysis engines and bounded PE and ELF inspectors were built in 0.1.0 through 0.3.0. All milestones retain explicit user control of data and read-only handling of untrusted inputs.

| Milestone | Scope |
| --- | --- |
| 0.4.0 · Investigation workflows | Volatile cases, verified file references, comparison, decoder, notebook, analyst timeline and previewed reports |
| 0.4.1 · Security and offline edition | Local package verification and privacy review |
| 0.5.0 · Behavioural evidence analysis | Validate read-only imports of selected event exports, preserve provenance and timestamps, test hostile schemas and resource budgets |
| 0.6.0 · Process trees and network visualisation | Build bounded, accessible local views with missing parents, PID reuse, cycles and uncertain times handled explicitly |
| 0.7.0 · Static and behavioural correlation | Link separately identified observations with confidence, evidence and limitations |
| 0.8.0 · Educational investigations | Original synthetic cases, guided exercises and scored interpretation |
| 0.9.0 · AI Mentor and local inference | Review provenance, licensing, model integrity, storage removal and per-request consent before integration. Keep external providers disabled pending review |
| 0.10.0 · Security and privacy hardening | Independent review, accessibility and device testing, dependency integrity, origin controls, resource tests and staging verification |
| 1.0.0 · Public production release | Require successful release checks and explicit approval for manual deployment |

## Deferred reverse engineering sequence

Each step audits and extends the existing implementation, adds bounded synthetic/reference tests, then passes full three-browser, privacy/security, performance and desktop/mobile review before the next step. Work remains local on develop. See the compact checklist in [PROGRESS.md](PROGRESS.md).

| Milestone | Measurable focus |
| --- | --- |
| 1.6 · Investigation workspace | Shared explorers, instruction/Hex split, pinned locations, inspector and dock; functional resize, commands and mobile controls |
| 1.7 · Decoding and recovery | Audited decoding against independent benign compiler outputs; scalable listing, continuation, symbol/string annotations and uncertainty |
| 1.8 · Graph analysis | Accessible bounded flow/call navigation, path/loop indicators, minimap, history and export |
| 1.9 · Semantic reconstruction | Source-linked subset IR with explicit unknown/unsupported semantics, compiler fixtures at multiple optimization levels |
| 2.0 · Evidence workbench | Unified identity/provenance, global search, related evidence, hypotheses/collections and portable sessions/comparisons |
| 2.1 · Educational CPU | Isolated call stepping, reversible bounded history, virtual memory and explanations for original exercises |
| 2.2 · Behavior interpretation | Evidence-backed static capabilities, confidence/alternatives; imported, referenced and observed behavior kept distinct |
| 2.3 · Local mentor | Deterministic contextual explanations and evidence navigation; no mandatory inference, downloads or external disclosure |
| 2.4 · Analysis academy | Original verified exercises, tracks, progressive objectives/hints and explicit optional progress |
| 2.5 · Hardening | Measured bundle/performance work, isolation, bounds, cancellation, accessibility and offline/reproducibility gates |

The [behavioural evidence contract](docs/BEHAVIOURAL_ANALYSIS_ARCHITECTURE.md) continues to define imported event boundaries. Planned rows are not claims of implementation.
