# Offline security

This unsigned development package performs read-only, browser-local inspection. Verify the ZIP from an independently trusted source before running any included code. Then follow VERIFY.md and README-OFFLINE.md. Internal SHA256SUMS covers each file other than itself. An attacker can replace the checker, manifest and launcher together. Stop on failure.

The Python launcher validates the inventory, copies five approved application assets into memory and serves GET and HEAD on 127.0.0.1 only. It accepts the printed Host, rejects cross-site fetch metadata and foreign Origin headers, and exposes no file upload, listing or analysis API. Responses use no-store, a restrictive content policy, no-referrer, nosniff, device restrictions, same-origin opener and resource policies, and frame denial. Other local processes can read public application assets. Do not use a shared or compromised host.

Each file is limited to 32 MiB. Treat all bytes, text, findings and imported cases as untrusted. Do not execute or open extracted material. No signature, safety verdict, telemetry, update or threat service is provided. If you suspect compromise, stop the server, isolate affected outputs and report privately through the project's repository security reporting facility if available. Use synthetic reproductions only. This build has no independent security certification.
