# Binary Analysis Studio — Master Development Roadmap

## Mission

Act as a senior malware reverse engineer, DFIR specialist, security
architect, threat researcher, TypeScript engineer and UX designer.

Transform Binary Analysis Studio into a professional, privacy-first,
browser-based static malware analysis and digital forensics platform.

Project:
https://analysis.gabrielreissantos.com/

Baseline tested version:
1.5.2

The long-term ambition is to compete with professional static analysis
platforms while offering local processing, transparent evidence,
format-aware analysis and a unified investigation workflow.

Build an original platform inspired by established malware analysis
methodologies, not a visual clone of any existing product.

Core philosophy:

Offense by curiosity. Defense by design.

# 1. Initial project assessment

Before changing any code:

- Read AGENTS.md.
- Review the entire repository architecture.
- Read existing documentation and security policies.
- Understand the current analysis engine.
- Review Web Workers, parsers, state management and investigation models.
- Review dependencies and their security implications.
- Review existing automated tests.
- Identify architectural weaknesses and technical debt.
- Identify performance bottlenecks.
- Identify misleading or incomplete analysis capabilities.
- Preserve existing working functionality.
- Preserve offline and online deployment editions.

Create a detailed implementation roadmap in ROADMAP.md.

Maintain implementation progress in PROGRESS.md.

Break every development stage into independently testable milestones.

Do not perform an uncontrolled rewrite of the project.

# 2. Non-negotiable architectural principles

The application must remain:

- Browser-based.
- Privacy-first.
- Offline-capable.
- Static-analysis focused.
- Evidence-driven.
- Modular.
- Secure by default.
- Accessible.
- Reproducible.
- Transparent about limitations.

Do not require:

- A backend server.
- Cloud analysis workers.
- Sample uploads.
- External sandboxing.
- Mandatory API keys.
- User registration.
- Third-party telemetry.

Browser-native Web Workers may be used for processing and responsiveness.

Web Workers must not be presented as complete security sandboxes.

Preserve the strict offline edition and explicit-consent online
enrichment functionality.

All sample processing must happen locally.

# 3. Shared analysis architecture

Design a modular analysis pipeline:

    File ingestion
        ↓
    File identification
        ↓
    Format detection
        ↓
    Format-specific parser
        ↓
    Structural analysis
        ↓
    Safe content extraction
        ↓
    String and feature extraction
        ↓
    Context-aware IOC extraction
        ↓
    Detection rules
        ↓
    Evidence correlation
        ↓
    Investigation workspace
        ↓
    Analyst conclusions
        ↓
    Report generation

Each format parser should implement a common interface.

The shared architecture should support:

- Format identification.
- Format confidence.
- Parser capabilities.
- Metadata.
- Structural objects.
- Object relationships.
- Embedded artifacts.
- Extracted strings.
- Decoded content.
- Indicators.
- Findings.
- Coverage.
- Warnings.
- Limitations.
- Resource consumption.
- Cancellation.

Each extracted artifact should preserve its relationship to the
original file.

Conceptual example:

    Email
      └── ZIP attachment
            └── PDF
                  └── Embedded JSON
                        └── Candidate network indicators

Do not flatten these relationships into a single list without context.

Maintain provenance throughout the investigation.

# 4. Shared evidence model

Every observation must distinguish between:

- Raw file bytes.
- Parsed structures.
- Extracted content.
- Decoded content.
- Derived evidence.
- Candidate indicators.
- Structural capabilities.
- Analyst annotations.
- Analyst-confirmed findings.
- External enrichment.
- Unsupported analysis.

For each evidence record, maintain:

- Unique evidence ID.
- Parent artifact ID.
- Parser name and version.
- Object or structure identifier.
- Raw byte offset, when available.
- Decoded-stream offset, when applicable.
- Length.
- Original content.
- Normalised content.
- Transformation history.
- Associated findings.
- Confidence.
- Coverage limitations.

Never invent file offsets for decoded or transformed content.

Maintain traceable relationships between findings and evidence.

# 5. Development Stage 1 — PDF, PE and ELF

## 5.1 PDF analysis

Implement a dedicated, read-only PDF analysis engine.

Support:

- PDF header.
- Version identification.
- Document catalog.
- Document metadata.
- Page structures.
- Indirect objects.
- Object references.
- Cross-reference tables.
- Cross-reference streams.
- Object streams.
- Trailers.
- Incremental updates.
- Annotations.
- Document actions.
- Stream filters.
- Embedded files.
- Encryption detection.

Identify and explain relevant structures:

- /JavaScript
- /JS
- /OpenAction
- /AA
- /Launch
- /URI
- /EmbeddedFile
- /EmbeddedFiles
- /Filespec
- /AcroForm
- /XFA
- /RichMedia
- /ObjStm
- /Encrypt

Implement bounded stream decoding:

- FlateDecode
- ASCII85Decode
- ASCIIHexDecode
- RunLengthDecode
- Supported filter combinations

Provide dedicated PDF views:

- Overview.
- Metadata.
- Objects.
- Object references.
- Object relationship graph.
- Streams.
- JavaScript.
- Actions.
- Embedded files.
- Findings.
- Indicators.
- Hexadecimal view.

Extract JavaScript as inert text for static inspection.

Never execute JavaScript from analysed documents.

Recognise C2PA provenance structures and distinguish them from
malicious or suspicious embedded content.

Do not claim cryptographic authenticity without actual verification.

## 5.2 PE analysis

Improve and extend existing Windows PE analysis.

Support:

- DOS header.
- NT headers.
- COFF header.
- Optional header.
- Architecture.
- Entry point.
- Image base.
- Section table.
- Section permissions.
- Section entropy.
- Import table.
- Export table.
- Delay imports.
- Resource directory.
- TLS directory and callbacks.
- Relocations.
- Debug information.
- Certificate table.
- Overlay detection.
- PE32 and PE32+.
- CLR and managed assembly identification.

Provide contextual findings for:

- Unusual section characteristics.
- Suspicious import combinations.
- Unexpected executable or writable sections.
- Unusual entry point location.
- High-entropy sections.
- Embedded executable content.
- Packing indicators.
- Certificate presence.
- Inconsistent file structures.

These characteristics must not independently establish malicious intent.

Where feasible, provide:

- Import hash.
- Rich-header information.
- Resource extraction.
- Version information.
- Icon extraction as safely decoded image data.
- Authenticode metadata.

Distinguish certificate presence from successful signature validation.

Never execute binaries.

## 5.3 ELF analysis

Improve and extend existing ELF analysis.

Support:

- ELF magic and headers.
- Architecture.
- Endianness.
- Operating system ABI.
- Program headers.
- Section headers.
- Entry point.
- Dynamic sections.
- Imported libraries.
- Dynamic symbols.
- Symbol tables.
- Relocations.
- Build ID.
- Interpreter.
- RPATH and RUNPATH.
- Stripped binary identification.
- Debug information presence.

Identify security-related properties when supported:

- PIE.
- NX.
- RELRO.
- Stack canary references.

Clearly distinguish inferred properties from verified properties.

Support contextual analysis of:

- Executable segments.
- Writable and executable memory mappings.
- Dynamic loading references.
- unusual dependencies.
- Embedded artifacts.
- Packing indicators.

Do not execute ELF binaries.

## Stage 1 completion criteria

- PDF, PE and ELF parsers operate independently through shared interfaces.
- Existing PE and ELF functionality does not regress.
- PDF objects are no longer reported as Linux paths.
- Findings link to format-specific evidence.
- Resource limits are enforced.
- Format-specific reports are generated.
- All existing and new tests pass.

# 6. Development Stage 2 — Office documents, OLE, OOXML and RTF

## 6.1 OLE Compound File Binary Format

Support legacy Microsoft Office containers and other OLE documents.

Analyse:

- Compound file header.
- Sector allocation tables.
- Directory entries.
- Storage objects.
- Streams.
- Summary information.
- Document metadata.
- Embedded OLE objects.
- VBA-related storage.
- Embedded attachments.
- Property sets.

Handle malformed sector chains and circular references safely.

Provide a document storage and stream explorer.

## 6.2 OOXML

Support:

- DOCX
- DOCM
- XLSX
- XLSM
- PPTX
- PPTM

Inspect:

- ZIP container structure.
- Content types.
- Relationships.
- Document properties.
- External relationship declarations.
- Embedded objects.
- Embedded media.
- Custom XML.
- Macro-related components.
- Template references.
- Document hyperlinks.
- Spreadsheet formulas.
- Hidden worksheet metadata.

Identify externally referenced resources without contacting them.

Inspect VBA projects as non-executable content.

Do not open documents in Microsoft Office or execute macros.

## 6.3 VBA static analysis

Provide bounded, read-only VBA extraction where supported.

Identify:

- VBA modules.
- Module names.
- Project metadata.
- Declared procedures.
- Automatic document event handlers.
- External resource references.
- Encoded strings.
- Suspicious capability indicators.
- Embedded objects.
- Relevant API declarations.

Display source and extracted strings as inert text.

Distinguish the presence of a macro from evidence of harmful behaviour.

Do not execute macros or emulate dangerous operations.

## 6.4 RTF analysis

Support:

- RTF header.
- Control words.
- Groups.
- Nesting.
- Object declarations.
- Embedded object data.
- Hyperlinks.
- Document metadata.
- Hexadecimal encoded data.
- Embedded file signatures.

Apply strict limits to group depth and decoded content.

Provide object and control-word inspection.

## Stage 2 completion criteria

- Office documents are identified by their actual internal structures.
- Macro-related content is detected and safely extracted.
- Embedded artifacts can be recursively inspected.
- External relationships are reported without network access.
- RTF structures receive dedicated analysis.
- No document content is executed or rendered as active content.

# 7. Development Stage 3 — Archives and disk containers

Implement bounded, read-only inspection for:

- ZIP
- TAR
- GZIP
- ISO 9660

Evaluate support for:

- 7z
- RAR
- CAB
- bzip2
- XZ

Only add additional formats when reliable browser-compatible
dependencies and safe resource controls are available.

## Archive analysis

Provide:

- Archive metadata.
- File inventory.
- Internal paths.
- Declared file sizes.
- Compressed and uncompressed sizes.
- Compression ratios.
- File signatures.
- Encryption detection.
- Duplicate filenames.
- Nested archives.
- Unexpected extensions.
- Embedded executable identification.
- Parent-child artifact relationships.

Create an archive explorer with a navigable directory tree.

Allow selective extraction and static analysis of individual files.

Detect and safely handle:

- Archive bombs.
- Excessive nesting.
- Excessive file counts.
- Oversized entries.
- Malformed archives.
- Unsupported compression methods.
- Path traversal entries.
- Absolute paths.
- Symbolic links.
- Duplicate or conflicting archive entries.
- Misleading filename extensions.

Never extract archive contents directly into the user's filesystem
without an explicit download action.

Never follow symbolic links.

Encrypted archives should be reported accurately.

Do not attempt password cracking.

## ISO analysis

Support read-only inspection of supported ISO 9660 structures.

Provide:

- Volume descriptors.
- Directory records.
- File inventory.
- Internal paths.
- File metadata.
- Embedded file extraction within limits.

Do not mount disk images or execute contained files.

## Stage 3 completion criteria

- Supported containers can be inspected without external extraction tools.
- Nested artifacts preserve their provenance.
- Resource limits prevent uncontrolled extraction.
- Archive paths cannot escape the analysis model.
- Unsupported formats are reported honestly.

# 8. Development Stage 4 — Scripts and web content

Implement format-aware static analysis for:

- JavaScript
- TypeScript
- PowerShell
- Python
- HTML
- VBScript
- Bash
- Windows batch files
- JSON
- XML

Use safe parsing or tokenisation strategies.

Do not execute source code.

## 8.1 JavaScript and TypeScript

Support:

- Syntax-aware tokenisation.
- Abstract syntax tree analysis where feasible.
- Function declarations.
- Variable declarations.
- Imports and exports.
- String literals.
- URL references.
- Encoded strings.
- Dynamic execution capability indicators.
- DOM-related capability indicators.
- Network-related capability indicators.
- Obfuscation indicators.

Provide syntax-highlighted source inspection.

Support bounded, non-executing transformations of literal data.

Do not evaluate arbitrary JavaScript expressions or invoke functions.

## 8.2 PowerShell

Identify:

- Commands.
- Cmdlets.
- Function declarations.
- Script parameters.
- Encoded command arguments.
- Network references.
- File references.
- Process-related capability indicators.
- Registry-related capability indicators.
- Reflection-related capability indicators.
- Obfuscation characteristics.

Support bounded decoding of literal Base64 and UTF-16LE content.

Do not invoke PowerShell.

## 8.3 Python

Identify:

- Imports.
- Functions.
- Classes.
- String literals.
- Embedded data.
- Network references.
- File references.
- Process-related capability indicators.
- Dynamic execution capability indicators.

Do not import or execute the analysed Python modules.

## 8.4 HTML and phishing content

Inspect:

- Document title.
- Forms.
- Form methods.
- Form destinations.
- Frames.
- Scripts.
- External resource declarations.
- Hyperlinks.
- Meta redirects.
- Embedded Base64 content.
- Data URLs.
- Brand-related text.
- Hidden elements.
- Input field types.
- Suspicious URL characteristics.

Analyse HTML as inert data.

Never render untrusted HTML as a live webpage.

Never submit forms, load remote resources or follow links.

## 8.5 Other script formats

Implement conservative static inspection for:

- VBScript.
- Bash.
- Windows batch files.

Identify commands, strings and declared capabilities.

Clearly separate syntactic observations from inferred behaviour.

Do not execute scripts.

## Stage 4 completion criteria

- Script formats receive syntax-aware analysis where supported.
- Extracted content remains inert.
- Analysis does not contact referenced infrastructure.
- Decoding is bounded and traceable.
- Unsupported syntax produces explicit coverage warnings.

# 9. Development Stage 5 — Email and phishing analysis

Implement support for:

- EML
- MIME email messages
- MSG where reliable OLE parsing is available

## Email metadata

Extract:

- Subject.
- From.
- To.
- CC.
- Reply-To.
- Return-Path.
- Message-ID.
- Date.
- Received headers.
- Authentication-Results.
- SPF-related headers.
- DKIM-related headers.
- DMARC-related headers.
- Mail client information.

Preserve original header ordering.

Identify discrepancies between displayed sender information,
envelope information and reply destinations.

Treat imported email headers as untrusted claims.

Do not claim SPF, DKIM or DMARC verification solely because a header
contains a successful result.

## MIME analysis

Support bounded parsing of:

- Multipart messages.
- Plain-text bodies.
- HTML bodies.
- Quoted-printable encoding.
- Base64 transfer encoding.
- Inline attachments.
- Embedded messages.
- Character encodings.

Display message content as inert text or a safely constructed
representation with no active content or remote resources.

## Phishing indicators

Inspect:

- Display-name discrepancies.
- Reply-To inconsistencies.
- Suspicious URL characteristics.
- Internationalised domain names.
- Punycode.
- Lookalike domain characteristics.
- Text versus hyperlink mismatches.
- Hidden links.
- HTML forms.
- Credential-request indicators.
- Attachment characteristics.
- Embedded QR codes using safe local image processing,
  when supported.

Do not automatically classify a message as phishing based solely on
one indicator.

Do not contact linked destinations.

## Attachment integration

Automatically enumerate attachments.

Perform static analysis on extracted attachments within shared limits.

Maintain relationships between:

    Email message
        → Attachment
        → Embedded artifact
        → Finding
        → Evidence

## Email investigation views

Provide:

- Email overview.
- Original headers.
- Header relationships.
- Parsed message bodies.
- URL inspection.
- Authentication observations.
- Attachments.
- Findings.
- Investigation timeline.

## Stage 5 completion criteria

- EML files receive dedicated analysis.
- MSG support is implemented only if reliable.
- Headers and attachments preserve provenance.
- Authentication claims are not confused with verification.
- No remote email resources are loaded.
- No links are opened automatically.

# 10. Development Stage 6 — Windows forensic artifacts

Implement static, read-only inspection of:

- Windows LNK files.
- MSI installation packages.
- Windows Registry hive files.
- REG text exports.

Consider additional formats only after the core parsers are stable.

## 10.1 Windows LNK analysis

Parse supported Shell Link structures:

- Header.
- Link flags.
- File attributes.
- Timestamps.
- Target information.
- Relative paths.
- Working directory.
- Arguments.
- Icon location.
- Volume information.
- Network-related path references.
- Extra data blocks.
- Tracker metadata.

Explain observed target paths and arguments.

Never invoke link targets.

## 10.2 MSI analysis

Inspect supported MSI package structures:

- OLE container metadata.
- Package properties.
- Database tables.
- File inventory.
- Components.
- Declared installation actions.
- Custom action declarations.
- Embedded resources.
- Digital signature metadata.

Expose installer configuration as static evidence.

Never install packages or invoke custom actions.

Clearly describe declared actions as configuration, not observed
execution.

## 10.3 Windows Registry analysis

Support:

- REG text exports.
- Offline Registry hive structures where reliable parsing is available.
- Registry keys.
- Registry values.
- Value types.
- Binary value data.
- Key timestamps where available.
- Parent-child relationships.

Provide a registry-style tree viewer.

Identify security-relevant locations in context, including:

- Startup-related entries.
- Service configuration.
- Scheduled-task-related references.
- Security configuration.
- Application configuration.

Do not modify the Windows Registry.

Do not import REG files.

Do not present registry configuration as proof of execution.

## Stage 6 completion criteria

- LNK structures are readable without following their targets.
- MSI configuration is inspectable without installation.
- Registry artifacts are available through a read-only explorer.
- Findings are linked to precise structural evidence.
- No active system changes are performed.

# 11. Shared binary analysis capabilities

Improve the existing generic binary analysis capabilities throughout
all six development stages.

Implement or preserve:

- Hexadecimal inspection.
- ASCII strings.
- Unicode strings.
- File signatures.
- Magic-byte detection.
- Entropy analysis.
- Block-level entropy.
- Binary visualisation.
- File comparison.
- Byte-level differences.
- Metadata extraction.
- Embedded signature detection.
- Offset navigation.

Where technically practical, evaluate:

- Byte frequency distributions.
- N-gram visualisations.
- Printable-character distribution.
- Binary structure maps.
- Similarity hashes.
- Local read-only disassembly.

Any disassembly functionality must remain static and non-executing.

Label architecture uncertainty and unsupported instructions.

Do not pretend that visual similarity establishes malware family
membership.

Use visualisations to support investigation, not replace evidence.

# 12. Strings intelligence and decoding

Develop an advanced strings explorer.

Support:

- ASCII.
- UTF-8.
- UTF-16LE.
- UTF-16BE.
- Configurable minimum string length.
- Offset-based navigation.
- Search.
- Filtering.
- Category selection.
- Deduplication.
- Context inspection.
- Source artifact selection.

Implement bounded decoding for:

- Base64.
- Base64URL.
- Hexadecimal.
- URL encoding.
- ASCII85.
- Quoted-printable.
- Supported compression formats.

For each decoded value, retain:

- Original string.
- Decoded result.
- Transformation type.
- Transformation history.
- Source artifact.
- Source location.
- Confidence.
- Relevant findings.

Do not treat every printable sequence as encoded content.

Allow analysts to inspect transformations manually.

Never execute decoded content.

# 13. IOC intelligence engine

Build a context-aware indicator extraction system.

Support candidate extraction for:

- IPv4.
- IPv6.
- Domains.
- URLs.
- Email addresses.
- File hashes.
- Windows paths.
- Linux paths.
- UNC paths.
- Registry paths.
- File extensions.
- Executable filenames.
- Relevant document identifiers.

Improve boundary handling for indicators extracted from binary data.

Prevent PDF dictionary names from being misclassified as Linux paths.

Distinguish structured fields from generic string matches.

Recognise special-purpose address categories:

- Private.
- Loopback.
- Link-local.
- Multicast.
- Documentation.
- Reserved.
- Unspecified.
- Other special-purpose ranges.

Recognise reserved domains.

Handle internationalised domain names safely.

Preserve:

- Original representation.
- Normalised representation.
- Defanged representation.
- Source offsets.
- Source artifacts.
- Surrounding context.
- Every unique occurrence.

Use distinct classifications:

- Candidate.
- Structurally validated.
- Reserved.
- Internal.
- Documentation.
- Provenance-related.
- Analyst-confirmed.
- Analyst-rejected.

Do not automatically filter away ambiguous data.

Allow the analyst to decide.

Never automatically perform DNS resolution or contact extracted URLs.

# 14. Threat intelligence enrichment

Preserve the project's opt-in enrichment architecture.

Separate local static analysis from external enrichment.

The offline edition must not make external requests.

The online edition must require explicit, informed consent before
disclosing indicators to external providers.

Where supported, integrate:

- DNS information.
- RDAP.
- Registration information.
- Certificate Transparency.
- Approved threat intelligence providers.

Clearly disclose:

- Which data will be transmitted.
- Which provider receives it.
- Whether the request succeeded.
- When the information was retrieved.
- Provider errors.
- Coverage limitations.

Never send sample files, embedded documents, extracted credentials,
arbitrary document strings or file contents to external providers.

Treat all provider responses as untrusted data.

Avoid automatic disclosure of private or reserved indicators.

Do not introduce a mandatory backend or cloud worker.

# 15. Cryptographic fingerprints

Support:

- MD5.
- SHA-1.
- SHA-256.
- SHA-384.
- SHA-512.

Where justified, evaluate:

- Import hashing.
- TLSH.
- ssdeep.
- Other format-specific hashes.

Clearly distinguish cryptographic hashes from similarity fingerprints.

Describe MD5 and SHA-1 as legacy threat intelligence identifiers,
not secure integrity guarantees.

Calculate appropriate hashes for:

- Original files.
- Embedded artifacts.
- Extracted streams.
- Decoded binary content.

Maintain stable artifact identities across investigations.

# 16. Detection and correlation engine

Develop a modular, versioned detection rules architecture.

Each finding must include:

- Rule ID.
- Rule version.
- Category.
- Title.
- Severity.
- Confidence.
- Technical explanation.
- Associated evidence.
- Source artifact.
- Source location.
- Possible legitimate explanation.
- Recommended investigation steps.
- Coverage limitations.

Support severity levels:

- Informational.
- Low.
- Medium.
- High.
- Critical.

Support independent confidence classifications.

Never confuse high confidence in an observation with high confidence
that the file is malicious.

Correlate related observations when appropriate.

For example:

- A PDF contains an automatic action.
- The action references JavaScript.
- The JavaScript stream contains only a comment.

The result should explain the structural relationship and the absence
of executable statements in that inspected stream.

Do not mark it as confirmed malware.

Where useful, map observed capabilities to relevant MITRE ATT&CK
techniques, explicitly identifying the mapping as an analytical
association rather than confirmed execution.

Use versioned, maintained rule definitions.

Provide tests for every detection rule.

Avoid simplistic malware scoring based solely on:

- Entropy.
- File extensions.
- Keyword counts.
- Macro presence.
- JavaScript presence.
- Embedded attachments.
- Imported APIs.

# 17. Investigation workspace

Develop a professional investigation environment.

Support:

- Multiple artifacts per investigation.
- Case titles and identifiers.
- Analyst notes.
- Finding review.
- Evidence selection.
- Indicator review.
- Artifact relationships.
- Tags.
- Search.
- Filters.
- Timeline.
- Local case persistence.
- Case export and import.
- Investigation comparison.

Provide a consistent navigation structure:

- Overview.
- Artifacts.
- Structure.
- Strings.
- Decoded content.
- Indicators.
- Findings.
- Relationships.
- Hexadecimal.
- Timeline.
- Notes.
- Report.

Adapt navigation dynamically to the analysed format.

Do not show irrelevant PE or ELF sections for PDF, Office or email
investigations.

Allow analysts to move from:

    Finding → Evidence → Structure → Source artifact

Maintain selection and navigation context.

Store analyst conclusions separately from automated findings.

Treat imported investigations as untrusted data.

Use versioned schemas with validated migrations.

# 18. Evidence graphs and visual analysis

Create meaningful, interactive visualisations.

Support:

- File structure maps.
- Object reference graphs.
- Artifact containment graphs.
- Indicator relationships.
- Finding-to-evidence relationships.
- Entropy distributions.
- Byte-frequency distributions.
- Investigation timelines.
- Binary comparison visualisations.

Graph nodes should be navigable to their corresponding evidence.

Apply graph resource limits for large investigations.

Clearly label relationship types.

Do not imply causation merely because two indicators appear together.

Do not introduce unsupported relationships.

Keep graph layouts readable and accessible.

Use an original visual design suited to professional SOC and DFIR work.

# 19. Reporting system

Generate professional, format-aware investigation reports.

Preserve existing report export functionality.

Include:

- Investigation identification.
- Analyst information.
- Scope.
- Methodology.
- File identification.
- Cryptographic hashes.
- Format-specific structures.
- Metadata.
- Findings.
- Selected evidence.
- Extracted artifacts.
- Indicators.
- Artifact relationships.
- Investigation timeline.
- Analyst notes.
- Conclusions.
- Coverage limitations.

Clearly distinguish:

- Not detected.
- Not present in parsed data.
- Not analysed.
- Unsupported.
- Analysis incomplete.
- Analysis failed.

Ensure reports preserve transformations and evidence provenance.

Keep imported and extracted content escaped.

Prevent executable content from entering report exports.

Evaluate support for:

- Markdown.
- JSON.
- CSV indicator exports.
- Printable reports.
- PDF report exports.

Avoid claiming interoperability with STIX or other standards until
valid exports have been implemented and tested.

# 20. Security hardening

Treat every analysed file as hostile.

All parsers must defend against:

- Malformed file structures.
- Integer overflow and unsafe arithmetic.
- Out-of-bounds reads.
- Circular references.
- Uncontrolled recursion.
- Excessive allocation.
- Decompression bombs.
- Archive bombs.
- Excessive object counts.
- Malformed Unicode.
- Prototype pollution.
- ReDoS.
- HTML injection.
- Cross-site scripting.
- Resource exhaustion.

Enforce global and per-parser limits for:

- File size.
- Artifact count.
- Nesting depth.
- Object count.
- Decoded data size.
- Aggregate extraction size.
- Decompression ratio.
- Processing time.
- String count.
- Finding count.
- Graph complexity.
- Memory usage where measurable.

Support:

- Processing cancellation.
- Graceful failure.
- Worker termination.
- Coverage reporting.
- Cleanup of temporary object URLs.
- Safe memory lifecycle management.

Never use:

- eval().
- new Function().
- Execution of extracted source code.
- Unsanitised HTML rendering.
- Automatic execution of embedded files.
- Automatic opening of malicious links.
- Remote dependency execution.
- Silent sample uploads.

Preserve existing CSP and security headers.

Do not weaken security controls merely to introduce a feature.

Prefer narrowly scoped, reviewed dependencies.

# 21. Supply chain security

For every new dependency:

- Explain why it is necessary.
- Evaluate maintenance status.
- Review known security issues.
- Review licensing.
- Review browser compatibility.
- Review offline compatibility.
- Review package size.
- Review transitive dependencies.
- Consider whether native browser functionality is sufficient.

Avoid adding large libraries for trivial functionality.

Preserve lockfile integrity.

Maintain dependency documentation.

Maintain existing release-signing and integrity workflows.

Produce clear security disclosures for unsupported or experimental
parsers.

Do not claim that dependency audits establish complete security.

# 22. Performance engineering

Design the application to remain responsive during analysis.

Use:

- Browser Web Workers where appropriate.
- Bounded processing.
- Chunked reading.
- Lazy parsing.
- Lazy rendering.
- Virtualised large tables.
- Progressive analysis results.
- Efficient binary views.
- Cancellation support.

Avoid unnecessary copying of large buffers.

Measure performance using controlled synthetic fixtures.

Track:

- Processing duration.
- Memory consumption where measurable.
- UI responsiveness.
- Decoding throughput.
- Parser resource consumption.
- Bundle size.

Establish performance regression tests.

Do not claim arbitrary file-size support.

Document practical browser limitations.

# 23. Testing and quality assurance

Use harmless synthetic fixtures.

Build a comprehensive test suite for all six stages.

Include:

## PDF tests

- Benign document.
- Comment-only JavaScript.
- Automatic action.
- Embedded JSON.
- Compressed streams.
- Multiple stream filters.
- Incremental updates.
- Malformed objects.
- Circular references.
- Encrypted documents.
- C2PA-style provenance structures.

## PE and ELF tests

- Valid minimal binaries.
- Different architectures.
- Invalid headers.
- Truncated sections.
- Malformed imports.
- Unusual permissions.
- Embedded test data.
- Unsupported structures.

## Office tests

- Benign DOCX.
- Documents with external relationships.
- Macro-containing synthetic documents with harmless content.
- Embedded files.
- OLE streams.
- Malformed sector chains.
- Nested RTF groups.

## Archive tests

- Valid archives.
- Nested archives.
- Oversized entries.
- High compression ratios.
- Path traversal filenames.
- Duplicate names.
- Symbolic link entries.
- Malformed containers.

## Script tests

- Benign source files.
- Encoded literal strings.
- Syntax errors.
- Network references.
- Nested expressions.
- Unsupported syntax.
- Oversized scripts.

## Email tests

- Plain-text email.
- Multipart email.
- HTML email.
- Encoded attachments.
- Sender discrepancies.
- Untrusted authentication claims.
- Malformed MIME boundaries.
- Nested messages.

## Windows forensic artifact tests

- Valid LNK structure.
- Malformed LNK fields.
- Synthetic MSI metadata.
- REG exports.
- Supported offline hive fixtures.
- Invalid registry structures.

## Cross-format tests

- File extension mismatches.
- Ambiguous file signatures.
- Nested artifact relationships.
- Resource-limit enforcement.
- Cancelled analysis.
- Bad character encodings.
- False-positive indicators.
- Unsafe URL boundaries.
- Provenance-related strings.
- Reserved IP addresses.
- Report injection attempts.
- Investigation import validation.

Never use live malware within automated browser tests.

Verify:

- Analysis never executes sample content.
- The offline edition makes no external requests.
- External enrichment requires explicit consent.
- Resource limits cannot be bypassed through nested formats.
- Reports do not contain active content.
- Existing functionality remains intact.

Run:

- Unit tests.
- Integration tests.
- Parser regression tests.
- TypeScript checks.
- Linting.
- Production builds.
- Browser tests.
- Security-related tests.
- Controlled fuzz and malformed-input tests where practical.

Validate Chromium, Firefox and WebKit.

# 24. Baseline acceptance test

Use Invoice_2026-12093.pdf when available.

Expected delivered file:

- PDF version: 1.3
- File size: 28,065 bytes
- Pages: 1
- Encryption: No

SHA-256:

aa2c4be6ad1cd8ffeebdec713cac255e26aa588e5077d12f32d8f1228a272b59

Expected PDF structures:

- /OpenAction
- /JavaScript
- /JS
- /FlateDecode
- /EmbeddedFile

Expected object relationship:

Object 10 references the JavaScript stream in object 9.

Expected decoded JavaScript:

/* ANALYSIS-LAB-2026: benign no-op; synthetic JavaScript indicator. */

Expected embedded artifacts:

- billing-reference.json
- Content Credentials

Expected synthetic indicators:

- billing.northline.invalid
- https://billing.northline.invalid/review
- billing@northline.invalid
- 192.0.2.47
- 198.51.100.89

Expected encoded marker:

QU5BTFlTSVMtTEFCLTIwMjYgc3ludGhldGljIG1hcmtlcg==

Expected decoded marker:

ANALYSIS-LAB-2026 synthetic marker

The analysis must recognise reserved indicators.

It must not classify PDF dictionary entries as Linux paths.

It must distinguish C2PA structured identifiers from network indicators.

The expected assessment is suspicious structural capabilities with
no malicious behaviour established by the available static evidence.

If the exact fixture is unavailable, create an equivalent harmless
fixture and document the differences.

Preserve this fixture or its equivalent as a permanent regression test.

# 25. Documentation

Maintain:

- README.md
- ROADMAP.md
- PROGRESS.md
- CHANGELOG.md
- SECURITY.md
- DEPENDENCIES.md
- KNOWN_LIMITATIONS.md
- README-OFFLINE.md
- Architecture documentation.
- Parser documentation.
- Detection-rule documentation.
- Test documentation.
- Release documentation.

Document each supported format with a capability matrix:

- Fully implemented.
- Partially implemented.
- Experimental.
- Unsupported.

Never label a format fully supported simply because its magic bytes
are recognised.

Distinguish file identification, structural parsing, content
extraction and detection capabilities.

Document privacy guarantees accurately.

Document situations where analysis may be incomplete.

# 26. Implementation strategy and quality gates

Stage 0 — Shared architecture, baseline tests and security review.
Stage 1 — PDF, PE and ELF.
Stage 2 — Office documents, OLE, OOXML and RTF.
Stage 3 — Archives and disk containers.
Stage 4 — Scripts and web content.
Stage 5 — Email and phishing analysis.
Stage 6 — Windows forensic artifacts.

For every stage:

1. Review the existing implementation.
2. Define scope and acceptance criteria.
3. Identify security and architectural risks.
4. Implement incrementally.
5. Add harmless test fixtures.
6. Run regression tests.
7. Perform security review.
8. Verify browser compatibility.
9. Measure performance.
10. Update documentation.
11. Record remaining limitations.

Do not proceed to the next stage until the current stage passes its
defined quality gates.

If a feature cannot be implemented reliably in the browser,
document the limitation and propose a safe alternative.

Do not fake functionality.

Do not create UI panels that imply analysis capabilities which
do not actually exist.

If the complete roadmap cannot be finished in a single working
session, leave the repository in a stable and tested state.

Record exactly where development stopped and what remains.

# 27. Final delivery

At the end of each implementation session, provide:

- Completed development stage.
- Implemented features.
- Modified components.
- Architecture decisions.
- Test results.
- Before-and-after analysis comparisons.
- Security review findings.
- Performance measurements.
- Remaining limitations.
- Next implementation milestone.

Do not commit, push, merge, publish or deploy without my explicit
instruction.

Keep the production website unchanged until deployment is authorised.

Be critical of existing architectural decisions.

Challenge assumptions.

Prioritise security, correctness and evidence quality over feature count.

The final goal is a trustworthy local static analysis and DFIR platform,
not another website that simply extracts strings and displays charts.
