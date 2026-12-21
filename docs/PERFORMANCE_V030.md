# BAS 0.3.0 performance measurements

Measured locally on 2026-12-21. Ubuntu 26.04.1 LTS x86-64, Intel Core i7-10700K at 3.80 GHz, 16 logical processors, Node 24.14.0, npm 11.9.0, Playwright 1.64.1 and headless Chromium 156.0.8078.4. The production bundle ran on loopback with one Playwright worker. Run `npm run build` then `npm run test:performance`. The [matrix](../tests/performance/matrix.spec.ts) writes timings.json and measurements.md under test-results. Copy them before the next browser run.

## Results and comparison

At 32 MiB the median worker duration ranged from 310.9 ms (Short strings) to 981.7 ms (ELF). Across all 120 analyses the largest worker time was 988.6 ms, the longest wait for the first overview frame was 1002.7 ms and the largest sampled UI timer overrun was 26.9 ms. Cancellation took 5.7 / 8.6 ms (median / worst) from click to the next animation frame after starting three separate 32 MiB jobs and waiting 50 ms each time. The test also required a cancellation notice. This measures a UI response, not memory reclamation.

The [original sweep](../tests/performance/sizes.spec.ts) still uses the application clock from dispatch to the result callback, including controller setup. Each column below is one run using the repeating 0–255 pattern. Differences from the instrumented three-run matrix are expected. Sample counts and system load preclude a general speedup or regression claim.

| Input | 0.2.0 ms | 0.3.0 ms |
| --- | ---: | ---: |
| 1 KiB | 24 | 21 |
| 100 KiB | 39 | 43 |
| 1 MiB | 167 | 192 |
| 10 MiB | 204 | 213 |
| 32 MiB | 457 | 462 |

## How to read the matrix

Eight profiles × five sizes × three consecutive trials in one page exercise repeated replacement. Files are created in memory before timing. Profiles use repeating byte values, seeded pseudorandom bytes, ASCII lines, multilingual UTF-8 lines clipped at the byte boundary, short NUL-separated runs, a continuous run of A, a synthetic ELF64 header and symbol fixture padded with zeros, and repeated sets of 4,000 reserved example.test URLs. The zero padding exercises scanning more than table complexity. Limits can stop extraction early on dense inputs. A continuous string still requires a full scan. Block size is 1,024 bytes.

Each timing and memory pair is the **median / worst** of three trials for that metric. Values are rounded to 0.1. The last column gives three retained counts, identical between repetitions. Findings include coverage notices. Counts at a cap can omit more matches.

- Analysis spans worker construction to receipt of the final result. Startup ends at the first worker message and is included in analysis. Both use a test-only Worker wrapper.
- First view spans drop dispatch to the first animation frame callback after the overview heading matches the new file. This includes findings and rendering work up to that callback. It cannot verify paint completion.
- UI lag measures each trial's largest overrun of a 16 ms interval during analysis, including a final check at the overview frame. Timer scheduling, host load and automation can affect it.
- Heap and backing storage are CDP Runtime.getHeapUsage samples for the page after forced collection following each case. They exclude peak worker allocations, native File memory and total process usage. The suite checked zero active workers and backing storage below input size plus 8 MiB after each replacement. The separate sweep also replaced an in-flight job and checked the 50-row table limit. These checks cannot rule out every leak.

| Profile | Bytes | Analysis ms | First view ms | Startup ms | UI lag ms | JS heap MiB | Backing MiB | Strings / IOC / findings |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Repeating | 1024 | 11.7 / 11.9 | 24.6 / 42.8 | 7.7 / 7.8 | 0.3 / 26.9 | 2.9 / 2.9 | 0.3 / 0.3 | 4 / 0 / 2 |
| Repeating | 102400 | 54.3 / 65.9 | 70.1 / 75.2 | 8 / 8.7 | 0.1 / 0.2 | 3.1 / 3.1 | 0.4 / 0.4 | 400 / 0 / 2 |
| Repeating | 1048576 | 221.8 / 240.2 | 230.5 / 244.3 | 6.5 / 7.5 | 1.8 / 5.6 | 3.9 / 3.9 | 1.3 / 1.3 | 4096 / 0 / 2 |
| Repeating | 10485760 | 221 / 226 | 224 / 231.4 | 7.3 / 7.4 | 0.2 / 3.5 | 5.1 / 5.1 | 10.4 / 10.4 | 10000 / 0 / 3 |
| Repeating | 33554432 | 461.3 / 464.1 | 466.1 / 469.1 | 6.2 / 6.3 | 1.7 / 2 | 5.1 / 5.1 | 32.5 / 32.5 | 10000 / 0 / 3 |
| Random | 1024 | 9.9 / 10.3 | 12.3 / 21.7 | 6.4 / 6.5 | 0 / 0.2 | 3.2 / 3.2 | 0.3 / 0.3 | 13 / 0 / 2 |
| Random | 102400 | 55.7 / 57.1 | 69.2 / 72.5 | 5.8 / 5.9 | 0.1 / 0.1 | 3.4 / 3.4 | 0.4 / 0.4 | 1605 / 12 / 4 |
| Random | 1048576 | 63.1 / 64.8 | 70.7 / 72.8 | 6.2 / 6.2 | 2.1 / 3.3 | 4.4 / 4.4 | 1.3 / 1.3 | 10000 / 105 / 23 |
| Random | 10485760 | 167.2 / 170 | 171.6 / 172.4 | 6.9 / 8 | 0.2 / 0.8 | 4.4 / 4.4 | 10.4 / 10.4 | 10000 / 105 / 23 |
| Random | 33554432 | 426.6 / 429.6 | 432.2 / 433.6 | 5.7 / 5.9 | 0.2 / 1.6 | 4.4 / 4.4 | 32.5 / 32.5 | 10000 / 105 / 23 |
| ASCII | 1024 | 9.2 / 9.4 | 17.9 / 19.7 | 6.4 / 6.7 | 0.2 / 0.3 | 3.3 / 3.3 | 0.3 / 0.3 | 17 / 0 / 0 |
| ASCII | 102400 | 26.3 / 27 | 33.4 / 43.1 | 6.1 / 6.5 | 0.2 / 0.2 | 3.5 / 3.6 | 0.4 / 0.4 | 1626 / 0 / 0 |
| ASCII | 1048576 | 95 / 98.6 | 99.3 / 101.1 | 6 / 6.2 | 2.7 / 3.7 | 4.9 / 4.9 | 1.3 / 1.3 | 10000 / 0 / 1 |
| ASCII | 10485760 | 194.6 / 195 | 198 / 199.2 | 6.3 / 6.5 | 4.2 / 4.6 | 4.9 / 4.9 | 10.4 / 10.4 | 10000 / 0 / 2 |
| ASCII | 33554432 | 462.5 / 500.9 | 466.2 / 504.9 | 6.8 / 9.6 | 2.8 / 6.9 | 4.9 / 4.9 | 32.5 / 32.5 | 10000 / 0 / 2 |
| Unicode | 1024 | 10.4 / 10.9 | 13.2 / 17 | 6.6 / 7.1 | 0 / 0.2 | 3.3 / 3.3 | 0.3 / 0.3 | 17 / 0 / 1 |
| Unicode | 102400 | 36.3 / 36.8 | 41.9 / 46.4 | 6.9 / 6.9 | 0.1 / 0.2 | 3.6 / 3.6 | 0.4 / 0.4 | 1652 / 0 / 1 |
| Unicode | 1048576 | 88.3 / 98.2 | 101.8 / 103.2 | 6.7 / 7.7 | 3.6 / 5.6 | 5 / 5 | 1.3 / 1.3 | 10000 / 0 / 2 |
| Unicode | 10485760 | 186.8 / 203.4 | 189.6 / 207.4 | 7.3 / 7.9 | 0.2 / 0.2 | 5 / 5 | 10.4 / 10.4 | 10000 / 0 / 2 |
| Unicode | 33554432 | 432.7 / 459.4 | 435.9 / 462.6 | 6 / 6 | 2.2 / 6.7 | 5 / 5 | 32.5 / 32.5 | 10000 / 0 / 2 |
| Short strings | 1024 | 9.7 / 9.9 | 15 / 18 | 6.2 / 6.4 | 0 / 0.1 | 3.4 / 3.4 | 0.3 / 0.3 | 186 / 0 / 1 |
| Short strings | 102400 | 28.9 / 31.7 | 41 / 41.9 | 5.9 / 6.1 | 0.2 / 0.9 | 4.4 / 4.5 | 0.4 / 0.4 | 10000 / 0 / 2 |
| Short strings | 1048576 | 40.2 / 40.5 | 56.5 / 57.2 | 6 / 6.1 | 0.1 / 0.1 | 4.4 / 4.4 | 1.3 / 1.3 | 10000 / 0 / 2 |
| Short strings | 10485760 | 117 / 118.8 | 132.2 / 134 | 6.4 / 6.5 | 0.1 / 4.5 | 4.5 / 4.5 | 10.4 / 10.4 | 10000 / 0 / 2 |
| Short strings | 33554432 | 310.9 / 314.5 | 318.1 / 319 | 5.8 / 6.1 | 0.3 / 5.8 | 4.5 / 4.5 | 32.5 / 32.5 | 10000 / 0 / 2 |
| Continuous | 1024 | 8.2 / 8.8 | 11 / 19.5 | 5.9 / 6.4 | 0 / 0.1 | 3.4 / 3.4 | 0.3 / 0.3 | 1 / 0 / 0 |
| Continuous | 102400 | 11.2 / 11.2 | 13.3 / 27.4 | 5.6 / 5.6 | 0 / 0.1 | 3.4 / 3.4 | 0.4 / 0.4 | 1 / 0 / 1 |
| Continuous | 1048576 | 29.5 / 30 | 45.1 / 45.1 | 5.2 / 5.7 | 0.4 / 0.8 | 3.4 / 3.5 | 1.3 / 1.3 | 1 / 0 / 1 |
| Continuous | 10485760 | 193.4 / 194.8 | 201.1 / 202.6 | 6.4 / 6.4 | 0.2 / 0.7 | 3.4 / 3.4 | 10.4 / 10.4 | 1 / 0 / 2 |
| Continuous | 33554432 | 575.6 / 589.7 | 586 / 604 | 6.3 / 7 | 1.8 / 2.1 | 3.4 / 3.4 | 32.5 / 32.5 | 1 / 0 / 2 |
| ELF | 1024 | 8.8 / 8.9 | 13.7 / 20.6 | 5.6 / 5.9 | 0 / 0.1 | 3.4 / 3.5 | 0.3 / 0.3 | 4 / 0 / 1 |
| ELF | 102400 | 17 / 18.1 | 28.8 / 29.9 | 5.5 / 5.6 | 0.2 / 0.2 | 3.5 / 3.5 | 0.4 / 0.4 | 4 / 0 / 1 |
| ELF | 1048576 | 52.9 / 53.3 | 61.2 / 61.2 | 5.8 / 6.1 | 0.1 / 0.1 | 3.5 / 3.5 | 1.3 / 1.3 | 4 / 0 / 1 |
| ELF | 10485760 | 315.5 / 316.1 | 322.9 / 323.4 | 6.4 / 6.6 | 0.2 / 1.2 | 3.5 / 3.5 | 10.4 / 10.4 | 4 / 0 / 1 |
| ELF | 33554432 | 981.7 / 988.6 | 990.4 / 1002.7 | 6 / 6.2 | 0.7 / 1.2 | 3.5 / 3.5 | 32.5 / 32.5 | 4 / 0 / 1 |
| Indicators | 1024 | 8.8 / 9.3 | 22.6 / 23.6 | 6 / 6.2 | 0 / 0.2 | 3.5 / 3.5 | 0.3 / 0.3 | 32 / 32 / 33 |
| Indicators | 102400 | 29.8 / 30.4 | 43.3 / 44.1 | 5.4 / 5.9 | 3.1 / 3.2 | 4.5 / 4.6 | 0.4 / 0.4 | 2958 / 2958 / 512 |
| Indicators | 1048576 | 50 / 51.6 | 57.8 / 58.9 | 5.5 / 5.8 | 5 / 7.1 | 5.5 / 5.5 | 1.3 / 1.3 | 10000 / 3000 / 512 |
| Indicators | 10485760 | 133.1 / 135.2 | 139.4 / 150.3 | 6.4 / 6.5 | 8.4 / 10 | 5.5 / 5.5 | 10.4 / 10.4 | 10000 / 3000 / 512 |
| Indicators | 33554432 | 332.7 / 333.1 | 338 / 338.5 | 6.2 / 7.5 | 1.6 / 2 | 5.5 / 5.5 | 32.5 / 32.5 | 10000 / 3000 / 512 |
