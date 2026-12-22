# Verify before running anything

**1.5.2 local builds are unsigned development artifacts.** There is no approved production signature, signing identity or published download. For an unsigned build obtain a trusted checksum through an independent channel or review and rebuild the source yourself. Do not treat an unverified download as trusted. Do not run tools from the archive to decide whether to trust the archive.

## Before extraction

Use trusted system utilities in the download directory. Obtain the archive, external SHA256SUMS, companion CycloneDX file and, for a signed release, SHA256SUMS.asc. Inspect the manifest as plain text and check the exact version and filenames. Verify the expected **primary** OpenPGP fingerprint through an independently authenticated channel. Never trust a key ID, key bundled with the ZIP or an unverified keyserver result alone.

```sh
gpg --show-keys --with-fingerprint reviewed-public-key.asc
gpg --import reviewed-public-key.asc
gpg --no-auto-key-retrieve --status-fd 1 --verify SHA256SUMS.asc SHA256SUMS
```

Import only after the fingerprint matches. Use an isolated verification keyring if appropriate. Require a successful exit, a valid signature tied to the expected full fingerprint (check the primary key for signing subkeys), and acceptable revocation and expiry status. Missing, invalid, expired or unexpected signatures fail a signed release check. Verify the **ZIP bytes** against the trusted manifest before extracting.

Linux

```sh
sha256sum Binary-Analysis-Studio-v1.5.2-offline.zip
sha256sum --check SHA256SUMS
```

macOS

```sh
shasum -a 256 Binary-Analysis-Studio-v1.5.2-offline.zip
shasum -a 256 -c SHA256SUMS
```

Windows PowerShell

```powershell
Get-FileHash -Algorithm SHA256 .\Binary-Analysis-Studio-v1.5.2-offline.zip
Get-FileHash -Algorithm SHA256 .\Binary-Analysis-Studio-v1.5.2.cdx.json
Get-Content .\SHA256SUMS
```

Compare all 64 hexadecimal digits for the correct filename. The external manifest covers both the ZIP and SBOM. The internal manifest covers extracted files except itself. Extract only a verified archive into a fresh directory, enter its versioned folder, and run `python3 -I -B launcher/serve.py --verify` (Windows `py -3 -I -B launcher/serve.py --verify`). This checks for missing, modified, extra and linked files. On any failure stop, quarantine the copy and obtain a fresh trusted distribution. Never edit the expected hashes to make a check pass.

## Maintainer-only future signing ceremony

Only after a distinct release review and approval, on a controlled workstation, validate the exact candidate and external SHA256SUMS. Use an independently managed key or a compatible hardware token through GnuPG. Keep all private material outside the repository and CI. Select the reviewed full fingerprint. From the release directory run these commands manually, substituting the public fingerprint.

```sh
gpg --armor --detach-sign --local-user REVIEWED_FULL_FINGERPRINT --output SHA256SUMS.asc SHA256SUMS
gpg --no-auto-key-retrieve --verify SHA256SUMS.asc SHA256SUMS
```

Do not sign the current development package as production. The development builder always marks artifacts unsigned and the production eligibility command rejects them. A detached signature never changes that embedded designation. A future release must separately review its status, provenance and approval gate. Distribute the verified manifest, signature and checksummed files unchanged and publish the fingerprint independently.

A checksum identifies bytes. A signature demonstrates control of a signing key. An authenticated fingerprint binds that key to the expected identity. None establishes that the software was independently reviewed or is safe.
