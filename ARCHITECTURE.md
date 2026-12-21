# Architecture

## Application boundary

The entry point mounts a single React tree. The shell in `src/app` owns the current file, analysis, selection, progress, bookmarks, in-memory preferences and session duration. Hash fragments identify a small allowlist of tools. File names, offsets and queries stay out of URLs. Reset replaces the entire session subtree, including hidden inputs and form state. Shell and view styles use native CSS and shared variables. The original logo and intake illustration are local SVG.

## Processing

1. The picker or drop target validates a single File before opening. It cancels old work, clears the case and starts a fresh generation.
2. The controller posts a structured-cloned File handle and a discriminated job. One dedicated module worker per operation reads an ArrayBuffer. The worker repeats size validation, computes deterministic results and returns only typed messages. The initial result transfers the original byte buffer and block array. No binary data goes into React markup as HTML.
3. The worker terminates on completion, failure, timeout, cancellation, replacement or unmount. The controller ignores messages from obsolete generations. A re-scan, search or block-size change reads the selected File again in its own worker, leaving the current view usable. A fresh SHA-256 must match the initial digest before secondary work proceeds. Read failures leave prior successful results visible for these secondary operations.
4. Views use zero-based file offsets and byte counts. A selection includes its first byte and ends immediately before offset plus size. The UI displays inclusive end positions. Fields and bookmarks use the same representation. Browser exports serialize explicit evidence rows or notebook entries and immediately revoke their temporary Blob URLs.

## Engine contracts

- `binary.ts` checks integer ranges against remaining bytes. Numeric views guard reads individually. `identification.ts` distinguishes signature, header, parsed JSON, heuristic text and unknown results. File extensions affect mismatch reporting only.
- `metrics.ts` calls native Web Crypto sequentially on unmodified bytes. Shannon entropy is the negative sum of p times log2 p for populated bins. Partial blocks use their actual lengths. Empty entropy is reported as zero with no blocks. The canvas takes the maximum of blocks sharing a column. Pointer events target the block that contributed the peak. The slider can select each individual block.
- `strings.ts` validates UTF-8 scalar encodings, identifies ASCII subsets and considers both alignments and byte orders of UTF-16. It records full source length with bounded prefix retention. Indicator extraction works on retained text, converting character positions back to byte offsets for each encoding. Values are grouped by literal text and encoding.
- `search.ts` uses a linear prefix-table search with wraparound and overlapping matches. The UI requests a single adjacent match. No user-supplied regex is evaluated.
- `structure.ts` reads selected PE/ELF headers, fixed-width directory entries, bounded program and section tables. ELF64 address display uses BigInt. Unsafe index conversions fail closed. Section entropy has a separate cumulative byte budget to bound overlapping declarations. The PE and ELF modules share the parser, budget counters and invalid, unsupported and limit diagnostics. PE maps each RVA to one contiguous file-backed header or section before traversal. Certificate entries use raw file offsets. ELF resolves symbol names through the section’s linked string table and keeps virtual addresses distinct from file positions.
- `src/security/policy.ts` centralizes resource and production network policy. No AI or network provider is linked. A future adapter must be separately reviewed and unable to invoke engine operations or access original bytes.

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

Related tools receive a transient range on navigation. Findings, notebook, strings and indicators can filter by overlap. Structure also checks referenced ranges and section data. The entropy view selects the block containing the first byte. Bookmarks use exact offset and size, so observations about the same range share a note. Range-free coverage observations have no artificial bookmark or jump. Findings exports explicitly select report fields from matching rows.

## Primary references

[Microsoft PE format](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format), [ELF file header](https://gabi.xinuos.com/elf/02-eheader.html), [ELF sections](https://gabi.xinuos.com/elf/03-sheader.html), [ELF program header](https://gabi.xinuos.com/elf/07-pheader.html), [ELF symbols](https://gabi.xinuos.com/elf/05-symtab.html), [Web Crypto](https://www.w3.org/TR/WebCryptoAPI/), [MIME Sniffing](https://mimesniff.spec.whatwg.org/). Signature recognition is a subset and makes no conformance guarantee.
