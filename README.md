# XORN

**Know what you sign, before you sign.**

Desktop-first, open-source transaction security and intent verification workspace for Stellar and Soroban. Built for **Stellar Build Your Bridge · Open / Builder Tools**. Permanent MVP network: **Stellar Testnet only**, across all development phases.

## Development status

Phases 1 and 1.1 are complete. Phase 2 implements read-only Stellar Testnet RPC/account services, checksum-aware address validation, exact amount utilities, real structural XDR decoding and a functional Transaction Inspector. Phase 3 adds Varial public-account connection, Testnet enforcement, session monitoring and real supported classic balances. Phase 4 implements verified native XLM SAC unsigned transfers, independent intent capture, real Testnet simulation and separately hashed unsigned preparation. Phase 5 adds supported predicted transfer intelligence, native balance corroboration, exact gross/net totals, requested authorization trees, diagnostics and coverage. Phase 6 implements sixteen deterministic checks, independently declared intent verification, restrictive policies, security reports and fail-closed future signing-review eligibility. **Signing, submission, deployment and funding are not implemented.** Decoding is not a safety verdict. See [Stellar integration](docs/stellar-integration.md) for supported operations, limits and source references.

## Run locally

Install Node.js 24.x and npm 11.x, then from this directory:

```sh
npm ci
npm run dev
```

Open the local URL printed by Next.js (normally http://localhost:3000). No environment file is required; configuration defaults to `TESTNET`. To make it explicit, copy `.env.example` to `.env.local`. No secrets are required. App liveness and decoding run offline; Stellar health/account reads contact the allowlisted public Testnet services.

| Route                            | Current behavior                                                                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `/`                              | Overview, animated React sculpture and planned capabilities                                                  |
| `/transactions`                  | Varial public account/balances, independent declaration and unsigned native SAC build/simulate               |
| `/inspector`                     | Wallet-free structural decoder plus eligible unsigned native SAC simulation; signed/classic inspection only  |
| `/scanner`                       | HTTP 308 redirect to `/inspector` (query preserved)                                                          |
| `/playground`                    | Security Playground; real Testnet scenarios planned for Phase 9                                              |
| `/developers`                    | Developer Hub; read-only APIs available, security API implemented; SDK planned                               |
| `/docs`                          | Current scope, architecture and security boundaries                                                          |
| `/settings`                      | Testnet configuration explanation; no editable/saved settings                                                |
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

`npm run test:watch` starts interactive tests; `npm run format` applies formatting. Unit tests are offline. CI uses `npm ci`, then lint, typecheck, format check, tests and build. Deployment is not configured.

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

Secure Transactions currently connects Varial and displays supported Testnet balances; Phase 4 adds independent intent, unsigned build and simulation; Phase 5 adds bound evidence intelligence; Phase 6 adds intent/security policy review; execution remains future work. Transaction Inspector decodes envelope structure without a wallet; signatures are retained but not verified. Security Playground will run controlled real Testnet demonstrations. [Wallet integration planning](docs/wallet-integration.md) separates wallet sessions from chain balance reads; [transaction lifecycle](docs/transaction-lifecycle.md) documents the 14 steps, approval gates and review invalidation. Wallet connection and account reads are implemented; execution gates remain plans.

## Safety and licensing

Never provide a private key or recovery phrase. XORN currently cannot sign or submit transactions. Future wallet signing and Testnet submission require explicit user authorization, an unchanged reviewed transaction and fail-closed execution gates. Automatic signing/submission is prohibited. Simulation will be a prediction, not a guarantee. `NO_FLAGS` will never mean guaranteed safe. Unsupported/incomplete evidence must remain inconclusive.

XORN is intended to be open source. A license has not yet been selected by the owner; no third-party reuse grant is asserted for project code until that decision is made. Installed dependencies retain their respective licenses.

See [security engine](docs/security-engine.md), [all security rules](docs/security-rules.md) and [independent intent verification](docs/intent-verification.md) for Phase 6 scope, canonical fingerprints, API and freshness.
