# Binary Analysis Studio 1.6.2 · Offline Edition

Gabriel Reis Santos · MIT · **Unsigned development build**. No public release has been approved. Verify the archive before extraction or execution. Read VERIFY.md (in the repository, docs/RELEASE_SIGNING.md) from a trusted copy first. A checksum delivered with an untrusted archive cannot authenticate its author.

## Requirements

Use an already installed, supported Python 3.10 or newer with its standard library and an updated browser with Web Crypto and module workers. The launcher uses IPv4 loopback only. No account, external server, administrator rights, internet, npm or Node.js is needed. No installers or updates are included. Linux has been exercised locally. The macOS and Windows start scripts require platform testing.

## Reverse Engineering

Choose **Try arithmetic example** under Reverse Engineering to inspect a static x64 exercise. The bundled iced-x86 decoder requires WebAssembly in its dedicated worker. It needs no separate installation or network connection. Other tools remain available if compilation is blocked. Decoding a section does not run its bytes.

Use **Try call example** to explore the call graph. Choose **Try loop example** for the synchronized pseudocode exercise. These teaching records and the graph controls are bundled locally. Pseudocode is available only for the complete, matching loop exercise.

Use **Overview** to inspect mapped sections. Select an instruction and open **Analysis Mentor** for local lessons. Its optional CPU classifier loads only from this package on approval. The model and your question stay in memory until removal or navigation away. You can use every lesson manually.

Open **Educational Emulator** for a separate, local teaching CPU. Choose a built-in exercise and use Step or Run. Check a line to break before it runs. The CPU never receives a file.

## PDF Inspector

Local PDF objects/references, bounded supported stream decoding, inert action text, attachments, contextual indicators and PDF reports work without external services. Decoded byte coordinates remain attached to their own artifact. Encryption is detected only; no document code executes or provenance authenticity is claimed. See docs/PDF_ANALYSIS.md in the source checkout for coverage and limits. Portable case/1 bookmarks still reference original file bytes; decoded evidence is available in explicit PDF reports.

## URL Intelligence

Open URL Intelligence without a binary. Inspect defanged addresses, import matching RDAP and certificate JSON or paste existing records under Evidence. Passive Intelligence is import-only here. Live DNS is excluded. Use ISO timestamps with a timezone. Each file is limited to 1 MiB and each array to 200 certificates. Records stay in memory. Only explicit bookmarks enter the notebook. The bundled Public Suffix List is version 20260129.1928-1. This edition includes no online lookup client.

## Start and stop

1. After verifying the ZIP, extract into a fresh private directory. Do not mix files from different builds or put evidence or reports in the package. The launcher rejects extra files, even hidden OS metadata. Keep the system's security protections enabled.
2. Open a terminal in the extracted Binary-Analysis-Studio-v1.6.2 directory. Verify and start as below. The helper scripts perform the same startup check.
3. Open the exact printed http://127.0.0.1 address, including its automatically allocated port, in a clean browser profile. Leave the terminal open. Do not use file:// or another machine. The address can change on each launch.
4. Check **Offline Edition** and **Security and Privacy**. Open Sample Library and choose Start Analysis on a local exercise. The server supplies static assets to the browser. Selected files stay in the browser. Save any intended exports separately. Clear Session, close the tab and press Ctrl+C in the terminal to stop.

### Linux

```sh
python3 -I -B launcher/serve.py --verify
python3 -I -B launcher/serve.py
```

Alternatively run `sh start-linux.sh` after verification.

### macOS

Use the same terminal commands as Linux or open `start-macos.command` if permitted. If the launcher script is blocked, use the manual commands only when your organization's policy permits them. Do not bypass Gatekeeper.

### Windows

```powershell
py -3 -I -B launcher/serve.py --verify
py -3 -I -B launcher/serve.py
```

Alternatively open `start-windows.bat`. If the Python launcher is unavailable, substitute the trusted installed Python 3 executable. Do not disable application controls. Stop on any failure. A missing asset has no network fallback.

## Isolated use

Offline distribution does not establish an air gap. Prepare a reviewed package, trusted Python and browser on an approved device before disconnecting. Verify transfer media, disconnect external interfaces under organizational policy, disable sync through approved profile settings and keep loopback available. Avoid untrusted extensions. Check outputs before transferring them. The application cannot assess host isolation or erase swap, clipboard or saved files.
