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
