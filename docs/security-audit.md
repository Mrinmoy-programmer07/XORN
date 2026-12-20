# Phase 11 security audit

Assessment: **PARTIAL PASS**. Confirmed issues were remediated, and supported read-only workflows work against Testnet. Current-release manual Varial execution verification is a release blocker. This Codex-performed source/runtime review is not independent professional security certification or proof that vulnerabilities are absent.

## Scope and baseline

Reviewed December 19, 2026 against HEAD `832d5a6`, including the existing uncommitted Phase 10 implementation and Phase 11 changes. The tracked Git diff, untracked implementation, engines, APIs, wallet/execution boundaries, SDK, tests and relevant configuration/documentation were inspected. Existing user changes were preserved. No commit, deployment, publication, funding, signing or broadcast occurred.

Before remediation, lint/typecheck/format/build passed, application tests were 556/41 files and SDK tests 37. npm audit reported zero known vulnerabilities. Installed Node 24.21.0/npm 11.19.0, Next 16.5.1, React 19.3.1, TypeScript 5.9.3, Stellar SDK 17.5.0 and Varial SDK 7.0.0. Installed declarations were checked alongside official RPC documentation.

## Threat model

Protected assets are independent intent, exact reviewed payload identity, authentic review provenance, user approvals and accurate network evidence. Untrusted inputs include XDR, amounts, forged approvals/artifacts, modified intent/policy, upstream responses, local storage, proxy headers and asynchronous wallet/session changes. Backend, RPC/Horizon, wallet extension, browser and hosting remain trust dependencies. Schema validation cannot establish truth against a malicious trusted backend or compromised browser.

Full analysis/execution supports one direct native XLM SAC transfer only. SDK-derived, on-chain-verified Testnet SAC: `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`. XORN has no deployed project contract. Arbitrary contracts, extra signers and nested/address/delegate authorization execution remain unsupported. Structural decoding has broader scope than execution.

## Findings

### XORN-A11-001 ? LOW ? Incomplete mandatory applicability in verdict function

- Module: `src/core/security/verdict.ts`.
- Description/root cause: count/uniqueness checks did not require the exact rule IDs or reject improper NOT_APPLICABLE outcomes. Fifteen mandatory checks could individually be changed to NOT_APPLICABLE while retaining NO_FLAGS; sixteen unknown unique IDs also passed.
- Evidence: new regression cases reproduced 16 failures before remediation, with two baseline/precedence cases passing, using actual engine-produced rule results.
- Impact: misleading advisory verdict for malformed internal rule sets/future callers. **No established execution bypass:** response schema, eligibility and artifact issuance already enforce coverage independently.
- Recommendation/actual remediation: require exactly XORN-001 through XORN-016; permit narrow NOT_APPLICABLE only for XORN-006. Preserve known high-risk and failed-simulation precedence.
- Regression/status: 18 cases in `tests/unit/phase11-release.test.ts`; targeted engine/execution run 83/83 passed. Remediated; final full-suite results in release readiness. No new rule or expanded execution scope.

### XORN-A11-002 ? LOW ? Stale scope claims and misplaced Docs SDK section

- Modules: Docs page, overview workflow copy, README, project spec, security/manual-test docs.
- Description/root cause: incremental additions left planned-SDK/Developer Hub and future-execution claims. SDK section was a third child of a two-column grid and rendered at narrow navigation width.
- Evidence: actual 1366?768 production capture showed the narrow section and contradictory scope statements.
- Impact: confusing supported scope and verification status; poor documentation usability.
- Recommendation/actual remediation: move SDK section into the article, add in-page navigation, align implemented boundaries, separate historical wallet evidence from current-release certification.
- Regression/status: existing accessible workflow test updated to the new label; production route/build checks and Docs/Overview recaptures. Remediated. No security expectations relaxed.

No confirmed CRITICAL, HIGH or MEDIUM vulnerability was found within this review; this is not a claim of absence.

## Boundary verification

| Boundary     | Inspected enforcement                                                                                                                                                                                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Network      | Official Testnet endpoint allowlist; independent RPC identity check; Networks.TESTNET for construction/hash/execution; wallet passphrase before/after signing; no request-controlled RPC or other-network fallback. Unsigned XDR alone cannot identify a network.                   |
| Financial    | Canonical decimal base-unit strings, BigInt comparisons/aggregation, exact i128 with supported positive/i63 amount cap, verified seven native decimals. Fees excluded from transfer totals; gross not replaced by net.                                                              |
| Simulation   | Real simulateTransaction, recorded requested authorization, explicit SUCCESS/FAILED/RESTORE_REQUIRED/UNSUPPORTED/UNAVAILABLE, bounded evidence/deadlines and separate unsigned preparation identity. Restoration blocks execution, never automatically performed.                   |
| Intelligence | Verified native identity, supported event/state corroboration and provenance, failed-call exclusion, repeated event indexes preserved. Missing evidence is unknown; authorization requests are not grants or internal traces.                                                       |
| Intent/rules | Independent immutable snapshots/fingerprints; exact source/recipient/amount/asset/fee/scope comparisons; all sixteen checks operational. HIGH_RISK precedes simulation failure, incomplete evidence, warning and NO_FLAGS. See rule matrix.                                         |
| Artifacts    | Strict purpose/version/schema, established HMAC-SHA256 and constant-time comparison; canonical server-only 32-byte secret with no default. Exact original/prepared/source/intent/policy/version/expiry/ledger bindings. No artifacts from Inspector/Playground/SDK.                 |
| Execution    | Exact signed-body verification, one supported Ed25519 envelope signature, current master signer/threshold/sequence validation, one source-account authorization scope. Freshness rechecked after waits; no renewal. Separate signing/submission confirmations.                      |
| Submission   | Dedicated gated service, one broadcast attempt, lookup-before-send and bounded local duplicate map. Unknown outcomes retain same hash; no automatic replacement/resend. Queue acknowledgement is not confirmation. Receipt requires matching RPC envelope/result/ledger/event.      |
| Browser      | Relevant edits/account/network/disconnect invalidate reviews; obsolete async responses discarded. Bounded non-overlapping polling, once-per-hash balance refresh, validated metadata-only Activity capped at 100 rows. No signed envelope persistence.                              |
| API          | Strict schemas, body size/read deadlines, bounded responses/XDR/tree recursion, allowlisted URLs, safe errors. Exact-origin credential-free analysis CORS; no execution CORS grant. Process-local quotas, not distributed/per-IP protection; proxy headers not trusted as identity. |
| SDK          | Public root ESM/types export, Zod sole runtime dependency, validated bounded HTTP, timeout/cancellation, no automatic retries. Advisory Testnet analysis only, no signing/submission/artifact methods.                                                                              |

Installed declarations support the actual simulateTransaction/sendTransaction/getTransaction/account-ledger methods and Varial sign/watch options used. Official references: [simulation](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction), [submission](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/sendTransaction), [confirmation and limited history](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getTransaction). Freighter-namespaced internal declarations shipped within Varial are not another wallet integration.

[OWASP API Top 10](https://api-security.owasp.org/editions/2023/en/0x11-t10/) informed resource, function-authorization, SSRF, configuration and upstream-trust checks. Public analysis is intentionally unauthenticated and cannot authorize execution. No OWASP certification or infrastructure penetration test is claimed.

## Secrets, dependencies and architecture

Limited heuristic scans covered 330 source files and five reachable commits: no flagged Stellar secret literal, private-key block or relevant credential assignment; no actual tracked environment file. No server-secret identifier in production client chunks; SDK archive scan found no server-secret reference or forbidden runtime imports. These checks do not prove all secrets absent. No credential values were copied into reports and no discovered credential required rotation. Format validation cannot establish entropy: operators must generate random secret material.

npm audit reported zero known vulnerabilities; runtime dependency tree had no reported problems. Clean installation warned that ESLint 9.39.5 is deprecated: a development-tool lifecycle limitation, not a demonstrated runtime exploit. No blind major upgrade/audit-force. Static local-import inspection found no cycles in 178 TS/TSX files, not a formal whole-program dead-code proof. No confirmed unnecessary dependency was removed.

## Open limitations

- **Execution release blocker:** current Phase 11 build has not completed manual real Varial signing, separate submission, confirmation, receipt and balance refresh. Offline tests and historical December 18 transfer do not satisfy this gate. Keep external execution release blocked pending the manual checklist.
- Populated UI, settled extension state, clipboard/download, keyboard/dialog/focus, cross-browser and assistive technology verification remain pending. Resting screenshots do not establish WCAG conformance or interactive correctness.
- Quotas/duplicate suppression are process-local. Artifacts are reusable until expiry, not one-time approvals. Multi-instance hosting requires a shared secret and independent edge controls, HTTPS, synchronized clocks, safe logging and retention review.
- Existing response hardening has no tested CSP/HSTS policy. Deployment must assess a compatible policy; no untested header was added during feature freeze.
- Public Testnet availability/funding/history change. NOT_FOUND outside RPC retention is not proof of failed payment. No comprehensive allowance/trace/vulnerability coverage or safety/future-execution guarantee.

Actual commands/live results and release gates: [release readiness](release-readiness.md), [test matrix](test-matrix.md), [implementation](../IMPLEMENTATION.md).

## Final pre-submission re-review - 2026-12-19

Assessment remains **PARTIAL PASS**. Re-read instructions/specification/implementation and both audit/readiness reports; verified actual server execution, artifact issuer/verifier, rule/eligibility/schema, prepared binding, signing-account/scope, wallet approval lifecycle, precise amounts, network configuration, confirmation, API, SDK and Playground modules against the documented findings. No new release-blocking code issue was confirmed; no application source or dependency change was necessary in this re-review.

Independently reproduced XORN-A11-001 using the HEAD function and current function in isolated in-memory transpilation: mandatory N/A and sixteen unknown IDs yield NO_FLAGS before the fix, INCONCLUSIVE now. Existing eighteen regression cases use real engine results; the full suite passed. Source and the corrected production build confirm the Docs section is inside its article. These checks substantiate the prior findings rather than accepting their labels as proof.

Prior records contain no finding formally classified CRITICAL/HIGH. Security-critical fixes were still traced to meaningful negative regressions (actual code with synthetic adapters):

| Earlier control/fix                                 | Regression and meaningful assertion                                                                                                                                                                |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mandatory verdict coverage                          | phase11-release: fifteen mandatory N/A cases, unknown IDs, valid baseline and high-risk precedence                                                                                                 |
| Authenticated approvals, altered intent/policy/body | phase7 and phase8-execution: bad tags/payload/context/expiry reject; altered amount/recipient/asset/source/auth are correctly signed offline yet reject REVIEW_BINDING_MISMATCH, with no send call |
| Review expiry across asynchronous waits             | phase7: expires during ledger wait; phase8-interface and wallet/session tests: expiry or cancellation before popup/after approval blocks continuation                                              |
| Fake eligibility/envelope and changed expiry        | phase7-review-boundaries and phase7-interface: advertised malformed envelope cannot fall back; forged eligibility or changed expiry clears review                                                  |
| Unsupported signatures/auth/accounts/network        | phase8-execution: invalid/extra/wrong-network signatures, altered sequence/master thresholds/additional signers and nested auth reject; no send on failed submission gates                         |
| Receipts and ambiguous writes                       | phase8-execution/interface: inconsistent receipt/hash/ledger stays unknown, one write attempt, same hash retained, terminal evidence preserved and no replacement or repeated balance refresh      |
| Public boundaries                                   | phase10-api/contracts and SDK tests: no execution methods/artifacts; signed analysis rejected; phase9 tests preserve missing/failed live evidence rather than supplying expected verdicts          |

Fresh commands all exit0: lint, typecheck (including SDK build/check), format:check, application test574/42 files (22.09s), sdk:test37, sdk:pack33 files, build and npm audit0. Fresh opt-in read-only live suite21/8 files (42.44s), started16:01:29Z; all six scenarios matched at ledgers6334489-6334494. Synthetic signing tests are not live extension or blockchain confirmation evidence. No signing/broadcast/funding performed.

Production smoke checks: all eight destinations, SDK source, application/versioned health, capabilities and favicon returned200; scanner query-preserving308. Invalid public network/client approval, incomplete execution approval and injected Playground fields returned400; untrusted analysis Origin403 with no CORS grant. Archive exports/dependencies/33-file contents reconfirmed, source/client/pack limited secret-pattern checks found no flagged paths. These heuristics are not a complete leakage proof. Local evidence: .impeccable/review/final-review-{tests,build,live}.log and final-review-audit.json.

Deployment blockers remain unchanged: current-build manual Varial execution, populated UI/accessibility/browser certification and host-specific HTTPS/time/secret/logging/edge-abuse configuration. Prior historical confirmation does not clear these gates. No deployment, commit, publication or Phase12 work. See release readiness for the current gate and detailed constraints.

## Phase 11.1 predeployment targeted review - 2026-12-19

Scope: new Rust/Soroban contract, local build manifest, fingerprint utility, fixed-schema RPC reader/configuration, two API routes, Settings component and navigation links, contract/npm/live tests and deployment runbook. Baseline for this phase: HEAD395ef30; no existing custom contract or CLI identity was found. This targeted source/runtime review is not professional certification.

Verified controls: author.require_auth() occurs before even duplicate lookup; author/fingerprint storage keys isolate records; duplicates preserve ledger/timestamp/content and emit no new event; public reads do not renew TTL or require auth. There is no admin, update, remove, upgrade, token/custody or arbitrary invocation function. Constructor and every entry point reject non-Testnet network IDs. SDK30.1.0 declarations and actual compilation validate the event/storage/auth API usage.

Application verification checks trusted Testnet identity, exact configured contract/key and locally built Wasm hash, Schema1 and strict record types/author/fingerprint/ledger. Missing-or-archived is unknown, outage/malformed evidence unavailable; no automatic restoration. Responses cross-bind AVAILABLE status to real identity/version/hash/explorer fields. Invalid timestamp strings fail schemas without BigInt parser exceptions. Copy failure is handled even without clipboard support. These boundary refinements were made during targeted review and regression-covered.

Fingerprint format is explicit domain-separated content SHA-256 using existing canonicalization; it is not HMAC, signature, XORN endorsement or eligibility. Registration arguments never include a report, credentials or execution artifact. Unknown wrapper fields are discarded and restrictive policy normalized. New registry APIs use bounded strict inputs, existing process-local quotas and safe no-store envelopes. No client-supplied contract/network/execution flag is accepted. Reader never invokes/simulates/prepares/signs/submits. Existing transfer execution, rules and artifact functions were not modified.

Actual local verification:14 official Soroban native Rust tests pass, including unauthorized registration/duplicate, wrong author authorization, field integrity, original preservation, fingerprint/author isolation, events, TTL/read semantics, schema ABI and non-Testnet rejection. Rust fmt and Stellar CLI Wasm build pass. Wasm3532 bytes, SHA-256 e6b431da9ceb3c0fad708ede0e3fe53d304772bfa968b4f83e88aff2ea02104a; included Cargo.lock, pinned Rust1.100.1/SDK30.1.0. Application587/45 files, including13 new registry tests; SDK37; lint/typecheck/format/build pass. Existing mandatory-verdict regressions remain passing. Rust tests use mock authorization, not wallet/network signing evidence.

Two real-registry positive integration tests are conditional on a genuine deployment/demo registration and must remain skipped until those prerequisites exist. Live negative testing must never be relabeled successful deployment. Actual live summary is recorded in IMPLEMENTATION.md. Current desktop/mobile resting renders show honest NOT_CONFIGURED with disabled verification; populated/copied real-record UX remains unverified until deploy. CI Rust job was added but remote CI not executed.

**Blockers:** no configured developer CLI signing identity; exact-Wasm deployment was approved and the user chose manual execution; demo registration still requires separate approval. Public supplied source does not prove signing control. Manifest remains PENDING/null address/transaction, with only locally verified Wasm hash. No on-chain registry operation has been performed. Archival/rent/instance/code availability, public correlation and Testnet resets remain limitations; external host security and prior Phase11 manual execution gates remain open. Optional Varial registry signing is deferred, preserving native-transfer-only execution. No Phase12 or publication.

Phase11.1 live completion:22 pass/2 skipped across9 files (39.96s), with all prior read-only scenarios and a negative real-Testnet registry identity check; focused registry rerun1 pass/2 skipped first verified actual native asset identity. The skipped cases are positive deployed-registry/demo verification, not passing acceptance criteria. User selected manual deployment after approving exact bytes; no assistant write or identity generation/funding occurred.

## Phase 11.1 deployment confirmation follow-up

The user manually deployed the approved Wasm. Independent official Testnet RPC checks confirmed upload SUCCESS at6334956 and creation SUCCESS at6334957, matching envelope hashes and returned C-address `CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE`. Actual code bytes were fetched and SHA-256 matched e6b431da9ceb3c0fad708ede0e3fe53d304772bfa968b4f83e88aff2ea02104a (3532 bytes); instance Schema1 was present. Public version simulation returned1 at6334984 with no signing/submission. Manifest records actual deployer/transaction/ledger/time and verified status. No registry-author registration or assistant blockchain write occurred. The earlier deployment blockers were resolved by the user; demo registered-record verification remains unapproved/pending.

Post-deployment app checks: registry/info AVAILABLE/version1/exact Wasm at6335023; fresh587 tests plus lint/typecheck/format/build pass. Focused live registry2 pass/1 skipped: only unapproved demo-record retrieval remains skipped. Actual empty-key lookup is ABSENT_OR_ARCHIVED/unknown, not a false success. Initial-loading desktop/mobile captures do not certify settled registered-state UI or clipboard behavior. No assistant blockchain write or Phase12 work.
