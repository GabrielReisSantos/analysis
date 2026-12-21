# Release checklist

## Local qualification

- [ ] Review the [baseline](SECURITY_BASELINE_V040.md), threat model and security changes. Record the full source SHA, source digest, version and working-tree status. Require a reviewed clean revision for production.
- [ ] Review dependencies, Actions pins, scripts and licenses. Run `npm ci --ignore-scripts` and `npm audit --audit-level=moderate`. Install reviewed Playwright engines on the build host.
- [ ] Run `npm run verify:release`. Keep the results, SHA256SUMS, SBOM, ZIP and repeat-build evidence together. Check the source state again. Any change to inputs requires rebuilding and repeating acceptance on the exact bytes.
- [ ] Check the archive from a trusted source, compare both outer checksums, extract afresh, verify inventory and inspect build metadata. Test synthetic workflows on approved physical platforms and an actually disconnected environment. Check browser, OS and extension controls independently.
- [ ] Check the intended public host separately. Review ownership, TLS, headers, allowed asset paths, CSP and worker restrictions. Record any accepted residual risk and reviewer.

## Publication boundary

- [ ] Require protected main, required reviews, authorized signers, hardware-backed account authentication and restricted environments. Never use development artifacts or broadly scoped deployment tokens.
- [ ] Run `npm run verify:production`. It must reject this unsigned development edition. A separate reviewed production process is required before lifting that gate. Never relabel unsigned bytes.
- [ ] For an authorized future release, complete [manual signing](RELEASE_SIGNING.md) and independently verify the fingerprint, signature, manifest and exact files. Record an explicit publication decision. The candidate workflow uploads only temporary Actions artifacts.
- [ ] After authorization only, publish or deploy using the reviewed commit and approved environment. Re-download, verify hashes and inspect the deployed origin. Keep the last trusted release and [incident plan](INCIDENT_RESPONSE.md) available.

No box here constitutes an approval or a hosted action.
