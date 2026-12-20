# Changelog

## Unreleased - Demo video link

- Added the narrated demo video (https://www.youtube.com/watch?v=nJDMGG4dFvU) to the README, the Overview hero ("Watch the demo video", opens YouTube in a new tab) and the release records (`docs/release-status.json`, submission notes, release readiness, test matrix). The URL lives in `appConfig.demoVideoUrl`. No video files were added to the repository.

## Unreleased - Neutral NO_FLAGS verdict colour

- NO_FLAGS security reviews and the Playground "Matches/Differs teaching target" label rendered in the orange action colour, because the generated legacy skin maps the old lime accent to the signal colour. They now use neutral ink (not green, since NO_FLAGS is not a safety guarantee); HIGH_RISK/SIMULATION_FAILED remain alarm red. Verified with live Testnet Playground runs locally.

## Unreleased - Registry demo registration verified

- The user executed the one approved Testnet `register_review` from their own CLI identity (transaction `3345c48f73f80e8eac764fb2af4da6d092f5151d94d2c99f2adf7649377dbbd4`, ledger 6352546). Verified read-only via direct RPC, the public `REGISTERED` API response and the live registry suite (3 passed, 1 skipped probe). Release status, the registration runbook, release readiness and submission notes updated; the approval is now used.

## Unreleased - Live redesign deployment and mobile title fix

- Deployed the rebuilt frontend to https://xorn.vercel.app (user-authorized) and ran a read-only live test pass: route/API/header checks, deployment smoke, live Testnet suites (26 passed, 1 skipped; registry demo entry absent), and browser checks of intro, skip link, sidebar, wallet popup, hero card, Inspector, Playground and registry lookup at desktop and phone widths.
- Fixed legacy page titles overflowing on phones (DOCUMENTATION/TRANSACTIONS clipped and caused sideways scroll at 320-390px): below 560px they scale to the content width, capped at the original 44px, with a break-word fallback. Redeployed and verified 0px horizontal overflow on all routes at 320/360/390/560/768px.
- `.vercelignore` now also excludes `.claude/` and `.vscode/`.

## Unreleased - Dead-code cleanup and production readiness check

- Removed code unreachable from any route, config or script: legacy shell (`src/components/layout/*`), legacy overview (`src/components/overview/*`), legacy `WalletDropdown`, unused `src/core/analysis/index.ts` and `src/core/stellar/index.ts` barrels, `src/ui/three/float-cards.tsx`, the unused `evidenceModeSchema`, the unreferenced `public/images/xorn-liquid-chrome.webp` and the unused `@fontsource/geist` dependency.
- Pruned 252 dead rules from `src/app/xorn.css` (regenerated `legacy-skin.css`) and 12 rules plus three unused keyframes from `proof.css`. Stylesheet total fell from 7,149 to 4,461 lines.
- Removed tests that covered only deleted components; wallet install-guidance tests now target the current header control, whose connected chip gained a descriptive accessible name.
- Lint, typecheck, 599 tests, 37 SDK tests, `sdk:check`, production build and `npm audit` (0 vulnerabilities) pass.

## Unreleased - Compact hero comparison

- Replaced the Overview's WebGL magnifier lens and stacked comparison form with a compact intent-versus-illustrative-simulation table (outflow, recipient, network), verdict strip and example tabs. Height drops from roughly 900px to 444px at 1440px wide.
- Examples advance every 5s with a countdown bar; motion pauses on hover, focus, the pause control, off-screen, hidden tab and reduced motion. Content remains illustrative; no engine, wallet or network calls.
- The card lifts on hover and keyboard focus (rises 6px up-left, hard shadow grows to 14px, header icon turns signal orange); the lift is skipped under reduced motion. Deleted the unused `src/ui/three/xray-lens.tsx`.
- Lint, typecheck, 605 tests and production build pass; four pre-existing formatting failures remain untouched.

## Unreleased - Binary-to-text headline

- Replaced the headline fade with a bounded 0/1-to-letter decoding effect. Fixed letter slots preserve word spacing and wrapping; reduced motion and assistive technology receive the complete readable headline. Right-side component unchanged.
- Added regression coverage for completion, accessible naming, intro timing, reduced motion and cleanup.

## Unreleased - Headline text animation

- Added a brief, staggered fade/clarify entrance to “Know what you sign, before you sign.” Reduced motion shows static text; the right-side component is unchanged.

## Unreleased - Header and Contents clarity follow-up

- Made wallet Details visibly labelled, kept header utilities readable on mobile, and made header density follow workspace width.
- Added a visible Contents/Hide row, aligned navigation icons and labels, and kept accessible names when retracted. The content grid uses the width released by the sidebar.
- Refreshed the stale localhost:3000 development shell; HTTP now confirms current markup. Lint, typecheck, 602 tests and build pass; four unrelated formatting failures remain. See IMPLEMENTATION.md for browser-verification limits.

## Unreleased - Header wallet control and sidebar refit

- Joined Connect Wallet and its details trigger into one control with a status dot; the details popup now shows a plain-language status (shared with the sidebar panel), install guidance with Retry detection, a Connect action, and Disconnect only when a session exists. No signing, submission or wallet-logic change.
- Retracting the sidebar now hands the freed width to Inspector and Transactions content (lifted their legacy 1180px/1050px caps inside the shell).
- Lint, typecheck, 602 tests and production build pass; four pre-existing formatting failures remain untouched.

## Unreleased - Interactive comparison lens

- Replaced the static right-side hero with an animated comparison aperture and selectable matching, excessive-amount and changed-recipient examples. Independent intent remains separate from illustrative predictions; matching fields never guarantee safety.
- Added keyboard-accessible controls, live findings, motion pause/resume, off-screen/hidden-tab pausing and reduced-motion support. No scroll pinning or overlapping content.
- Lint, typecheck, 601 tests and build pass; desktop/mobile default-state captures inspected. Motion recording remains blocked by the page-idle check; four pre-existing formatting failures remain untouched.

## Unreleased - Static hero and sidebar reflow fix

- Replaced the scroll-driven hero with a static intent/evidence comparison table. Removed hero pinning, stacked overlays and its scroll control so content resizes with the sidebar.
- Removed headline splitting/scrambling and clipping; container-based typography and normal-flow text prevent overlap. Desktop/mobile captures show complete headline and readable comparison content.
- Lint, typecheck, 600 tests and build pass. Full formatting still flags four unrelated files; interactive sidebar recording remains limited by the page-idle check.

## Unreleased - Scroll-driven transaction review illustration

- Replaced the Overview's right-side floating WebGL cards with an accessible React illustration of unsigned payload, independent intent, simulation evidence and mismatch findings.
- Added reversible scroll-driven expansion, desktop pinning, mobile reflow and an expanded reduced-motion/no-JavaScript fallback using the existing GSAP stack. Example content is explicitly illustrative and never grants execution approval.
- Updated interface regression coverage. Lint, typecheck, 600 tests and production build pass; motion recording remains blocked by the page-idle check and full formatting by four pre-existing files. See IMPLEMENTATION.md for verification limits.

## Unreleased - Grid and button alignment

- Aligned desktop mode cards with equal-width columns and shared content rows; retained stacked mobile layouts.
- Aligned scenario descriptions, outcomes and actions; removed continuous rail tilt/float and placed carousel controls in normal flow.
- Standardized action-group alignment and button padding/line height in the current UI stylesheet. Lint, typecheck, 600 tests and production build pass; full formatting remains blocked by four untouched files listed in IMPLEMENTATION.md.

## Unreleased - Glass Vault redesign stage 0

- Defined the Glass Vault design system in DESIGN.md and its Impeccable sidecar; authorized the staged presentation-only redesign in AGENTS.md. No UI, domain or execution behaviour changed.
- Added project design tooling (Impeccable, taste and caveman skills); excluded .claude from Prettier and ESLint and its local settings from Git.

## Unreleased — Phase 12 production and hackathon preparation

- Registry misconfiguration (invalid `XORN_REGISTRY_CONTRACT_ID` or mismatched deployment manifest) now raises a generic internal error instead of being reported as a transient `UNAVAILABLE` outage. Network/evidence failures are unchanged and still fail closed. Added a regression test (588 application tests pass).

- User completed public-host Varial signing and separately approved submission. Independently confirmed c19f2a24763987b8ae5b9750a2f17e286c9a61cf93b22d805d067ca3ff541a5a at ledger 6347670: the user confirmed approving 20 base units, matching committed native event, fee 6942 stroops, source-master signature and matching public receipt; Activity/balance refresh user-confirmed. Earlier pending-execution notes below describe the preceding checkpoint.

- Final public-host Testnet rerun after quota cooldown: 26 passed / 1 skipped / 10 files; all six actual HTTP scenarios and genuine unsigned review/source/tag/body/intent checks pass. Automated checks never opened a wallet, signed or broadcast.

- Prepared Vercel Node 24/Next.js deployment and upload exclusions, plus a read-only public-host smoke command. Deployed the account-owned production site https://xorn.vercel.app and verified its public HTTP routes/APIs/SDK/registry. Current-host native transfer verification is recorded above; no final release claim, commit/tag or push.
- Reverified the actual Testnet registry code/schema/creation transaction; shared its address/copy/explorer display across Developer Hub, Docs and Registry. Added an opt-in unsigned registration simulation, explicitly separate from a committed record.
- Finalized the 20-section README, architecture diagram, deployment runbook, three-minute demo, submission draft, local screenshots/provenance and machine-readable readiness status. Preserved the lime/cyan interface, Testnet-only restrictions and existing execution gates.
- Verified 587 application tests, 37 SDK tests/packed package, 14 Rust contract tests and local production checks. Initial local-backed Testnet suite: 24 passed / 1 record lookup skipped; final public-host suite: 26 passed / 1 skipped. Added HTTPS-only live checks for every public Playground scenario and genuine unsigned review/tag/body/intent enforcement. The user separately approved one actual report fingerprint registration; committed verification remains pending. Full evidence, initial test-status correction, quota-limited rerun and remaining manual gates are recorded in IMPLEMENTATION.md.

## Unreleased - Phase 11.1 verified Testnet deployment

- Independently verified the user's manual deployment at `CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE`, creation transaction `09007859d1fba12570f749220951af8b5e3052b60c7bf4dd009c42a4f3aa80bd`, ledger6334957. Actual on-chain3532-byte Wasm hash exactly matches the approved artifact; Schema1/version1 verified.
- Verified live application registry availability/version (2 live checks pass; unapproved demo retrieval skipped),587 offline regressions and lint/typecheck/format/build. Updated public deployment manifest, local public registry configuration and current documentation. Website integration remains read-only; no assistant signing/submission or registry registration occurred. Demo registration requires separate approval.

## Unreleased - Phase 11.1 Soroban Security Attestation Registry

- Added pinned Testnet-only Rust/Soroban registry with author authorization, independent persistent pair keys, immutable idempotent duplicates, structured events and bounded TTL.14 official native contract tests pass;3532-byte Wasm built/hashed.
- Added versioned canonical report fingerprints and read-only registry code/schema/record validation through existing RPC, two bounded APIs and Settings. Registry existence never grants execution eligibility; native XLM signing scope unchanged.
- Added13 application regression tests (587 total), conditional real-registry integration tests and a non-deploying Rust CI job. SDK37, lint/typecheck/format/build pass; live/pending verification recorded in IMPLEMENTATION.md.
- Deployment remains PENDING with no contract address/transaction. Exact-Wasm deployment approved; user selected manual execution and still needs a private CLI identity. Demo registration requires separate approval. No keys, signing/submission, funding, deployment, commit, publication or Phase12 action performed.

## Unreleased - Final pre-submission code review

- Reverified actual execution/artifact/verdict/network/financial and public SDK/Playground boundaries; no new confirmed release-blocking code issue, source or dependency change.
- Independently reproduced the prior verdict flaw against HEAD/current code and documented meaningful security-critical regression coverage. Fresh574 application tests,37 SDK tests,21 live read-only Testnet checks, lint/typecheck/format/build/pack and dependency audit pass.
- Retained PARTIAL PASS: current-build manual Varial execution and populated browser/accessibility gates remain pending, with deployment prerequisites documented. No signing, submission, deployment or Phase12 work.

## Unreleased - Phase 11 final audit and release readiness

- Hardened pure verdict aggregation: require the exact16 mandatory rule IDs and reject unsupported NOT_APPLICABLE outcomes while preserving known high-risk/failure precedence. Existing execution gates already rejected incomplete coverage; no execution bypass is claimed. Added18 actual-engine regression cases.
- Fixed Docs SDK section placement, added its navigation anchor and corrected obsolete planned-workflow/SDK/execution statements. Preserved lime/cyan liquid glass and previous scope.
- Added security-audit, release-readiness and rule/regression test-matrix reports; aligned instructions/spec/security/manual verification docs. Current-release Varial execution is an explicit release blocker, separate from historical confirmed transfer evidence.
- Final application574 tests/42 files, SDK37, live read-only Testnet21 tests/8 files, lint/typecheck/format/build pass. Clean source-only npm installation/build/tests and SDK archive/isolated live consumer verification passed; all6 Playground outcomes matched. No new signing, broadcast, deployment, npm publication, commit or Phase12 work.
- Assessment PARTIAL PASS: manual current-build extension execution and populated UI/accessibility/browser verification remain pending. This Codex review is not professional certification or a safety guarantee.

## Unreleased - Phase 10 independent technical, security and developer experience review

- Fixed unsupported analysis being rejected as HTTP400 when no simulation hash exists. Public contracts now preserve the existing engine's UNSUPPORTED/SIMULATION_FAILED advisory outcome, missing evidence and null prepared payload/artifact without weakening observed-simulation identity checks.
- Fixed API console pending-state lock on SDK configuration failure; structured errors now pass through cleanup and controls recover. Added regression coverage.
- Reject contradictory SDK readiness and operation/signature counts. Added stalled response-stream timeout/context/cancellation coverage and unsupported classic-payment engine/SDK bridge coverage.
- Independently built/tested/packed a source-only SDK copy outside the workspace, inspected its33-file archive and installed it into a separate ESM/TypeScript/Node-only consumer. All five method exports/types work, private subpaths and execution methods are unavailable, and Zod remains the sole runtime dependency.
- Application556 tests/41 files, standalone SDK37 tests, live Testnet21 tests/8 files and lint/typecheck/format/build pass. Isolated genuine payment/Soroban/verdict/CLI examples returned NO_FLAGS; production probes verified actual shared concurrency/rate429 behavior. No signing, submission, npm publication or Phase11 work.
- Assessment PARTIAL PASS: actual populated-console/clipboard/keyboard/browser-matrix certification remains unavailable. Full findings, ledgers/hashes, commands and limitations are recorded in IMPLEMENTATION.md.

## Unreleased - Phase 10 developer SDK and integration toolkit

- Added standalone unpublished MIT `@xorn/sdk` ESM package with five typed read-only methods, checked portable schema snapshots, bounded HTTP/JSON, cancellation/timeouts, structured errors and no retries or wallet/execution dependencies.
- Added versioned Testnet-only health/capabilities/decode/simulate/analyze APIs reusing existing engines. Public reports omit execution eligibility, wallet context and artifacts. Exact-origin analysis-only CORS and honest process-local quotas preserve the Phase8 execution boundary.
- Replaced Developer Hub placeholder with actual quickstart/reference/policy/rule documentation, same-origin SDK console, validated copy examples and fixed public source browser. Preserved lime/cyan liquid glass. Added payment, Soroban, verdict and Node CLI examples; user selected MIT licensing.
- Added regression coverage for public schemas/origins/bounds/signed-presence rejection and malformed/oversized/tampered SDK responses, including a whitespace-only XDR correction. Application555 tests/41 files and standalone SDK33 tests pass; lint/typecheck/format/build and isolated package installation/import/types pass. CI now tests and packs the SDK.
- Live Testnet21 tests/8 files pass, including SDK matching/excessive/recipient analysis, all six Playground scenarios and existing read-only execution checks. Runnable examples returned actual NO_FLAGS; no new signing/submission/publication/deployment occurred.
- Overall verification remains PARTIAL PASS for uncaptured populated-console/keyboard/clipboard/browser-matrix certification. Independent finish review: ship at supplied resting-render/source scope. Full evidence and limitations recorded in IMPLEMENTATION.md. Phase11 not started.

## Unreleased - Phase 9 independent technical, security and usability review

- Assessment: PARTIAL PASS overall; all six genuine live scenarios matched targets, full read-only Testnet suite 20/20 and offline suite 539/539 across 38 files passed. Lint/typecheck/format/build passed; final formatting result and actual ledgers/hashes are recorded in IMPLEMENTATION.md. Populated browser/keyboard verification remains open.
- Fixed misleading health readiness when the alternate recipient was missing: health now returns network-observed prerequisites per scenario and requires all six for overall ready. It explicitly makes no spendability or later-success guarantee.
- Added five mocked health endpoint regressions, including reproduced missing-alternate failure, absent account, complete prerequisites, missing configuration and sanitized upstream errors. Updated API/Playground documentation.
- Rechecked strict Testnet/native identity, independent frozen intent, one real simulation, existing engine outcomes, requested authorization semantics, local integrity comparison, honest failed/incomplete evidence and public mode labels. No Playground signing/submission/artifact capability or Phase 8 bypass found within reviewed scope.
- Independently re-read the earlier real receipt and exercised Phase 8 read-only pre-sign controls. No new wallet signing, submission, funding, deployment, dependency change, commit, push or Phase 10 functionality.

## Unreleased - Phase 9 live simulation-only Security Playground

- Added six predefined wallet-free native XLM SAC demonstrations using operator public Testnet accounts, immutable independent expectations and the existing builder/simulation/intelligence/security engines. Expected teaching targets never determine actual verdicts.
- Added catalog/run/real-health APIs with strict ID-only input, 1 KiB body limit, no-store envelopes, safe logs and dedicated honest process-local abuse/concurrency limits. No signing, submission, funding, deployment, visitor wallet balances or execution artifacts.
- Added expected/actual reports, provenance/ledger/hash evidence, diagnostics/authorization/coverage, copy/download, duplicate prevention, real error recovery and unsigned-only one-use Inspector handoff. Preserved lime/cyan glass and all previous execution gates.
- Allowed an empty permitted authorization action set as a stricter intent declaration; real native transfer scope is flagged, with fail-closed regressions. No additional authorization or token interface support.
- Final lint/typecheck/format/build passed, with 534 offline tests across 37 files. All six genuine unsigned Testnet scenarios and the actual HTTP/frontend schema passed 7/7; broader read-only integration suite passed 19/19 before the added HTTP case. Mocked results are separate. PARTIAL PASS overall reflects the explicit populated-browser verification limit in IMPLEMENTATION.md.
- Reject unavailable, unsupported or ledgerless adapter results rather than labelling them live Testnet evidence; added provenance regressions and complete scenario/category metadata.
- Added reproducible Testnet setup, Playground architecture/API boundaries and three-minute judge guide. Optional Rust contracts/advanced authorization/recorded replay deferred. No Phase 10 work, commits or deployment.

## Unreleased - Phase 8 independent security/functionality/interface review

- Review assessment: PARTIAL PASS overall. Final lint, formatting, typecheck, 508 offline tests/34 files and production build passed; full read-only live suite13/13 and final targeted Phase8 suite4/4 passed. Remaining post-fix wallet/populated visual and clock-operation limits are explicit in IMPLEMENTATION.md.

- Closed an expiry/cancellation window by moving trusted pre-sign validation after asynchronous wallet reads/SDK initialization and requiring current-review guards around the actual Varial request and returned signature. Added SDK and UI-clock regressions; official SDK options unchanged.
- Cross-bound confirmation/submission evidence to matching hashes, ledgers and receipts; retained verified inclusion on later absent RPC lookups; contradictory send acknowledgements remain unknown without retries.
- Corrected Activity refresh persistence and account-change cancellation; both successful/failed updates require source identity from hash-verified network evidence, with regressions for tampered/missing ownership. No signed envelopes/artifacts added to storage.
- Expanded adversarial signed-body tests with correctly re-signed changed arguments/contracts/authorization, plus fabricated confirmation, metadata isolation and late response cases. Corrected stale signing-unavailable copy and current architecture docs.
- Identified intermittent freshness block as a ledger timestamp2072ms ahead of server beyond the existing2000ms allowance. Kept the guard unchanged, added REVIEW_CLOCK_SKEW diagnostics and regression. Later full read-only live run passed13/13; earlier blocked run is recorded honestly. No new signing, broadcast, replacement, funding, deployment or Phase9 work.

## Unreleased - Phase 8 confirmed-transfer tracking correction

- Independently verified the user-reported confirmed Testnet transfer and an earlier distinct confirmed transfer, each 0.0000002 XLM to the declared recipient. The user verified wallet refresh and matching confirmed local Activity. Actual hashes, ledgers, fees and verification limits are recorded in IMPLEMENTATION.md.
- Replaced the misleading lower TRACKING label with the actual network tracking status, linked the receipt and focused the outcome region after it mounts. Review expiry does not erase confirmation or trigger another payment.
- Preserved safe submission-request error details across status refresh without persisting signed payloads or treating uncertainty as failure. Added regression coverage and opt-in read-only confirmed-hash verification. No automatic signing/submission/retry or Phase 9 work.

## Unreleased - Phase 8 secure Testnet execution

- Added explicit Varial envelope signing and separate Testnet broadcast approval for one verified native XLM SAC transfer, supported source-account authorization and a single supported master-key account.
- Added trusted pre-sign, signed-validation and submission gates binding authenticated prepared bytes, intent/policy, current Testnet identity/ledger/bounds/expiry and source sequence/thresholds; cryptographically verify the source signature. Existing read-only wrappers remain write-free; Inspector stays inspection-only.
- Added dedicated send/status RPC adapter, original-hash timeout reconciliation, bounded confirmation polling, real-evidence receipt export, confirmation-only balance refresh and honest process-local duplicate controls.
- Added account-scoped local metadata Activity, live readiness/balance Overview, restrictive Settings and eight-route navigation while preserving lime/cyan liquid glass. No purple, emojis, automatic execution or Phase 9 work.
- Fixed real SDK timestamp string/number mismatch and successful legacy `error:null` API envelope rejection that prevented asset verification and locked simulation. Added visible readiness blockers/retry and verified generated local server review configuration without printing its Git-ignored key.
- Added offline cryptographic/security/API/interface regression coverage and read-only real Testnet pre-sign/status/typed-client checks. Lint, typecheck, formatting, 486 offline tests/34 files and production build passed; targeted Phase 8 read-only live tests passed 3/3. Manual Varial signing and a confirmed live transfer remain pending; latest complete live runs each contain one blocking freshness result and are not recorded as all passing. See IMPLEMENTATION.md for exact results and limits.

## Unreleased - Phase 7 independent technical and security review

- Fixed typed-client fallback that could reinterpret malformed/unsupported API envelopes as legacy eligibility responses. Advertised envelope metadata must now validate; genuine legacy responses remain compatible.
- Bound client revalidation to the exact original artifact expiration; changed expiry clears eligibility. Server validation continues to reject stale/expired/changed context without renewal.
- Prevented read-only metadata retry starts after the configured caller budget, using monotonic pre/post-backoff checks. Clarified that process-local quotas bound handlers, not distributed clients or all upstream sockets; started SDK calls retain their transport timeout.
- Added regression coverage for fabricated eligibility envelopes, changed expiry, late retry, spoofed proxy/request-ID headers, authentication before RPC, expiry during ledger retrieval and documented reusable validation. Extended real Testnet checks with modified payload/tag rejection.
- Passed lint, strict type checking, 449 offline tests/31 files, nine genuine Testnet tests/five files without skips and production build. Production HTTP rejected altered artifacts/transactions/intent/policy, fabricated approval, Mainnet and oversized input; unchanged validation stayed reusable and actual expiry returned 410. Full evidence and final formatting results are in IMPLEMENTATION.md.
- Overall PARTIAL PASS preserves the existing connected-wallet/populated visual verification limits. No dependency, wallet/private-key handling, signing, submission, funding, deployment or Phase 8 feature was introduced.

## Unreleased - Phase 7 backend orchestration and authenticated reviews

- Added framework-independent TransactionReviewService and unified BUILD_AND_REVIEW / wallet-free INSPECT_XDR API, reusing one actual simulation across intelligence, deterministic rules and reports. Inspector remains inspection-only and never issues execution artifacts.
- Added server-only HMAC-SHA-256 review artifacts binding exact prepared transaction, source, independent intent, restrictive policy, report/version/ledger/time context; runtime secret readiness and fail-closed missing-key behavior. No predictable/default/persisted secret.
- Added authenticated prepared-payload validation with exact hashes, intent/policy matching, fresh verified Testnet ledger/bounds and expiry rejection without renewal. Stateless artifacts are reusable until expiration, never wallet signatures or automatic execution permission.
- Standardized request-ID/schema/safe-error/no-store API envelopes with legacy fields retained, bounded serialization, operational-only logs and shared quotas. Pooled trusted SDK transport, request-scoped metadata reuse and one bounded transient read retry; no simulation cache or automatic simulation retry.
- Consolidated typed frontend requests, unified Transactions Simulate and Verify, explicit integrity revalidation, lifecycle cancellation/expiry/session invalidation and inspection-only report wording. Preserved existing visual system and compatibility build/raw-inspection paths.
- Passed 440 offline tests/30 files and nine genuine Testnet tests/five files, plus production review/validation/tamper/network/forgery checks and real wall-clock expiry HTTP 410. Native wallet-free observational Inspector review was observed. Final checks and visual/manual limitations are recorded in IMPLEMENTATION.md; populated visual/connected Varial matrix remains unverified.
- Added API, backend orchestration, artifact/secret/replay/freshness and Phase 8 execution-design documentation. No dependency addition, signing, submission, funding, deployment, database, user authentication or Phase 8 implementation.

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
