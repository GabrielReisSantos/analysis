# Binary Analysis Studio

**BAS 0.2.0** is a local, read-only static file inspector by [Gabriel Reis Santos](https://gabrielreissantos.com). Runs in a desktop or mobile browser without an account or analysis service. Intended for local evaluation. No production release has been authorized.

_Offense by curiosity. Defense by design._

## Run locally

Use Node.js 24.14 or newer and npm. From the repository root, run the following commands.

```sh
npm ci --ignore-scripts
npx --no-install playwright install chromium
npm run dev
```

Open the loopback address Vite prints. For the production policy, run `npm run build` followed by `npm run preview`. Use HTTPS or localhost for Web Crypto. Opening index.html directly from disk is unsupported. Use only harmless synthetic fixtures for testing. Do not select sensitive files on a development server.

1. Choose **Try Sample** to generate a deterministic training record, or drag one file up to 32 MiB into the workspace. A new file replaces all current results and notes.
2. Check File Information for format evidence, extension consistency, browser metadata and SHA-256/384/512. Paste a trusted hexadecimal digest to compare.
3. Filter Strings or IOC Explorer. Click a value for context or its offset for Hex Explorer. Use the Inspector to compare numeric interpretations. The Entropy chart links block ranges to the same selection.
4. Save a range and annotate it in Notebook. Export selected evidence as JSON only when appropriate. Clear Session drops in-app state. It cannot revoke downloaded copies or clear the system clipboard.

The analysis engine has no third-party runtime dependencies. All parsed content is untrusted. No provider, API key, model or external lookup is enabled. See [privacy](PRIVACY.md), [security](SECURITY.md) and [limitations](KNOWN_LIMITATIONS.md).

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Strict type check and production bundle in dist |
| `npm run preview` | Serve the current production bundle |
| `npm run lint` | ESLint for application, tests and config |
| `npm run typecheck` | TypeScript without output |
| `npm test` or `npm run test:unit` | Non-interactive Vitest suite |
| `npm run test:e2e` | Chromium workflows on existing dist |
| `npm run test:privacy` | Chromium network, storage and reset checks on dist |
| `npm run test:performance` | Sequential sizes, cancellation, retained memory sample and switching on dist |
| `npm run verify` | Lint, unit tests, type check, build, browser and privacy suites in order |

## Project guide

- [Architecture](ARCHITECTURE.md), [threat model](THREAT_MODEL.md), [dependencies](DEPENDENCIES.md)
- [Testing](TESTING.md), [deployment](DEPLOYMENT.md), [change history](CHANGELOG.md)
- [Progress](PROGRESS.md), [roadmap](ROADMAP.md), [contributor instructions](AGENTS.md)

Repository [GabrielReisSantos/analysis](https://github.com/GabrielReisSantos/analysis) · [MIT license](LICENSE).
