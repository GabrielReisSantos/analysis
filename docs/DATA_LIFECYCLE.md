# Sensitive data lifecycle

No category below is automatically persisted by BAS. All retained state is browser memory until a relevant clear, replacement, reload or tab close. React unmount and worker termination release application references. They cannot guarantee memory overwrite.

| Input | Processing and retention | Explicit egress | Release |
| --- | --- | --- | --- |
| File objects from picker, drop or built-in sample | Session holds A and optionally B. Worker receives cloned handles | No original File export or upload | Replace or clear that slot. Clearing A releases B too |
| ArrayBuffers, typed arrays and messages | Worker reads bytes, hashes and parses. Analysis transfers bytes and block arrays to the session. Controllers validate generation and ID | Selected byte copies and bounded evidence can reveal content | Job terminates on success, error, timeout, cancel or replacement. Release result with its file |
| Extracted strings, metadata, hashes and findings | Bounded analysis records, page filters and browser-rendered text | Results downloads, copies, explicit bookmarks and report sections | File release. Copied case snapshots remain until investigation reset |
| Comparison | Worker verifies A and counts changed offsets. Session retains B, limited runs and record comparisons | Selected differences, report and evidence | Clear comparison, A replacement or broader reset |
| Imported case JSON | Picker reads bounded UTF-8, validates before state replacement. Session holds detached records | Full case backup or selected report content | File input is reset, stale reads invalidated on unmount. New case, investigation or session reset releases records |
| Bookmarks, evidence, observations, notes, identifiers and personal data | Case hook holds analyst entries and digest-scoped snapshots | Case JSON, notebook export or reviewed report | Remove individual items or clear investigation. Clear file alone preserves them |
| Decoder input and output | Manual entry or explicit transfer, bounded draft and history | Copy or bookmark a derived prefix | Decoder Clear, investigation reset or session reset |
| Timeline | Latest bounded analyst activity and remarks in the case hook | Optional report timeline with evidence filtering | Investigation or session reset. Case import starts a fresh timeline |
| Report and backup previews | Local component state holds a frozen projection or complete JSON. Literal exclusions are also volatile | Confirmed download or browser printing | Edit, cancel, navigate away, replace or reset |
| Object URLs | Created only for explicit downloads | Browser download manager | Revoked in a finally block after dispatch |
| URL inspection | Original address, normalised projection, optional file range and passive fields live in memory. Temporary JSON buffers are discarded after parsing | Explicit masked bookmarks and selected historical dates. Online-capable variants send the public root or DMARC owner per approved question. Responses are scoped to this inspection | Clear URL, replace the inspection or reset the investigation. Earlier bookmarks remain until removed or reset |
| Service observations and transient controls | Standard builds have no adapter. The opt-in variant counts attempts, service name and last attempt time only. Consent is transient. Palette, selection, file inputs, errors, timers and UI preferences live in the session | Allowlisted diagnostics only | Clear Session replaces the full subtree and returns to Overview |

Quick inspection replaces the working record on the next file with confirmation for unsaved analyst work. Explicit case mode preserves references across changes. Clear investigation keeps workspace preferences. Clear Session terminates both controllers, invalidates late replies and clears all application-owned investigation state. Only fixed tool names are written to hash routes. Browser history cannot reconstruct case state after reset.

Operating-system caches and swap, browser memory and crash recovery, extensions, clipboard history, downloaded files, print spoolers, sync and security software can retain data beyond these boundaries. Use a managed clean profile, controlled storage and approved disposal procedures.
