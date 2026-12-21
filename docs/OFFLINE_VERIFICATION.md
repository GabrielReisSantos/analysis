# Offline acceptance runbook

## Verify a download

Read [release verification and signing](RELEASE_SIGNING.md) through a trusted channel. Confirm the trusted primary key and detached signature for a signed release, then match the outer ZIP checksum **before extraction**. Development builds are unsigned. The nested manifest checks internal consistency only. Follow [launch instructions](../README-OFFLINE.md) after those checks.

## Reproduce the local test

From a reviewed checkout with prerequisites in [TESTING.md](../TESTING.md), run

```sh
npm run package:offline
npm run verify:offline
npm run test:offline
```

The latter two commands use the existing ZIP without rebuilding. [Release tooling](../scripts/release.py) validates archive and SBOM hashes, approved member names, regular file types and allocation limits. It extracts into a new temporary directory and compares all files to the inner manifest using the source checker. Then the packaged launcher independently runs its own verification. Five negative cases cover changed bytes, missing and additional files, a linked asset and a linked directory. The harness restores the verified inputs before startup.

The launcher listens on a dynamically assigned 127.0.0.1 port. It checks the bound address itself. [HTTP probes](../scripts/launcher_checks.py) cover 38 cases including successful GET and HEAD with byte and MIME checks, security headers even on errors, unlisted routes, unexpected Host, foreign Origin, requests with bodies and unsupported methods. Browser tests run against that process. The harness stops it with SIGINT, requires a clean exit and empty stderr, and removes the temporary package and browser output. Synthetic timing summaries are retained outside the archive.

[The browser fixture](../tests/browser.ts) restricts routed requests to the printed origin and exact packaged assets. It rejects request bodies, URL credentials, query strings and unexpected types. Each fresh Playwright context also observes requests, blocks service workers and denies sockets. WebKit's local File blob reads have a narrow exception. The separate timing sweep restricts requests to the loopback origin. No OS-wide firewall or networking settings are changed.

[The continuous investigation](../tests/offline/acceptance.spec.ts) selects a synthetic PE, bookmarks strings, compares a synthetic ELF, saves a difference, decodes text, downloads and reimports a case, selects evidence, reviews and exports JSON, inspects policy and clears the session. The original workflows and privacy checks also cover dropping files, byte inspection, all hashes, entropy, section and symbol parsing, findings, indicators, note editing, reset, print and inert exports.

## Scope of evidence

Browser interception covers requests visible to Playwright. It cannot certify OS isolation, monitor every browser process or prove an air gap. Repeat on trusted disconnected hardware or a VM with external adapters removed and loopback enabled. Verify package transfer, interpreter provenance, clean profiles, physical OS launchers, browser policies, network monitoring and export handling. Do not disable platform protections. See [the recorded local results](SECURITY_HARDENING_V041.md).
