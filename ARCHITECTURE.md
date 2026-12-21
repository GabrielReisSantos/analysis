# Architecture

## Application boundary

The entry point mounts a single React tree. The shell in `src/app` owns the current file, analysis, selection, progress, bookmarks, in-memory preferences and session duration. Hash fragments identify a small allowlist of tools. File names, offsets and queries stay out of URLs. Reset replaces the entire session subtree, including hidden inputs and form state. Shell and view styles use native CSS and shared variables. The original logo and intake illustration are local SVG.

## Processing

1. The picker or drop target validates a single File before opening. Replacing A cancels its old work and invalidates B. Quick inspection resets the previous investigation after any required confirmation. An explicit case keeps references, evidence and analyst text.
2. The controller posts a structured-cloned File handle and a discriminated job. Independent A and B controllers each use a dedicated module worker per operation to read an ArrayBuffer. The worker repeats size validation, computes deterministic results and returns only typed messages. The initial result transfers the original byte buffer and block array. No binary data goes into React markup as HTML.
3. The worker terminates on completion, failure, timeout, cancellation, replacement or unmount. The controller ignores messages from obsolete generations. A re-scan, search or block-size change reads the selected File again in its own worker, leaving the current view usable. A fresh SHA-256 must match the initial digest before secondary work proceeds. Read failures leave prior successful results visible for these secondary operations.
4. Views use zero-based file offsets and byte counts. A selection includes its first byte and ends immediately before offset plus size. The UI displays inclusive end positions. Fields and bookmarks use the same representation. Browser exports serialize explicit evidence rows or notebook entries and immediately revoke their temporary Blob URLs.

## Engine contracts

- `binary.ts` checks integer ranges against remaining bytes. Numeric views guard reads individually. `identification.ts` distinguishes signature, header, parsed JSON, heuristic text and unknown results. File extensions affect mismatch reporting only.
- `metrics.ts` calls native Web Crypto sequentially on unmodified bytes. Shannon entropy is the negative sum of p times log2 p for populated bins. Partial blocks use their actual lengths. Empty entropy is reported as zero with no blocks. The canvas takes the maximum of blocks sharing a column. Pointer events target the block that contributed the peak. The slider can select each individual block.
- `strings.ts` validates UTF-8 scalar encodings, identifies ASCII subsets and considers both alignments and byte orders of UTF-16. It records full source length with bounded prefix retention. Indicator extraction works on retained text, converting character positions back to byte offsets for each encoding. Values are grouped by literal text and encoding.
- `search.ts` uses a linear prefix-table search with wraparound and overlapping matches. The UI requests a single adjacent match. No user-supplied regex is evaluated.
- `structure.ts` reads selected PE/ELF headers, fixed-width directory entries, bounded program and section tables. ELF64 address display uses BigInt. Unsafe index conversions fail closed. Section entropy has a separate cumulative byte budget to bound overlapping declarations. The PE and ELF modules share the parser, budget counters and invalid, unsupported and limit diagnostics. PE maps each RVA to one contiguous file-backed header or section before traversal. Certificate entries use raw file offsets. ELF resolves symbol names through the section’s linked string table and keeps virtual addresses distinct from file positions.
- `src/security/policy.ts` centralizes resource and production network policy. Only the opt-in build and development server load the online module. `src/security/registry.ts` constructs allowlisted tasks for RDAP, CT or individual DNS questions. The approval view owns one-use consent and cancellation. The adapter receives no file handle, case, notes or original address. Responses update the matching inspection independently.
- [URL Intelligence](docs/URL_INTELLIGENCE.md) separates the exact in-memory input from a derived view. `src/engines/url.ts` uses the browser URL parser and bundled suffix rules. `src/engines/passive.ts` validates matching registry and certificate JSON, projects selected fields and orders events. `src/engines/domainRecords.ts` keeps scoped historical observations separate from live DNS answers and interprets SPF and DMARC locally. Replacing the inspection drops passive records. Only explicit bookmarks join the versioned evidence collection.

## Findings and navigation

The worker returns observations and spans. The React session memoizes the bounded, pure rule evaluation against the current results, file metadata and captured analysis time. A rescan replaces its input. Evidence text, severity, confidence, explanation, legitimate explanation and recommended action are separate values. No score or verdict is calculated. Severity supports Informational, Low, Medium and High. No current rule assigns High. Confidence describes the observation only.

| Version 1.0 rule | Trigger | Evidence link |
| --- | --- | --- |
| BAS-001 | Known extension list excludes suffix | Format signature or leading bytes |
| BAS-002 | Global or raw section entropy at least 7.5 bits/B over at least 1,024 bytes | Entire measured range |
| BAS-003 | Section declares write and execute | Flags field |
| BAS-004 | WAV size or recognized MIME type disagrees with content | Size field or format evidence |
| BAS-005 | Invalid structure or truncated header | Offending field or available header when known |
| BAS-006 | Candidate email, URL, IP or domain | First retained occurrence per encoding and value |
| BAS-007 | COFF timestamp is a sentinel, before 1990 or over a day beyond analysis time | Timestamp field |
| BAS-008 | Unsupported or bounded coverage | Related field when available |
| BAS-009 | No recognized structure | Leading bytes if present |

Related tools receive a transient range on navigation. Findings, notebook, strings and indicators can filter by overlap. Structure also checks referenced ranges and section data. The entropy view selects the block containing the first byte. The active bookmark lookup uses the file digest, source module, exact offset and size. Evidence has its own ID so separate observations can carry independent annotations. Range-free coverage observations have no artificial bookmark or jump. Findings exports explicitly select report fields from matching rows.

## Investigation lifecycle

- `useInvestigation.ts` owns the current in-memory document, report selection, decoder draft, activity and imported status. A case has a local UUID and UTC timestamps. Only a deliberate case download serializes `bas-case/1`. The current File objects, analysis buffers, timeline, selection and decoder history stay outside the document.
- `case.ts` bounds JSON input and checks nesting and entry counts before parsing. It checks allowed fields, types, identifiers, times, distinct references, SHA-256 values and evidence spans before replacement. When a pending read completes, the latest committed case state determines whether to confirm replacement. Manual decoder observations can omit the source. A reference supplies an expected digest and length for a fresh worker analysis. Imported text remains untrusted even after the file matches.
- `compare.ts` checks the combined 64 MiB retained input budget. B's worker reads A again and verifies its digest before scanning equal positions including unmatched tails. The scan records totals and a bounded prefix of runs. The UI memoizes comparisons over retained records, counting text by encoding and value and pairing duplicate structure keys in encounter order. Insufficient coverage and unavailable formats have distinct labels. The aligned hex panes use a single position and two original byte arrays.
- `decoder.ts` accepts explicit text or byte transfers. Transformations return inert text. A draft can carry a source span across transformations. Editing input detaches it. A bookmark copies a bounded result and provenance, leaving the source unchanged.
- `reports.ts` projects enabled sections and visible checked IDs into `bas-report/1`. It filters evidence-linked events and separates analyst notes. A preview retains the projection and serialized text. Each format has its own escaping rules. The printable view uses the same rows. The application version also identifies the bundled analysis engine.
- Activity is a bounded session log of analyst actions. [Future behavioural evidence](docs/BEHAVIOURAL_ANALYSIS_ARCHITECTURE.md) has separate types and no runtime provider. [Limits](KNOWN_LIMITATIONS.md) describe truncation, [privacy](PRIVACY.md) describes the four reset scopes and [performance](docs/PERFORMANCE_V040.md) describes measured allocations.

## Primary references

[Microsoft PE format](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format), [ELF file header](https://gabi.xinuos.com/elf/02-eheader.html), [ELF sections](https://gabi.xinuos.com/elf/03-sheader.html), [ELF program header](https://gabi.xinuos.com/elf/07-pheader.html), [ELF symbols](https://gabi.xinuos.com/elf/05-symtab.html), [Web Crypto](https://www.w3.org/TR/WebCryptoAPI/), [MIME Sniffing](https://mimesniff.spec.whatwg.org/). Signature recognition is a subset and makes no conformance guarantee.

## Distribution boundary

Vite compiles the same local application for Web and Offline with identifiers derived from source inputs. [Offline tooling](docs/OFFLINE_EDITION.md) verifies a static inventory, keeps a memory-only route map and serves loopback GET and HEAD. It never accepts a sample. See the [trust diagram](THREAT_MODEL.md).
