# BAS 0.2.0 implementation review

Baseline 0b78f7b on develop, clean at inspection. All 34 existing unit tests passed before edits. The review compared the actual code, lockfile, workflows and regression coverage with the handoff documents. This is a maintainer review, not an independent audit.

| Observation | Correction or decision for 0.3 |
| --- | --- |
| The controller invalidates obsolete jobs correctly. Secondary jobs read a new File buffer and only checked length. An unchanged length does not prove unchanged content. | Verify the new buffer against the original SHA-256 before secondary work. Keep cancellation, timeout and generation checks. |
| Header parsing conflated display strings and warnings. Timestamp sentinels looked like real dates. PE imports, exports and linked ELF symbol tables were absent. | Separate bounded table traversal from rendering, keep raw ranges, report structured diagnostics and preserve 64-bit values. |
| Byte offsets were generally correct, but IOC suffix recovery used indexOf, clipped tokens could be promoted as complete candidates, and missing UTF-8 bytes relied on implicit bitwise coercion. | Track token starts directly, skip partial final tokens, check remaining length explicitly and compare source slices against independent encodings. |
| A full decoded copy of a 32 MiB text input could be allocated solely to guess its type. | Use streaming validation above the JSON budget. Keep the 1 MiB parse limit. |
| A single chart column can represent many blocks. The plotted peak and hovered source could disagree. | Associate the displayed peak with its original block for pointer navigation. The slider still selects individual blocks. |
| The case notebook exports only bookmarks. There was no findings model or scoped findings report. | Derive versioned rules from current analysis, filter and annotate exact ranges, explicitly project report fields. Keep full investigation reports and comparison for 0.4. |
| Two privacy tests and a single repeating-byte performance sweep did not exercise the documented boundaries. | Add per-operation request and persistence checks, independent fixtures, repeated multi-profile measurements and browser-engine checks. |
| The full header tables were rendered together. Long values, long filenames and mobile navigation needed verification. | Use searchable paged inspector views, shared evidence links and explicit empty and limited states. |
| Privacy counters describe application capability, not all browser activity. A document meta policy cannot govern the worker response. | Keep connections denied and the dedicated worker free of network APIs. Verify actual requests against built assets. Document monitoring limits. |
| No redundant direct production dependency was found. React and React DOM serve the requested UI. The test tools and formatter remain development-only. | No added package or AI client. Keep lifecycle hooks disabled and direct versions locked. |
| Workflows use pinned actions, read-only builds, no saved Git credentials, no pull-request secrets and a separate manually dispatched main/SHA-gated Pages job. | Preserve those controls and expand the verification gate. Environment protections and actual hosted execution cannot be established from local YAML. |

The binary comparison foundation is suitable for immutable byte spans, independent per-file hashes and byte-oriented inspection. There is still a single active case. Two-file scheduling, combined allocation bounds, alignment semantics and diff output require their own design and tests.

## Follow-up verification

The first combined browser run found duplicate offset controls in the inspector. Each field now has one primary Hex link. A second review found that the new range filter hid notes while the export still included them. The notebook now serializes only matching bookmarks, with a regression test that reads the downloaded JSON. The inspector also links ELF section names to the string table and suppresses entry-point jumps for incomplete program tables or invalid file-to-memory sizes.

WebKit required Linux host libraries. With the temporary test launcher in place all three engines exercised the compiled product. The native select policy diagnostic and local file events are documented in [privacy](../PRIVACY.md). See [verification](../TESTING.md) and [measurements](PERFORMANCE_V030.md) for the scope of the evidence. Residual concerns include ambiguous encodings, incomplete tables, clipped results, browser-controlled memory and hosting controls.
