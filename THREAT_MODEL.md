# Threat model · 0.4.1

Protect original binaries, byte positions, extracted text, indicators, file hashes, names, personal and customer information, imported cases, evidence, analyst notes, conclusions, reports, volatile state, distributed software and deployment credentials. The browser, host OS, local interpreter, approved build chain and delivered code are trusted computing components. Treat every input and imported observation as untrusted. A hash can check content continuity without establishing intent or origin.

```mermaid
flowchart LR
  D[Locked dependencies] --> B[Reviewed build]
  S[Source revision] --> B
  B --> W[Web assets on host]
  B --> Z[Unsigned ZIP and external checksums]
  Z --> V[Independent verification]
  V --> L[Python loopback server]
  W -->|static assets only| P
  L -->|allowlisted assets only| P
  subgraph Browser
    P[Application] -->|File handles and job ID| T[Dedicated workers]
    T -->|typed results and transferred buffers| P
    P --> M[Volatile case and preview]
    M --> P
  end
  F[Selected files and cases] -->|explicit local read| P
  P -->|explicit copy, print or download| O[External copies]
```

Controls labeled **operator** require enforcement outside BAS. The rest are application, launcher or repository controls. Verification includes both automated tests and reviews that remain manual.

| Threat and protected asset | Trust boundary | Impact | Control | Verification | Remaining limitation |
| --- | --- | --- | --- | --- | --- |
| Changed site assets, visitor files | Visitor to website, browser to hosting provider | Replacement code reads selections | Self-hosted assets, meta policy, **operator** HTTPS and origin review | Compare served assets with reviewed build and inspect headers | Host can replace code and policy together. Live origin unverified |
| Deployment credential theft, distribution integrity | Repository to hosting provider | Unauthorized publication | Read-only CI, scoped manual main/SHA deploy, **operator** protected environments and hardware MFA | Audit workflow pins, settings, access and deployment history | Admin bypass and compromised runners |
| Compromised packages, build integrity | Dependencies to source build | Malicious bundle or CI execution | Pins, integrity lock, disabled install scripts, npm audit, SBOM | Inspect graph, licenses and diffs, repeat builds | A correctly pinned package may itself be malicious |
| Unreviewed sources, release integrity | Repository to builder | Wrong revision or altered output | Recorded source digest, revision and dirty status, **operator** mandatory reviews | Check HEAD and clean status, compare independent outputs | Local modified snapshot is unsigned |
| Substituted ZIP, user files | Build to distribution to launcher | Local code execution or data loss | External checksums, strict extracted inventory, **operator** trusted source and signature | Compare archive hash first, run tamper tests, confirm fingerprint | Co-distributed hashes and checker can be replaced |
| Unexpected request, local files | Launcher to browser or other process | File disclosure or unauthorized reads | Numeric loopback, ephemeral port, Host and origin checks, exact GET/HEAD map, no filesystem mapping | HTTP tests, inspect socket binding, negative paths, link tests | Local clients can fetch public assets and exhaust connections |
| Crafted binary, hashes and extracted data | Filesystem to browser to workers | Incorrect results, UI injection or execution | Bounds, BigInt, ambiguous mapping rejection, inert text and strict CSP | Malformed PE/ELF, offsets, Unicode, digest and markup tests | Browser bugs, misleading names and partial parsing |
| Oversized content, availability | Browser to workers and case parser | CPU or memory pressure | 32 MiB per file, 64 MiB retained input, timeouts, table caps, transfer lists and bounded JSON | Performance matrix, cancellation and limit cases | Temporary worker, JSON and native memory are additional |
| Stale messages or equal names, case evidence | Workers to session, session to next case | Cross-case contamination | Cancel and invalidate generations, digest and size checks, reset subtree | Replacement, delayed read, history and clear regressions | Same bytes can have different metadata |
| Forged imported evidence, analyst judgement | Filesystem to case state | False attribution or lost work | Strict keys, size, depth, entry and range validation, detached references, confirmation | Invalid imports, reattach and mismatch tests | A valid document can make false claims |
| Untrusted history, identity claims | Imported JSON or provider response to display | False dates, mixed subjects or oversized records | Bounded JSON, domain checks, explicit event sources and unknown states | Malformed inputs, wildcards, chronology and stale response tests | Names and reported dates cannot authenticate a record or prove current TLS validity |
| Public domain disclosure | Opt-in provider request | Domain or analyst identity disclosed | Fixed endpoints, explicit list preview, single-use approval, omitted credentials and rejected redirects | Interception, denied CORS, consent reset, cancellation and response scope checks | Providers can log IP, origin and domain. DNS resolution can reach authoritative nameservers |
| Historical data and DNS | Third party to analyst | Misleading date, unrelated host or incorrect policy inference | Limit owner names, match the question, label the source and separate live from recorded evidence | Synthetic DNS, CT and history tests | No claim of ownership, current TLS validity, mail enforcement or complete coverage |
| Exfiltration, original and derived data | App to network | Private file or indicator disclosed | No provider in default builds, local resource allowlist, document and available worker CSP | Interception, socket checks and blocked fetch probes | Pages cannot set worker headers. A compromised origin can bypass policy |
| Persistent customer data | Browser to host storage | Later disclosure or recovery | Memory-only state, reset, no logging of input or automatic case saves | Reload, storage APIs, URL revocation and stale callback tests | Caches, crash recovery, swap and security products outside BAS |
| Overbroad report or formula, personal data and notes | Browser to download, viewer or printer | Disclosure, active content or formula interpretation | Frozen projection, exclusions, escaped fields, CSV guard, review, standalone policy | Inspect actual downloads, hidden records, rendered HTML and print | Unrecognized secrets, clipboard and third-party readers |
| Malicious extension or compromised OS, entire session | Browser to extension and operating system | Arbitrary observation or tampering | **Operator** reviewed clean profile, patched isolated device, controlled media | Independent endpoint, profile and traffic review | No protection from privileged compromise |
| False privacy assurance, user decisions | Application to visitor | Incorrect confidence in isolation | Separate policy, service counters, browser hints and test evidence | Review dashboard and sanitized diagnostics against observed traffic | No live system monitor or assurance of physical isolation |

Reassess before expanding formats, persistence, execution, telemetry, external services, signing or hosting. See [data lifecycle](docs/DATA_LIFECYCLE.md), [incident response](docs/INCIDENT_RESPONSE.md) and [limits](KNOWN_LIMITATIONS.md).
