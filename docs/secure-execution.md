# Secure Testnet execution

Phase 8 implements one verified native XLM SAC `transfer` between standard G accounts, using a standard v1 envelope, matching source-account Soroban credentials without nested calls, and one Ed25519 master-key signature. Fee bumps, extra operations/signers, non-native contracts, muxed accounts, independent address/delegate authorization signing, unsupported preconditions, disabled/insufficient master weights and changed sequence are rejected. Inspector cannot execute pasted transactions.

## Approvals and trusted gates

Only trusted `BUILD_AND_REVIEW` orchestration issues an eligible HMAC artifact after real simulation and independent intent/policy checks. `NO_FLAGS` and simulation success never guarantee safety or execution.

The user opens a signing confirmation and explicitly requests a signature. `/api/transactions/prepare-signing` authenticates the artifact, binds the entire prepared body and intent/policy fingerprints, checks fresh verified Testnet identity/ledger/expiry/bounds, and retrieves current source master weight, thresholds and sequence. The source must have no additional signers, an active master satisfying all configured thresholds, and `current sequence + 1` matching the reviewed sequence.

The Varial 7.0.0 adapter checks public-account permission, account and exact `Networks.TESTNET` passphrase before and after `signTransaction(preparedXdr, {networkPassphrase: Networks.TESTNET, address})`. It validates `signedTxXdr` and `signerAddress`. This SDK method has no submission option. An in-flight guard stays locked until the actual popup settles; rejection never triggers submission or automatic retry. Credentials remain exclusively inside the wallet.

The wallet response is untrusted. `/api/transactions/validate-signed` bounds decoding/resources, verifies exactly one decorated Ed25519 signature cryptographically against the current source master key, and compares the Testnet transaction hash to the authenticated prepared hash. Hints/counts alone are insufficient. This hash commits to every body field: fee, sequence, source, operations, arguments, Soroban authorization/resources, memo and bounds. Removing signatures produces an unsigned copy of the same body for artifact validation; nothing is rebuilt or changed. Original and prepared transaction hashes remain distinct.

The user then separately confirms submission. `/api/transactions/submit` independently repeats trusted artifact, intent/policy, complete body, signature, account/sequence and freshness checks immediately before calling dedicated SDK `Server.sendTransaction`. Browser eligibility flags are never accepted. Existing read-only and simulation wrappers gain no write methods. No post-review reassembly or authorization signing occurs.

Signed XDR and artifacts stay in memory, never browser storage or logs. Edits, session/account/network/policy changes and expiry discard unsubmitted state. Discarding XORN's copy cannot revoke an existing signature. State can change after validation; the network performs final protocol validation.

## Outcomes and receipts

Send statuses `PENDING` and `DUPLICATE` await confirmation; `TRY_AGAIN_LATER` remains uncertain; `ERROR` preserves available result/diagnostic evidence without inventing ledger inclusion. There is one write attempt and no automatic write retry. An ambiguous timeout or malformed acknowledgement looks up the original hash and stays unknown unless actual network evidence establishes success/failure. The client retains that hash before requesting submission, including on transport loss, navigation or disconnect. It blocks a second payment while its current in-memory outcome is unresolved. Disconnect does not cancel a submitted transaction.

Status lookup verifies Testnet identity and calls `getTransaction`. A matching Testnet envelope hash and consistent `SUCCESS`/`txSuccess` result establish `CONFIRMED`; an included failure establishes `FAILED`. `NOT_FOUND` is not failure or proof of non-submission because history has bounded retention. Unsupported/inconsistent evidence remains unavailable. SDK 17.5.0 declares numeric timestamps but preserves decimal strings in observed RPC responses; both bounded exact forms are validated before conversion. Amounts/fees remain integer strings.

Client polling uses controlled 2/4/8/10-second delays, stops after approximately two minutes plus an outstanding bounded read, and offers manual refresh, stop and cleanup. Confirmation refreshes the connected account/balances once; no optimistic debit occurs, and indexing/refresh failures cannot overwrite confirmation.

Receipts use actual hash, Testnet, ledger, close time and result fee charged. Body-declared source/recipient/asset/amount are separate from independently matched committed native SAC event evidence. Missing/ambiguous events stay unavailable. Events are not complete traces or security guarantees. The tracked review reference is local provenance, not RPC attestation of XORN analysis. Copy hash/JSON, download JSON and Stellar Expert Testnet links are available.

## Local data, replay and limits

Only strict metadata is persisted at `xorn.activity.TESTNET.<public account>`: hash, public source, Testnet, local request time, last known status, review UUID and optional ledger, at most 100 bounded records. No signed XDR, artifact, raw receipt, intent, secret or credentials are persisted. Browser records are editable, explicitly untrusted cached metadata and not complete chain history; they never authorize execution. Clearing them does not change the chain.

One Node-process coordinator locks simultaneous requests for the same hash and caches at most 256 hash/result records for ten minutes. It stores no signed envelopes/artifacts. This is neither durable nor distributed idempotency. Stateless artifacts are reusable until expiry. Network sequence/hash semantics prevent identical transactions from executing twice but cannot prevent a user creating a different replacement transaction. Full reload loses the in-memory payment lock; use local hash recovery before any new payment.

The API permits explicit `retry: true` only for the exact original signed body while current review/sequence/freshness gates still pass. The UI offers status recovery rather than rebroadcast. Expiry is never renewed. Known on-chain duplicate lookup does not broadcast and need not reuse its consumed sequence, but still authenticates artifact/context/body/signature. Public status lookup remains available after artifact expiry.

Review/write routes share process-local global limits of two concurrent and 20 starts/minute; status has separate four-concurrent/120-starts/minute limits. These are not distributed/per-user abuse protection. Untrusted proxy headers do not provide identity. Strict schemas, streamed input byte/deadline limits, HTTPS Testnet allowlists/no redirects, bounded evidence and no-store responses remain enforced. Reads have at most one transient retry within a bounded budget; writes have none. No Mainnet, private-key handling, funding, deployment, arbitrary signing or Phase 9 work is introduced.

See [manual wallet verification](manual-wallet-testing.md), [API](api-reference.md) and [actual results](../IMPLEMENTATION.md).

Phase 8 review corrections: signing preflight runs after wallet/SDK initialization and directly before requesting the signature; cancellation/expiry guards bracket the actual popup. Confirmed receipt/status schemas cross-check hashes and ledgers; missing later lookups retain earlier verified inclusion evidence with an explicit historical label. Manual Activity refresh persists only terminal metadata and cancels obsolete account requests. REVIEW_CLOCK_SKEW identifies verified ledger times more than two seconds ahead of the server without widening the existing guard.
