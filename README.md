# XORN - Transaction Security Infrastructure for Stellar

**Know what you sign, before you sign.**

Stellar Testnet only | Varial Wallet | Soroban | Open / Builder Tools | MIT

## Project overview

XORN is a desktop-first workspace and developer toolkit for inspecting Stellar transactions, simulating supported Soroban behavior and comparing the evidence with independently declared intent. Users can explore the Inspector, Playground, Developer Hub and registry without a wallet or developer account.

**Release status: PARTIAL PASS.** [Public application](https://xorn.vercel.app): account-owned Vercel production deployment verified by real HTTPS API/SDK/Playground checks and a separately approved Varial transfer with independently confirmed receipt. Remaining interactive/accessibility checks, video and committed registry demonstration are documented in [release readiness](docs/release-readiness.md) and [machine-readable status](docs/release-status.json).

## The problem

A signature can authorize more than its description suggests. Raw XDR, nested authorization requests, token amounts and resource fees are hard to interpret. Successful simulation alone does not show that a transaction matches what a user intended.

## Our solution

Capture expectations separately, inspect the actual payload, simulate through a verified Testnet RPC and evaluate deterministic evidence-backed rules. Explain discrepancies and uncertainty before requesting a wallet signature. Signing and submission require two separate explicit approvals, with server-side validation of the exact reviewed body.

## Key features

- Wallet-free structural XDR inspection with explicit unsupported coverage.
- Verified native XLM SAC unsigned construction, exact base-unit amounts and real simulation.
- Corroborated movement evidence, requested authorization trees, diagnostic/resource-fee context.
- Sixteen deterministic intent/security checks, immutable intent snapshots and fail-closed eligibility.
- Authenticated short-lived reviews; exact signed-body/signature/account/freshness enforcement.
- Narrow native-XLM Testnet execution, actual confirmation, receipts and bounded metadata Activity.
- Six predefined live, simulation-only Playground scenarios using operator-controlled public accounts.
- Unpublished standalone TypeScript SDK, versioned advisory API, examples and live API console.
- Deployed Soroban registry with author-authorized fingerprint records and read-only website verification.

## How XORN works

1. Declare source, recipient, asset, exact amount, outflow/fee limits and permitted scope independently.
2. Construct or decode unsigned XDR and verify Testnet/network/asset identity.
3. Obtain real simulation evidence; retain failed, missing, unsupported and restoration outcomes honestly.
4. Compare movement, authorization, fee, identity, integrity and freshness evidence with intent/policy.
5. If the supported review is eligible, explicitly approve Varial signing of that exact payload.
6. Validate the returned signature/body server-side, then separately approve Testnet submission.
7. Track the original hash until network-confirmed evidence is available; show receipts and refresh balances.

NO_FLAGS means no detected flags within supported scope. It never guarantees safety or future execution.

## System architecture

```mermaid
flowchart TD
  Intent["Independent user intent and restrictive policy"] --> Builder["Unsigned transaction preparation"]
  Wallet["Varial public account / Testnet validation"] --> Builder
  Builder --> Simulation["Verified Testnet RPC simulation"]
  Simulation --> Evidence["Asset movement / requested authorization / diagnostics"]
  Intent --> Rules["Deterministic intent validation and 16 security rules"]
  Evidence --> Rules
  Rules --> Gate{"Complete, fresh, supported NO_FLAGS review?"}
  Gate -->|No| Blocked["Blocked or inconclusive; explain evidence"]
  Gate -->|Yes| Artifact["Server-authenticated exact-payload review"]
  Artifact --> Approval1["Explicit user signing approval"]
  Approval1 --> Varial["Varial signature only"]
  Varial --> Signed["Server verifies exact body, signature, account and freshness"]
  Signed --> Approval2["Separate explicit submission approval"]
  Approval2 --> Submit["Dedicated Testnet RPC submission"]
  Submit --> Confirm["Network confirmation / receipt / Activity"]
  Rules -.-> Public["Analysis-only API and standalone SDK"]
  Registry["User-authorized CLI fingerprint registry"] -.-> Read["Read-only website lookup; never execution permission"]
```

Next.js routes/components remain thin; domain engines do not depend on React or HTTP handlers. Read-only, simulation and gated execution adapters are separate. [Architecture](docs/architecture.md) | [security model](docs/security-model.md) | [execution lifecycle](docs/secure-execution.md).

## Screenshots

Actual local production-build captures; startup/empty states, not fabricated security findings or public-host wallet evidence. Capture details: [screenshots](docs/screenshots/README.md).

<details>
<summary>Overview | 1440px desktop</summary>

![XORN overview startup state](docs/screenshots/overview.png)

</details>

<details>
<summary>Wallet-free Inspector | 1440px desktop</summary>

![XORN wallet-free Inspector](docs/screenshots/inspector.png)

</details>

<details>
<summary>Developer Hub and verified registry identity | 1280px desktop</summary>

![XORN Developer Hub](docs/screenshots/developers.png)

</details>

## Stellar and Soroban integration

The official Stellar SDK is pinned at17.5.0. RPC/Horizon are restricted to official public Testnet endpoints and actual RPC identity is checked. Networks.TESTNET determines construction/hashing/signature context; unsigned XDR cannot identify its own network.

Full analysis/execution is limited to one direct native XLM SAC transfer between standard G-accounts, with matching source-account authorization and one supported master-key signature. Fees, amounts and comparisons use exact integer strings/BigInt; native precision is seven decimals. Broader structural decoding does not grant broader execution support. [Integration details](docs/stellar-integration.md).

## Varial Wallet integration

The official @stellar/varial-sdk7.0.0 provides public-account permission, account/network monitoring and explicitly approved envelope signing. Credentials remain inside the extension. Connection is not signing approval; signing is not submission approval. Changes/expiry invalidate pending reviews. Inspector/Playground/SDK/registry lookup never require wallet access.

Install the Varial desktop extension and switch to Stellar Testnet for Secure Transactions. [Wallet behavior and manual checks](docs/wallet-integration.md) | [manual verification](docs/manual-wallet-testing.md). The user verified public-host connection/balances/reconnect, eligible review, separate signing/submission and matching Activity/balance refresh. The approved 20-base-unit transfer was independently confirmed at ledger 6347670; remaining rejection/expiry/cross-browser checks are distinguished from this successful path.

## Deployed smart contract address

**XORN Security Attestation Registry | Stellar Testnet**

```text
CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE
```

[View contract](https://stellar.expert/explorer/testnet/contract/CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE) | [creation transaction](https://stellar.expert/explorer/testnet/tx/09007859d1fba12570f749220951af8b5e3052b60c7bf4dd009c42a4f3aa80bd) | [public manifest](contracts/xorn-registry/deployments/testnet.json) | [Rust source](contracts/xorn-registry/src/lib.rs).

Schema1, deployment ledger6334957,2026-12-19T16:40:40Z. Independently fetched3532-byte Wasm SHA-256: `e6b431da9ceb3c0fad708ede0e3fe53d304772bfa968b4f83e88aff2ea02104a`.

register_review requires native author authorization and stores a persistent author/fingerprint pair; duplicates preserve the original record. Public get_review/verify_review/version methods have no author requirement. Records can archive; TTL/rent, restoration and Testnet resets affect availability. Website lookup reports absent-or-archived as unknown.

Any author can register a fingerprint under their own authorized address. This records authorship/registration, **not XORN endorsement, report truth or transaction safety**. It never bypasses execution controls. Registration on the website is unsupported; separately approved developer CLI registration remains outside the transfer-only wallet pipeline. [Registry semantics](docs/security-registry.md) | [reset/redeployment runbook](docs/contract-deployment.md).

## Developer API and SDK

The MIT @xorn/sdk0.1.0 package is ESM/TypeScript, locally packable and unpublished. Zod is its sole runtime dependency; no React/Next/Varial dependency or execution method. Build/pack locally:

```sh
npm run sdk:build
npm run sdk:test
npm run sdk:pack
```

Install the resulting .impeccable/review/xorn-sdk-0.1.0.tgz in an independent application. Five advisory methods: health, getCapabilities, decode, simulate, analyze. Amounts are decimal base-unit strings; intent is supplied independently. Reports expose no execution artifact.

| Endpoint                  | Purpose                                               |
| ------------------------- | ----------------------------------------------------- |
| GET /api/v1/health        | Public API/RPC readiness                              |
| GET /api/v1/capabilities  | Versions, supported scope and actual rule definitions |
| POST /api/v1/decode       | Structural decoding                                   |
| POST /api/v1/simulate     | Supported unsigned Testnet simulation                 |
| POST /api/v1/analyze      | Existing intent/security engine, analysis-only        |
| GET /api/registry/info    | Verified registry identity/version/availability       |
| POST /api/registry/verify | Strict public author/fingerprint lookup               |

[API reference](docs/api-reference.md) | [SDK reference](docs/sdk-reference.md) | [integration guide](docs/integration-guide.md) | [runnable examples](examples/README.md). /developers contains a same-origin console; /developers/source exposes fixed public SDK source files. Public quotas are process-local, not distributed/per-IP protection.

## Technology stack

Next.js16.5.1 App Router, React19.3.1, strict TypeScript5.9.3, Tailwind4, shared UI components, Geist, Lucide, React Three Fiber/Three.js, Zod4.6.7, Stellar SDK17.5.0 and Varial SDK7.0.0. Vitest/Testing Library, ESLint and Prettier. Registry: Rust1.100.1, Soroban SDK30.1.0, Stellar CLI30.1.0, wasm32v1-none. Application runtime: Node 24/npm11.

## Local installation

```sh
git clone https://github.com/Mrinmoy-programmer07/XORN.git
cd XORN
npm ci
```

Copy .env.example to ignored .env.local (`Copy-Item .env.example .env.local` in PowerShell or `cp .env.example .env.local` in a POSIX shell), then run:

```sh
npm run dev
```

Use the URL printed by Next.js. Production rehearsal: `npm run build` then `npm start`. /scanner permanently redirects to /inspector. Eight destinations: Overview, Transactions, Inspector, Activity, Playground, Developer Hub, Documentation and Settings. No wallet/developer account is needed for read-only exploration. The latest prepared release changes remain local until an explicitly authorized push; verify repository revision before reproducing them.

## Environment variables

Only XORN_REVIEW_SECRET is sensitive; create it locally from 32 cryptographically random bytes and set it as a server-only production secret. Never prefix it NEXT_PUBLIC, commit it or put CLI/wallet credentials in application configuration. Missing/invalid secret disables review artifacts while preserving read-only functionality.

| Variable                                                   | Value / purpose                                                                      |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| XORN_NETWORK                                               | TESTNET only; default TESTNET                                                        |
| STELLAR_RPC_URL                                            | https://soroban-testnet.stellar.org only                                             |
| STELLAR_HORIZON_URL                                        | https://horizon-testnet.stellar.org only                                             |
| STELLAR_REQUEST_TIMEOUT_MS                                 | 8000 default;100-30000                                                               |
| STELLAR_MAX_XDR_BYTES                                      | 65536 default;1024-65536                                                             |
| XORN_REVIEW_SECRET                                         | Server-only canonical base64url encoding of 32 random bytes; shared across instances |
| XORN_REGISTRY_CONTRACT_ID                                  | Verified C-address above; required for registry UI/API availability                  |
| XORN_DEMO_SOURCE_ADDRESS                                   | Operator-controlled funded public Testnet source                                     |
| XORN_DEMO_RECIPIENT_ADDRESS                                | Operator-controlled intended public Testnet recipient                                |
| XORN_DEMO_ALTERNATE_RECIPIENT_ADDRESS                      | Third controlled Testnet address for mismatch scenario                               |
| XORN_DEMO_TOKEN_CONTRACT                                   | Verified native XLM SAC, CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC    |
| XORN_DEVELOPER_ORIGINS                                     | Optional exact HTTPS analysis CORS origins; unset for same-origin browsers           |
| STELLAR_TEST_ACCOUNT / STELLAR_TEST_RECIPIENT              | Optional public live-test inputs; not application signing accounts                   |
| STELLAR_TEST_TRANSACTION_HASH                              | Optional genuine retained confirmation for read-only live receipt test               |
| XORN_TEST_BASE_URL                                         | Explicit backend origin for opt-in live tests                                        |
| XORN_SDK_LIVE / XORN_PLAYGROUND_LIVE / XORN_REGISTRY_LIVE  | 1 enables corresponding read-only live checks                                        |
| XORN_REGISTRY_PROBE                                        | 1 enables unsigned registration simulation; never commits a record                   |
| XORN_REGISTRY_TEST_AUTHOR / XORN_REGISTRY_TEST_FINGERPRINT | Public already-registered pair for optional positive live lookup                     |
| XORN_DEMO_AUTH_CONTRACT                                    | Unused reserved educational configuration; not required or executed                  |

Public demo values are supplied in .env.example. Operators must verify funding/availability; XORN never funds/restores automatically. Application liveness is /api/health; actual RPC readiness is /api/stellar/health. [Vercel environment/deployment instructions](docs/DEPLOYMENT.md).

## Testing

```sh
npm run lint
npm run typecheck
npm run format:check
npm run test
npm run sdk:test
npm run sdk:pack
npm run build
```

Registry from contracts/xorn-registry: `cargo test --locked`, `cargo fmt --check`, `stellar contract build --manifest-path Cargo.toml --out-dir target/wasm`. Included Cargo.lock and pinned toolchain make dependencies reproducible. No signing credentials are needed for tests/build.

Live network checks require explicit public inputs/flags above: `npm run test:stellar:live`. They do not sign or submit. Public-host smoke: `npm run test:deployment -- https://YOUR_VERIFIED_ORIGIN`; local rehearsal requires `http://localhost:3101 --local` and is labeled LOCAL_REHEARSAL, never public deployment proof. [Regression/rule matrix](docs/test-matrix.md) | [actual verification history](IMPLEMENTATION.md).

## Security model and limitations

XORN is a Testnet assistant, not a complete smart contract auditor or guaranteed security system. Successful simulation and NO_FLAGS do not guarantee safety/execution. Requested authorization is not a grant or complete trace. Missing, stale, unsupported or incomplete evidence blocks the supported execution workflow.

Only one direct native transfer/source-master signing flow is executable. Signed envelopes/artifacts stay in memory; Activity stores bounded untrusted metadata, not signed XDR. Accounts/balances and receipts are verified against trusted providers; provider/host/browser trust remains. Server artifacts are reusable until expiry, not durable single-use authorizations. Quotas/deduplication are process-local; public deployment needs infrastructure abuse/retention/time/HTTPS review.

Limited source/history/client-bundle scans found no flagged secrets; this is not proof every credential is absent. Prior Codex reviews are not independent professional certification. Successful public-host Varial execution and network confirmation do not certify every browser/expiry/rejection path. Interactive accessibility and actual registry registration remain separately tracked. [Audit](docs/security-audit.md) | [release readiness](docs/release-readiness.md).

## Live deployment

**Live: [https://xorn.vercel.app](https://xorn.vercel.app).** Deployed to the user-owned Vercel project on December 20, 2026 with Node 24, a remote lockfile install, workspace SDK prebuild and Node API routes. Public HTTPS smoke passed without cookies, credentials or a protection bypass. All six actual Playground scenarios, genuine SDK analysis and unsigned review/tag/body/intent gates passed. Separately approved Varial transaction [c19f2a24…541a5a](https://stellar.expert/explorer/testnet/tx/c19f2a24763987b8ae5b9750a2f17e286c9a61cf93b22d805d067ca3ff541a5a) is independently confirmed at ledger 6347670: 20 base units, charged fee 6942 stroops, matching committed native event. The user confirmed approving 20 base units, Activity and balance refresh. See [deployment runbook](docs/DEPLOYMENT.md) and [actual evidence](IMPLEMENTATION.md).

## Hackathon information

Project: XORN. Track: Open / Builder Tools. Event: Stellar Build Your Bridge, as specified by the project brief; no unverified deadline/eligibility claim. [Three-minute demo](docs/DEMO.md) | [submission material](docs/HACKATHON_SUBMISSION.md). Public source: [Mrinmoy-programmer07/XORN](https://github.com/Mrinmoy-programmer07/XORN). Demo video URL remains pending; the public application URL above is verified. Registration/submission of the hackathon entry is not performed automatically.

## License and credits

MIT; see [LICENSE](LICENSE). Built with official Stellar/Soroban/Varial tooling and the open-source libraries listed in package.json/Cargo.lock. The project retains its existing lime/cyan liquid-glass identity, self-hosted Geist type and React artwork. No paid service or additional wallet integration is required. Dependency names acknowledge their authors and do not imply endorsement.
