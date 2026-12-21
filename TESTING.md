# Verification

From a clean checkout use the [README commands](README.md). Install the matching Playwright Chromium binary first. On Linux CI use `npx --no-install playwright install --with-deps chromium`. The browser commands start a strict loopback preview of dist on port 4173. Run browser suites sequentially. The separate optional visual check uses `npm run preview -- --host 127.0.0.1 --port 4174 --strictPort` and `node tests/inspect.mjs` in another terminal. It saves synthetic screenshots and diagnostics under /tmp on Linux.

## Local results on 2026-12-21

Linux, Node 24.14.0, npm 11.9.0, Playwright Chromium 156.0.8078.4. Clean `npm ci --ignore-scripts --no-fund` succeeded and reported zero known vulnerabilities. `npm run verify` passed ESLint, 34 Vitest tests, strict compilation, Vite production bundling, 14 Chromium workflow tests and 2 privacy tests. Standalone typecheck and lint also passed. The separate performance suite passed one sequential test.

- Unit tests cover empty, single-byte, malformed and oversized inputs, exact abc and empty digest vectors, entropy fixtures, signatures, invalid encoding boundaries, UTF offsets, caps, grouped candidates, byte search, stale messages, worker failures and timeouts. Structural fixtures cover PE32/PE32+, ELF32/ELF64, byte order, unsafe offsets, section ranges and PE truncations.
- Browser tests cover picker and drop, synthetic sample, file changes, hashes, case filtering, re-scan, export serialization, notebook, keyboard range navigation, chart interaction, field links, reset and hash reload. Layout checks use widths 320, 390, 768, 1024, 1366, 1440 and 1920. Inspected rendered desktop and phone screenshots. Fixed overflow in the leading signature, improved the narrow table order and reduced the short-screen hex grid height.
- Privacy tests constrain requests to same-origin application GETs, check production CSP, inert markup, reset during work, empty storage, no credential input and state loss on reload. Provider requests, redaction, approval and model removal have no implementation to exercise in this build. Add mock-provider tests before enabling any adapter.
- The first performance test sampled the table before the route rendered. It now waits for a visible row. Initial mobile width tests caught an overflow while navigating from File Information. Each route assertion now waits for the correct heading. All earlier observed failures were addressed.

## Synthetic measurements

Each byte is its index modulo 256. Times come from the app’s monotonic clock at dispatch and result receipt, including worker startup, file read and result transfer. Heap and backing storage are CDP Runtime.getHeapUsage samples for the page after forced collection following completion. Values are bytes. These measurements exclude peak worker usage, native File storage and total browser memory.

| Input | Analysis | JS heap used | Backing storage |
| --- | ---: | ---: | ---: |
| 1 KiB | 24 ms | 3,231,684 | 272,548 |
| 100 KiB | 39 ms | 3,552,072 | 375,356 |
| 1 MiB | 167 ms | 4,445,192 | 1,328,933 |
| 10 MiB | 204 ms | 5,683,628 | 10,839,939 |
| 32 MiB | 457 ms | 5,732,064 | 34,088,893 |

One local sweep is a baseline only. Large repetitive files hit extraction limits early. Other inputs and devices can be slower. The test cancels one 32 MiB operation, replaces another in flight, checks worker shutdown, limits visible results to 50 rows, and verifies retained page backing storage stays below the current input size plus 8 MiB for this fixture.

The managed sandbox blocked npm DNS, loopback binding and Chromium startup. Approved development commands ran outside it. Hosted workflows, actual mobile hardware, Firefox, WebKit, assistive technology and other operating systems remain unverified. Do not retain traces or screenshots of private investigations.
