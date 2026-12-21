# Security policy

This development build supports static inspection only. Keep the browser updated and use a trusted origin or isolated loopback environment. Follow organizational handling rules. Never use live malware, customer files or real credentials during development. For a security issue, use a private repository security report if available or contact the maintainer privately through gabrielreissantos.com. Share minimum synthetic reproduction steps. Do not post private samples, secrets or evidence in public issues.

## Production controls

The production HTML has a restrictive meta Content Security Policy before scripts and stylesheet imports.

| Directive | Reason |
| --- | --- |
| default-src 'none' | Deny unlisted resource classes |
| script-src 'self' | Load bundled JavaScript from this origin only |
| style-src 'self' | Load built CSS without inline style permission |
| worker-src 'self' | Load the compiled same-origin analysis worker |
| img-src 'self' | Local logo and favicon |
| connect-src 'none' | Deny document fetch, XHR, sockets and beacon connections |
| base-uri 'none', form-action 'none', object-src 'none' | Reject base changes, form submissions and embedded plug-ins |

A no-referrer meta policy limits referrer disclosure. Development HMR uses Vite’s own server without the production meta policy. Verify the built output. A document meta policy cannot supply all HTTP response protections, constrain top-level navigation, prevent origin compromise or automatically impose a worker response policy. Worker source contains no network operations. See [deployment](DEPLOYMENT.md).

## Review checklist

Use only fixed worker entry points. Never execute, inject or auto-open content. Reject unsafe offsets, cap iteration and DOM work, test truncated and overlapping structures, keep error text independent of file contents, and enforce cancellation before replacing a case. Validate lockfile changes and immutable Actions references. Verify on harmless fixtures, inspect requests and storage, and confirm the hosted response before approving any release. There has been no independent security audit.

## 0.3 control review

The picker and worker enforce the 32 MiB cap. The shared reader validates safe integers and checks length against remaining file bytes. The parsers apply additional table, name, symbol, diagnostic and cumulative entropy budgets. Virtual addresses are never used directly as array indexes. Each worker has a 60-second timeout and generation number. Secondary jobs verify the original SHA-256 before returning new evidence. Failure messages avoid disclosing file contents. A digest match provides continuity within a case and says nothing about provenance.

Evidence is displayed as inert text. BAS does not execute files, load named libraries, follow indicators or inspect signature trust. The browser grants access to the selected file. Copy requests a clipboard write only on user action. No clipboard read permission is required by BAS. Downloads use a locally created JSON Blob, a fixed output name and immediate URL revocation. Reports, notes and clipboard contents may be sensitive. See [privacy](PRIVACY.md) for verification limits.

CI and dependency review have read-only repository access. Checkout does not retain Git credentials. Dependencies are locked with integrity metadata and installed with scripts disabled. The security workflow checks registry, license, checksum and install hooks and runs npm audit. Workflow steps use full action SHAs. Pull requests receive no configured application secrets. The separate Pages workflow requires manual dispatch against the exact reviewed main SHA. Verification runs before artifact upload. Only the deploy job has Pages write and OIDC permissions. Repository settings, environment protection and hosted headers still require independent confirmation. No hosted job was triggered by this review.
