# BAS 0.4.0 performance measurements

Measured on 2026-12-21 with synthetic data on Ubuntu 26.04.1 LTS x86-64, Intel Core i7-10700K at 3.80 GHz, 16 logical processors, Node 24.14.0, npm 11.9.0, Playwright 1.64.1 and headless Chromium 156.0.8078.4. Run `npm run build` then `npm run test:performance`. One Playwright worker uses the loopback production preview. Save workflows.json, timings.json and measurements.md from test-results before another browser run.

## Two-file workflow

The [investigation test](../tests/performance/investigation.spec.ts) repeats the workflow on three fresh page loads. Each file is 32 MiB of repeated sets of 4,000 synthetic example.test URLs with different path suffixes. The files exercise the 10,000 string and 3,000 indicator retention limits. Each trial analyzes A, cancels B, starts a replacement and switches immediately to a fourth fixture. Assertions require the last result to win. B includes full analysis, rereading and hashing A, offset comparison and rendering the aligned view.

Times are wall-clock milliseconds except the two memory rows. They include Playwright interaction, scheduling and waiting for visible results. Fixture construction precedes dispatch. Cancellation measures the response to the cancel button. Category timings end when the first 50 comparison rows appear. The notebook measurement covers ten separate clicks. Export waits for the download path. Report timing covers a JSON preview with all sections enabled and no checked bookmarks. Import includes file selection, confirmation and the untrusted case notice. The test verifies two restored references.

| Operation | Median | Worst |
| --- | ---: | ---: |
| A analysis | 821.2 | 822.6 |
| Cancel B | 68.4 | 69.0 |
| B analysis and comparison | 852.3 | 853.3 |
| Page backing MiB | 64.8 | 64.8 |
| Page heap MiB | 9.5 | 9.5 |
| Strings comparison view | 22.4 | 24.7 |
| Indicators comparison view | 19.6 | 20.5 |
| Ten bookmarks | 510.6 | 528.4 |
| Case export | 33.3 | 33.8 |
| Report generation | 105.7 | 109.9 |
| Case import | 33.6 | 37.1 |

The input budget is 64 MiB combined. CDP measures page backing storage and JS heap after forced garbage collection. All trials stayed below the 72 MiB page backing threshold. Worker peaks, temporary rereads, browser-native File objects, graphics and other process allocations are outside this metric. Cancellation does not establish immediate reclamation. The offset scan counts all changed bytes and runs in linear time and retains at most 4,096 ranges. Shifted content can generate many differences.

## Single-file regression matrix

Chromium 156.0.8078.4 · cancellation 10.1 / 14.6 ms (median / worst from click to the next animation frame). This uses a different clock and endpoint from the B cancellation test. At 32 MiB the repeating pattern took 474.6 ms and the padded ELF fixture took 951.3 ms median worker time. The [0.3.0 measurements](PERFORMANCE_V030.md) recorded 461.3 and 981.7 ms respectively. Three samples on one host do not establish a general performance trend.

The [matrix](../tests/performance/matrix.spec.ts) runs eight profiles at five sizes three times each. The [size sweep](../tests/performance/sizes.spec.ts) also checks rapid switching, cancellation and row limits. Each pair below gives the median and maximum. Analysis runs from worker construction to the final message and includes startup to the first message. First view measures drop to the animation frame after the updated overview appears. Lag is the largest overrun of a 16 ms interval. Memory is sampled as above. Counts describe retained records. Earlier caps can shorten scanning. See the [previous methodology](PERFORMANCE_V030.md) for the fixture definitions. Only Chromium was benchmarked.

| Profile | Bytes | Analysis ms | First view ms | Startup ms | UI lag ms | JS heap MiB | Backing MiB | Strings / IOC / findings |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Repeating | 1024 | 12.9 / 14.3 | 24.3 / 35.8 | 7.9 / 9 | 2.9 / 19.9 | 3 / 3 | 0.3 / 0.3 | 4 / 0 / 2 |
| Repeating | 102400 | 49 / 53.6 | 59.1 / 63.3 | 7.3 / 7.3 | 0.2 / 1.3 | 3.1 / 3.2 | 0.4 / 0.4 | 400 / 0 / 2 |
| Repeating | 1048576 | 224.7 / 233.8 | 232.4 / 241.6 | 6.8 / 6.9 | 2.6 / 2.7 | 4 / 4.1 | 1.3 / 1.3 | 4096 / 0 / 2 |
| Repeating | 10485760 | 209.5 / 209.5 | 212.7 / 215.1 | 6.8 / 7.3 | 3.1 / 3.3 | 5.2 / 5.2 | 10.4 / 10.4 | 10000 / 0 / 3 |
| Repeating | 33554432 | 474.6 / 476.1 | 477.7 / 483.5 | 6.4 / 6.8 | 1.3 / 8.4 | 5.2 / 5.2 | 32.6 / 32.6 | 10000 / 0 / 3 |
| Random | 1024 | 9.6 / 9.8 | 13.2 / 24.2 | 6.3 / 6.4 | 0 / 0.2 | 3.3 / 3.3 | 0.3 / 0.3 | 13 / 0 / 2 |
| Random | 102400 | 59 / 59.2 | 70.3 / 73.5 | 6.3 / 6.4 | 0.1 / 0.2 | 3.5 / 3.5 | 0.4 / 0.4 | 1605 / 12 / 4 |
| Random | 1048576 | 62 / 66.4 | 68.9 / 71.2 | 6.8 / 7 | 2.4 / 3.9 | 4.5 / 4.5 | 1.3 / 1.3 | 10000 / 105 / 23 |
| Random | 10485760 | 169.4 / 192.7 | 172.3 / 195.3 | 6.5 / 11.8 | 0.3 / 1.9 | 4.5 / 4.5 | 10.4 / 10.4 | 10000 / 105 / 23 |
| Random | 33554432 | 444.2 / 479 | 450.7 / 484.2 | 7.1 / 8.6 | 2.5 / 2.7 | 4.5 / 4.5 | 32.6 / 32.6 | 10000 / 105 / 23 |
| ASCII | 1024 | 9.5 / 9.5 | 14.8 / 16.3 | 6.5 / 6.5 | 0 / 0.3 | 3.4 / 3.4 | 0.3 / 0.3 | 17 / 0 / 0 |
| ASCII | 102400 | 28.5 / 31.6 | 41.5 / 41.6 | 6.5 / 7 | 0.1 / 2.4 | 3.6 / 3.6 | 0.4 / 0.4 | 1626 / 0 / 0 |
| ASCII | 1048576 | 100 / 101.9 | 104.8 / 106.6 | 6.6 / 6.9 | 5.3 / 7.1 | 5 / 5 | 1.3 / 1.3 | 10000 / 0 / 1 |
| ASCII | 10485760 | 188.6 / 194.4 | 191.2 / 197.2 | 7.1 / 7.2 | 3.9 / 6.3 | 5 / 5 | 10.4 / 10.4 | 10000 / 0 / 2 |
| ASCII | 33554432 | 411.6 / 432 | 415.1 / 435.6 | 6.3 / 7.2 | 0.3 / 1.9 | 5 / 5 | 32.6 / 32.6 | 10000 / 0 / 2 |
| Unicode | 1024 | 9.5 / 9.8 | 13.8 / 22.1 | 6 / 6.4 | 0 / 0.2 | 3.4 / 3.4 | 0.3 / 0.3 | 17 / 0 / 1 |
| Unicode | 102400 | 34.7 / 34.9 | 43.3 / 43.6 | 6.4 / 6.7 | 0.1 / 0.2 | 3.7 / 3.7 | 0.4 / 0.4 | 1652 / 0 / 1 |
| Unicode | 1048576 | 80.8 / 83 | 90.7 / 91 | 6.4 / 6.5 | 2.1 / 4.3 | 5.1 / 5.1 | 1.3 / 1.3 | 10000 / 0 / 2 |
| Unicode | 10485760 | 183.4 / 186.5 | 190.4 / 193.6 | 6.6 / 6.7 | 1.2 / 7 | 5.1 / 5.1 | 10.4 / 10.4 | 10000 / 0 / 2 |
| Unicode | 33554432 | 427 / 430.6 | 433.8 / 434.3 | 5.9 / 6.1 | 1.8 / 8.4 | 5.1 / 5.1 | 32.6 / 32.6 | 10000 / 0 / 2 |
| Short strings | 1024 | 10.2 / 11.4 | 25.4 / 26.5 | 6.2 / 7.3 | 0.2 / 0.2 | 3.4 / 3.5 | 0.3 / 0.3 | 186 / 0 / 1 |
| Short strings | 102400 | 29.6 / 32.1 | 41.4 / 44.6 | 6.1 / 6.5 | 1.2 / 1.5 | 4.6 / 4.6 | 0.4 / 0.4 | 10000 / 0 / 2 |
| Short strings | 1048576 | 40.3 / 42.1 | 55.1 / 56.3 | 6 / 7 | 0.1 / 0.2 | 4.6 / 4.6 | 1.3 / 1.3 | 10000 / 0 / 2 |
| Short strings | 10485760 | 121.5 / 121.8 | 133 / 133.4 | 6.3 / 6.7 | 0.5 / 5.4 | 4.7 / 4.7 | 10.4 / 10.4 | 10000 / 0 / 2 |
| Short strings | 33554432 | 358.3 / 380.3 | 361.9 / 390.2 | 7.1 / 9.2 | 3 / 7.6 | 4.7 / 4.7 | 32.6 / 32.6 | 10000 / 0 / 2 |
| Continuous | 1024 | 10 / 11.8 | 13.7 / 14.5 | 7.1 / 8.7 | 0 / 0 | 3.6 / 3.6 | 0.3 / 0.3 | 1 / 0 / 0 |
| Continuous | 102400 | 13.6 / 15.3 | 24.8 / 30.6 | 6.8 / 7.3 | 0.5 / 2.3 | 3.6 / 3.6 | 0.4 / 0.4 | 1 / 0 / 1 |
| Continuous | 1048576 | 35.9 / 36.3 | 40.4 / 42.3 | 6.7 / 6.8 | 0.1 / 0.2 | 3.6 / 3.6 | 1.3 / 1.3 | 1 / 0 / 1 |
| Continuous | 10485760 | 236.2 / 236.8 | 245.4 / 247.7 | 7.4 / 7.6 | 1 / 2.1 | 3.6 / 3.6 | 10.4 / 10.4 | 1 / 0 / 2 |
| Continuous | 33554432 | 588.1 / 592.3 | 598.3 / 602.8 | 6.7 / 6.7 | 0.3 / 0.9 | 3.6 / 3.6 | 32.6 / 32.6 | 1 / 0 / 2 |
| ELF | 1024 | 9.2 / 9.4 | 16.4 / 22.9 | 6.3 / 6.4 | 0.2 / 0.4 | 3.6 / 3.6 | 0.3 / 0.3 | 4 / 0 / 1 |
| ELF | 102400 | 19.9 / 20 | 25.3 / 26.2 | 6.4 / 6.7 | 0.1 / 0.1 | 3.6 / 3.6 | 0.4 / 0.4 | 4 / 0 / 1 |
| ELF | 1048576 | 68.7 / 68.9 | 76.5 / 86.4 | 7 / 7.1 | 0.2 / 1 | 3.6 / 3.6 | 1.3 / 1.3 | 4 / 0 / 1 |
| ELF | 10485760 | 325 / 330.2 | 332.2 / 337.4 | 7.1 / 7.2 | 0.2 / 1 | 3.6 / 3.6 | 10.4 / 10.4 | 4 / 0 / 1 |
| ELF | 33554432 | 951.3 / 969.6 | 958.5 / 976.3 | 5.8 / 6.4 | 0.2 / 0.2 | 3.6 / 3.6 | 32.6 / 32.6 | 4 / 0 / 1 |
| Indicators | 1024 | 10.5 / 10.9 | 22.7 / 25.8 | 6.2 / 6.6 | 0.2 / 0.2 | 3.6 / 3.6 | 0.3 / 0.3 | 32 / 32 / 33 |
| Indicators | 102400 | 34.4 / 40.7 | 47.7 / 53.5 | 6.3 / 7.7 | 8.4 / 9 | 4.8 / 4.8 | 0.4 / 0.4 | 2958 / 2958 / 512 |
| Indicators | 1048576 | 57.5 / 59.3 | 63.8 / 66.2 | 6.7 / 6.9 | 0.2 / 2.2 | 5.7 / 5.7 | 1.3 / 1.3 | 10000 / 3000 / 512 |
| Indicators | 10485760 | 142.1 / 143.3 | 156.8 / 157.4 | 7.4 / 8 | 3 / 4.1 | 5.7 / 5.7 | 10.4 / 10.4 | 10000 / 3000 / 512 |
| Indicators | 33554432 | 342.2 / 374.8 | 363.1 / 393.3 | 6.2 / 6.4 | 12.2 / 16.7 | 5.7 / 5.7 | 32.6 / 32.6 | 10000 / 3000 / 512 |
