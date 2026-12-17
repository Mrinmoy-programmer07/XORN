# Deterministic security engine

Phase 6 implements evidence-based review of one unsigned direct native XLM SAC transfer on Stellar Testnet. Varial remains the only wallet integration. No signing, submission, account funding or contract deployment is implemented.

## Pipeline and trust

Strict request validation → server-owned simulation → Phase 5 intelligence → immutable independent intent → restrictive resolved policy → integrity reconstruction → sixteen versioned rules → findings → verdict → separate execution eligibility → bound security report.

`src/core/security/service.ts` owns RPC orchestration. It reuses `analysis/service.ts`, obtains exactly one simulation per security request, then checks the current ledger through the existing verified Testnet client. Pure engine/rules never contact a network or import React/Next/Varial. `rule.ts`, `registry.ts`, `policy.ts`, `intent.ts`, `integrity.ts`, `findings.ts`, `verdict.ts` and `eligibility.ts` have distinct responsibilities. `src/core/security.ts` refines the original report contracts rather than creating a competing report family. No new package is needed.

Inputs cannot contain RPC responses, intelligence reports, findings, verdicts, eligibility booleans, endpoint overrides or rule-disable lists. Wallet context is an optional checksum-valid public account and exact Testnet passphrase assertion; it is not authenticated server proof of wallet ownership. The browser refreshes the actual Varial session before secure review. Future signing must independently verify that session.

## Outcomes, verdict and eligibility

Each rule returns PASS, FAIL, INCONCLUSIVE or NOT_APPLICABLE. Severity INFO/LOW/MEDIUM/HIGH/CRITICAL describes importance, separately from blocking. Every FAIL and INCONCLUSIVE blocks. PASS applies only to the particular documented check. Only the direct-transfer approval check can be NOT_APPLICABLE for eligible reviews.

Deterministic precedence:

1. Confirmed HIGH/CRITICAL FAIL → HIGH_RISK, retaining all incomplete findings.
2. Any non-success simulation → SIMULATION_FAILED, including restoration/unsupported/unavailable.
3. Incomplete required checks/evidence → INCONCLUSIVE.
4. Other FAIL → WARNING.
5. Complete matching mandatory checks → NO_FLAGS.

NO_FLAGS displays **No risk flags detected within the supported analysis scope.** It is neither guaranteed safety nor a future-execution guarantee. Only fresh NO_FLAGS, valid independent intent, all sixteen required evaluations and exact prepared binding can produce `eligibleForSigningReview: true`. Eligibility is computed independently, with blocking reasons/actions. There is no override. This is an informational Phase 8 input, not execution permission or an authenticated authorization token.

## Scope and evidence

Eligibility is limited to one ordinary-account native SAC transfer and one matching source-account requested transfer scope. Native event gross amounts must be corroborated against complete native before/after ledger evidence. Different asset quantities are not added. Expected source, exact amount (including smaller transfers), maximum gross outflow, recipients, contract/action and fee are compared. Fees use the prepared total once; resource fees are not added twice. Unknown/missing evidence is never zero.

Trees represent requested scopes, not grants or full execution traces. Nested mismatches are detected; nested/address/delegate/creation patterns remain outside eligible scope. Verified native `approve` requests with supported owner/spender/i128/u32 shapes can be flagged, but allowance state and comprehensive approval workflows remain unsupported. RECORD simulation does not enforce authorization. Source-account authorization must be established by future transaction signing; no signatures are verified here.

Simulation and intelligence retain their stage-specific NOT_RUN labels; the separate security report contains the actual rule evaluation. Diagnostic numerical causes are never guessed. Partial diagnostic interpretation is allowed by the default scope, while essential identity/effects/ledger/auth/fee/binding coverage must be SUPPORTED. A custom required DIAGNOSTICS restriction blocks current partial diagnostic coverage.

## Freshness and binding

Default review age must be below 60000 ms, observed ledger drift must be 0–12, and latest ledger close time must be within that age (at most 2 seconds ahead for clock tolerance). Thresholds may only tighten. Expiration is the earliest simulation deadline, simulation timestamp plus policy age, transaction expiration and intent expiration. Ledger bounds use an exclusive nonzero upper bound. No bounds are silently extended.

The UI clears on time expiry and changes to XDR, intent, policy configuration or secure wallet identity/network/session. It cancels obsolete requests, including pending wallet refreshes. Inspector has no wallet dependency. Ledger freshness is observed during server review; the browser does not continuously watch new ledgers. Future execution must refresh identity, evidence and ledgers immediately before signing.

Report identity binds schema/engine/rule/policy versions, policy/intent fingerprints, full normalized simulation fingerprint, simulation UUID/time/ledger, original and prepared hashes, wallet assertion if present, reviewed source, generation and expiration. Integrity reconstruction independently rebuilds Phase 5 intelligence from the normalized simulation and original XDR, verifies exact original/prepared Testnet hashes and allows only recorded fee/resource/auth assembly edits. Prepared bytes are not independently re-simulated. Changes invalidate binding.

SHA-256 identifiers are **unkeyed consistency fingerprints, not authenticity proof**. A public consumer can manufacture a locally consistent JSON file. Future execution must rerun trusted server analysis or use authenticated short-lived review artifacts; it must never accept a client-provided eligibility boolean.

## API

`POST /api/security/analyze`, `Content-Type: application/json`:

```json
{
  "network": "TESTNET",
  "xdr": "<actual unsigned original envelope>",
  "intent": "<independently declared schema 1.1 object; omit for observation>",
  "policy": { "maximumAgeMs": 30000, "maximumLedgerDrift": 6 }
}
```

The angle-bracket values above describe the contract; they are not executable sample evidence. `intent` must be an object, as specified in [intent verification](intent-verification.md). Response: `{intelligence:{simulation,report},security}`. No-store, existing shared two-concurrent/twenty-starts-per-minute process-local quota, streamed body limit (configured XDR envelope allowance +16 KiB), 8-second body/upstream deadlines and 2 MiB response cap apply. Malformed/invalid/oversized requests return structured 400/413; upstream failure may produce a blocked report with unavailable evidence. No signing/submission endpoint exists.

Policies can add native base-unit/fee caps, allowed recipient/asset-contract/contract/action sets, stricter freshness or additional coverage. They cannot disable mandatory checks. All policy configurations are revalidated server-side; there is no persistence or advanced editor.

## Verification and limitations

Offline rule, injected RPC orchestration, API and UI tests run with `npm run test`. Opt-in `npm run test:stellar:live` uses only supplied public `STELLAR_TEST_ACCOUNT` and `STELLAR_TEST_RECIPIENT`, with real A/B/C/D simulations and E modified-binding rejection. It never funds, signs or submits. Fixtures and actual integration results are recorded separately in IMPLEMENTATION.md.

Additional sequence-age/gap/minimum-sequence or extra-signer preconditions are outside eligible scope (time/ledger bounds are evaluated). No arbitrary-contract vulnerability detection, complete internal trace, allowance-state audit, address/delegate auth signing, advanced policy editing, database, numeric score or AI decisions. RPC providers, host parsing, server/proxy retention and process-local quota limitations remain. Live connected-wallet/manual visual checks are reported explicitly, never inferred from unit tests.

Protocol references: [official RPC simulation and authorization modes](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction), [transaction sources and validity bounds](https://developers.stellar.org/docs/learn/fundamentals/transactions/operations-and-transactions), and [token interface](https://developers.stellar.org/docs/tokens/token-interface). Existing SDK 17.5.0 declarations and adapters are reused.
