# Changelog

## Unreleased - Phase 6 intent verification and security rules

- Added sixteen independently testable deterministic rules, restrictive server-validated policies, explainable findings, deterministic verdicts and separate fail-closed future signing-review eligibility.
- Extended independent intent with version/expiration/action metadata and strict security validation, explicit fee caps, immutable copies and canonical SHA-256 consistency fingerprints. Preserved the old unsigned builder contract.
- Bound reports to original/simulated/prepared artifacts, full simulation identity, intent/policy/version/source/network/time/ledger context. Unkeyed report hashes are not authenticity or execution tokens.
- Added POST /api/security/analyze using one trusted simulation and a fresh verified ledger; rejects fabricated client evidence and mandatory-rule bypass attempts.
- Added Transactions Simulate and Verify, wallet-free Inspector observation/independent expectations, labelled security states, expected-versus-observed evidence, findings/rules/blockers/expiry and JSON copy/download. No signing or submission controls.
- Verified real Testnet matching/outflow/recipient/failure scenarios and modified-transaction binding rejection; observed a genuine connected Varial happy path and browser expiration. Passed 383 offline tests in 27 files, eight live Testnet tests in four files, lint, typecheck, formatting and production build; detailed results are recorded in IMPLEMENTATION.md. Populated visual finish review remains recapture; native control reset during the December 17 continuation and the dependent UI result was not certified. Extension switching/lock/revocation matrix remains manual.
- Added security engine/rules/intent documentation and aligned current scope. No new dependency, private-key handling, funding, deployment, risk score, AI decisions or Phase 7 functionality.

## Unreleased - Phase 5 asset movement and authorization intelligence

- Added deterministic movement, requested authorization, diagnostics and coverage analyzers with versioned transaction intelligence reports; no intent policy, risk scores or verdicts.
- Verified native SAC transfer events against emitter/metadata and current event layout; corroborated native before/after balances without duplicate counting. Kept exact gross inflow/outflow separate from signed net; incomplete complete-effect totals remain unknown.
- Added bounded source/address/V2 authorization scope trees, explicitly unsupported delegate/creation semantics, requested-mode provenance and verified token transfer action recognition. Allowance state and extra token/movement types remain unsupported.
- Added shared evidence provenance, original/prepared binding including exact fees/resources/auth changes, strict intelligence API using one trusted simulation and report-aware client invalidation.
- Extended Transactions/Inspector with exact supported effects, summaries, expandable scopes, diagnostics, coverage and raw evidence; retained wallet-free inspection and existing liquid glass. No new dependencies or graph library.
- Passed 327 offline tests in 24 files and 6 live Testnet tests in 3 files without skips; production intelligence success/failure and raw simulation compatibility verified. Connected wallet and populated visual review checks remain pending (finish-review disposition: recapture); complete verification assessment recorded in IMPLEMENTATION.md.
- Added asset movement, authorization and transaction intelligence documentation and aligned current product/security/architecture scope. No signing, submission, deployment, funding or Phase6.

## Unreleased - Phase 4 independent technical and security review

- Added bounded wire-response validation through the public SDK HTTP response interceptor before parser defaults can hide missing return/auth evidence, extra results or empty restoration preambles.
- Enforced normalized outcome evidence, hash format, financial bounds, freshness and preparation consistency; bound failed/restoration results to the expected transaction hash.
- Fixed freshness to use the recorded normalization timestamp and preserved INVALID_RPC_RESPONSE classification for inconsistent normalized evidence.
- Added source-sequence overflow, real SDK wire/parser, missing evidence/hash/freshness and wallet account/network/disconnect regressions. Offline suite passes282tests/20files; real Testnet suite passes4tests/2files with no skips. Lint, typecheck, format, build and dependency audit verified; production API pipeline retested.
- Observed genuine wallet-free Inspector decode/simulation at ledger6285560 and real sixty-second browser invalidation. Connected Varial builder/switch/lock/revocation remain manual; overall review PARTIAL PASS.
- Corrected architecture/live-test documentation and recorded findings, actual reruns and verification limits in IMPLEMENTATION.md. No Phase5, signing, submission, funding or deployment.

## Unreleased - Phase 4 unsigned transaction builder and simulation

- Made Testnet-only operation a permanent MVP constraint across project and security instructions; preserved Varial exact passphrase checks and trusted server endpoint identity validation.
- Added on-chain verified native XLM SAC registry, independently recorded immutable intent, exact unsigned transfer construction and bounded real RPC simulation.
- Added SUCCESS/FAILED/RESTORE_REQUIRED/UNSUPPORTED/UNAVAILABLE normalization, requested authorization and untrusted diagnostic evidence, available raw ledger changes and exact resource fees. Corrected live SDK state-change string/type mismatch and modern restoration detection.
- Added separate unsigned preparation with distinct original/prepared hashes, validated fee assembly and no double counting. No signing, submission, security verdict or intent-policy engine.
- Added build/simulation/assets APIs, bounded input/response/deadline/capacity protections, Transactions form and separate wallet-free Inspector simulation action with stale/changed-input invalidation.
- Expanded offline tests to 266 across 18 files; real Testnet suite passed four tests without skips, including success and controlled insufficient-funds failure using user-supplied public accounts. Production HTTP routes and unsigned pipeline verified. Connected-wallet/populated-result manual browser verification remains blocked; overall verification PARTIAL PASS.
- Patched existing Varial semver dependency through scoped 7.8.6 override after audit findings; follow-up audit reports zero vulnerabilities. No new direct dependency.
- Added builder/simulation documentation and actual evidence in IMPLEMENTATION.md. Preserved incumbent liquid glass and seven-route navigation. Phase 5 not started.

## Unreleased - Phase 3 Varial public wallet integration

- Added pinned official Varial SDK7.0.0, browser-only validated adapter, portable session controller, global React provider and guarded watcher/focus/visibility monitoring. User-facing wallet references now say Varial.
- Added explicit public-account permission, exact Testnet passphrase enforcement, stale-response/duplicate prevention, scoped extension revocation and immediate local disconnect with session restoration preference.
- Added bounded read-only account endpoint reusing Phase2 Horizon normalization, with real supported native/classic totals, honest unknown/unfunded states and process-local capacity protection.
- Added global accessible wallet popover and Transactions account workspace; preserved liquid-glass identity, sidebar, animated overview and wallet-free Inspector. No transaction construction, signing, simulation or submission.
- Expanded offline verification to204tests/15files and bounded worker concurrency after an observed Windows worker startup failure. Lint/typecheck/format/build pass; live Testnet connectivity and absent-account API path verified. Real wallet approval/funded-account/switch/revocation verification remains manual and pending.
- Updated architecture, security, provider integration, roadmap and actual implementation reporting. Phase4 not started.

## Unreleased - Phase 2 independent technical and security review

- Fixed lossy UTF-8 interpretation, nested Soroban value coverage and resource checks that ran after recursive serialization. Unsupported evidence retains raw XDR.
- Fixed oversized-body cancellation hangs and broken-stream error classification; rejected inconsistent classic asset types and duplicate supported Horizon balances.
- Added 11 regression cases; all 144 offline tests, lint, type checking, formatting and production build pass. Production API/browser checks and real Testnet identity/health passed; funded-account live verification remains skipped.
- Updated documentation and IMPLEMENTATION.md with actual results, failed-attempt recovery and the missing Git baseline. No Phase 3 functionality added.

## Unreleased - Phase 2 Stellar integration and XDR decoder

- Added pinned official Stellar SDK 17.5.0 and server-only boundaries; allowlisted Testnet RPC/Horizon configuration, timeouts and response/XDR limits.
- Added injected read-only health/network/ledger/account readers, classic balance/trustline normalization, checksum-aware public address classification and exact BigInt amount utilities.
- Added real v1 envelope/operation/Soroban-value decoding, raw unsupported evidence, explicit network-context/signature limits, structured errors and bounded read-only APIs.
- Replaced the Inspector unavailable state with a real decode/clear/loading/error/result/copy workflow, preserving the application shell and animated overview. No wallet, signing, submission, simulation or security findings.
- Added offline SDK-built fixtures and regression tests plus a separate opt-in live Testnet suite. Documentation and actual verification are recorded in IMPLEMENTATION.md and docs/stellar-integration.md.

## Unreleased - Phase 1.1 product architecture and navigation

- Added persistent desktop sidebar, shared wallet/network header and seven destinations; preserved the animated React overview and existing workflow components.
- Renamed Scanner to Transaction Inspector, moved it to `/inspector`, updated canonical links and added a permanent query-preserving `/scanner` redirect.
- Added honest `/transactions`, `/developers` and `/settings` route structures. Connect Wallet is disabled and explicitly planned; no balances, records or findings are fabricated.
- Documented the three product modes, Freighter integration plan, complete 14-step lifecycle, review invalidation and separate explicit signing/submission authorization. Updated the twelve-phase roadmap and security boundaries.
- No dependencies, wallet/RPC integration, signing, submission, simulation or security engine were added. Actual Phase 1.1 verification is recorded in IMPLEMENTATION.md.

## Unreleased ? Live React sculpture

- Replaced the misunderstood drag-image implementation with an automatically animated React Three Fiber sculpture: chrome knot, refractive lime/cyan rings and droplets.
- Added pause/resume, reduced-motion and visibility suspension, a capped pixel ratio, client-only lazy loading and a static WebGL fallback. Removed drag and reset controls.
- Added compatible pinned Three.js/Fiber packages and motion-control regression tests; retained the earlier generated image as a reference asset only.

## Unreleased — Phase 1 code audit

- Fixed clean-checkout route validation: `typecheck` now runs `next typegen` before TypeScript, with Windows compiler preparation; generated `next-env.d.ts` is ignored.
- Corrected the tagline's text-content spacing and strengthened intent, asset, amount and application-health regression tests (38 tests total).
- Reverified clean installation, dependency tree/audit, lint, formatting, typecheck, test scripts, production build, HTTP routes, health caching/methods and Mainnet configuration rejection. Full acceptance matrix and limitations: IMPLEMENTATION.md.

## Unreleased — Liquid-glass frontend redesign

- Replaced the initial minimal violet direction at the user's request with maximalist black-green liquid glass, acid lime, icy cyan, and chrome. No purple or emojis in the frontend.
- Added reusable GlassPanel, WorkflowSculpture, and CapabilityGrid React components; layered translucent navigation, floating annotations, staggered capability panels, larger typography, and an outlined wordmark footer.
- Generated and optimized a local 1254px chrome/glass hero image (299 kB WebP); prompt and provenance are recorded in docs/asset-provenance.md.
- Added an accessible pointer/keyboard explorer for the explicitly planned Intent/Evidence/Review workflow; no blockchain functionality was added.
- Responsive captures inspected at 1440px, 390px, and 320px. Finish review: `ship`, no material fixes. Final verification recorded in IMPLEMENTATION.md.

## 0.1.0 — 2026-12-08

### Added

- Phase 1 XORN Next.js foundation with Testnet-only configuration.
- Overview, scanner, playground and documentation routes with shared navigation and honest development states.
- Uncached application-only health endpoint and runtime environment validation.
- Portable domain models, independent intent schema and exact decimal amount schema.
- Offline Vitest/React Testing Library infrastructure and GitHub Actions verification workflow.
- Project specification, phase roadmap, architecture, security model and persistent development instructions.

### Status

Phase 1 complete. Clean npm installation, lint, strict typecheck, format check, 29 offline tests and production build passed. All five routes returned HTTP 200; four pages were inspected at desktop/mobile sizes. Finish review: `ship` for the minimal foundation. CI is configured but has not run on GitHub; no deployment or commit was made.

### Compatibility and limitations

- Added official SWC/Rollup WebAssembly tooling for Windows Application Control restrictions, without changing system security policy. Native SWC fallback warnings remain.
- Pinned ESLint 9 for current Next plugin compatibility; its upstream deprecation is a tracked maintenance item.
- Screenshot tool's automated selector check was inconclusive despite valid captures and manually verified navigation; documented in IMPLEMENTATION.md.
- Blockchain decoding, simulation, analysis, signing/submission, visualization, smart contracts and SDK behavior are not implemented. Phase 2 remains unstarted.
