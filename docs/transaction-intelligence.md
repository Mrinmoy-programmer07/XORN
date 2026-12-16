# Transaction intelligence - Phase 5

## Boundary and flow

XORN remains permanently Stellar Testnet-only and Varial-only. Phase5 explains supported evidence; it does not compare independently declared intent, evaluate policy, assign risk scores or generate final verdicts. No signing, submission, deployment, funding or database is introduced. Existing Phase2 decoding, Phase3 wallet/session/account reads and Phase4 unsigned simulation/preparation remain available.

Four independent deterministic modules analyze movements, authorization scopes, diagnostics and evidence coverage. The server orchestration validates original unsigned XDR, invokes the existing simulation engine once, and passes that same result to every module. It never accepts client-provided simulation evidence as authentic. Pure analyzers accept explicitly trusted fixture/context inputs for offline tests.

## Actual evidence and additions

Current Testnet protocol30 supplies latest ledger, return ScVal, recorded auth, diagnostic wrappers including contract events, raw state differences, Soroban transaction data, minResourceFee and available restoration information. State changes are optional; their documented string kinds remain compatible with the installed SDK's incorrect numeric type declaration. Failed calls preserve real error strings and available diagnostics. Legacy restoration preambles and modern archived-entry restoration remain Phase4 classifications that withhold preparation.

The single normalizer is retained. Its result now additionally carries simulationId (attempt UUID), explicitly requested authorizationMode and the asset metadata already verified for that simulation. It does not invent raw RPC fields. prepared remains a separate unsigned payload/hash. Raw simulation analysis.*:NOT_RUN fields describe the original simulation service; the separate intelligence report describes subsequent Phase5 analysis.

## Versioned report and binding

TransactionIntelligenceReport1.0 contains identity, Testnet, source simulation/status/hash/ledger/time, prepared hash, reviewed-account context, movements/aggregates/balance differences, authorization entries/trees/summary/actions, diagnostics, fees, evidence, independent coverage areas, limitations and generation time. All quantities crossing JSON are decimal strings. The report has no verdict property.

Original XDR must hash to the simulation identity and its transfer summary must match the original invocation. Optional prepared XDR is decoded separately: unsigned envelope/hash, exact expected inclusion+resource fee, resource data and recorded auth must agree. A comparison-only wire copy restores only documented assembly fields before byte comparison with the original; actual original/prepared payloads are never modified. This verifies binding, not a prepared-payload simulation or future signing review.

Each evidence record extends the common reference with type, source simulation, transaction hash, ledger, location, interpretation, reliability and limits. Locations reference the normalized simulation (or original request operation) instead of duplicating raw XDR. Every movement, authorization and actual diagnostic links to those records. Client response validation requires the report/simulation ID, status, ledger, timestamp, expiry, hashes and evidence contexts to agree. An explicit reviewed G-account is context, not ownership proof; default is transaction source. Source credentials use effective operation source, distinct from the reviewed account.

## Evidence classes and coverage

- CORROBORATED: supported transfer event aggregates agree with reliable native before/after balances. No security guarantee or individual-call proof.
- SUPPORTED: verified supported identity/interface/structure justifies that narrow interpretation.
- PARTIAL: incomplete or contradictory evidence prevents a complete conclusion.
- UNVERIFIED: original diagnostic/event information is retained without establishing its cause or trust.
- UNSUPPORTED: variant/semantics/limits cannot be interpreted reliably.

Coverage statuses SUPPORTED/PARTIAL/UNAVAILABLE/UNSUPPORTED/NOT_APPLICABLE are tracked separately for decoding, asset identity, movements, ledger state, authorizations, diagnostics, fees, freshness and prepared binding. SUPPORTED always means the named narrow scope, not complete financial effects for arbitrary contracts. Empty or partial effects cannot establish zero outflow. Diagnostics are deliberately PARTIAL even on successful RPC, because numerical contract-specific causes are not guessed.

Diagnostic categories separate explicit known account/asset/network/timeout/expiry/restoration errors, anchored host Auth/Budget error types and unknown contract execution failures. Original errors and raw diagnostic events remain evidence. Contract#10 is not automatically mapped to insufficient funds. Events are untrusted; an authorization request alone is not a risk finding.

## API

POST `/api/transactions/intelligence` with application/json:

```json
{
  "xdr": "UNSIGNED_BASE64_ENVELOPE",
  "network": "TESTNET",
  "reviewedAccount": "OPTIONAL_PUBLIC_G_ACCOUNT"
}
```

Omit reviewedAccount to use transaction source. Response is `{simulation,report}`; prepared unsigned information remains in simulation.prepared, avoiding duplicate payloads. Invalid JSON/schema/network/addresses/extra endpoint or evidence inputs fail; malformed/oversized XDR is rejected before RPC. A supported call with RPC failure returns an explicit unavailable simulation and limited report, not success. The existing `/api/simulate` endpoint remains available.

Uses existing streamed body limit `ceil(maxXdrBytes/3)*4+8192`, default64KiB decoded XDR,8-second body/default upstream deadlines, no redirects and2MiB upstream/output caps. All preparation endpoints share process-local2-concurrent/20-starts-per-minute limits and no-store responses; distributed protection remains deployment work. Bounded event/auth/state handling and report output prevent silent truncation or unbounded rendering. No unrestricted endpoint/host access is exposed.

## Interface and lifetime

Transactions and wallet-free Inspector select one combined intelligence request through the existing hook, not separate simulations per section. Both show predicted movement rows, exact totals with unknown incomplete predictions, requested scopes, diagnostics and independent coverage. Raw evidence is expandable and copyable. The Inspector accepts a validated public reviewed account without claiming ownership; changing it clears previous evidence.

The existing wallet/form/XDR/intent invalidation, request abort/generation guards and sixty-second-or-earlier-expiry timer now clear both simulation and report. Wallet address/passphrase/status changes remount the form. Prepared XDR remains read-only. Future signing must separately revalidate payloads, signatures, freshness and authorization with explicit user approvals; Phase5 supplies none of those approvals.

## Verification and limits

Default tests are offline, explicitly synthetic SDK-built or plain UI transport fixtures. Opt-in `npm run test:stellar:live` reuses public STELLAR_TEST_ACCOUNT and STELLAR_TEST_RECIPIENT supplied by the account owner. It verifies actual native transfer event/ledger corroboration, exact amounts, source authorization, evidence coverage/report generation and an expected excessive-outflow failure. No account is funded or contract deployed. Missing environment means those cases are skipped, not passed.

Current live support: native XLM SAC transfer between ordinary accounts and native account balance pairs. Additional token identities, allowance state, mint/burn/clawback, classic trustlines, contract storage balances, legacy/muxed event formats, delegated authorization semantics and complex nested live contracts are deferred or unsupported. Nested SDK fixtures are not live proof; live complex scenarios remain pending Phase9. See IMPLEMENTATION.md for executed commands, exact live ledgers, production/browser evidence and remaining manual wallet limitations. Phase6 has not begun.
