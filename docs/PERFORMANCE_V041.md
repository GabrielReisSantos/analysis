# Performance · 0.4.1

Chromium 156.0.8078.4, Ubuntu 26.04.1 x86-64, Intel i7-10700K, Playwright 1.64.1. Same local host and three trials per scenario, median milliseconds unless specified. The 0.4.0 working tree was rebuilt before edits. The supplemental harness also ran against a saved copy of that original dist.

| Operation | 0.4.0 | 0.4.1 Web | 0.4.1 packaged |
| --- | ---: | ---: | ---: |
| Fresh context to visible intake | 67.3 | 91.0 | 78.4 |
| 32 MiB repeating worker startup | 6.3 | 7.5 | — |
| Same worker through result | 469.9 | 471.1 | — |
| 32 MiB URL fixture A analysis | 812.7 | 814.6 | — |
| B analysis and comparison | 844.2 | 849.9 | — |
| Cancel B through notice | 64.0 | 66.2 | — |
| Base64 decode and verify 24 KiB | 45.8 | 45.3 | 45.6 |
| Case export through download | 47.6 | 64.9 | — |
| Case import | 36.7 | 34.0 | — |
| All-section JSON preview | 112.0 | 104.7 | — |
| Clear Session through intake | 44.4 | 45.3 | 45.4 |
| Post-collection page backing MiB | 64.8 | 64.8 | — |
| Post-collection JS heap MiB | 9.5 | 9.5 | — |

The new case export includes opening the full JSON review and another click. Startup includes navigation, automation and detection of the intake, excluding browser and launcher process creation. Packaged timing includes loopback routing. The [matrix methodology](PERFORMANCE_V040.md) describes the 120 single-file trials, 64 MiB retained input, B replacement and accounting limits. Results do not measure worker peak, system memory or secure erasure. Tiny samples and automation overhead preclude a general regression or speedup claim. Run `npm run test:performance` after the web build and `npm run test:offline` against the generated package.
