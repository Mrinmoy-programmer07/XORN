# XORN architecture

## Phase 10 SDK and public analysis

`packages/sdk` is an independent strict TypeScript ESM package with Zod as its sole runtime dependency. XornClient calls fixed `/api/v1` routes on a trusted XORN origin. No React/Next, wallet, Stellar RPC, secret, issuer or security-rule implementation is bundled. Root npm workspaces link the package; predev/pretypecheck/prebuild verify schema snapshots and compile it. Server and browser import its compiled public entry point, avoiding framework-specific source resolution.

Canonical domain schemas stay in `src/core`; a checked generator produces portable schema-only snapshots. The client validates transport and report consistency, while actual transaction decoding, verified Testnet simulation and sixteen deterministic rules run once through existing server services. `src/server/developer-service.ts` owns HTTP request orchestration and public report projection; `developer-http.ts` owns v1 envelope/CORS/quota handling. Domain code remains independent of SDK/Next/HTTP orchestration.

Thin GET health/capabilities and POST decode/simulate/analyze routes are separate from privileged execution. Public reports strip eligibility, wallet context and internal IDs, retain opaque correlation fingerprints, and carry `ANALYSIS_ONLY`, `executionEnabled:false`, `artifact:null`. Inspector, Playground and Phase8 execution services retain their existing boundaries. The Developer Hub uses the same compiled SDK for actual same-origin requests and fixed allowlisted public source browsing. See [SDK reference](sdk-reference.md) and [integration guide](integration-guide.md).

## Current implementation

Phases 1 and 1.1 implement the Next.js workspace shell, seven page destinations, a legacy scanner redirect, application-only health API, configuration validation and framework-independent domain contracts. The persistent desktop sidebar and shared header preserve the animated overview and honest development states. Phase 2 adds structural decoding and read-only Testnet services; Phase 3 adds Varial public sessions; Phase 4 adds unsigned native SAC construction, independent intent, real simulation and unsigned preparation. Phase 5 adds independent movement, authorization, diagnostics and coverage analyzers. Phase 6 adds deterministic intent/policy verification and fail-closed eligibility. Phase 7 implements unified orchestration, authenticated review artifacts and exact prepared-payload integrity/freshness validation. Phase 8 adds a separate gated execution service and persistent in-app hash tracker. See [Stellar integration](stellar-integration.md) for current contracts, methods and limits. Execution is narrow native XLM SAC only; manual wallet/live transfer certification is recorded separately.

```mermaid
flowchart TD
  secure[Transactions and Varial public Testnet session] --> review[Unified review API]
  inspector[Wallet-free Inspector] --> review
  review --> orchestrator[TransactionReviewService]
  orchestrator --> builder[Existing unsigned native SAC builder]
  orchestrator --> simulation[One trusted Testnet simulation per review]
  simulation --> intelligence[Movement, authorization, diagnostic and coverage analyzers]
  intelligence --> rules[Independent intent and deterministic security rules]
  intent[Separately declared intent and restrictive policy] --> rules
  rules --> report[Bound security report and engine prerequisites]
  report --> gate[Secure workflow, freshness and server secret gate]
  gate --> artifact[Eligible secure builds only: HMAC review artifact]
  artifact --> validate[Exact prepared bytes, intent, policy and fresh Testnet ledger validation]
  validate --> signing[Explicit Varial signature request]
  signing --> signed[Trusted body/signature/account validation]
  signed --> execution[Separate approval and gated Testnet submission]
  execution --> confirmation[Original hash confirmation and receipt]
```

## Boundaries and responsibilities

| Boundary                      | Responsibility                                                                 | Current state                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `src/app`                     | Routes, metadata and HTTP translation                                          | Eight destinations, scanner redirect, health/account/decode/build/assets/simulation APIs |
| `src/components/layout`       | Persistent desktop sidebar, shared header, navigation and footer               | Implemented; global Varial wallet control                                                |
| `src/components/ui`           | Locally owned shadcn primitives and shared glass surfaces                      | Implemented                                                                              |
| `src/config`                  | Validated configuration and application metadata                               | Testnet only                                                                             |
| `src/core`                    | Portable domain contracts and input schemas                                    | Models plus isolated Stellar adapters/pure utilities                                     |
| Decoder / Testnet transport   | Bound and normalize verified SDK inputs and responses                          | Implemented, Phase 2                                                                     |
| Wallet adapter                | Official Varial SDK, public session, network validation, rejection and changes | Implemented, Phase 3                                                                     |
| Builder / simulation          | Construct unsigned token transfer; prepare and obtain ledger-bound evidence    | Implemented, Phase 4                                                                     |
| Analyzers                     | Normalize movements, requested authorizations and diagnostics with coverage    | Implemented, Phase 5                                                                     |
| Intent / policy / report      | Compare independent intent, apply rules and preserve uncertainty               | Implemented, Phase 6                                                                     |
| Backend orchestration         | Validated bounded requests, injected services and serialization                | Implemented, Phase 7                                                                     |
| Desktop execution coordinator | Review binding, approval, signing verification, submission and confirmation    | Implemented, narrow Testnet execution                                                    |
| Contracts / live demo         | Controlled reproducible real Testnet security scenarios                        | Planned, Phase 9                                                                         |
| Developer SDK                 | Stable reusable developer interfaces, independent of React                     | Planned, Phase 10                                                                        |

## Product modes and routes

Secure Transactions (`/transactions`) connects Varial, records independent transfer intent, builds unsigned native XLM SAC transfers and simulates them. Phase 8 implements narrowly scoped explicit signing, trusted verification, separate submission and network confirmation. Transaction Inspector (`/inspector`) implements structural envelope decoding without requiring a wallet; supported simulation, intelligence and Phase 6 observational/intent review are implemented. Signed envelopes remain inspection-only. Security Playground (`/playground`) is controlled Testnet demonstration work. These modes share engines and evidence contracts, not fabricated balances or reports.

Overview (`/`), Developer Hub (`/developers`), Documentation (`/docs`) Settings (`/settings`) and local Activity (`/activity`) complete the eight navigation destinations. `/scanner` permanently redirects to `/inspector` through Next configuration; query values are preserved. Canonical internal links use `/inspector`. Desktop has a fixed sidebar, shared header, configured Testnet indicator and wide workspace. Smaller screens use wrapping navigation; all modes retain accessible links and focus states. Connect Wallet uses the official Varial adapter for public account permissions; the Transactions workspace alone exposes separately approved narrow execution.

[Wallet integration](wallet-integration.md) documents implemented connect/disconnect, public addresses, networks, balance ownership, rejection and session changes. [Secure transaction lifecycle](transaction-lifecycle.md) defines all 14 steps and future execution gates. Implemented APIs include application/Stellar health, public accounts, structural decoding, verified assets, unsigned builds and wallet-free supported simulation.

## Planned data flow

1. Accept a bounded transaction and separately declared intent. Neither may rewrite the other.
2. Validate network and syntax, decode supported operations, and record unsupported coverage.
3. Inject a Testnet RPC transport into simulation services. Translate verified SDK responses into application-owned types; preserve failure/restoration outcomes.
4. Analyze evidence with provenance. Events alone are not proof of balance changes or granted authorization.
5. Compare exact integer quantities and identities against independent intent and policy.
6. Assemble a report that preserves ledger, coverage, evidence references, limitations, and uncertainty. Never upgrade missing evidence to a passing verdict.
7. HTTP and UI layers serialize/display the report; they do not implement security rules.

## Planned execution boundary

The implemented Varial wallet adapter belongs to the browser boundary; chain/balance reads belong to injected Testnet adapters. Neither wallet nor React dependencies belong in the portable core. The execution coordinator binds the exact reviewed envelope, independent intent, wallet account, network, evidence freshness and policy version. Account/network changes, transaction or policy modifications, disconnect and stale simulation invalidate review and approvals. Check before signing, verify the signed response, obtain separate submission authorization and track real confirmation. High-risk, failed, unsupported or inconclusive outcomes block XORN submission. No automatic signing or submission, unrelated-app interception or system-wide firewall is provided.

## Domain contracts

`shared.ts`, `transaction.ts`, `simulation.ts`, `analysis.ts`, and `security.ts` contain normalized types. They do not import Next.js, React, or a Stellar SDK. Phase 2 separately adds runtime schemas for RPC/Horizon responses and HTTP decoding input. Phase 4 adds runtime validation for normalized simulation results and real SDK response adapters in the separate simulation modules. Phase 5 intelligence and Phase 6 security reports have runtime schemas with bound context checks.

Amounts are canonical non-negative integer strings branded after validation. A 128-character limit bounds schema work; it is not a Stellar protocol amount range. General intent identifiers remain bounded shape fields; Phase 2's separate SDK utilities validate public address checksums and the read-only adapters validate relevant asset, ledger and sequence fields. This does not implement intent verification. Explicit `unknown` invocation arguments are untrusted data, never executable code.

## Deployment and configuration

The application is a single Next.js project at the repository root. Node 24 and npm 11 are supported; npm lockfile fixes the dependency graph. No database or user authentication is required. Phase 7 authenticated review artifacts require a server-only review secret; inspection remains available without it. App liveness and pure decoding require no network; read-only RPC/Horizon clients now contact only server-allowlisted Testnet endpoints. Vercel is the future deployment target; no deployment is configured. `GET /api/health` is uncached application liveness only.

`npm run typecheck` generates Next.js route contracts with `next typegen` before running `tsc --noEmit`. This makes the CI check independent of an existing `.next` cache and validates route component/handler signatures. `next-env.d.ts` is generated and ignored, following the [official Next.js CLI guidance](https://nextjs.org/docs/app/api-reference/cli/next#next-typegen-options). Windows compiler preparation runs before this command too.

Webpack is selected for dev/build because this managed Windows host blocks native SWC. `scripts/prepare-next.mjs` copies the matching official SWC WASM package into Next's fallback lookup directory on Windows before dev/build; it does not change security policy or vendor source. Vite 7 with the React 5 plugin avoids Rolldown, and npm aliases Rollup to its official WASM distribution for portable offline tests. A clean `npm ci` and test run verify the lockfile. `shadcn@3.8.5 init --defaults --yes --force` and `add button --yes` initialized the official registry components; the CLI and unused animation stylesheet were removed afterward. Base UI, `cn`, and CVA are the component's required dependencies.

## Decorative React scene

The user-authorized hero animation is isolated in `src/components/overview`: `AnimatedArtwork` manages playback preferences and visibility, while a client-only dynamic import loads the React Three Fiber/Three.js scene. Procedural geometry and environment lighting require no remote assets or blockchain data. GPU resources are disposed on cleanup. Continuous rendering stops when paused, offscreen, hidden or reduced motion is requested; a static CSS fallback protects navigation and workflow controls if WebGL is unavailable. These dependencies serve the requested frontend artwork, not Phase 2 analysis or report visualization.

## Design references and decisions

- [Next.js manual installation](https://nextjs.org/docs/app/getting-started/installation): root installation, App Router, separate ESLint CLI.
- [Next.js Vitest guidance](https://nextjs.org/docs/app/guides/testing/vitest): React plugin, jsdom, synchronous component tests; async server integration belongs in later tests.
- [shadcn CLI](https://ui.shadcn.com/docs/cli): official initialization and locally owned components.
- [GitHub setup-node](https://github.com/actions/setup-node) and [checkout](https://github.com/actions/checkout): official CI actions.

## Phase 2 module and evidence boundary

- `src/config/stellar.ts`: server-only validated endpoints, SDK Testnet constant and resource limits.
- `src/core/stellar/client.ts`: injected read-only RPC reader, network verification, health/latest ledger/account sequence, timeout/error handling. No simulate or submit method is exposed.
- `src/core/stellar/account.ts`: separate server-only Horizon root/network and account/balance normalization. Classic totals/trustlines, no arbitrary Soroban tokens or spendable estimate.
- `src/core/stellar/{address,decoder,operations,scval,errors,network}.ts`: reusable SDK-based validation/structural interpretation, bounded values and safe errors. The pure index excludes network clients.
- `src/utils/amount.ts`: exact BigInt conversion/comparison/arithmetic with explicit decimals and protocol bounds.
- `src/server/stellar-http.ts`: HTTP-only bounded streaming JSON and safe error mapping; route schemas reject endpoint overrides and extra inputs.
- `src/components/inspector/transaction-inspector.tsx`: minimal real API workflow, accessible status/errors, stale-request cancellation and JSON copying. No SDK or server configuration enters this client component.

Existing `DecodedTransaction`, `TransactionOperation`, AssetIdentity and BaseUnitAmount contracts are extended/reused rather than duplicated. Pure domain models remain React/Next/HTTP/SDK independent. SDK-specific adapters and decoding utilities are isolated within the Stellar directory. Input intent schemas remain bounded shape validators; chain-specific checksum utilities do not silently convert independently declared intent into verified analysis.

Raw v1 envelope/operation XDR, preconditions, Soroban data and authorization entries remain available as structural evidence. Selected Testnet context determines hashing and does not prove an unsigned transaction's original network. Signature count, decoded transfer-like calls and existing authorizations establish no validity, financial movement or grant. Simulation/security remain NOT_RUN, regardless of decoding success.

The default unit suite is offline; separate `vitest.live.config.ts` executes explicitly opted-in read-only network checks. No network call runs during builds or application liveness. Live account checks require an explicitly configured public Testnet address and never fund one. Full limits and actual results: [Stellar integration](stellar-integration.md), IMPLEMENTATION.md.

## Phase 3 wallet boundary

The root client WalletProvider owns one framework-independent session controller across routes. Components consume useWallet; only src/core/wallet/varial.ts imports the SDK, lazily in the browser. The adapter exposes detection, authorization, public address/network, permission request and scoped disconnect, with runtime response validation and safe errors. Its public surface has no signing method. The account route reuses the Phase 2 Horizon service and trusted server configuration.

Session revisions invalidate account-dependent state. Each refresh clears balances, rechecks permission/address/passphrase and confirms identity again after the balance read. Disconnect/unmount invalidates epochs and aborts fetches; late extension promises cannot restore the session. Pending permission requests remain gated until the extension settles, and disconnect revocation is serialized against reconnect. The guarded official 60-second watcher plus focus/visibility and visible-only 30-second authorization refreshes monitor changes without permission popups. See wallet-integration.md for watcher limitations and manual tests.

The account endpoint validates one standard public address, refuses extra/duplicate query parameters, returns no-store normalized Testnet data, and bounds process-local reads to four concurrent requests and sixty starts per minute without storing IPs or account identifiers. Distributed abuse protection remains a deployment requirement. The Inspector is independent of wallet availability and state.

## Phase 4 unsigned preparation boundary

Portable transaction input/intent/draft and simulation result contracts live in src/core. The server-only Soroban reader extends read-only integration with explicit ledger-entry/simulation methods only, with trusted Testnet endpoints, bounded responses and timeouts. The existing read-only client is unchanged. Asset identity derives from Asset.native().contractId(Networks.TESTNET) and requires on-chain built-in SAC executable plus matching metadata. No token is deployed or guessed.

The builder captures and freezes declared form intent before retrieving the current source sequence. The simulator separately validates supported unsigned structure, verifies asset and RPC identity, classifies the SDK response and preserves raw evidence. Assembly creates a distinct unsigned payload/hash with explicit changes and a quoted resource fee; no approval is produced. Legacy and protocol-23+ restoration requirements withhold preparation. Detailed flows: transaction-builder.md and simulation-engine.md.

Transactions and Inspector share useSimulation and the same result component. Wallet-bound form state is remounted on identity/network/disconnection changes; edits abort and clear old intent/drafts/evidence. Inspector depends only on XDR/explicit Testnet context. Simulation freshness is sixty seconds or earlier transaction expiry. Prepared XDR is read-only and any pasted replacement is a new Inspector input. Future analyzers/signing gates must independently validate payloads and freshness.

## Phase 5 intelligence boundary

`src/core/analysis.ts` owns versioned runtime report contracts, extending the shared evidence reference. Pure analyzers consume one normalized simulation and trusted verified metadata. `analysis/service.ts` alone obtains a fresh Phase 4 simulation; the endpoint never accepts client-supplied evidence. Canonical supported-asset schema moved to `src/core/stellar/asset-model.ts`; existing registry/build contracts retain the native-ID check.

The simulation result adds an attempt UUID, explicit requested authorization mode and already-verified native metadata. Read-only wrappers remain unchanged. Native before/after deltas corroborate event aggregates without generating duplicate movements. Prepared binding compares exact bytes except documented fee/resource/auth edits and validates the exact expected fee. This remains original-simulation analysis, not a prepared-payload simulation or signing review.

Transactions and Inspector reuse the existing abort/expiry hook and result component, selecting the intelligence endpoint for one integrated request. The original simulation endpoint remains available. Report/simulation context must match before rendering. Optional reviewed public account changes invalidate the report and do not assert ownership. Wallet identity/network/intent edits reuse existing invalidation. Nested React details need no graph library. See the three Phase 5 analysis documents.

## Phase 6 security boundary

`security/service.ts` strictly validates XDR, separately supplied intent, restrictive policy and optional untrusted public wallet assertion. It reuses Phase 5 orchestration (one simulation), then obtains a verified current ledger. The pure `security/engine.ts` composes intent validation, canonical SHA-256 fingerprints, analysis-integrity reconstruction, sixteen independently evaluable rules, deterministic findings, verdict and separate eligibility. Security contracts refine the existing `src/core/security.ts`; intent extends the existing builder snapshot. Rules depend on domain evidence, never React, HTTP or Varial. Node's built-in crypto performs server fingerprints without a new dependency; client components import schemas, not the engine or hashing module.

`POST /api/security/analyze` uses the existing streamed limits, no-store, safe errors and process-local shared quota. Security reports preserve both original and prepared identities, all normalized simulation evidence through its intelligence response and a simulation fingerprint. No request accepts reports, raw RPC evidence, eligibility or signing/submission instructions. See security-engine.md for trust boundaries. Existing raw decode/simulation/intelligence endpoints remain available and deliberately retain their separate stage-specific NOT_RUN markers.

The Transactions page retains its existing build/simulation action, then offers explicit Simulate and Verify with a mandatory declared fee cap and freshly checked wallet context. This separate user action obtains a new single simulation for the security pipeline. The Inspector independently declares expectations without populating them from XDR; observational analysis cannot verify intent or become eligible. Shared report presentation links rules/findings to evidence and exposes exact values, scope and expiry. Phase 6 itself does not execute; Phase 8 adds separate eligible-review execution controls. Changes cancel pending work and clear reports; wallet-independent Inspector state has no wallet dependency.

## Phase 7 orchestration boundary (current)

The framework-independent TransactionReviewService composes existing construction, one simulation, intelligence and security adapters. Server composition pools configured SDK transport, reuses network/native metadata only within an attempt and issues HMAC-authenticated artifacts only for fresh complete secure BUILD_AND_REVIEW results. INSPECT_XDR remains wallet-independent and inspection-only. Unified top-level eligibility incorporates workflow, engine evidence and secret availability; nested Phase 6 eligibility alone is not approval.

Exact prepared hashing, source, intent and policy binding, strict authenticated context and actual current Testnet ledger/bounds are revalidated by the dedicated validation service. This is not a second simulation, signature or submission. The existing prepared-binding proof checks all assembly changes and restricts eligible authorization to one source-account root. New routes: POST /api/transactions/review and /api/transactions/review/validate. All active APIs share safe request-ID envelopes/logs while retaining legacy fields. Shared typed frontend requests and review lifecycle handle cancellation/expiry/edits/session changes. Detailed responsibilities, retry behavior and quota limits: [backend orchestration](backend-orchestration.md); key setup/replay/freshness: [review artifacts](review-artifacts.md).

## Phase 8 dedicated execution boundary

Core execution models/scope/signature checks, trusted source signing-account reader, dedicated write RPC adapter and confirmation normalization live in `src/core/transactions`. Server composition is `src/server/execution-service.ts`; thin execution routes use shared streamed input and safe envelope/error controls. Existing read-only/simulation adapters remain unchanged. `ExecutionProvider` sits above route/session-keyed forms, retains original hashes on disconnect/navigation and owns bounded status polling. Signed XDR remains in the form's memory only; local activity projects strict metadata rather than persisting evidence/artifacts. New Activity and restrictive Settings preserve the established lime/cyan glass system. See secure-execution.md for supported account/signature modes, SDK timestamp mismatch, process-local duplicate limitations and fail-closed gates.

## Phase 9 simulation-only Playground

Phase 9 adds a separate wallet-free Playground service. Strict predefined IDs and server-controlled public accounts feed the existing unsigned builder and security analysis service. No review issuer, wallet context or execution adapter is available. Immutable expectations precede construction; expected outcomes are display metadata only. See [Playground architecture](playground.md).

## Phase 11.1 registry boundary

`contracts/xorn-registry` is a separate pinned Rust/Soroban package. Its contract authorizes author-specific persistent registrations only; it has no token, update, admin or arbitrary call interface. The independent `src/core/registry` reader reuses the existing Soroban reader and fixed ledger keys, verifies Testnet RPC identity, compiled Wasm identity and stored schema, and exposes only info/version/get/verify. It never simulates, prepares, signs or submits. Server routes `/api/registry/info` and `/api/registry/verify` use bounded existing HTTP guards. Settings hosts the wallet-independent lookup UI. No changes to security rules, authenticated review artifacts, public SDK or native XLM execution eligibility.

## Phase 12 hosting boundary

Vercel configuration builds the existing Next application from the repository root using the lockfile and SDK workspace prebuild. Node 24 functions retain existing server-only crypto/RPC boundaries; no Edge runtime, database, new signing adapter or security engine is added. The review secret is a shared server-only provider variable, never browser configuration. Upload exclusions keep local environment/credential/agent/build material out of source uploads. Public demo accounts and the verified registry ID are public configuration, not wallet identities used for signing.

Developer Hub and Docs render historical verified registry manifest evidence with a shared address/copy/explorer component; Settings independently checks current availability. The deployment smoke script performs real HTTP reads and invalid-input probes, not wallet approval or blockchain writes. The separate opt-in live registry probe simulates an unsigned registration and confirms no record was committed; it is not part of the application registry reader. Deployment ownership, HTTPS/clock/logging/edge quotas and current-host manual wallet checks remain operational release gates. See [deployment](DEPLOYMENT.md) and [release status](release-status.json).
