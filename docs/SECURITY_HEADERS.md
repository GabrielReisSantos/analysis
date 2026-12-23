# Policy enforcement by edition

The [policy source](../src/security/policy.ts) is consumed by Vite and embedded into the packaged launcher by the [builder](../scripts/release.py). Inspect the response as well as the document. An origin that can change the response can replace its own controls.

| Context | Document | Worker and transport |
| --- | --- | --- |
| Development | No production meta CSP. Vite needs development modules, refresh and a socket | No production guarantees. Use synthetic data only |
| Web production preview | Meta CSP before scripts, no-referrer, plus response headers below | Local preview applies the response policy to worker and assets. This is a test host |
| GitHub Pages target | Built meta CSP and referrer meta only under repository control | No repository-configured worker policy, frame-ancestors or custom HTTP header set. Inspect live responses before approval |
| Offline Edition | Same meta and actual HTTP headers from loopback | Header policy applies to the dedicated worker and all server responses. HTTP loopback has no remote transport authentication |

## Decoder worker exception

Only the hashed disassemble.worker JavaScript response in preview and the verified Offline Edition gets `'wasm-unsafe-eval'` in `script-src`. This authorizes compilation of WebAssembly within that worker. The application compiles only the package bytes pinned by the build. JavaScript eval remains blocked. Worker connections remain denied. The document and general analysis worker retain the directives below. Pages does not automatically apply a document meta policy to workers.

## Production directives

The [separate opt-in Pages build](URL_INTELLIGENCE.md) allows document connections only to the exact fixed HTTPS origins in [providers.ts](../src/security/providers.ts): the reviewed official registries, SSLMate and Google Public DNS. `npm run verify:editions` checks all three built document policies, confirms the adapters are included only in the opt-in artifact and rejects wildcard connection permissions. IANA/RIR compatibility probes do not grant those diagnostic origins permission in the app. It retains the strict worker policy in preview. Standard and packaged builds follow the policy below.

`default-src 'none'` denies unspecified types. Scripts, styles, images and worker scripts each allow only `'self'`. Connect, base URI, forms, objects, frames, media, fonts, manifest and script attributes explicitly allow nothing. There is no need for wildcard origins, data or blob image sources, external fonts, inline application styles, inline scripts or eval. Blob download links are temporary local user actions. Build-time module preloading is disabled. A standalone HTML report separately allows fixed inline CSS with all other resource types denied and no code.

| Preview and offline HTTP response | Value |
| --- | --- |
| Content-Security-Policy | Document policy plus `frame-ancestors 'none'` |
| X-Content-Type-Options | nosniff |
| Referrer-Policy | no-referrer |
| Permissions-Policy | camera=(), microphone=(), geolocation=(), display-capture=(), payment=(), usb=() |
| Cross-Origin-Opener-Policy | same-origin |
| Cross-Origin-Resource-Policy | same-origin |
| X-Frame-Options | DENY |
| Cache-Control | no-store |

Feature policy support varies by browser. Cross-Origin-Embedder-Policy is unnecessary because no shared memory or cross-origin isolation feature is used. It was left unset. Frame embedding restrictions require response headers. A worker has its own execution policy. The document specifies where to load the worker, while the worker response constrains its requests. See [CSP Level 3](https://www.w3.org/TR/CSP3/) and [automated policy checks](../tests/security/policy.spec.ts). Tests check actual returned headers, a denied document connection and a blocked same-origin worker fetch, then exercise normal workflows separately. A meta policy cannot protect against malicious allowed scripts or a replaced page.
