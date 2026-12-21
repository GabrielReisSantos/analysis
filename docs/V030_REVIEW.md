# BAS 0.3.0 review

Inspected clean develop at 9ea6c62, including the previous review, documentation, production build settings, application, typed worker protocol, parser and browser tests. Reproduced the baseline on 2026-12-21 before editing. Type checking, ESLint, Vite, 53 unit tests, 54 workflow executions, 48 privacy executions and two performance tests passed. Chromium, Firefox and WebKit used the documented local Playwright configuration. This was an implementation review by the developer.

| Baseline observation | 0.4 decision and check |
| --- | --- |
| The shell discarded the notebook on every file change. Span equality alone could confuse equal offsets across files. | Keep quick inspection, add explicit case mode, scope evidence to SHA-256 and module, confirm work loss and test a different file of identical size and name. |
| A hash check already protected secondary reads, but no detached reference format existed. | Preserve that check. Validate the entire bounded case before replacing state. Reattach against a fresh worker digest. Imported descriptions and conclusions remain untrusted. |
| A single controller cancels its predecessor. Reusing it for B could replace A or mix responses. | Give B a separate generation, timeout, progress and cancellation lifecycle. Invalidate B on replacement of A. Recheck A in the comparison worker. |
| Exact byte offsets are suitable for aligned comparison. Dense differences make an unbounded range array unsafe. | Count all changed positions and contiguous runs in one pass. Retain the first 4,096 ranges. Show missing tail positions and explain shifted content. |
| The old JSON exports had no unified scope or safe multi-format preview. | Freeze an explicit selection. Project table rows into a report, neutralize formula cells, escape markup and withhold recognizable credentials. Exercise downloads, filtered evidence, print media and a standalone page under request monitoring. |
| The privacy dashboard described one worker and one file. Reset could discard unsaved notes immediately. | Display both controller states, case and temporary data counters and clear actions with distinct scopes. Confirm destructive loss. |
| Tabs shared a byte selection, but transforming evidence required copying it out of BAS. | Add an inert, bounded decoder. Transfer on explicit action, record the source and detach it after manual editing. |
| The original WebKit policy check required a matching unstyled select event. During integration a transient form was created and removed before the event could be delivered. | Locate the event at native select creation, navigate directly to the intended view and reproduce the transition three times under the unchanged policy. |
| React and React DOM were the only application dependencies. Existing browser primitives cover the milestone. | Keep the dependency graph and WebKit launcher unchanged. No provider, telemetry collector, execution engine or automatic persistence. |

## Remaining boundaries

The file budget measures retained input bytes. Browser and transient worker allocations are additional. Case JSON is a portable working document and has no authentication. Reports can include sensitive observations even after pattern checks. A comparison describes bytes and retained records only. The prior [parser limitations](../KNOWN_LIMITATIONS.md) still apply. Read the [measurement notes](PERFORMANCE_V040.md) before comparing timing results.
