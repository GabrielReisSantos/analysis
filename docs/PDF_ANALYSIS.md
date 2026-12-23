# Local PDF investigation · 1.6.1 candidate

PDF Inspector processes the selected bytes in the existing analysis worker. It never opens a document viewer, follows a reference, executes JavaScript or loads an attachment. The browser does not contact investigated destinations. Strict local/offline and explicitly approved domain enrichment retain their existing policies.

## Supported scope

The original parser identifies PDF headers, parses bounded names/strings/arrays/dictionaries/references, traverses traditional and supported stream cross-references, incremental revisions and object streams, and resolves catalog/page-tree and document information declarations. Reference indexes, lengths, generations and owned source ranges are validated. Invalid indexes do not silently activate compressed objects. Recovery is explicitly uncertain.

Supported inert filters are FlateDecode, ASCII85Decode, ASCIIHexDecode and RunLengthDecode, including chains up to four stages and bounded eight-bit PNG predictors. Unsupported codecs/predictors, invalid boundaries and limits preserve independent results. Encryption presence is detection only; content interpretation and literal decoding are disabled for encrypted files. There is no decryption or password handling.

The inspector offers overview, declared metadata, objects, a keyboard-accessible reference graph/list, streams, actions/JavaScript, attachments, literal-decoded text and contextual indicators. The graph displays the first 32 active objects and 64 matching edges; the paginated list retains unresolved references. Tables/cards show 25 records per page. Byte inspection pages 256 bytes with a separate 4,096-byte inert text preview.

Actions and additional/automatic triggers are structural declarations. Source text stays inert. JavaScript classification accepts only whitespace and complete comments as comment-only; truncated source remains incomplete. This is not a JavaScript interpreter or semantic analyzer. C2PA associated-file declarations label provenance content, with authenticity explicitly unverified.

A single literal-only Base64 text pass creates at most 32 children, with exact encoded source/encoding and a transformation record. It does not recursively decode its own outputs. Failed or opaque candidates are not treated as text.

## Evidence and indicators

Every source identifies its owning file/artifact coordinate space. A decoded position cannot open the same numeric position in the original file. The inspector offers the separately labelled encoded parent range. Children retain root SHA-256 identity, parentage and transformation lengths; independent child-content digests are not currently computed.

PDF dictionary names and inspected page-content names remain syntax. Validated encoded/opaque stream ranges are excluded from IOC and literal decoding candidates; their bytes remain available in Strings/Hex with explicit context labels. They are excluded from path candidates per occurrence and per artifact, while an identical literal path elsewhere remains evidence. Inline images stop content token inspection and report unsupported coverage. C2PA namespaces and opaque path-like provenance tokens have distinct labels; unrelated URLs in provenance remain candidates. Public IP classification uses the bundled, reviewed IANA special-purpose tables, not a network query. Documentation/private/reserved labels do not establish reachability or maliciousness. Other references remain candidates unless a structural syntax check applies; no automatic analyst confirmation is inferred.

PDF extraction retains up to 3,000 occurrence locations per scanned artifact as well as value/encoding grouping and a bounded context taken from each actual occurrence. The shared evidence cap can stop later artifacts; a warning marks partial coverage. Generic non-PDF extraction retains its prior first-location/count behavior. Raw Strings and contextual artifact indicators are separate views. Rescans reapply root PDF syntax/provenance context.

Six versioned PDF observation rules cover JavaScript, other declared actions, embedded files, provenance declarations, encryption presence and parser coverage. Each includes confidence, benign alternatives, limitations and available source coordinates. Existing general static findings remain separate. No risk score or malware verdict is produced.

PDF reports project declared structure, actions, artifacts/transformation ancestry, contextual occurrence locations, format findings and coverage without original buffers. They replace PE/ELF-specific output for PDF. Frozen previews, exclusions, credential withholding and escaped JSON/CSV/Markdown/HTML/print serializers remain in effect. Extracted-text exclusions omit decoded previews. The portable bas-case/1 schema remains raw-coordinate-only: use original byte bookmarks and explicit PDF reports; decoded artifact bookmark persistence is not implemented.

## Exact harmless invoice regression

Fixture: tests/fixtures/invoice-lab.pdf, 28,065 bytes, SHA-256 aa2c4be6ad1cd8ffeebdec713cac255e26aa588e5077d12f32d8f1228a272b59.

Observed parser results: PDF 1.3, one parsed/declared page, 16 active objects, one supported cross-reference table, no encryption detected; automatic action 10 0 references Flate-decoded script stream 9 0. The complete inspected JavaScript is the synthetic comment-only no-op. Supporting attachments are billing-reference.json and Content Credentials; the latter is declared C2PA provenance, unverified. The literal Base64 marker decodes to ANALYSIS-LAB-2026 synthetic marker. The .invalid domain/email/URL and documentation IP addresses receive reserved/documentation labels. Generic string clipping in long provenance content is explicitly reported; the invoice is not claimed fully decoded or authenticated.

## Limits and remaining work

Shared defaults: 128 artifacts, depth 5, 4,096 objects, 10,000 observations, 16,384 relationships/charged references, 200,000 tokens, 2 MiB per extracted stream, 8 MiB cumulative charged extraction, 100:1 expansion, one million retained text units and 15 seconds of format work. Intermediate and retained output both consume the cumulative ledger. Native allocations and browser heap are additional; the existing 60-second primary-worker termination remains. Cancellation/replacement terminates the worker and rejects stale replies.

Coverage is partial. PDFDocEncoding fallback, XMP, form/XFA semantics, RichMedia, image/font rendering, signatures/authenticity, encrypted contents, unsupported codecs, arbitrary malformed recovery and complete PDF conformance are outside this candidate. Unindexed/recovered objects are not authenticated facts. Child recursion, nested-format parsing, portable decoded evidence schemas and the remaining PE/ELF extensions are later work in Stage 1. Stages 2–6 remain unimplemented.

## Verification and references

Focused unit checks cover syntax, independent filter vectors, compressed/xref object identity, incremental/cyclic/malformed/encrypted input, limits, cancellation, occurrence context, reserved addresses and report exclusions. Real-worker production-bundle Chromium, Firefox and WebKit workflows cover the exact invoice at 1440/390 widths, independent supported filters/chains, keyboard graph navigation, byte ancestry, rescan/replacement, inert source and actual downloaded reports. The complete checkpoint passed 588 local checks and all three edition guards; see PROGRESS.md and TESTING.md for the exact totals and preserved review artifacts. These checks do not certify every PDF or a physical mobile device.

Implementation references: [Adobe PDF 1.7 reference](https://opensource.adobe.com/dc-acrobat-sdk-docs/pdfstandards/pdfreference1.7old.pdf), [C2PA 2.2 specification](https://spec.c2pa.org/specifications/specifications/2.2/specs/C2PA_Specification.html), and the [IANA IPv4](https://www.iana.org/assignments/iana-ipv4-special-registry/iana-ipv4-special-registry) / [IPv6 special-purpose registries](https://www.iana.org/assignments/iana-ipv6-special-registry/iana-ipv6-special-registry). Their data is used for static structural interpretation and labels, never authenticity claims.
