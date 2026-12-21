# Behavioural evidence architecture

## Scope

Version 0.4 introduces [type contracts](../src/engines/behaviour.ts) only. BAS does not execute selected files, collect device telemetry, operate a sandbox, instantiate virtual machines or import live feeds. Future work will read analyst-selected exports locally.

## Separate evidence domains

| Domain | Source and clock | Identity |
| --- | --- | --- |
| Analyst activity | A BAS action and browser time | Session activity UUID and optional evidence ID |
| Static evidence | A file and byte position, sometimes a declared timestamp | File SHA-256, span and evidence UUID |
| Imported behaviour | A third-party record and its source time | Report SHA-256, record index and event ID |

An imported event has the discriminator `imported-behaviour`. It cannot be an analyst action or a static finding. Source timestamps preserve the original representation. A missing or ambiguous timezone yields a null normalized timestamp and a limitation. Do not silently substitute browser or import time. Treat ordering across hosts as uncertain.

The provider-neutral categories cover process creation and termination, file creation and modification, registry observations, DNS queries, network connections and security alerts. Candidate sources include Sysmon, Process Monitor, EDR, sandbox JSON, DNS and firewall logs and network metadata. Confidence describes the quality of the observation. It conveys no verdict about intent.

## Proposed import flow for 0.5

1. Show source type, supported schema and resource limits before selection. Read a single explicitly selected export in a terminable worker. Apply file, nesting, record, text, diagnostics and cumulative allocation limits before normalization.
2. Validate the envelope and each record with a versioned source adapter. Retain the report digest, original record index, parser version, timestamp and documented omissions. Reject invalid references and handle partial coverage explicitly. Never resolve hostnames, follow paths, render active content or execute commands found in records.
3. Build an isolated event collection with stable host and process references. Scope process identity to host, source and lifetime. PID reuse, missing parents, cycles, log rotation and clock drift need tests before building trees.
4. Bind the collection to the current case only after a local review. On cancellation, case replacement or clear, terminate work and invalidate late messages. Keep imports volatile and exclude event data from the current case and report schemas.
5. For future correlation, pass bounded, read-only projections into a cancellable correlator. A relationship must preserve both source IDs, basis and limitations. A shared string or domain alone cannot establish that the analyzed file caused an event. Keep analyst-approved associations distinct from algorithmic candidates.

Before enabling an adapter, exercise synthetic invalid, truncated, oversized, reordered and duplicate records, timezone ambiguity, mixed hosts, identifier reuse, privacy monitoring, case isolation, inert export and deletion. Revisit the threat model and allocate a shared resource budget before adding any UI control.
