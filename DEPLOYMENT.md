# Manual deployment runbook

No deployment or repository configuration was performed. The intended origin is https://analysis.gabrielreissantos.com/ with Vite base /, static dist assets and hash routes. The repository subpath /analysis/ is unsupported. Do not publish without separate explicit approval.

## Configuration after authorization

1. Review the [GitHub Pages workflow guidance](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and [custom subdomain instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site). Verify domain ownership and access controls before connecting a host.
2. In the repository’s Settings → Actions → General, allow the pinned official actions and use read-only default token permissions. Require review for changes to workflows, the lockfile and deployment configuration. In Settings → Rules → Rulesets protect main against unauthorized pushes and require CI / verify and Security and dependency review / review to pass before merging.
3. In Settings → Pages → Build and deployment, choose GitHub Actions. Configure the custom domain as analysis.gabrielreissantos.com. The public/CNAME file alone does not configure a custom-workflow deployment. Have the domain owner verify the analysis subdomain CNAME resolves to GabrielReisSantos.github.io without a repository path. Do not change Cloudflare, portfolio or other application settings as part of this work. Wait for successful domain verification and certificate provisioning, then select Enforce HTTPS.
4. In Settings → Environments → github-pages, restrict deployments to main, require designated reviewers and prevent self-review where available. If the required approval controls are unavailable, leave production deployment disabled until an equivalent process is reviewed.
5. After release approval and review of the exact main commit, open Actions → Approved Pages deployment → Run workflow. Select main and enter its approved full SHA. The dispatch checks the branch and SHA, reinstalls from the lockfile with scripts disabled, audits dependencies, runs `npm run verify` for the strict production build and then `npm run test:enrichment` for the opt-in web build. It checks the latter’s meta CSP, stages the tested `dist-enrichment` as `dist`, checks CNAME and uploads only that directory. The workflow never runs live provider checks. Only the environment-gated deploy job receives Pages write and OIDC permissions. No development branch deploys automatically.
6. Verify HTTPS, domain, CSP, root worker asset, navigation reloads, sample analysis, resets, downloads and request destinations on the served build. Stop on any unexpected origin. For rollback, review a revert via the normal protected main process and manually approve the corrected SHA. Never rewrite history.

## Hosting boundaries

GitHub Pages does not expose a general repository-defined response-header configuration. The build supplies a meta CSP and referrer policy. Meta CSP cannot implement frame-ancestors, reporting-only policies or a separate worker response policy. See [CSP Level 3](https://www.w3.org/TR/CSP3/). Verify the effective headers at the live origin. Re-test origin isolation and denial of unapproved requests after any change. Never rely on a front-end environment variable to protect secrets.

## Candidate and repository controls

Require protected main, CI, dependency and offline acceptance checks, review by another maintainer where practical, signed commits, restricted workflow permissions, MFA and hardware-backed authentication. Restrict github-pages and release-candidate environments to reviewed main commits. The manual candidate workflow verifies the exact SHA and stores only an unsigned seven-day Actions artifact. It does not publish. See [release checklist](docs/RELEASE_CHECKLIST.md).
