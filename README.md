# XORN

**Know what you sign, before you sign.**

Desktop-first, open-source transaction security and intent verification workspace for Stellar and Soroban. Built for **Stellar Build Your Bridge · Open / Builder Tools**. Permanent MVP network: **Stellar Testnet only**, across all development phases.

XORN is also reusable developer infrastructure: the MIT `@xorn/sdk` HTTP client, versioned analysis-only APIs and a working [Developer Hub](http://localhost:3000/developers). See the [SDK reference](docs/sdk-reference.md), [integration guide](docs/integration-guide.md) and [examples](examples/README.md). The package is locally packable and unpublished.

Phase 11 assessment: **PARTIAL PASS**. Current-build manual Varial execution is a release blocker; historical execution evidence and automated tests do not replace that gate. See [audit](docs/security-audit.md), [release readiness](docs/release-readiness.md) and [test matrix](docs/test-matrix.md).

## Development status

Phases 1 and 1.1 are complete. Phase 2 implements read-only Stellar Testnet RPC/account services, checksum-aware address validation, exact amount utilities, real structural XDR decoding and a functional Transaction Inspector. Phase 3 adds Varial public-account connection, Testnet enforcement, session monitoring and real supported classic balances. Phase 4 implements verified native XLM SAC unsigned transfers, independent intent capture, real Testnet simulation and separately hashed unsigned preparation. Phase 5 adds supported predicted transfer intelligence, native balance corroboration, exact gross/net totals, requested authorization trees, diagnostics and coverage. Phase 6 implements sixteen deterministic checks, independently declared intent verification, restrictive policies, security reports and fail-closed future signing-review eligibility. Phase 7 adds unified build/review orchestration, authenticated short-lived server artifacts and exact prepared-transaction integrity/freshness validation. Inspector remains inspection-only and never issues execution authorization. Phase 8 adds separately approved native XLM SAC signing/submission, network confirmation, receipts and local metadata activity. Historical December 18 signing, separately approved submission, confirmation and wallet/Activity refresh were verified; current-build manual execution certification remains pending; deployment and funding are not implemented. Decoding is not a safety verdict. See [Stellar integration](docs/stellar-integration.md) for supported operations, limits and source references.

## Run locally

Install Node.js 24.x and npm 11.x, then from this directory:

```sh
npm ci
npm run dev
```

Open the local URL printed by Next.js (normally http://localhost:3000). No environment file is required for inspection; configuration defaults to `TESTNET`. To make it explicit, copy `.env.example` to `.env.local`. No secret is required for inspection. Authenticated secure review additionally requires the optional server-only `XORN_REVIEW_SECRET`; missing/invalid configuration blocks artifact issuance. App liveness and decoding run offline; Stellar health/account reads contact the allowlisted public Testnet services.

| Route                            | Current behavior                                                                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `/`                              | Actual readiness/balances, local activity and animated React sculpture                                       |
| `/transactions`                  | Independent intent/review, explicit Varial signing and separate gated Testnet submission                     |
| `/inspector`                     | Wallet-free structural decoder plus eligible unsigned native SAC simulation; signed/classic inspection only  |
| `/scanner`                       | HTTP 308 redirect to `/inspector` (query preserved)                                                          |
| `/playground`                    | Security Playground; six wallet-free, simulation-only Testnet scenarios                                      |
| `/developers`                    | Developer Hub; versioned analysis APIs, standalone local SDK and live API console                            |
| `/docs`                          | Current scope, architecture and security boundaries                                                          |
| `/settings`                      | Testnet configuration explanation; restrictive session policy and connection preferences                     |
| `/api/health`                    | Uncached application liveness; no RPC check                                                                  |
| `/api/stellar/health`            | Real RPC health, Testnet identity and latest ledger                                                          |
| `/api/stellar/account`           | GET: validated public account and supported classic totals, Testnet only                                     |
| `/api/stellar/assets`            | Verified native XLM SAC identity, metadata and availability                                                  |
| `/api/transactions/build`        | POST: independent intent plus input to unsigned draft                                                        |
| `/api/transactions/intelligence` | POST: one trusted simulation plus supported evidence analysis, optional reviewed public account              |
| `/api/security/analyze`          | POST: one trusted simulation, intelligence and independent intent/policy review; no client evidence accepted |
| `/api/simulate`                  | POST: supported unsigned Testnet XDR to real simulation and separate unsigned preparation                    |
| `/api/stellar/decode`            | POST: bounded, explicit-Testnet structural XDR decoding                                                      |

Desktop uses a persistent sidebar and shared header. Connect Wallet uses the official Varial desktop SDK. The dropdown and Transactions page show verified wallet network status and supported account totals. See [wallet integration](docs/wallet-integration.md) for restoration, disconnect scope and manual extension tests. The Testnet indicator describes configuration, not verified wallet or RPC connectivity. No balances, transaction history or security findings are fabricated.

Production locally:

```sh
npm run build
npm start
```

## Verification

```sh
npm run lint
npm run typecheck
npm run format:check
npm run test
npm run build
```

`npm run test:watch` starts interactive tests; `npm run format` applies formatting. Unit tests are offline. CI uses `npm ci`, then lint, typecheck, format check, application tests, standalone SDK tests/pack and build. Deployment is not configured.

Type checking runs `next typegen` before TypeScript so a fresh checkout validates App Router route contracts without needing a prior build. Next.js regenerates `next-env.d.ts` and `.next/types`; both are local generated files, excluded from version control. The Windows compiler preparation also runs before type checking.

On managed Windows machines, Application Control may block native SWC and Rollup modules. The project uses webpack, a matching official SWC WebAssembly fallback prepared automatically by `predev`/`prebuild`, and the official Rollup WebAssembly package for Vite. Native SWC warnings may still appear before the fallback loads; no OS security settings are changed. Keep the SWC fallback version aligned with Next.js. ESLint 9 is pinned to satisfy the current Next plugin peer ranges; it is deprecated upstream and should be migrated when those plugins support ESLint 10.

## Live Testnet verification (opt-in)

```sh
npm run test:stellar:live
```

This separate suite checks actual RPC health, Testnet passphrase, latest ledger and native SAC identity/metadata. Default unit tests stay offline. For account/balance verification, explicitly configure your own public funded Testnet account in `STELLAR_TEST_ACCOUNT`; without it, account verification is reported skipped. Also set `STELLAR_TEST_RECIPIENT` to an existing controlled Testnet recipient to enable a real unsigned transfer simulation/preparation and controlled excessive-outflow failure test; without both public accounts that case is skipped. No accounts are created/funded and no transactions are signed/submitted. See [.env.example](.env.example) for endpoints/timeouts/size limits and [integration documentation](docs/stellar-integration.md) for exact amount and balance limitations.

## Architecture and contribution

Read [AGENTS.md](AGENTS.md) before editing. [PROJECT_SPEC.md](PROJECT_SPEC.md) defines scope; [IMPLEMENTATION.md](IMPLEMENTATION.md) records Phase 1.1, all twelve numbered phases and actual verification; [architecture](docs/architecture.md) distinguishes current modules from planned engines. [Security model](docs/security-model.md) describes trust boundaries and limitations.

See [transaction intelligence](docs/transaction-intelligence.md), [asset movement analysis](docs/asset-movement-analysis.md) and [authorization analysis](docs/authorization-analysis.md) for Phase 5 support and limitations.

See [transaction builder](docs/transaction-builder.md) and [simulation engine](docs/simulation-engine.md) for supported inputs, fees, evidence, APIs, 60-second freshness, expiry and live testing.

Core contracts in `src/core` stay independent of React/Next.js. Runtime schemas validate Phase 1 intent shapes and exact decimal strings, while Phase 2 utilities separately validate checksum-aware addresses and decode supported transaction envelopes. SDK response mappings use the pinned SDK declarations, official documentation and runtime response validation. Financial amounts use decimal base-unit strings over JSON and exact integers in comparisons.

## Product modes and planned execution

Secure Transactions connects Varial and supports the reviewed native XLM SAC workflow with separate signing and submission approval. Transaction Inspector provides wallet-free structural decoding and supported unsigned simulation/security analysis; decoding does not verify signatures. Security Playground runs predefined unsigned Testnet demonstrations through the same existing engines without execution artifacts. [Wallet integration](docs/wallet-integration.md) separates wallet sessions from chain reads; [transaction lifecycle](docs/transaction-lifecycle.md) documents approval gates and invalidation.

## Safety and licensing

Never provide a private key or recovery phrase. XORN supports narrowly scoped native XLM SAC signing and submission on Testnet. Wallet signing and submission require separate explicit user authorization, an unchanged reviewed transaction and fail-closed execution gates. Automatic signing/submission is prohibited. Simulation will be a prediction, not a guarantee. `NO_FLAGS` will never mean guaranteed safe. Unsupported/incomplete evidence must remain inconclusive.

XORN and its SDK use the owner-selected [MIT license](LICENSE). Installed dependencies retain their respective licenses.

See [security engine](docs/security-engine.md), [all security rules](docs/security-rules.md) and [independent intent verification](docs/intent-verification.md) for Phase 6 scope, canonical fingerprints, API and freshness.

## Authenticated backend review (Phase 7)

Transactions uses POST `/api/transactions/review` with BUILD_AND_REVIEW; Inspector uses its wallet-free INSPECT_XDR mode and never receives an execution artifact. POST `/api/transactions/review/validate` authenticates exact prepared bytes, intent/policy and fresh Testnet ledger context without signing or submitting. Standard API envelopes include success, generated request ID, schema version, data/limitations or safe error/retryability; legacy fields are retained during migration.

To enable artifacts, generate 32 random bytes with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`, then set `XORN_REVIEW_SECRET` in untracked `.env.local`. Never share/commit it or prefix it NEXT_PUBLIC. Use the same secret on all server instances; rotation invalidates existing artifacts. With no key, reports remain usable but top-level signing-review eligibility is blocked. No deployment secret has been configured by this implementation.

Artifacts expire within the existing 60-second/12-ledger maximum freshness policy and are reusable until expiry. They are neither wallet signatures nor ownership proof/automatic execution permission. See [API reference](docs/api-reference.md), [backend orchestration](docs/backend-orchestration.md), [review artifacts](docs/review-artifacts.md) and [execution design and limitations](docs/secure-execution-design.md). Phase 8 implements the narrow gated execution flow; manual extension and confirmed-transfer results are separately reported in IMPLEMENTATION.md.

The opt-in live suite also verifies Phase 7 authenticated review/validation, modified-byte and changed-intent rejection, a restrictive high-risk review without artifact, and inspection-only behavior. It generates an ephemeral server review secret in process memory, never writes/prints it, and needs no deployment secret. The expiry assertion uses an injected clock against a genuine artifact; it is not a wall-clock browser expiry demonstration.

## Phase 8 execution

See [secure execution](docs/secure-execution.md), [manual wallet testing](docs/manual-wallet-testing.md), [API](docs/api-reference.md) and [actual verification](IMPLEMENTATION.md). Native XLM SAC, source-account Soroban credentials and a single supported master-key account only. No arbitrary Inspector execution, address authorization signing, additional signers, Mainnet or automatic execution. Local Activity is metadata only, not full chain history. Settings can tighten review freshness, never bypass mandatory gates. Process-local duplicate controls are not distributed single-use enforcement.

A Git-ignored `.env.local` review key was generated locally for this development workspace without printing its value. This is a server HMAC key, not a wallet key; normal deployments must independently configure and protect their own key. `npm run test:stellar:live` never signs or submits. Optionally set `XORN_TEST_BASE_URL=http://localhost:3000` to exercise the running asset endpoint through the actual typed frontend client; configure only the public `STELLAR_TEST_ACCOUNT` and `STELLAR_TEST_RECIPIENT` for read-only source checks and simulations.

## Phase 9 Security Playground

Open `/playground` without connecting a wallet. Six predefined scenarios build unsigned native XLM SAC transactions, use real Testnet simulation and the existing intent/security engines, and compare expected teaching targets with actual outcomes. No signatures, submission, visitor balances or execution artifacts. Preserve the configured lime/cyan glass interface.

Operator setup: [Testnet accounts and environment](docs/testnet-setup.md). Scenario/API boundaries: [Playground](docs/playground.md). Three-minute walkthrough: [demo guide](docs/demo-guide.md). Actual command and network evidence: [IMPLEMENTATION.md](IMPLEMENTATION.md). Optional recorded replay and custom contracts are deferred; Phase 10 adds the read-only SDK and public analysis toolkit. Phase 11 audit results and release blockers are recorded in [release readiness](docs/release-readiness.md).

## Phase 10 developer infrastructure

Build/test/pack: `npm run sdk:build`, `npm run sdk:test`, `npm run sdk:pack`. Install the resulting `.impeccable/review/xorn-sdk-0.1.0.tgz` in an independent ESM project. The package has only Zod at runtime, no application or wallet dependency. Methods: health, getCapabilities, decode, simulate and analyze. Only Stellar Testnet is accepted. All public reports are advisory and omit execution artifacts and eligibility. No npm publication is authorized. [MIT license](LICENSE).

Developer API CORS is opt-in for exact origins using `XORN_DEVELOPER_ORIGINS`; execution endpoints are excluded. The shared process-local developer quota is two concurrent requests and twenty starts/minute, not distributed or per-IP protection. Actual offline, package and live results are in [IMPLEMENTATION.md](IMPLEMENTATION.md).
