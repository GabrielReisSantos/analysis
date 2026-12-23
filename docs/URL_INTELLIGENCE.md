# URL & Domain Intelligence Center

Open `/#url` and paste one URL or hostname. No file, login or browser extension is required. **Inspect URL** runs locally. Strings, IOC Explorer, Decoder, Findings and Notebook also offer direct transfers with a source range when available.

## Choose a mode

- **Local Only** is the initial mode on every inspection. Read the masked address, local observations and evidence gaps. Review the original and fragment only when appropriate. The default web and Offline Edition builds retain `connect-src 'none'` and omit the external client.
- **Passive Intelligence** can use existing registration and certificate records. In the development server and the separate opt-in web build, choose **Review passive lookups**, select the reviewed registry RDAP service and/or **SSLMate CT**, review each exact GET destination, confirm public disclosure and approve the listed requests. Each response appears independently. In isolated builds, passive evidence comes from local JSON.
- **Optional Live DNS** is a separate choice in the online-capable variants. Select individual record types and review their exact questions. TXT checks the root for SPF. DMARC checks the fixed `_dmarc` policy owner. Live DNS can reach authoritative nameservers. Studio never connects directly to the target, opens links or follows answers.

For a production-policy evaluation use `npm run build:enrichment` followed by `npm run preview -- --mode enrichment --outDir dist-enrichment --host 127.0.0.1`. The development server also exposes the approval controls for synthetic testing. Its development tools and reload connection make it unsuitable for sensitive investigations. The manual Pages workflow stages the tested opt-in edition only after verifying all three actual build outputs with `npm run verify:editions`. The ordinary build and Offline Edition remain strictly local.

## Read the evidence

**Overview** separates parsed observations from heuristics and source claims. Coverage counts the five evidence categories that contain records. It measures neither safety nor completeness. The interface never scores maliciousness.

**URL Structure** uses the browser URL parser for HTTP, HTTPS and FTP, including common bracket defanging. A bare host implies HTTPS. Compare Punycode and Unicode labels, private and public [suffixes](../DEPENDENCIES.md), subdomains, encoding cues and nested hosts. Brand, lookalike and shortener lists are illustrative. No shortened address is expanded. A domain difference can be legitimate.

The original is retained separately in memory. Queries, credentials and fragments are hidden by default. **Reveal original and fragment** and **Edit original** disclose the input on screen. Paths, parameter names, nested hostnames and other source tools can still contain sensitive information. The input limit is 8,192 characters. Inspection examines 32 query fields per address, six embedded destinations and two levels. After form decoding, each candidate has a 2,048-character limit and up to two further decoding passes.

**Registration** uses UTC calendar anniversaries clamped to month ends, with the device clock. The bar shows the elapsed portion of the recorded term. Countdown days round up. Re-registration is possible. Ownership duration, website age and exact URL first seen remain unknown. Registrar and registry are different roles. DNSSEC delegation status comes from RDAP.

**Certificates** shows matching records and their source. SHA-256 fingerprints and identical projections help collapse duplicates. Serial numbers alone do not identify certificates. Certificate age uses validity start. Observation time requires an explicit log or discovery timestamp. Hostname first seen requires the exact name. The earliest observed record is limited by the source. Neither wildcard coverage nor a validity interval proves current TLS validity, ownership or legitimacy.

**DNS Records** separates passive snapshots from live responses. Only matching owner and type answers are retained. The AD flag reports resolver authentication, without independent verification. **Email Security** describes SPF all mechanisms and DMARC policy requests. Includes, links, reporting addresses, DKIM selectors and related hosts are never queried. Published policy does not prove message authentication.

**Reputation** shows previous hosting, ASN, approximate country, IP, website and threat reports when supplied. Missing reports provide no assurance of safety. **Historical Timeline** filters and sorts events with source labels. Renewal events require explicit evidence. Validity boundaries can be in the future.

**Evidence** lists sources and timestamps. **Bookmark finding** and **Bookmark history** create reviewable summaries. Select bookmarks under **Report**, open the report generator and review exclusions. Excluding **Indicators** omits URL bookmarks. Raw imports and the original address are excluded from these generated summaries. Existing evidence from other tools may still include original text.

## Optional local records

Paste JSON under **Evidence** or use a local RDAP or certificate file. No uploads occur. An accepted import replaces just its record type and returns to Local Only. UTF-8 input is capped at 1 MiB, 16 levels and 20,000 container and separator entries. Use ISO timestamps with a timezone. The source and reported dates are unverified.

- A domain object must match the registrable domain. Optional `retrieved_at` and `registry` can supply explicit provenance. See [training RDAP](examples/training-rdap.json).
- A certificate array accepts 1–200 entries with up to 100 names each. Supported fields include `dns_names`, newline-separated `name_value`, `common_name`, `issuer_name`, `subject_name`, `serial_number`, `cert_sha256`, `not_before`, `not_after`, `renewed_at` and `entry_timestamp`, `observed_at`, `log_timestamp` or `discovered_at`. Match the exact host, a one-label wildcard or the root. See [training certificates](examples/training-certificates.json).
- Select **Historical DNS and reputation** and paste a matching `domain`, `source`, optional `observed_at` and up to 100 DNS records and 100 observations. MX values include the priority before the exchange. See [training history](examples/training-history.json). All three examples work with `store.example.com`.

## Browser-only architecture correction • 2026-12-23

Use the existing GitHub Pages origin. There is no backend, Cloudflare Worker, additional subdomain, API key, account requirement, subscription integration or public CORS proxy. Provider requests run directly in the browser after the displayed domain and request list are explicitly approved.

The deployed page was inspected on 2026-12-23 and served a meta policy containing `connect-src 'none'`. That strict artifact cannot perform external intelligence even when a provider returns HTTP 200 and permits CORS. This work does not publish a replacement. Locally, `build:enrichment` enables the consent-gated client and its exact reviewed-origin policy; `build` and `build:offline` exclude that client and keep connections denied. The output verifier rejects a policy mismatch, a missing online adapter or an adapter accidentally included in either isolated edition. Pages verifies these outputs before staging the opt-in artifact for a separately approved manual deployment.

IANA's reviewed domain registry bootstrap entries and IP allocation data are bundled locally. Responses cannot add origins, follow referrals or cause more queries. Public IP RDAP services are assessed separately for browser compatibility, but automatic IP lookups remain disabled: sending a resolved IP is outside the domain-only disclosure policy. Available local IANA allocation metadata and matching, explicitly imported IP registration records remain visible without sending addresses anywhere.

## Provider and privacy review • 2026-12-23

Only the public registrable domain, selected operation and fixed provider parameters are sent. DNS DMARC adds its standard label. The app excludes IP literals, unknown and private suffixes, internal and reserved names and the provider domains from online plans. A local parser cannot identify every confidential name beneath public suffixes. Confirm disclosure rights first. Providers can see the public domain, application origin, network address, request time and browser headers. They may retain logs. Never approve access for sensitive cases.

The browser enforces CORS. Each list authorises just its displayed GET requests. Changing the selection clears approval. Editing or clearing the input, replacing the investigation, leaving the workspace or switching modes invalidates consent and cancels pending requests. Cancellation cannot retract a sent request. No cookies, referrer, target URL, path, query, credentials, samples, notes, API keys, proxies, retries, pagination or follow-up calls. Each response is limited to 10 seconds and 1 MiB. A failed request retains previous observations with their timestamps.

| Service | Decision and scope |
| --- | --- |
| Official registry RDAP | Reviewed [IANA](https://data.iana.org/rdap/dns.json) entries: Verisign (.com, .net), Public Interest Registry (.org), SIDN (.nl), Nominet (.uk) and Afnic (.fr). Only the matching public registered domain is requested. Other suffixes keep their available DNS/CT results and report registration as unavailable. Read selected [RDAP](https://www.rfc-editor.org/rfc/rfc9083.html) fields; no referrals, high-volume processing or marketing. |
| [SSLMate CT Search](https://sslmate.com/help/reference/ct_search_api_v1) | Limited unauthenticated personal or evaluation queries only. One page of unexpired issuances matching the root, without a subdomain search. Older certificates and disclosure dates may be missing. Review [terms](https://sslmate.com/policies/tos), [privacy](https://sslmate.com/policies/privacy) and [plans](https://sslmate.com/pricing/ct_search_api). |
| [Google Public DNS](https://developers.google.com/speed/public-dns/docs/doh/json) | Live JSON resolver, one request per selected type. Requests a zero-length client subnet. The resolver can still see the client address. Temporary and aggregated logging are described in [privacy](https://developers.google.com/speed/public-dns/privacy). [Service terms](https://developers.google.com/speed/public-dns/terms) apply. |
| [URLhaus](https://urlhaus.abuse.ch/api/), [VirusTotal](https://docs.virustotal.com/reference/public-vs-premium-api), [urlscan](https://urlscan.io/docs/search/) | No browser adapters. Key requirements, quotas and reuse restrictions do not fit account-free operation. No browser CORS access is assumed. Review [abuse.ch terms](https://abuse.ch/terms-and-conditions/), [privacy](https://abuse.ch/privacy-policy/), [urlscan terms](https://urlscan.io/terms/) and [privacy](https://urlscan.io/privacy/). No submissions or fresh scans. |
| [Internet Archive](https://archive.org/help/wayback_api.php) | The availability API describes a closest capture. Its [terms](https://archive.org/about/terms) could not be verified for this integration. No archive requests or playback in the app. |

## Browser checks

`npm run test:providers:live` is a separate, explicitly invoked network check after `npm run build:enrichment`. It never uses case data. The first script selects each reviewed RDAP, CT and DNS operation independently in the production-policy UI, confirms no provider traffic before approval and permits only the exact approved bodyless GET. It checks all ten supported DNS questions, including empty answers. The second script evaluates IANA, crt.sh and three public IP registries from an isolated fixed-origin probe page using normal CORS, omitted credentials and rejected redirects; that diagnostic allowlist does not change the application's policy. Browser commands run sequentially.

Observed on 2026-12-23 using the real production-policy UI, with no mocked provider responses:

| Provider / operation | Chromium | Firefox | WebKit | Application decision |
| --- | --- | --- | --- | --- |
| Verisign .com / .net, PIR .org, SIDN .nl, Nominet .uk, Afnic .fr | All six received | All six received | All six received | Enabled only after domain/request approval |
| Google DNS A, AAAA, CNAME, MX, NS, TXT, SOA, CAA, DS, DMARC | All ten received | All ten received | All ten received | Live DNS, separately selected; empty records remain valid responses |
| SSLMate CT | Received | Received | Received | One unauthenticated page of unexpired root-domain issuances |
| IANA DNS bootstrap | HTTP 200, CORS `*` | HTTP 200, CORS `*` | HTTP 200, CORS `*` | Reviewed entries remain bundled; no runtime bootstrap fetch |
| ARIN / RIPE / APNIC IP RDAP | All HTTP 200, CORS `*` | All HTTP 200, CORS `*` | All HTTP 200, CORS `*` | Capability verified only; no automatic IP disclosure in the app |
| crt.sh CT | Unreadable | HTTP 502, no CORS; unreadable | Unreadable | Unsupported; no adapter or app CSP permission |

The 51 UI requests were checked independently for exact consent scope, absence of cookies/referrers/bodies and no pre-approval provider traffic. The 15 separate capability probes do not alter the app allowlist. Initial probes also observed HTTP 200 and CORS `*` from the reviewed registry, Google and SSLMate services; an initial Chromium A request failed transiently, while the final A integration checks passed in all three engines. No CORS workaround is used. Service availability, records and quotas can change. WebKit required the temporary host-library launcher documented in [TESTING.md](../TESTING.md); physical mobile devices, Safari, hosted CI and deployment were not tested. See [verification results](../PROGRESS.md).

All examples are harmless public domains or fixed public resolver/registry addresses. No real investigation data is used. No provider dataset is redistributed or sublicensed. Check downstream sharing rights before exporting evidence.
