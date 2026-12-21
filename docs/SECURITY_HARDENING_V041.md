# 0.4.1 engineering report · unsigned local development

The [0.4.0 baseline](SECURITY_BASELINE_V040.md) passed 242 checks. Both production editions use the same local engines. This milestone added an explicit local policy, enforced preview and launcher response headers for documents and workers, a security center, sanitized diagnostics, case backup preview, report exclusions and confirmation, deterministic packaging, an SBOM, inventory verification and an independent browser test of the extracted ZIP. Removed unused preload behavior and launcher hostname resolution. No dependency changes, public release, signing, production deployment, account changes or independent certification.

| Aspect | Development | Web Edition | Offline Edition |
| --- | --- | --- | --- |
| Connectivity | Vite loopback and HMR | Host required for startup and possible worker loads | Local loopback only |
| Processing | Browser workers | Browser workers | Browser workers |
| Communications | Module loads and development socket | Same-origin assets only | Fixed local asset map |
| Storage | Volatile plus explicit user copies | Same | Same |
| Headers | Development defaults | Meta and referrer. Preview also sets response controls | Full response set including worker CSP |
| Runtime | Node, npm, installed tools and browser | Browser on HTTPS or localhost | Python 3.10+ and browser |
| Verified | Build and type checks | Linux production preview | Extracted ZIP on Linux |
| Limits | Synthetic testing only | Hosting and worker headers unverified | No physical isolation, macOS or Windows certification |

## Evidence

`npm run typecheck` and `npm run verify:release` passed. Web checks comprised 116 unit, 78 end-to-end, 57 privacy, 9 policy and review, and 3 performance tests. Offline acceptance ran 147 browser tests (49 per engine), 38 HTTP checks and five inventory rejection cases. Chromium 156, Firefox 157 and WebKit WPE 27.2 all passed on Linux. No unexpected analysis transfers were observed. Intentional CSP probes were blocked. Session checks covered storage, late results, history, file inputs and object URL revocation. See [network evidence](NETWORK_PRIVACY.md), [lifecycle](DATA_LIFECYCLE.md), [headers](SECURITY_HEADERS.md), [benchmarks](PERFORMANCE_V041.md) and [offline procedure](OFFLINE_VERIFICATION.md).

The local output `release/Binary-Analysis-Studio-v0.4.1-offline.zip` had SHA-256 `07535cd82c502e412f471cb80434770328a9401de3ee4f233f0ee6306e0def57`. Companion inventory `release/Binary-Analysis-Studio-v0.4.1.cdx.json` covers 167 locked dependencies. The [supply chain review](SUPPLY_CHAIN_REVIEW.md) recorded zero npm advisories. Two [fresh builds](REPRODUCIBLE_BUILDS.md) matched the modified snapshot. `npm run verify:production` rejected the unsigned package as required.

## Running and release decisions

Use `npm ci --ignore-scripts`, `npx --no-install playwright install --with-deps chromium firefox webkit` and `npm run verify:release`. On the documented Linux test host first set `export BAS_WEBKIT_EXECUTABLE=/tmp/bas-webkit/launch`. For trusted extracted packages run `python3 -I -B launcher/serve.py --verify` then `python3 -I -B launcher/serve.py`, substituting `py -3` on Windows. Open the printed URL and stop with Ctrl+C.

CI checks the lock and both editions. Candidate generation is a separate manual main/SHA-gated Actions artifact operation. The manual Pages job alone has deployment permissions. Hosted jobs have not run here. Redaction remains heuristic. Compromised hosts, saved outputs, unverified operating systems and privilege boundaries remain risks. Follow the [release checklist](RELEASE_CHECKLIST.md), [signing ceremony](RELEASE_SIGNING.md) and [incident plan](INCIDENT_RESPONSE.md). Suggested commit is `feat: harden local privacy and verify an offline distribution`. Next came local URL inspection.
