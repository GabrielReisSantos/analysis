# Development log

## Foundation in progress • 0.1.0

Clean develop branch at 12cd8b1. Added persistent guidance, roadmap, pinned toolchain and production-only CSP. Install with scripts disabled succeeded and npm reported zero vulnerabilities. The only lockfile install hook belongs to optional macOS fsevents. Chose a terminate-on-completion worker with generation checks, transferable byte buffers and no service or persistent data layer. Added synthetic sample and engine modules. Browser shell, checks and documentation are pending. No release or deployment.

## 0.1.0 foundation checkpoint

The shell, file picker, drop target, local worker, reset, hash routes, sample and learning guidance are wired. Type checking, ESLint and production build passed after fixing an unnecessary regex escape. Chromium launched outside the sandbox on loopback. Visually inspected onboarding at 1440 × 900 and 390 × 844 plus the loaded sample, indicators and hex grid. Worker loads successfully under the production policy. Automated regressions and responsive refinements remain.

## 0.2.0 integration checkpoint

Engine and controller tests passed (26). The first compiled Chromium run passed 11/12 and exposed signature overflow in the preceding view at 320px. Width checks now wait for the destination heading. The initial benchmark read a table before hash navigation rendered it. Added an explicit wait for visible rows. Rechecking both cases with the production bundle.

## Current state • 2026-12-21

**Application version 0.2.0.** Foundation and core analysis implemented for local testing. 0.3.0 File Structure work is in progress. No commit, push, merge, hosting configuration change or release has been made.

- Implemented file identification, metadata, native hashes, bounded multiencoding strings, candidate IOCs, hex inspection, entropy, linked selections, bookmarks, notes, JSON evidence export, sample guidance and privacy view. File Structure adds initial PE and ELF metadata, offset links, sections and program headers. See CHANGELOG.md for the milestone breakdown.
- Clean npm ci succeeded with scripts disabled and zero known vulnerabilities reported. Final npm run verify passed ESLint, TypeScript, Vite, 34 unit tests, 14 Chromium workflow tests and 2 privacy tests. The performance test passed across all five sizes. Latest 32 MiB measurement was 457 ms. See TESTING.md for exact environment, memory samples, resolved failures and limitations. No remaining observed local test failures.
- Original inspection found a clean minimal Git repository on develop, no project instructions or toolchain and an existing MIT license. Kept the license and extended the README and ignore rules. Reviewed dependency metadata and pinned official GitHub Actions. CI, security review and manual Pages workflow definitions exist but have not run on GitHub.
- The worker is an availability boundary. Untrusted observations can mislead. The browser controls memory, and meta CSP does not cover every response. No AI or credential paths are present. See SECURITY.md, THREAT_MODEL.md and KNOWN_LIMITATIONS.md.
- Next implement bounded import/export symbol resolution and versioned defensive findings, add cross-platform parser fixtures, test Firefox and WebKit, and verify accessibility with keyboard and assistive technology. Later milestones include comparison, decoder, full reporting, scored training and reviewed optional providers. Keep external AI disabled in the public build pending review.
- Suggested milestone commits are `feat: establish local-only BAS workspace and worker lifecycle`, `feat: add linked binary inspection and privacy regression coverage` and `feat: inspect bounded PE and ELF headers and sections`. Review the working tree before creating any commits.

Local handoff review verified Markdown links, parsed all three workflow YAML files, checked full 40-character action pins, exercised the lockfile review script and confirmed the built CNAME and root asset paths. Git diff whitespace checks passed. Hosted behavior still requires verification.
