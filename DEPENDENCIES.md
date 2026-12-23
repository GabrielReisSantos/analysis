# Dependency policy and review

Direct production packages are React, React DOM and iced-x86. The disassembly worker uses a pinned local decoder. No remote runtime, AI SDK or model is required. The optional [mentor](docs/RE_MENTOR.md) uses original data and code with no additional packages. The npm lockfile pins the full graph with integrity hashes. The project configuration disables lifecycle scripts and saves exact versions.

On 2026-12-21 the implementation review checked the official npm registry for repository identity, recent package updates, licensing, installation hooks and peer requirements. Direct versions are in package.json. The following list groups packages by publisher or upstream.

| Packages | Upstream | License | Purpose |
| --- | --- | --- | --- |
| iced-x86 | icedland/iced | MIT | Approved x86 and x64 decoder, bundled in a separate worker |
| react, react-dom | react/react | MIT | Required declarative UI and DOM integration |
| vite, @vitejs/plugin-react | vitejs/vite, vitejs/vite-plugin-react | MIT | TypeScript/JSX development server, fast refresh, production and worker bundling |
| typescript | microsoft/TypeScript | Apache-2.0 | Strict static checks. 6.0.3 fits the lint parser’s below-6.1 peer range |
| @types/node, @types/react, @types/react-dom | DefinitelyTyped/DefinitelyTyped | MIT | Development-only platform and UI declarations |
| eslint, @eslint/js, typescript-eslint | eslint/eslint, typescript-eslint/typescript-eslint | MIT | JavaScript and TypeScript lint rules |
| prettier | prettier/prettier | MIT | Repeatable formatting for TypeScript, HTML and CSS |
| vitest | vitest-dev/vitest | MIT | Deterministic unit tests and fake worker timers |
| @playwright/test | microsoft/playwright | Apache-2.0 | Browser integration, privacy and measurements. 1.64.1 matches local Chromium revision 1248 |

The lock review identified an installation hook for optional macOS fsevents 2.3.3 only. It remains disabled. No direct package required an install hook. Playwright browser installation is a separate explicit development operation. The 0.3 review retained the same package graph. Chromium, Firefox and WebKit run the production bundle. The Linux WebKit launcher and host libraries used for the local test are development environment files only. No library or executable is shipped in dist. See [test setup](TESTING.md).

Before updates, review package ownership, upstream releases and advisories, license and scripts, optional binaries, lockfile changes and the native alternative. Run a clean installation, npm audit and the entire verification suite. An audit without known advisories cannot establish supply-chain integrity.

Workflow pins were resolved from official actions repositories and their action manifests checked for inputs and runtime. checkout v7.0.1 and setup-node v7.2.0 use Node 24. upload-pages-artifact v5.0.1 pins its nested artifact action. deploy-pages v5.0.1 is restricted to the deployment job. No independent audit of bundled action code was performed.

The 0.4 review kept the same direct dependencies and resolved package graph. Native Web Crypto, TextEncoder, TextDecoder, URL component functions, atob/btoa, Blob downloads, JSON, browser print CSS and Playwright cover this milestone. No external diff, schema, document-generation, PDF, telemetry or AI library was introduced. The optional temporary WebKit host files remain outside the application bundle.

## Locked inventory

See the [versioned dependency table](docs/SUPPLY_CHAIN_REVIEW.md). Generate the development and runtime CycloneDX graph with `npm run generate:sbom`. The launcher uses only Python standard-library components.

## Local URL data

The complete [Public Suffix List](https://publicsuffix.org/list/) is bundled from the installed publicsuffix 20260129.1928-1 snapshot. The source in `src/data/public_suffix_list.dat` has SHA-256 `f3604fee29f4a2234547ca068da1e4c6a1c480418f1c418d4b4040633be501b4`. Its [MPL 2.0](src/data/MPL-2.0.txt) applies to that data. The build removes non-rule comments and groups consecutive rules with shared suffixes. A regression check compares every reconstructed rule and the private boundary in order. Original list and license are included in offline notices. No npm dependency or runtime updater was added. Review and pin replacement snapshots manually.

## Reconstruction research

The [pseudocode review](docs/RE_PSEUDOCODE.md) evaluated Ghidra, angr and RetDec. The bounded exercise reuses the approved decoder and adds no dependencies.

## Local disassembler

See the [decoder dependency review](docs/RE_DECODER.md) for iced-x86, Capstone, the approval gate and browser security requirements.

## Local PDF classification data

The original PDF parser adds no runtime package. Bounded native DecompressionStream and local byte transforms handle the supported filters. IANA special-purpose IPv4/IPv6 metadata is pinned in src/data/special-ip-ranges.json with official source URLs and the review date 2026-12-23. Longest-prefix labels are local context, not a reachability determination; no runtime updater or lookup is used. Domain special-use labels are conservative local classifications. Review source data updates separately.
