# Threat model

Protect local case confidentiality, byte accuracy, analyst control, UI responsiveness and the integrity of the delivered application. Inputs include adversarial file contents, metadata, hash fragments and analyst text. The application trusts the browser, OS, compiled origin and reviewed development chain. A compromised trusted component can invalidate these controls.

| Threat | Control | Residual risk |
| --- | --- | --- |
| Markup, links or instructions in evidence | Text-only React nodes, no URL activation, no model tools, restrictive CSP | Social engineering, Unicode deception and manual copying |
| Malformed offsets and forged lengths | Safe reader, BigInt for wide fields, actual-file range checks, fixed count limits | Bugs or unsupported variants can mislead |
| CPU and memory exhaustion | Size and result caps, single worker, timeout, transferable buffers, bounded string prefixes and paginated grids | Temporary allocations and browser-dependent garbage collection |
| Stale results after switching | Termination, generation check and reset of case-specific state | References retained internally by browser until reclaimed |
| Changed input with unchanged length | Verify fresh SHA-256 before secondary work and retain previous results on failure | Browser file access can expire |
| Forged tables and aliases | Reject ambiguous PE mappings, validate linked string tables, cap cumulative section reads and symbol visits | Partial inspection, false positives and unsupported layouts |
| Disclosure from a filtered view | Explicit projections for findings and matching notebook entries, downloaded-content regressions | Selected evidence and exported context can itself be private |
| Misleading attribution | Candidate labels, source ranges, evidence notes separate from bytes, no malware score | False positives, false negatives, renamed and polyglot files |
| Exfiltration | No analysis endpoints or model integrations, no automatic persistence, request regression checks | Host compromise, malicious extensions or user-directed export |
| Dependency or deployment compromise | Pinned direct versions, integrity lock, disabled install scripts, minimal workflow rights and manual main-only deployment | Trusted dependencies can still be compromised |
| Clickjacking or worker-origin compromise | Dedicated origin and minimal interactive privileges | Meta CSP cannot enforce frame-ancestors or worker response headers |

Reassess before adding storage, archive expansion, new provider destinations, credential inputs, report rendering, new dependencies or hosting changes.
