# Secure transaction lifecycle

Phase 1.1 originally defined these steps; Phase 8 now implements them for the narrow native XLM SAC execution scope, separate from wallet-free unsigned XDR inspection and controlled Security Playground scenarios. The MVP remains Testnet-only. There is no interception of transactions from unrelated applications and no system-wide transaction firewall.

## Required sequence

1. **Connect wallet.** Obtain the permitted public account and validate Stellar Testnet, without accessing keys.
2. **Enter intended recipient, asset and amount.** Validate identifiers, asset identity and exact integer base units; explain fees separately.
3. **Independently record transaction intent.** Snapshot the user's declaration before building the transaction; untrusted XDR cannot supply its own acceptance criteria.
4. **Construct an unsigned Soroban token transfer transaction.** Use the verified SDK and the selected account/network. No signature or submission occurs.
5. **Simulate and prepare the transaction.** Preserve ledger, timestamp, preparation changes, coverage, errors and restoration requirements. Preparation precedes final review. Any later payload change requires a new simulation/review.
6. **Analyze available asset movement and authorization evidence.** Attach provenance and coverage; distinguish requested from granted authorization and untrusted events from stronger evidence.
7. **Evaluate configured security policies.** Bind the policy version and independent intent to deterministic findings; unsupported or insufficient evidence remains inconclusive.
8. **Display the security report.** Show findings, uncertainty, evidence freshness and exact reviewed transaction details. No-flags is never a guarantee of safety.
9. **Verify that the transaction to be signed matches the reviewed transaction.** Bind the exact final unsigned envelope, network passphrase, source account and reviewed authorization payloads to the report. Verify freshness and session identity immediately before advancing.
10. **Request explicit user approval.** Present the reviewed action, scope, fees and limitations. Approval is bound to this transaction and review, not a blanket wallet permission.
11. **Request wallet signature.** Invoke signing only, for that payload on Testnet. Handle rejection, cancellation and failure without retrying automatically.
12. **Verify the returned signed transaction.** Decode and compare its unsigned payload, network, source, envelope variant and expected signer/signature against the review. Only expected signature additions may differ. Verify cryptographically; unexpected fee-bump wrappers, changed operations or unsupported envelope forms invalidate the review and block execution.
13. **Submit only after explicit user authorization.** Show a distinct submission confirmation bound to the verified signed payload. Recheck session, network, review identity and freshness; reject blocked outcomes. Do not combine signing and submission into an automatic action.
14. **Track actual network confirmation.** Distinguish submitted/pending, confirmed success, confirmed failure, timeout/unknown and transport errors using real Testnet responses. A submission acknowledgement or hash alone is not confirmation. Do not silently resubmit after an ambiguous response.

## Review binding and invalidation

The authenticated review record binds the immutable transaction payload/hash, independent intent, source/public wallet account, network passphrase, simulation ledger/time and expiry rules, evidence coverage, and policy/version. Exact canonical envelope comparison and hash rules must be verified against official Stellar SDK types in their implementation phases. Do not invent serialization or signature semantics in this refinement.

Account changes, network changes, transaction modifications and stale simulation results invalidate the previous review and both approvals. Intent/policy changes, disconnect, rejected signatures and unexpected wallet responses do likewise. Discard pending results for obsolete sessions. Never silently mutate a reviewed transaction, even to refresh fees, sequence or expiration; return to construction/simulation/review and obtain new approvals.

Default review freshness is strictly less than 60 seconds with at most 12 ledgers of drift, further bounded by intent/transaction expiry. Restrictive policy preferences can tighten these limits. Signing and submission revalidate current evidence; expiry never renews. A review remaining on screen does not imply it remains valid.

## Fail-closed execution boundary

High-risk, failed, unsupported and inconclusive transactions must not be submitted through XORN. Missing evidence, mismatches and unverified signed responses block execution as well. Warnings require an explicit policy decision and visible user review; they are not automatically eligible. Even a fresh no-flags result cannot guarantee future execution or safety. User approval never bypasses the hard blockers.

Varial connection in Phase 3 does not enable execution. Building/simulation begins in Phase 4, evidence analysis in Phase 5, policy/intent checks in Phase 6, orchestration in Phase 7 and reviewed desktop execution in Phase 8. All implementation still requires authorization for the respective phase.
