# Development log

## 1.5.1 • Local development • 2026-12-22

[Sample Library](docs/SAMPLE_LIBRARY.md) adds 11 offline entries and Guided Mode for seven verified PE and ELF records. All seven code sections matched independently built objects. Reviewed 17 screenshots in `review/1.5.1/` at five viewport sizes from 390 × 844 to 1920 × 1080. Tested selection, section search, source lines, quiz scoring and continuation after 1,024 instructions.

Local verification on develop passed 223 unit, 141 end-to-end, 87 privacy, 15 security, 12 enrichment and four performance tests. The original keyboard regression needed the new Start Analysis step. WebKit used the temporary launcher described in [TESTING.md](TESTING.md). Two clean builds matched all 23 outputs. In temporary staging the unsigned offline package passed 246 extracted browser tests, 44 HTTP checks and five inventory checks. Prior releases were left intact. Vite still warns about bundle size. See [known limitations](KNOWN_LIMITATIONS.md). No publication.

[Earlier milestones and verification history](docs/PROGRESS_THROUGH_V150.md)
