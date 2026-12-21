# Dependency and release tooling review

Local review on 2026-12-21. The [approved decoder](RE_DECODER.md) adds one pinned runtime package. Versions and licensing below come from the npm lock and installed notices. Runtime refers to code shipped to the browser. Type packages and CLI executables run or contribute only during development.

| Direct package | Version | License | Purpose and exposure | Native replacement |
| --- | --- | --- | --- | --- |
| iced-x86 | 1.22.0 | MIT | Local worker decoder, runtime | No browser-native disassembler |
| react | 19.3.1 | MIT | UI and state, runtime | Possible with a full UI rewrite |
| react-dom | 19.3.1 | MIT | Browser renderer, runtime | Coupled to React |
| @eslint/js | 10.0.1 | MIT | Lint rules, development | No equivalent in browser |
| @playwright/test | 1.64.1 | Apache-2.0 | Browser testing only | Browser APIs cannot independently automate three engines |
| @types/node | 24.19.5 | MIT | CLI and test declarations | No equivalent browser types |
| @types/react | 19.3.4 | MIT | React declarations | Required with this UI |
| @types/react-dom | 19.3.0 | MIT | DOM renderer declarations | Required with this UI |
| @vitejs/plugin-react | 6.3.1 | MIT | JSX development and refresh | Could remove with toolchain changes |
| eslint | 10.17.0 | MIT | Linter, development | No equivalent compiler lint pass |
| prettier | 3.10.3 | MIT | Formatter, development | Manual formatting would lose consistency |
| typescript | 6.0.3 | Apache-2.0 | Type checking and declarations | JS alone lacks static checking |
| typescript-eslint | 8.76.0 | MIT | TypeScript lint parser and rules | Required for typed linting |
| vite | 8.4.5 | MIT | Development server and production bundler | Native modules alone do not build TSX and workers |
| vitest | 5.1.2 | MIT | Unit tests and timers | Node test runner possible with migration |

Scheduler 0.28.0 (MIT) is a transitive runtime dependency of React DOM. All four MIT notices accompany the ZIP. No external analysis service or runtime installer was added. No unused direct package was identified.

## Inventory and advisories

The lock contains 168 dependency entries. Registry URLs, SHA-512 integrity fields and license fields were checked across the graph. Optional fsevents 2.3.3 for macOS is the only lock entry flagged for installation scripts. The project configuration and CI disable lifecycle scripts. Playwright engine installation remains explicit. Check changes to platform-specific binaries and upstream maintainers before future upgrades.

`npm audit --json` reported **0** known advisories across 167 dependencies. No affected component or remediation was reported. No automatic fixes were applied. This checks registry coverage at one time. It does not exclude undisclosed problems, malicious updates or risks in Python, browsers, actions or the OS. Re-audit on the reviewed release revision and investigate affected runtime and build-only paths separately.

`npm run generate:sbom` uses npm 11.9.0's built-in CycloneDX 1.5 generator in lock-only mode. The full graph, including development and optional packages, is in `release/Binary-Analysis-Studio-v0.4.1.cdx.json`. The script normalizes the project name, orders records and removes optional run-specific timestamp and serial number. This describes the npm graph, not installed browser binaries, platform components or byte-level reachability. Python standard-library zipfile and hashlib produce the distribution. GnuPG is reserved for a future manual signing ceremony.

## Workflow boundary

All five workflows use read-only repository access by default, pin actions to full commit IDs and disable checkout credential persistence. Reviewed action references are checkout v7.0.1, setup-node v7.2.0, upload-pages-artifact v5.0.1, deploy-pages v5.0.1 and upload-artifact v7.0.1. The [Pages wrapper](https://github.com/actions/upload-pages-artifact/blob/184611a949513b20f61dfa428290541c8711cfdf/action.yml) pins the same [artifact action](https://github.com/actions/upload-artifact/blob/043fb46d1a93c77aae656e7c1c64a875d1fc6a0a/action.yml) used by the manual candidate workflow. Local review checked workflow structure and metadata, not every line of third-party bundled code. Hosted runs, pinned-action availability and repository settings need separate verification. See [deployment](../DEPLOYMENT.md).
