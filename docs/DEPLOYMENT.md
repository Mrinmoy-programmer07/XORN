# Deploying XORN on Vercel

Phase 12 remains **PARTIAL PASS** with limits in the release record. Account-owned production site https://xorn.vercel.app passed public read-only smoke and separately approved Varial execution on December 20, 2026. Transaction c19f2a24763987b8ae5b9750a2f17e286c9a61cf93b22d805d067ca3ff541a5a independently confirms the user-approved 20-base-unit transfer and matching event at ledger 6347670; Activity and balance refresh were user-confirmed. A local production build is not public deployment evidence. See [machine-readable status](release-status.json) for verified URLs; null means pending.

## Configure the project

Use Node 24 and npm 11. Run from the repository root, not packages/sdk. The root lockfile and workspace SDK sources are required. `vercel.json` selects Next.js, `npm ci --include=dev`, `npm run build` and a 60-second API function limit. The prebuild hook builds the standalone SDK. APIs use the Node runtime; do not select Edge or a static export. No database or signing identity is required.

The production app was deployed from the current local working tree, not a Git push. The prepared release changes remain uncommitted/unpushed. Importing GitHub before an authorized push will build the older remote revision. CLI deployment can build the current working tree without a push. Do not commit .env.local, .vercel, credentials or build output.

For an account-owned deployment, open PowerShell in the project:

```powershell
npx --yes vercel@69.5.1 login
npx --yes vercel@69.5.1 whoami
npx --yes vercel@69.5.1 link
```

Complete the browser login yourself. Choose your team and a new or intended XORN project; leave the root directory as `.`. Never send account tokens or wallet credentials in chat. In the Vercel dashboard, confirm Node 24, then set the following **Production** environment variables before deployment:

| Name                                  | Value                                                    |
| ------------------------------------- | -------------------------------------------------------- |
| XORN_NETWORK                          | TESTNET                                                  |
| STELLAR_RPC_URL                       | https://soroban-testnet.stellar.org                      |
| STELLAR_HORIZON_URL                   | https://horizon-testnet.stellar.org                      |
| STELLAR_REQUEST_TIMEOUT_MS            | 8000                                                     |
| STELLAR_MAX_XDR_BYTES                 | 65536                                                    |
| XORN_REGISTRY_CONTRACT_ID             | CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE |
| XORN_DEMO_SOURCE_ADDRESS              | GDC347XD3YFOE4V53HZUEEXCBRL3AUAASZE7U6WPBFKHVXWRZBXI2YY5 |
| XORN_DEMO_RECIPIENT_ADDRESS           | GBM5YYLSZOKQ25AVT3VWT3C2NIKTYPVFXOBW7GHK5KDVVPJRWLHIMZUH |
| XORN_DEMO_ALTERNATE_RECIPIENT_ADDRESS | GAALEWRZOASJQRPYGGKB54YL7CJAKYYUIDYWRXS6DBOAB634EKF3GGY3 |
| XORN_DEMO_TOKEN_CONTRACT              | CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC |
| XORN_REVIEW_SECRET                    | Your separately generated secret, described below        |

Generate the review secret locally with a cryptographic generator, then privately paste it into a sensitive, server-only Vercel environment variable:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

This prints a secret: do not record/share that terminal output. Use the same value across the project's server instances. Never use a NEXT_PUBLIC prefix or a predictable default. Rotation invalidates outstanding reviews. Missing/invalid configuration intentionally disables execution artifact issuance; read-only exploration remains available. No Stellar private key, wallet seed or CLI identity belongs in Vercel.

Leave XORN_DEVELOPER_ORIGINS unset for same-origin browser access. If an external integration needs it, allow only its exact HTTPS origin. This is an analysis-only CORS setting, not authentication. Leave live-test flags out of production configuration.

```powershell
npx --yes vercel@69.5.1 deploy --prod
```

Only record the HTTPS URL actually returned after a successful build. Inspect deployment logs privately and verify they contain no request bodies, signed envelopes or secrets. Ensure judges can open the production URL without Vercel login. Review platform time/body limits, clock synchronization, log retention and infrastructure abuse protection. Application quotas/deduplication are process-local, not a distributed rate limiter or durable single-use review store.

## Optional temporary deployment

**Actual attempt on December 20:** Vercel refused temporary deployment for this project/attempt and required login. No deployment URL was returned; use the account-owned login steps above. The following describes provider capability, not successful XORN hosting.

Vercel CLI also supports `npx --yes vercel@69.5.1 deploy --temporary` while logged out and before linking a project. It builds locally and creates an expiring production deployment. The CLI returns a public application URL, a private ownership-claim URL and an expiration. Keep the claim URL private: anyone with it can take ownership. Claim the project into your account before expiry, then log in for future deployment/configuration. An unclaimed temporary site does not satisfy lasting hackathon availability. See [official CLI deployment guidance](https://vercel.com/docs/cli/deploy) and [claim instructions](https://vercel.com/docs/deployments/claim-deployments).

Do not deploy existing .env.local through the source bundle. .vercelignore excludes environment files and credentials. Temporary deployment configuration must still provide the exact Testnet settings and an independently generated server review secret, without printing it in logs. If the provider refuses an anonymous framework build, use the account-owned steps above; never switch networks or remove security gates.

## Verify the actual public host

Replace the example origin below with the deployment's actual HTTPS origin:

```powershell
npm run test:deployment -- https://YOUR_VERIFIED_ORIGIN
```

This performs real HTTP route, redirect, API envelope, RPC identity, registry, SDK and invalid-input checks. It never signs or broadcasts. `--local` explicitly labels a localhost rehearsal and cannot establish public deployment success.

Set public live-test inputs in the local shell, not the production app:

```powershell
$env:XORN_TEST_BASE_URL='https://YOUR_VERIFIED_ORIGIN'
$env:STELLAR_TEST_ACCOUNT='GDC347XD3YFOE4V53HZUEEXCBRL3AUAASZE7U6WPBFKHVXWRZBXI2YY5'
$env:STELLAR_TEST_RECIPIENT='GBM5YYLSZOKQ25AVT3VWT3C2NIKTYPVFXOBW7GHK5KDVVPJRWLHIMZUH'
$env:XORN_SDK_LIVE='1'
$env:XORN_PLAYGROUND_LIVE='1'
$env:XORN_REGISTRY_LIVE='1'
$env:XORN_REGISTRY_CONTRACT_ID='CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE'
npm run test:stellar:live
```

Some adapter tests call the official RPC directly; API/SDK tests and the HTTPS-only deployment.test.ts exercise XORN_TEST_BASE_URL. That test runs all six scenarios through the public Playground API and authenticates/validates an unsigned server review, including source presign checks and altered tag/body/intent rejection, without a wallet/signature/broadcast. Read the actual test output and distinguish them. Registration probing additionally requires XORN_REGISTRY_PROBE=1 and simulates only. A positive stored-record test needs a genuinely registered public author/fingerprint pair; never substitute a fixture. Accounts may require operator maintenance after a Testnet reset. XORN never funds, restores or replaces transactions automatically.

Manual public-host gates remain separate: [wallet test guide](manual-wallet-testing.md), connection/disconnection, current balances, independent intent editing, mismatch blocking, expiry while approving, receipt/Activity/balance refresh, desktop/keyboard behavior and RPC outage messaging. A new signature and a new submission each need their own explicit user approval. Do not reuse an old approval. A historical receipt does not certify a new deployment's extension integration.

After verification, update README, release-status.json, IMPLEMENTATION.md and release-readiness.md with the actual URL, date and outcomes. Do not mark Phase 12 complete or create the conditional release commit/tag while these gates remain pending. Never push or publish a release without authorization.

## Testnet reset or registry outage

Use [contract-deployment.md](contract-deployment.md) to build/test, obtain a separate deployment approval, deploy manually and independently verify the new Wasm hash, instance/schema and creation transaction. Update the manifest and production contract variable together, redeploy and repeat public checks. Missing/archived records are not proof of absence or a safety verdict. Demo registration requires separate approval; XORN's website has no registry signing path.
