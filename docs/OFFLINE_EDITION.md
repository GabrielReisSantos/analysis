# Offline Edition

[Operator instructions](../README-OFFLINE.md) cover Windows, macOS and Linux. The supported runtime is a trusted existing Python 3.10+ and a modern browser. Use the launcher instead of file URLs. The release tooling is separate and runs on a POSIX build host with Node, npm, Git, Python and Playwright.

## Build and inspect

1. From reviewed sources use `npm ci --ignore-scripts`. Check type, lint, dependency and production tests as described in [testing](../TESTING.md).
2. Run `npm run package:offline`. Vite builds the same React entry point and workers with Offline edition metadata. The packager reads the exact file list and rejects extra assets. Only index.html, mark.svg and three hashed assets enter app/. The deployment CNAME and build intermediate stay outside.
3. Find the versioned ZIP, npm CycloneDX SBOM and external SHA256SUMS in release/. BUILD-INFO.json contains versions, base commit and tree flag, application input digest, build configuration, lock hash and unsigned status. The ZIP also contains a launcher, three start scripts, operator notes, security and privacy summaries, verification instructions, MIT license, dependency notices and internal SHA256SUMS.
4. Use `npm run verify:offline` and `npm run test:offline` on these bytes. Review [verification](OFFLINE_VERIFICATION.md) and [signing](RELEASE_SIGNING.md). Local artifacts are ignored by Git. There is no download link, automatic update or public release.

## Constraints

The launcher's small Python template is completed with the reviewed header values during packaging. The raw source template intentionally cannot serve a development directory. Inventory checks reject links, extra entries and missing assets before binding. Verified bytes are held in a fixed route table. Each connection is read-only with a timeout. No request path is joined to a directory. Only the numeric IPv4 loopback address and assigned port are accepted. No browser is opened automatically. Cross-site fetch metadata and mismatched Origin are rejected. Clients without these headers can still fetch public assets with the correct Host. The launcher is not a secret store or a defense against local denial of service.

Offline availability means no internet dependence at runtime. It does not verify physical isolation. Use a reviewed, disconnected host for sensitive work.
