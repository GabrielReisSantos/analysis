# Security baseline for 0.4.0

Inspected on 2026-12-21. The manifest, lock root and built UI identified 0.4.0. The develop branch pointed at 9ea6c621f860d2cf6207a8d999a2329df082d0d2 (0.3.0). The unstaged working tree contained 31 modified files and 29 untracked files including the 0.4.0 modules, tests, documentation and ten synthetic screenshots. None were staged. A checkout of the commit alone cannot reproduce this baseline.

The case, comparison, decoder, notebook, timeline, reports, privacy and typed future event contracts were present. Inspected the [prior review](V030_REVIEW.md), [measurements](PERFORMANCE_V040.md), implementation and tests. The documented 0.4.0 local acceptance criteria were met within the [stated limits](../KNOWN_LIMITATIONS.md). No independent audit or hosted acceptance was performed.

## Baseline controls and gaps

- Vite compiled the React application and same-origin module worker. Two independent controller generations cancel stale jobs and enforce 60-second timeouts. File handles are structured cloned. Results transfer byte and entropy buffers. Secondary reads and baseline rereads check SHA-256. All analysis is browser local.
- The HTML meta policy preceded bundled resources. The exact policy was `default-src 'none'; script-src 'self'; style-src 'self'; worker-src 'self'; connect-src 'none'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'`. No response policy was configured for workers. Development uses Vite HMR.
- Only static document, logo, JS, CSS and worker GETs are required. No runtime network client, automatic persistence, provider, service worker or analytics. Quick inspection or explicit cases retain memory until replaced or cleared. User-triggered downloads, clipboard and printing escape the session. Privacy counters described configuration, with no independent live traffic monitor.
- Reports always projected analyst identity, and names and indicators could recur in multiple sections. Review relied on visual inspection and credential heuristics. Case export preserved complete analyst text. The next revision needs explicit review and exclusion controls.
- CI, dependency checks and main-only manually dispatched Pages deployment had pinned actions and separate deploy permissions. No offline package, package checksums, signed-release gate, packaged launcher or repeat-build evidence existed.

## Toolchain

React 19.3.1 and React DOM 19.3.1 were the only direct runtime dependencies, plus transitive Scheduler 0.28.0. Direct development dependencies were @eslint/js 10.0.1, @playwright/test 1.64.1, @types/node 24.19.5, @types/react 19.3.4, @types/react-dom 19.3.0, @vitejs/plugin-react 6.3.1, eslint 10.17.0, prettier 3.10.3, typescript 6.0.3, typescript-eslint 8.76.0, vite 8.4.5 and vitest 5.1.2. The lock contained 167 dependency entries. Scripts were disabled.

## Recheck

On Ubuntu with Node 24.14.0, npm 11.9.0 and the documented WebKit launcher, ran `npm run typecheck`, `npm run verify` (lint, unit, build, e2e and privacy) and `npm run test:performance` in sequence before implementation. The results are recorded in [the performance comparison](PERFORMANCE_V041.md).

All checks passed. There were 104 unit checks, 26 workflows and 19 privacy cases per engine (Chromium, Firefox and WebKit), and three Chromium performance checks, totalling 242.
