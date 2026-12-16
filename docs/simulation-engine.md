# Non-executing Testnet simulation - Phase 4

The reusable server-only simulation service accepts supported unsigned native XLM SAC account transfers and explicit TESTNET context without requiring a wallet. It does not commit blockchain changes. A successful prediction is neither a safety verdict nor future execution approval. The entire MVP remains permanently Testnet-only.

## Verified SDK and request flow

Sources: [official simulateTransaction schema](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction), [SDK source](https://github.com/stellar/js-stellar-sdk), installed17.5.0 source/declarations, and actual Testnet responses captured during implementation. The SDK adapter exposes only health/network/account/ledger-entry/simulate reads, not execution. `Server.simulateTransaction(transaction, undefined, "record")` records requested authorization without obtaining signatures. SDK HTTP timeout, redirect refusal and response cap plus independent bounded waits apply. Read-only Phase2 wrappers remain separate.

The service uses the existing bounded canonical decoder, then requires a v1 envelope, no envelope signatures, standard source/recipient G-accounts, one direct `transfer` on the SDK-derived verified native SAC, source argument matching transaction source, exact positive i128 within int64 account range, no memo or alternate operation source and no existing authorization entries. Finite bounds must currently be valid and expire within fifteen minutes; builders use five minutes. Signed/pre-authorized/prepared envelopes, classic-only operations, other contracts/functions, batch, deployment and restoration operations are explicit unsupported simulation inputs. Structural decoding remains available where Phase2 supports them.

Before simulation, the asset is reverified and RPC identity is checked again immediately before the call. Unsigned XDR does not independently reveal a network: explicit Testnet context determines hashes and only the verified Testnet native contract is supported. No caller can select RPC hosts, networks or credentials.

## Classification and observed response shapes

SDK `Api.isSimulationError`, `isSimulationSuccess` and `isSimulationRestore` classify only after runtime structure checks. Resolving an HTTP promise is not simulation success.

| Status           | Evidence and behavior                                                                                                                                                                                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SUCCESS          | Valid invocation result, resource data/fee and ledger; preserve available authorization/events/changes; attempt separate unsigned assembly. Assembly failure remains explicit alongside successful simulation. |
| FAILED           | Actual bounded RPC error text and available diagnostics; no inferred cause and no prepared transaction.                                                                                                        |
| RESTORE_REQUIRED | Legacy restorePreamble or modern transactionData archivedSorobanEntries. Preserve raw requirements and withhold assembly; no restoration transaction constructed or executed.                                  |
| UNSUPPORTED      | Unsupported envelope/operation or recognized but unsupported response structure; no safety conclusion.                                                                                                         |
| UNAVAILABLE      | RPC/network/timeout/malformed response or expiry prevents usable evidence; distinct from actual contract execution failure. Error code carries the precise safe category.                                      |

Actual successful SDK responses included `_parsed`, `id`, `latestLedger`, `events`, `transactionData` (SorobanDataBuilder), `minResourceFee` (decimal string), `result` (`auth` entries and `retval`) and `stateChanges`. Failure responses included `_parsed`, `id`, `latestLedger`, `events`, `error`. Current state-change `type` was the string `updated`, matching official documentation; installed SDK declarations incorrectly type it as number. Runtime validation accepts documented created/updated/deleted strings and preserves numeric compatibility values without assigning invented semantics. String kinds require matching before/after availability. Missing/invalid required fields cannot become success.

Missing optional state changes remain null, not a claim of no effects. A bounded raw-response schema now runs in the public SDK HTTP response interceptor before the SDK parser. For supported direct invocations it requires exactly one result with an explicit non-empty return XDR and authorization array; empty restoration preambles fail closed. This prevents SDK defaults or result coalescing from hiding incomplete or ambiguous evidence. Omitted optional diagnostic events may still be coalesced by the SDK to an empty array; counts describe available SDK evidence, not complete absence or analysis coverage. Contract return values use bounded typed ScVal decoding with exact signed/unsigned integer strings and retained raw XDR for uninterpreted values. No floating-point token arithmetic is used.

## Evidence and limits

The canonical SimulationResult model contains status/network/ledger/timestamp, original hash/declared transfer summary, freshness/expiration, separated fees, optional prepared output/error and explicit security/intent/movement NOT_RUN status. There is no SAFE/NO_FLAGS verdict.

- Authorizations: requested credential type, raw root invocation and entry XDR. No recursive authorization risk analysis or grant claim.
- Diagnostics: event type, optional contract ID, typed topics/data, successful-call flag and raw XDR, always untrusted. Function names/events do not establish financial movements.
- Ledger changes: raw key/before/after XDR and reported kind; no movement inference. Missing changes are unavailable, not proof that nothing changes.
- Restoration: legacy separate preamble or modern archived footprint indices, quoted fees and raw data. Since Protocol23 automatic restoration can be represented inside transactionData; XORN still withholds preparation for these cases in this phase.

Whole parsed evidence is bounded to depth64/nodes20000/512KiB byte payloads before recursive serialization. Individual XDR is bounded to depth48/nodes8192/64KiB; ScVals reuse Phase2 depth32/nodes2048/64KiB limits. Up to64 authorization entries,128 diagnostics/changes and16 topics/event are supported. Oversized or incomplete responses fail explicitly rather than silently truncating evidence. SDK parsing occurs before application object-graph checks and is additionally constrained by transport response size; do not describe this as a custom pre-binary-parser guard.

## Unsigned preparation and fees

`rpc.assembleTransaction(original, simulation).build()` is the installed official assembly API. XORN preserves the original and uses a separate copy of SorobanDataBuilder with `setResourceFee(minResourceFee)` for assembly. The original raw simulated transactionData remains evidence. The SDK adds the data's resource fee when building and subtracts an existing resource fee from the incoming total before reassembly. XORN verifies with BigInt that prepared total equals original inclusion fee plus quoted minimum resource fee and fits uint32; no resource fee is added twice. Original/prepared remain unsigned; source, sequence, invocation/arguments and bounds must remain unchanged.

Display distinguishes preliminary total bid, simulated minimum resource fee and prepared total fee estimate, each in stroops and exact XLM formatting. Estimates are not the final charged fee or guarantee. Preparation records footprint/resource data, requested authorization insertion, fee changes and a distinct hash/XDR. It never signs authorization entries or becomes a final reviewed transaction. Assembly errors are reported with no prepared output. Legacy/modern restoration blocks preparation.

## API, UI and freshness

`POST /api/simulate` accepts strict JSON `{ "xdr":"BASE64_UNSIGNED_ENVELOPE", "network":"TESTNET" }`. Wallet connection and source ownership proof are not required for non-executing simulation. The body cap is `ceil(maxXdrBytes/3)*4+8192`, with eight-second read deadline; default decoded XDR cap64KiB. Caller hosts/extra fields are rejected. Invalid HTTP/schema inputs use structured errors; normalized simulation outcomes are returned as200 with an explicit status that clients must inspect. Rate/capacity returns429. Server errors do not expose SDK stacks, environment values or credentials.

Transactions and Inspector reuse one simulation hook/result component; no duplicate RPC logic. Inspector first decodes to establish eligibility and then exposes a separate simulation action; signed/classic/unsupported inputs retain inspection and an explanation. Results show declared transfer, status/ledger, fees, return value, authorization/event counts, preparation availability, expiration and expandable raw evidence. Original/prepared XDR and normalized JSON are independently copyable. Success uses informational styling and explicitly says full security/intent verification remains future work.

Freshness is sixty seconds from the recorded normalization timestamp, capped by transaction expiry. The normalized schema requires identity, ledger, required invocation evidence and bounded freshness for observed execution outcomes; missing or contradictory success fields fail validation. Hash binding applies to failed and restoration evidence as well as success. Form/input/wallet changes abort and discard previous results; Inspector XDR edits invalidate independently of wallet state. Expired/stale evidence and prepared copies are removed from the active view. Prepared XDR is read-only; pasting a modified payload makes it a new input. Drafts themselves expire after five minutes. These controls do not replace exact review binding and fresh validation at future signing/submission gates.

The three Phase4 APIs share process-local two-concurrent/twenty-starts-per-minute protection and no-store2MiB output caps. Distributed abuse controls and proxy/provider retention review remain deployment work. Browser build/simulation requests have45-second deadlines; no automatic retries or alternate network fallback.

## Tests and real Testnet verification

Default `npm run test` is offline with explicitly synthetic SDK-built or UI transport fixtures. Core tests validate actual SDK encodings/classifiers/assembly and failure boundaries; UI fixtures establish behavior, not live chain proof. No development fixture is displayed as real product evidence.

Run `npm run test:stellar:live` separately. Asset/network checks run read-only; set public `STELLAR_TEST_ACCOUNT` and `STELLAR_TEST_RECIPIENT` to controlled funded Testnet G-accounts to enable unsigned construction, one-base-unit real simulation/preparation and a maximum-int64 outflow expected-failure scenario. Without both, that case is skipped. The script never funds, creates, deploys, signs or submits. Fund/unlock wallets yourself using official tools; never provide credentials.

Actual implementation verification observed a successful simulation and unsigned assembly, plus `HostError: Error(Contract, #10)` for the controlled oversized-outflow case. Earlier, the supplied recipient was absent and the one-base-unit simulation returned `HostError: Error(Contract, #14)`; no account was created by XORN. After the recipient became available, success passed. See IMPLEMENTATION.md for exact command outcomes, ledger/time, estimates, failed-attempt recovery and remaining manual browser limits. Phase5 analyzers and security verdicts have not started.

## Phase 5 additive evidence context

The canonical result retains `simulationId` (attempt UUID), `authorizationMode` (requested RECORD for the real adapter, UNKNOWN when not established) and `verifiedAsset` (metadata already verified for this call). Older shaped responses default these additive fields to null/UNKNOWN. Missing registry proof cannot establish asset identity. No second normalizer exists.

The integrated UI calls `/api/transactions/intelligence`, which invokes this service once and analyzes its result. `/api/simulate` still does not run analyzers. Its raw `analysis.*:NOT_RUN` fields describe that service; the separate bound report describes Phase 5 analysis. Both contexts must agree before rendering. See [transaction intelligence](transaction-intelligence.md).
