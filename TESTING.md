# Verification

Use Node 24.14 or newer. From a clean checkout run the following in sequence. Browser suites use the compiled dist directory and a strict loopback preview on port 4173. Playwright replaces test-results on each run. Keep artifacts only from harmless synthetic fixtures.

```sh
npm ci --ignore-scripts
npx --no-install playwright install --with-deps chromium firefox webkit
npm run typecheck
npm run lint
npm run test:unit
npm run build
npm run test:e2e
npm run test:privacy
npm run verify
npm run test:performance
```

The verify command repeats lint, unit, build (including TypeScript), browser and privacy checks. Performance runs separately in Chromium using CDP. To repeat the optional shell screenshot sweep, serve dist with `npm run preview -- --host 127.0.0.1 --port 4174 --strictPort` and run `node tests/inspect.mjs` in another terminal. No sensitive files should be used in automation, logs, screenshots or traces.

## Local verification on 2026-12-21

Ubuntu 26.04.1 LTS x86-64, Node 24.14.0, npm 11.9.0, Playwright 1.64.1. TypeScript, ESLint, production build and the combined verification command passed. The 53 unit tests include the original suite and synthetic fixed-offset layouts, Node crypto reference vectors, byte-order and numeric checks, partial blocks, malformed and capped tables, string boundaries, all nine finding rules and bounded evidence links. Uniform byte frequencies measured 8 bits per byte, constant bytes measured 0 and a two-byte tail with distinct values measured 1.

| Headless engine | Workflow tests | Privacy tests | Clipboard |
| --- | ---: | ---: | --- |
| Chromium 156.0.8078.4 | 18 | 16 | Write and read-back with test context permission |
| Firefox 157.0 | 18 | 16 | Successful write response |
| WebKit WPE 27.2 | 18 | 16 | Successful write response |

The 54 workflow executions cover selection and drop, worker progress and results, three digest algorithms across the combined suites, Unicode text, hex and entropy, nonempty canvas pixels, downloads, reset, filters, notes, errors and evidence navigation. A controlled test holds one worker dispatch, simulates clipboard denial and substitutes a same-length file on rescan. The compiled worker rejects the changed source. The [privacy checks](PRIVACY.md) separately inspect requests, storage, policy and downloaded JSON. Both performance tests passed. See the [complete profile matrix](docs/PERFORMANCE_V030.md).

Responsive tests cover CSS widths 320, 390, 768, 1024, 1366, 1440 and 1920. The main investigation flows use 390 × 844 and 1440 × 900 on all three engines. Chromium screenshots were reviewed for field density, expanded evidence, navigation, mobile loading and cancellation. Controls were exercised with keyboard input, long file names and clipped strings. A color-token spot check against the elevated surface (#172536) gave contrast ratios of 13.27 for body text, 6.74 for muted text, 5.09 for secondary text and 8.18 for cyan. These checks do not cover every state, assistive technology or physical mobile devices.

## Environment details

The managed sandbox restricted browser startup and loopback binding. Local browser tests ran outside it. This Linux host lacked six WebKit runtime libraries. Ubuntu packages for libavif16, libbacktrace0, libevent-2.1-7t64, libmanette-0.2-0, libgav1-2 and libhidapi-hidraw0 were extracted under /tmp/bas-webkit without system installation. A local launcher selected those libraries and Playwright's own WPE MiniBrowser. While those temporary files remain available on this machine, use `export BAS_WEBKIT_EXECUTABLE=/tmp/bas-webkit/launch` before the browser commands. Elsewhere leave that variable unset and use the standard Playwright installation above.

See [privacy diagnostics](PRIVACY.md) for the blocked WebKit native select style and local blob requests. No application CSP exception was added. These tests establish results on the named Linux builds only. Safari, iOS, Android, other platforms, hosted CI and deployment settings remain unverified.
