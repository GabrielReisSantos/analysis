# Static platform candidate

The 1.0.0 candidate is an unsigned local evaluation snapshot. It uses the standard local-only build. The optional enrichment build is tested with mocked providers and excluded from the distribution. No production authorization, signature or hosted worker policy verification is implied.

## Independent comparison

On Linux, GNU objdump 2.46 with `-h -f -d -Mintel` inspected the four synthetic [counter records](../tests/fixtures/static-reference.ts) without executing them. Each record contains the same 20 bytes in a single code section. The [reference test](../tests/unit/static-reference.test.ts) checks these fixed expectations without requiring binutils at runtime.

| Format | File offset | Entry VA | Address calculation in LEA |
| --- | --- | --- | --- |
| PE32 | 0x200 | 0x401000 | EAX + 3 |
| PE32+ | 0x200 | 0x140001000 | RAX + 3 |
| ELF32 | 0x280 | 0x8048000 | EAX + 3 |
| ELF64 | 0x280 | 0x401000 | RAX + 3 |

All four lists start at relative offsets 0, 2, 5, 8, 10, 15, 16 and 19. The conditional jump goes from 8 to 2. The call goes from 10 to 16. The tests trace these destinations through the static references, three blocks in the entry graph and one call edge. The 16-byte and 4-byte function extents are estimates for this example. See the [independent compiler exercise](RE_PSEUDOCODE.md) for a second reference.

The malformed PE regression rejects an entry RVA whose sum with the image base exceeds the architecture width. Other tests cover unaligned starts, ambiguous mappings, truncated instructions, stale worker messages, malformed cases and bounded graphs. These comparisons do not establish completeness on other programs.

## Review boundaries

- [Known limitations](../KNOWN_LIMITATIONS.md) describe static declarations, omitted formats, evidence and report limits. No loader, dynamic trace or general decompiler is provided. Instruction effects describe the decoded form. Actual values and paths remain unknown.
- The [mentor](RE_MENTOR.md) suggests a lesson only. Course examples, graph interpretations and wording checks cannot establish file safety. The public suffix snapshot is versioned. Historical imports remain unauthenticated.
- Browser tests cover keyboard selection, accessible button names, narrow layouts, report content, export escaping, print CSS, consent and asset allowlists. They cannot certify accessibility with assistive technology or physical printing. Chromium page heap and backing storage after forced collection are regression measurements, not process-wide peaks.
- Clean installs disable lifecycle scripts. The source and lock digests, pinned decoder bytes, offline inventory, CycloneDX SBOM and two isolated builds support reproducibility. This does not independently validate upstream compilers or authenticate the unsigned archive.
- Run `BAS_VERIFY_CANDIDATE=1 npm run verify:release` on a trusted checkout of the intended version. Later development builds include the separate emulator. Follow [verification instructions](RELEASE_SIGNING.md) and review [host restrictions](../SECURITY.md). Windows and macOS launchers, production response headers and a signed build require separate review. Keep production publication blocked.
