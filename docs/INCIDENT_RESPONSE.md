# Incident response

Stop distribution on a credible report. Separate observed facts from hypotheses, assign an owner, record UTC times, affected versions, source revisions, artifact hashes and reproduction conditions. Preserve relevant audit records with access controls. Avoid collecting samples, evidence, account secrets, browser profiles or personal content. Never ask a user to upload a production case to reproduce a fault.

| Signal | Contain and investigate | Recovery |
| --- | --- | --- |
| Suspected compromised dependency | Halt installs and workflows, identify affected lock entries, lifecycle behavior and build windows. Review registry provenance and upstream advisories. Assess runner and credential exposure | Rebuild on a clean host from reviewed replacements or an earlier trusted lock. Repeat audits, SBOM comparison, browser and archive acceptance |
| Suspected compromised deployment | Stop directing users to the origin. Authorized administrators restrict publishing, revoke exposed access and preserve provider, repository and DNS records. Compare actual served bytes and headers against trusted artifacts | Restore independently reviewed source via normal protected main review and manual approval. Verify TLS, headers, worker and all assets from a clean device |
| Unexpected communication | Stop using the build, isolate the device according to policy and preserve minimal request metadata. Determine whether the initiator is BAS, host, extension or OS. Scope affected operations and recipients | Reproduce using synthetic fixtures under independent monitoring. Patch, re-test and require review before resuming |
| Tampered ZIP or manifest | Quarantine copies and stop execution. Compare archive hashes from separate trusted channels and check signer identity, CI records and distribution mirrors | Withdraw suspect bytes. Produce a new uniquely versioned artifact with fresh verification. Do not repair a suspect package in place |
| Signing key exposure | Suspend trust in affected signatures and have the authorized key custodian revoke or disable the affected key. Establish earliest compromise and affected releases | Communicate revocation through independent authenticated channels. Verify a replacement fingerprint out of band and re-qualify from trusted source. Never transfer private keys to BAS or CI |

## Withdrawal, rollback and notice

The authorized owner should remove or disable affected links and artifacts, retain restricted forensic copies, identify affected hashes and issue a clear warning. Do not silently overwrite versions. For rollback, select the last independently trusted revision, review a revert through protected main, rerun full checks and obtain explicit deployment approval. Verify the served application and downloadable bytes afterward. Offline users receive no automatic recall.

Coordinate privacy, legal and organizational notification review based on sensitivity and plausible exposure. Tell affected users which versions and dates are in scope, what is known, what remains uncertain, how to stop use, how to identify a trusted replacement and where to report privately. Publish no customer data. Document the root cause, residual risks, owners and new regression tests before closing the incident.
