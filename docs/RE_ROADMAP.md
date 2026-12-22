# Reverse Engineering roadmap

Work in sequence. Each row needs its own reference fixtures, malformed input, resource and cancellation checks, browser workflows, offline and privacy coverage, responsive layout review and passing full regression suite before its version changes. Use original harmless examples. No file execution, uploads, remote runtime or telemetry. New runtime dependencies require review and explicit approval.

| Target | Acceptance | Status |
| --- | --- | --- |
| 0.5.0 | Validated PE32/PE32+ and supported ELF32/64 executable ranges, Intel x86/x64 decoding, addresses, bytes, search, paged navigation, notes, Hex Explorer and cancellable worker. Independent reference comparison. | Verified locally. [Decoder review](RE_DECODER.md) |
| 0.5.1 | Instruction inspector with documented operands, semantics, register, memory and flag effects, references and two display modes. No inferred runtime values. | Verified locally |
| 0.6.0 | Searchable, sortable functions, entry, imports, exports, strings, counts, bounds, names, notes and provenance. Distinguish symbols, estimates and analyst input. | Verified locally |
| 0.6.1 | Bidirectional evidence links, exact ranges, caller and callee navigation, unresolved edges, history and bookmarks. | Verified locally |
| 0.7.0 | Bounded interactive basic blocks, reachable static paths, branch types, returns, unknown edges, pan, zoom, fit, selection, assembly sync and export. | Verified locally |
| 0.7.1 | Bounded call graph with imports, external and unknown edges, focus, depth, expansion, search, filters, evidence, navigation and export. | Verified locally |
| 0.8.0 | Research licensed local reconstruction options. Validate a synchronized interpretation of authored exercises only. Show unsupported constructs and avoid speculative source. | Verified locally |
| 0.9.0 | [Review WebLLM alternatives and model licenses](RE_MENTOR.md). Optional local mentor, WebGPU check, consent, integrity, cancellable transfers, removal and offline lessons. Separate facts, inference and generated text. No tools or cloud fallback. | Verified locally |
| 1.0.0 | [Verify correctness against independent references](STATIC_CANDIDATE.md), memory, accessibility, reports, privacy, offline operation, packaging and integrity. Review limitations and produce candidate artifacts and manifests. Publication is a separate decision. | Verified locally |
| 1.5.0 | [Separate worker-based teaching CPU](TEACHING_CPU.md) with authored exercises only, virtual registers, flags, stack and memory, bounded stepping, pause, breakpoints, history and reset. No host capabilities or uploaded programs. Review any emulator first. | Verified locally |
| 1.5.1 | [Sample Library](SAMPLE_LIBRARY.md), independently checked source and byte mappings, guided questions, compatible recovery actions, section search and responsive assembly navigation. | Verified locally |

Keep the workspace compatible with the command palette and both display modes. Add working views as their engines pass review. Preserve keyboard access, resizable and collapsible panels, context actions, address history and exact evidence selection across modules.
