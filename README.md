# Binary Analysis Studio

**BAS 1.6.0** is a local, read-only static file inspector by [Gabriel Reis Santos](https://gabrielreissantos.com). Runs in a desktop or mobile browser without an account or analysis service. Intended for local evaluation. No production release has been authorized.

_Offense by curiosity. Defense by design._

Open [URL Intelligence](docs/URL_INTELLIGENCE.md) at `/#url` and paste an address. The ten investigation views start in Local Only. The manual Pages workflow stages the opt-in web build. Choose **Review all lookups** for a single preview of passive sources and live DNS, or use **Review passive lookups** for registration and certificate records, plus **Review DNS queries** for live questions only. Choose sources and approve the exact request list. The strict local and offline builds retain local analysis and imports without any online client.

## Run locally

Use Node.js 24.14 or newer and npm. From the repository root, run the following commands.

```sh
npm ci --ignore-scripts
npm run dev
```

Open the loopback address Vite prints. For the strict local production policy, run `npm run build` followed by `npm run preview`. Use HTTPS or localhost for Web Crypto. Opening index.html directly from disk is unsupported. Use only harmless synthetic fixtures for testing. Do not select sensitive files on a development server.

To try the domain workspace without contacting a provider, inspect `store.example.com` and use the [synthetic training records](docs/URL_INTELLIGENCE.md#optional-local-records). For the separate online-capable build, see the [mode and privacy guide](docs/URL_INTELLIGENCE.md#choose-a-mode). Live DNS may reach authoritative nameservers. Historical certificates cannot establish current TLS validity.

1. Open **Sample Library**, select **Suspicious Invoice** and choose **Start Analysis**, or drag one file up to 32 MiB into the workspace. Quick inspection replaces the current file. Create an investigation first to retain evidence across changes.
2. Check File Information for format evidence, extension consistency, browser metadata and SHA-256/384/512. Paste a trusted hexadecimal digest to compare.
3. Filter Strings or IOC Explorer. Click a value for context or its offset for Hex Explorer. Use the Inspector to compare numeric interpretations. The Entropy chart links block ranges to the same selection.
4. Open **PDF Inspector** for document objects, streams, inert actions, attachments and contextual indicators, or **File Structure** for the PE/ELF inspector. Inspect a field for its interpretation and raw bytes. An offset selects that field in Hex. A reference opens the corresponding validated range.
5. In **Findings**, filter by severity or category, expand the evidence and review alternative explanations. Follow a related tool to see overlapping ranges. Use **Show all ranges** to remove that restriction. Findings JSON includes all matching observations and excludes notebook notes.
6. Save a range and annotate it in Notebook. Export selected evidence as JSON only when appropriate. Clear Session drops in-app state. It cannot revoke downloaded copies or clear the system clipboard.

PE/ELF inspectors also expose [source-linked TLS and ELF metadata](docs/PE_ELF_METADATA.md), with declarations separated from runtime security claims.

The optional disassembly view uses a pinned local [iced-x86 build](docs/RE_DECODER.md). All parsed content is untrusted. No provider or external lookup is enabled by default. No API key or model is required. See [privacy](PRIVACY.md), [security](SECURITY.md) and [limitations](KNOWN_LIMITATIONS.md).

## PDF investigation

The [PDF Inspector](docs/PDF_ANALYSIS.md) adds bounded local structure/stream decoding, source-linked actions, attachments, a reference graph, contextual indicator classifications and format-aware reports. Names remain PDF syntax; decoded positions retain separate artifact coordinates. C2PA declarations are unverified provenance. Content stays inert. Open your own harmless PDF through the file picker; the older built-in Suspicious Invoice lesson remains its separate teaching fixture. The master format roadmap is still in Stage 1; Office, archive, email and other planned parsers are not implemented.

## Reverse Engineering

The [shared RE workspace](docs/RE_WORKSPACE.md) adds searchable explorer categories, bounded location tabs, synchronized Hex, retained instruction drafts, resizable panels, contextual commands and a reference/search/diagnostic/progress/teaching dock. The [master format-analysis roadmap](docs/MASTER_DEVELOPMENT_ROADMAP.md) is the next development priority; planned parsers are not current capabilities.

Open the [Sample Library](docs/SAMPLE_LIBRARY.md) at `/#samples`. Start **Conditional Logic** and choose **Guided Mode** to compare C with machine code. Select the comparison, follow **Control Flow** and predict the result for 8. **Loop Example** also links the instructions to educational pseudocode.

Use Left and Right on the view buttons, then Enter. In the listing, Home and End reach the first and last matching instruction. Hold Shift with Up or Down to select instructions for copying. **Next window** continues at the first unconsumed byte. **Open in Hex Explorer** keeps the exact instruction range. Choose **Resume disassembly** there to restore the previous listing. **Full screen** hides the shell until you exit.

In **Overview**, inspect mapped sections and enter a linear sweep at a known start. Use arrow keys to select instructions. The **Sections** and **Details** buttons collapse their panels. Address search accepts hexadecimal values. See the [static candidate review](docs/STATIC_CANDIDATE.md) for verification scope.

Open `/#reverse` and choose **Try arithmetic example**, or load a little-endian x86 or x64 PE or ELF image. Only unambiguous executable section bytes qualify. Choose an address space and enter a hexadecimal value. Search filters the current 1,024-instruction window. Use the arrow keys to select a row, follow direct branch targets, or inspect the original bytes in Hex Explorer. Use **Inspect as instructions** there to decode from the selected offset. Save comments with **Bookmark** and review them in Notebook. Linear decoding cannot distinguish embedded data or establish execution. See the [milestones](docs/RE_ROADMAP.md).

Select an instruction to inspect its operand types, explicit and implicit register use, flag effects and memory expressions. Switch **Analyst mode** to **Learning mode** for additional guidance and the register reference. These are documented effects. No runtime values are available.

In **Functions**, filter declarations and direct-call candidates, sort or search by name, address or section, and jump to the original declaration or mapped instructions. **Bookmark function** saves the analyst name and note separately from the original metadata. Counts, estimates and matching IP-relative strings depend on the current decoded window.

**Cross-References** shows direct targets, declared import slots, IP-relative data and string references, and shared byte ranges with findings. Select either endpoint to filter incoming or outgoing links. Jump to inspect the bytes, use the evidence history or bookmark the relationship. Unresolved transfers keep their source without an invented destination.

**Control Flow** draws a bounded graph from the selected start. Follow taken and fall-through edges, select a block to highlight an instruction, or return to the disassembly. Drag or use arrow keys to pan. Fit and zoom change the viewport. SVG export includes the entire modeled graph and may disclose investigation details.

Choose **Try call example** at `/#reverse` and open **Call Graph**. Search and focus on a function, adjust depth, collapse branches or inspect a call site. A bookmarked relationship keeps its original source bytes. The local SVG export can contain symbol names and addresses.

Choose **Try loop example**, then **Pseudocode**. Select a line on either side to inspect the corresponding instructions or interpretation. The [research prototype](docs/RE_PSEUDOCODE.md) supports this exact compiled lesson only.

Open **Analysis Mentor** on a decoded instruction to explore eight local lessons or check a short observation. Approve the optional [question classifier](docs/RE_MENTOR.md) to suggest a lesson. It uses no language model. Remove it or leave the mentor to discard its session.

## Educational Emulator

Open **Educational Emulator** at `/#emulator` or from Reverse Engineering. Choose **Carry and stack**, check line 3 and press **Run**. Compare A before and after the addition. **Step** restores the saved value into B. Choose a history entry to inspect a previous state. **Return to latest** restores the live view. A reset discards the exercise and breakpoints.

This is a separate 8-bit teaching machine with three fixed lessons. It accepts no code or uploaded files. See [limits and worker design](docs/TEACHING_CPU.md).

## Investigation workflow

1. Open **Investigation** and choose **Create case**. Enter the title, optional analyst, status and scope. The case stays in memory. Add files one at a time. Reopening a saved case requires explicitly selecting its JSON, then **Reselect file** to verify each reference by SHA-256. A renamed file can match. A same-name file with different bytes cannot.
2. In **Comparison**, use the current analysis as A or choose another baseline. Select B, navigate changed ranges and compare retained records. Changes include unmatched tails. Insertions can shift every later position. Both files remain local.
3. Use **Send to Decoder** on a string or selected bytes. Choose a transformation, review the inert output and bookmark relevant results. Manual edits detach the original file link.
4. In **Notebook**, filter, group, annotate and select evidence. **Timeline** records analyst actions during this session. Use **Reports** to choose sections and matching evidence, then inspect the frozen preview before downloading JSON, CSV, Markdown or standalone HTML. Use Print / PDF for browser printing.
5. Export the case explicitly to keep the investigation. The case file excludes the original buffers, timeline and decoder history. Clear controls are in **Security and Privacy**. Downloaded evidence can contain sensitive text. Keep it private.

Use Ctrl/Cmd + K to search workspaces, Escape to close the palette, and browser history to return to a previous tool. The Documentation workspace lists shortcuts.

## Screenshots

These v0.4.0 workflow screenshots use synthetic data in Chromium. Compare [desktop](docs/screenshots/comparison-1440.png), [tablet](docs/screenshots/comparison-768.png) and [mobile](docs/screenshots/comparison-390.png) layouts. Follow the workflow through [case details](docs/screenshots/case.png), [decoder](docs/screenshots/decoder.png), [notebook](docs/screenshots/notebook.png) and [report selection](docs/screenshots/reports.png). View the report preview on [desktop](docs/screenshots/preview-1440.png), [tablet](docs/screenshots/preview-768.png) or [mobile](docs/screenshots/preview-390.png).

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Strict type check and production bundle in dist |
| `npm run preview` | Serve the current production bundle |
| `npm run lint` | ESLint for application, tests and config |
| `npm run typecheck` | TypeScript without output |
| `npm test` or `npm run test:unit` | Non-interactive Vitest suite |
| `npm run test:e2e` | Chromium, Firefox and WebKit workflows on existing dist |
| `npm run test:privacy` | Three-engine network, storage, export and reset checks on dist |
| `npm run test:enrichment` | Build and test the optional web variant with mocked registry, CT and DNS responses |
| `npm run test:performance` | Chromium profile matrix, cancellation, memory sampling and switching on dist |
| `npm run verify` | Lint, unit tests, type check, production build, browser, privacy and security checks |
| `npm run verify:release` | Full web, mocked provider, performance, extracted offline package and reproducibility checks |

For browser tests, install the matching engines with `npx --no-install playwright install --with-deps chromium firefox webkit`. Run the browser commands sequentially after building. The performance suite is separate from verify. Browser installation with Linux host dependencies can require administrator access. See [testing](TESTING.md) for the temporary WebKit setup.

## Project guide

- [Review of 0.3.0](docs/V030_REVIEW.md), [0.4.0 measurements](docs/PERFORMANCE_V040.md), [future behavioural evidence](docs/BEHAVIOURAL_ANALYSIS_ARCHITECTURE.md)
- [Review of 0.2.0](docs/V020_REVIEW.md), [0.3.0 measurements](docs/PERFORMANCE_V030.md)
- [Architecture](ARCHITECTURE.md), [threat model](THREAT_MODEL.md), [dependencies](DEPENDENCIES.md)
- [Testing](TESTING.md), [deployment](DEPLOYMENT.md), [change history](CHANGELOG.md)
- [Progress](PROGRESS.md), [roadmap](ROADMAP.md), [contributor instructions](AGENTS.md)

Repository [GabrielReisSantos/analysis](https://github.com/GabrielReisSantos/analysis) · [MIT license](LICENSE).

## Distribution and verification

Run `npm run package:offline` to build an unsigned ZIP and SBOM in release/. Use `npm run verify:release` for full verification. See [offline use](README-OFFLINE.md), [verification](docs/OFFLINE_VERIFICATION.md), [security report](docs/SECURITY_HARDENING_V041.md) and [signing](docs/RELEASE_SIGNING.md). Use Security and Privacy for policy details and sanitized diagnostics. Confirm the full backup JSON before saving. For sharing, select report sections, apply exclusions, inspect the preview and explicitly approve export.
