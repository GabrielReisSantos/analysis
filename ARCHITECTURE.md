# Architecture

## Application boundary

The entry point mounts a single React tree. The shell in `src/app` owns the current file, analysis, selection, progress, bookmarks, in-memory preferences and session duration. Hash fragments identify a small allowlist of tools. File names, offsets and queries stay out of URLs. Reset replaces the entire session subtree, including hidden inputs and form state. Shell and view styles use native CSS and shared variables. The original logo and intake illustration are local SVG.

## Processing

1. The picker or drop target validates a single File before opening. It cancels old work, clears the case and starts a fresh generation.
2. The controller posts a structured-cloned File handle and a discriminated job. One dedicated module worker per operation reads an ArrayBuffer. The worker repeats size validation, computes deterministic results and returns only typed messages. The initial result transfers the original byte buffer and block array. No binary data goes into React markup as HTML.
3. The worker terminates on completion, failure, timeout, cancellation, replacement or unmount. The controller ignores messages from obsolete generations. A re-scan, search or block-size change reads the selected File again in its own worker, leaving the current view usable. Read failures leave prior successful results visible for these secondary operations.
4. Views use zero-based file offsets and byte counts. A selection includes its first byte and ends immediately before offset plus size. The UI displays inclusive end positions. Fields and bookmarks use the same representation. Browser exports serialize explicit evidence rows or notebook entries and immediately revoke their temporary Blob URLs.

## Engine contracts

- `binary.ts` checks integer ranges against remaining bytes. Numeric views guard reads individually. `identification.ts` distinguishes signature, header, parsed JSON, heuristic text and unknown results. File extensions affect mismatch reporting only.
- `metrics.ts` calls native Web Crypto sequentially on unmodified bytes. Shannon entropy is the negative sum of p times log2 p for populated bins. Partial blocks use their actual lengths. Empty entropy is reported as zero with no blocks. The canvas takes the maximum of blocks sharing a column. The slider can select each individual block.
- `strings.ts` validates UTF-8 scalar encodings, identifies ASCII subsets and considers both alignments and byte orders of UTF-16. It records full source length with bounded prefix retention. Indicator extraction works on retained text, converting character positions back to byte offsets for each encoding. Values are grouped by literal text and encoding.
- `search.ts` uses a linear prefix-table search with wraparound and overlapping matches. The UI requests a single adjacent match. No user-supplied regex is evaluated.
- `structure.ts` reads selected PE/ELF headers, fixed-width directory entries, bounded program and section tables. ELF64 address display uses BigInt. Unsafe index conversions fail closed. Section entropy has a separate cumulative byte budget to bound overlapping declarations. Directories are metadata only.
- `src/security/policy.ts` centralizes resource and production network policy. No AI or network provider is linked. A future adapter must be separately reviewed and unable to invoke engine operations or access original bytes.

## Primary references

[Microsoft PE format](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format), [ELF file header](https://gabi.xinuos.com/elf/02-eheader.html), [ELF sections](https://gabi.xinuos.com/elf/03-sheader.html), [ELF program header](https://gabi.xinuos.com/elf/07-pheader.html), [Web Crypto](https://www.w3.org/TR/WebCryptoAPI/), [MIME Sniffing](https://mimesniff.spec.whatwg.org/). Signature recognition is a subset and makes no conformance guarantee.
