# Reverse engineering workspace

The 1.6 workspace extends the existing local decoder, mapping, function, reference, graph, mentor and teaching components. It introduces no runtime dependencies, external assets or new network permissions. Uploaded files remain inert. The center always identifies the original file, section, address and current view.

## Navigation and panels

Use the left explorer to select sections, function declarations/candidates, imports, exports, symbols, retained strings and bookmarks. Search names/text or a file offset. Lists show at most 40 entries per page. Function bookmarks resolve through their original declaration to a mapped code start when available. External symbols remain unresolved and open their supporting declaration bytes.

The existing center views remain available, with an additional bounded Hex context view. **Pin location** retains up to eight instruction/view locations in memory. Repeated locations do not create duplicates; a ninth distinct location evicts the oldest. Each location can be closed. **Split Hex** shows a 256-byte context beside the current view, stacked at smaller sizes. Selecting bytes within a decoded instruction selects that instruction; data without a decoded instruction clears the inspector. Use **Open in Hex Explorer** for full-file operations.

The right inspector keeps architectural effects, operand access, flags, exact bytes and analyst comments together. Unsaved instruction comment drafts survive collapsing the inspector within this workspace. Saving still requires an explicit Bookmark/Update action. At most 128 unsaved instruction drafts are retained; save existing drafts before adding more. Drafts are not exported or persisted automatically.

Drag the separators, or focus one and use arrows, Home and End. Widths/heights use bounded 20-pixel steps expressed through static CSS tokens; no inline styles or CSP exceptions are required. Narrow desktop widths clamp available panel space. The Sections and Details buttons collapse the corresponding side panels. Bottom panel collapse retains its child state. Text size and density apply to the instruction and byte listings. Preferences and location tabs are volatile; leaving/replacing the workspace can reset them.

On small screens, the center comes first, followed by the inspector and explorer. Side resize handles are omitted when panels stack. Controls, scrollable tabs and the bottom dock remain available. Full screen uses the existing shell control and browser API where supported; Escape exits.

## Dock and commands

The dock shows references to/from the selected bytes, matching instructions, parser diagnostics and bounded decoder status. It preserves file identity and never describes static control flow as observed execution. Reference results are capped at 80 displayed entries; existing full reference navigation remains available. Search uses the current instruction window; it is not a full-file/global semantic search.

Execution history embeds the existing isolated teaching CPU. Only its original built-in exercises execute; uploaded bytes are never supplied to that worker. Switching dock tabs or collapsing the dock keeps exercise history. Leaving the RE workspace or clearing the session disposes the worker. Teaching activity remains distinct from static analysis.

- Ctrl+Shift+P: workspace action palette; the existing Ctrl+K application navigation still works.
- Ctrl+G: focus the address form. Choose file offset, VA or PE RVA explicitly.
- Alt+Left/Right: bounded address-navigation history when focus is outside an editable control.
- Arrow keys/Home/End in the listing: instruction selection; Shift extends the copied range.
- Right click or Shift+F10 on an instruction: functional inspect, references, mentor, pin, bookmark and Hex actions. Arrow keys move through the menu; Escape closes it.

Every action remains local unless the separate URL Intelligence approval process is explicitly invoked. Names, strings, notes and provider data render as inert text.

## Verification and limits

Workspace unit tests cover location deduplication/caps, immutable earlier state, invalid offsets and resize bounds. Browser tests exercise synchronized selections, mouse/keyboard resize, commands/context menus, draft retention, mobile controls, execution history, session clearing, CSP and the absence of unexpected requests/storage. Milestone results and retained screenshots are recorded in [PROGRESS.md](../PROGRESS.md) after verification.

The decoder still processes bounded windows with paginated listings. Graphs, function inference and pseudocode retain their documented limits; 1.6 does not claim general decompilation or whole-program recovery. Later milestones in [ROADMAP.md](../ROADMAP.md) address these gaps independently.
