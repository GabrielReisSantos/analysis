# Network inventory

The default web and packaged builds use `LOCAL_ONLY`. The typed [policy](../src/security/network.ts) identifies the document origin for static assets independent of evidence. Values remain text and candidate indicators are defanged by default. Those builds never query a target, resolver or reputation service.

Development and the separate opt-in Pages web build have `INTELLIGENCE_OPT_IN` capability. The local approval code loads from the app origin on mode selection. The initial mode is Local Only. Every external request must appear in an approved list. See [provider review and data disclosure](URL_INTELLIGENCE.md).

| Operation | Expected application activity |
| --- | --- |
| Startup | GET / or /index.html, /mark.svg and the built index JS and CSS under /assets/. The host sees normal request metadata |
| Picker, drop or sample, identification, hashes | Browser reads a File locally. Starting analysis can GET the fixed analyze.worker JS from /assets/ |
| Strings, entropy, indicators and hex | Initial extraction is part of analysis. Rescanning strings, changing entropy blocks or searching bytes may reload that worker. Paging and rendering need no request |
| Structure, PE, ELF and findings | Same initial job and in-memory records. No library loading or symbol lookup |
| Comparison | B uses the same fixed worker script and rereads the A handle locally |
| URL Intelligence and passive imports | Local parsing, bundled suffix data and bounded file reads only |
| Passive approval | Selected bodyless GETs to the reviewed official registry for .com, .net, .org, .nl, .uk or .fr, and SSLMate CT for the public root. One page only |
| Separate live DNS approval | One Google Public DNS GET per selected record type at the root or its fixed DMARC label. Resolver activity may reach authoritative nameservers |
| Public IP registration | IANA allocation matching and optional matching local RDAP imports only. Answer IPs are not transmitted; domain approval does not grant IP disclosure |
| Decoder | Browser text and byte operations only |
| Case import | Local UTF-8 read and validation. Reselecting a file can reload the worker |
| Case, notebook or findings export | Explicit local Blob download and URL revocation |
| Report preview | Local projection, exclusion rules and inert preview |
| Report download or print | Local Blob or browser print. No external resources in the HTML document |
| Diagnostics and reset | Explicit JSON download or local cancellation and state replacement. No server API |

The launcher also supports HEAD. WebKit WPE can expose a worker asset as XHR and File reads as same-origin UUID blob events. Neither sends a sample to a server. Real hosting logs, browser background services, extensions, native printing and the clipboard are outside this inventory. Development Vite adds module GETs and its reload socket.

## Evidence

Production checks inspect browser-context requests against exact build paths, methods, bodies, origins and query strings, and reject unexpected sockets, resource hints and storage. Packaged tests add request routing, deny sockets and block service workers. The document denial probe deliberately attempts a reserved test URL under interception. The worker probe tries a same-origin GET that must be refused. No evidence is supplied to either probe.

Managed service counters stay empty on standard builds. The opt-in build counts provider attempts, including failed attempts, and records the service name and last attempt time only. Clear Session resets them. They exclude asset loads and do not count arbitrary browser or system traffic. Connectivity is advisory. For stronger assurance, review code and binaries, monitor independently on a controlled host and repeat offline with external interfaces physically disconnected. No packet capture or air-gap certification was performed.
