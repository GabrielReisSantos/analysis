# Format analysis architecture • initial audit

The active [master roadmap](MASTER_DEVELOPMENT_ROADMAP.md) follows verified 1.6. This document distinguishes existing behavior from planned changes. The implementation is original and reuses the established local architecture. Stage 0 contracts, PE/ELF adapters, worker integration and capability coverage passed 517 checks plus all edition guards. A dedicated bounded PDF parser and investigation/report views are now implemented in the 1.6.1 candidate; its final 588 local checks and all edition guards passed. See [PDF scope](PDF_ANALYSIS.md). Further format adapters remain planned.

## Initial audited boundaries (before Stage 0/1)

| Layer | Existing implementation | Gap for format analysis |
| --- | --- | --- |
| Ingestion and jobs | App → Controller → analyze.worker; 32 MiB input, generation/ID checks, 60-second timeout and termination | No aggregate child-artifact/decompression budget |
| Identification | Signature/header/text heuristics in identification.ts | Recognition of PDF/ZIP/etc is not structural support |
| Structures | Shared bounded Reader/Parser with independent PE and ELF routines | No common capability/result descriptor; PDF has leading-byte context only |
| Strings/IOCs | Bounded ASCII/UTF-8/UTF-16 extraction and regex candidates | PDF dictionary names become paths; first occurrence/count dedup loses occurrence locations; no parsed context |
| Evidence/cases | Digest-bound raw spans, strict bas-case/1 JSON, explicit export/reselection | Decoded coordinates and parent artifacts cannot honestly fit a raw Span |
| Decoding | Explicit bounded text transformations and volatile history | No shared filter-chain source mapping or nested artifact model |
| Findings/reports | Nine versioned static rules, alternatives/limits, frozen escaped projections and resource caps | Flat observations and PE/ELF headings do not describe document structures |
| Reverse engineering | Worker-isolated bounded decoder, function/reference/graph views and verified 1.6 workspace | Static analysis only; preserve existing limitations and source navigation |
| Privacy/release | Three edition policies, exact provider origins, transient consent and manual approved-main workflow | New parsers must not change these permissions or imply complete worker containment |

Case notes, imported behavioral claims, static capabilities and external provider records remain separate domains. Existing case/1 imports must remain readable and strict. A future schema migration needs explicit validated version handling; do not smuggle decoded offsets into raw fields.

## Shared parser contract implemented in Stage 0

A descriptor states parser ID/version, recognized formats and separate capability statuses: implemented, partial, experimental or unsupported. Results contain metadata, structures/relationships, artifacts, extracted/decoded observations, candidate indicators, findings, warnings, coverage and bounded resource consumption. Format-specific views use actual descriptors/results, not magic-byte identification alone.

An artifact has a local ID scoped to the original digest/parser version, parent ID, kind/name, byte length and transformation ancestry. Root identity remains the original SHA-256/length. Repeated embedded content retains distinct parent/occurrence identities; independent child digests are not implemented. Original buffers are never automatically exported or uploaded.

Evidence locations form an explicit union: original-file byte span; byte span within a decoded artifact/stream; or a derived observation with references to supporting evidence. Decoded records must identify their artifact, decoded offset and length. A compressed parent range can be offered as a separately labeled provenance anchor, never claimed as the decoded content's file offset. Store original/normalized representations, source object/ref, parser/version, transformations, confidence and coverage limitations.

Use deterministic IDs scoped to root identity, parser/version and source object/artifact. Treat imported IDs, labels and observations as claims. Validate all spans against their owning buffer and all parent links against a bounded acyclic model. Keep dictionaries in safe maps/entry lists; do not merge untrusted keys into objects/configuration.

## Resource and trust decisions

Preserve current 32 MiB root input, worker cancellation and generation guards. Introduce a shared aggregate ledger for artifact count, depth, object/token/reference count, per-stream and total decoded bytes, expansion ratio, elapsed time and retained text. Enforce limits during streaming and allocation, not after collecting an unlimited result. Native DecompressionStream is the initial browser option to verify; no parser runtime package is being introduced by this design.

Failure, unsupported, not inspected, incomplete, absent from parsed data and not detected are distinct states. Retain independently valid partial results with explicit coverage. Do not guess missing object boundaries, fabricate relationships or silently claim whole-format support.

PDF actions and JavaScript are inert structural/content evidence. Never invoke scripts, form actions, document viewers or embedded files. No target URLs are followed. Workers improve responsiveness and lifecycle isolation; they are not complete security sandboxes.

## PDF baseline and references

The exact user-supplied invoice is available, not an equivalent substitute: 28,065 bytes, SHA-256 aa2c4be6ad1cd8ffeebdec713cac255e26aa588e5077d12f32d8f1228a272b59. It is preserved as the permanent harmless fixture tests/fixtures/invoice-lab.pdf. The 1.6.1 parser/unit and actual-worker browser tests now verify the catalog, one page, action 10 → stream 9, comment-only source, both attachments and marker decoding. Format coverage remains partial; see the precise [observations and limitations](PDF_ANALYSIS.md).

Implement against the public [Adobe PDF reference](https://opensource.adobe.com/dc-acrobat-sdk-docs/pdfstandards/pdfreference1.7old.pdf). Preserve direct/indirect and raw/decoded distinctions. Cross-reference/object-stream support must validate offsets and indexes and report unsupported recovery paths. Use the [C2PA specification](https://spec.c2pa.org/specifications/specifications/2.2/specs/C2PA_Specification.html) to recognize associated provenance declarations; presence is not authenticity or trust verification.

The first permanent regressions must cover PDF names versus Linux paths, action 10 → stream 9, inert comment-only JavaScript, the two embedded artifact names, special-purpose indicators and decoded-source provenance. Extend with malformed/cyclic/encrypted/filter-combination/incremental/object-stream/budget fixtures. Keep existing PE/ELF, case, report, URL consent and offline checks unchanged.
