# Backend orchestration — Phase 7

The permanent execution network is Stellar Testnet. Phase 7 reviews unsigned native XLM SAC transfers; it cannot sign, fund, deploy or submit.

## Service boundaries

`TransactionReviewService` in `src/core/transactions/review-service.ts` is framework-independent. Its injected dependencies construct drafts, obtain trusted analysis, authenticate eligible results and generate IDs. `src/server/review-service.ts` supplies the existing builder, Phase 6 security service, configured Soroban reader and server authentication. Routes only translate bounded HTTP inputs/outputs.

BUILD_AND_REVIEW requires independently supplied schema 1.1 intent, matching construction inputs and an exact Testnet public wallet assertion. The assertion is not ownership proof. Input/intent mismatches are rejected before simulation; intent is never rebuilt from decoded XDR. The existing builder validates the on-chain native SAC, fetches the actual source sequence, increments it once, constructs an unsigned bounded transfer and freezes its copy of the declaration.

INSPECT_XDR requires explicit Testnet and unsigned XDR; intent, restrictive policy and a reviewed public account are optional. It needs no wallet and **never issues an artifact or execution eligibility**, even when its deterministic security checks yield NO_FLAGS. The nested Phase 6 eligibility describes engine prerequisites; the unified top-level eligibility is the authoritative server issuance decision.

Both modes reuse the existing chain: one simulation → one normalized evidence object → movement/authorization/diagnostic/coverage analyzers → deterministic security rules → report. A current verified ledger is then incorporated by the existing security service. Request-scoped network and native-contract metadata reads are reused across building and simulation. Separate review attempts always obtain new evidence. No cross-attempt simulation cache exists. SDK HTTP clients are shared for identical trusted configuration, with at most eight retained configurations; this pools transport, not reports or simulations.

## Prepared transaction consistency

The existing binding verifier checks the original hash, prepared hash, exact inclusion/resource fee arithmetic, raw recorded authorization entries, resource data and full envelope equality after restoring only the documented assembly edits in a comparison copy. Source, sequence, invocation, arguments, memo, operation sources and bounds must remain unchanged. Eligible scope additionally requires a single source-account transfer authorization root without children. Missing or different evidence blocks issuance. Address/delegate authorization flows remain unsupported.

Prepared transactions are not blindly simulated again in RECORD mode: official RPC forbids that mode when authorization entries are already present. Source-account credentials are understood structurally; no signature or authorization grant is established. Material changes require a new supported original review, not a renewed token for old evidence. See [artifact authentication](review-artifacts.md).

## Reliability and protection

All active API routes use the response/logging wrapper. Transaction APIs, assets, structural decoding and Stellar health share a process-local limit of two concurrent requests and twenty starts per minute. Account reads additionally use their existing four concurrent/sixty starts limit. Application liveness performs no RPC and is not gated by those upstream quotas. No caller-selected endpoints or arbitrary forwarding headers influence configuration or quotas. There is no permissive CORS configuration.

Bodies require application/json, count actual streamed bytes and have an eight-second read deadline. Review/validation body allowance is `ceil(maxXdrBytes/3)*4 + 24576`; XDR decoding itself remains capped at configured decoded bytes (default 65536). Tokens are capped at 8192 ASCII characters before decoding. Existing XDR/ScVal/authorization recursion and evidence budgets remain. Standardized serialized responses have a 2 MiB cap and no-store. Error messages exclude stacks/configuration/raw SDK errors.

SDK transports retain HTTPS allowlisting, redirect rejection, response-size limits and request timeouts. Read-only metadata/account transport failures may retry once after 100 ms only for fetch/connection errors or HTTP 502/503/504. A monotonic budget prevents starting a retry when its backoff would exhaust the configured caller timeout, and checks the budget again after backoff. No deterministic simulation failure is retried; simulation itself has no automatic retry. Independent wait deadlines bound callers; an already started SDK request retains its own aborting transport timeout. A consumer deadline does not itself cancel an in-flight SDK request or injected adapter. The process-local quota bounds handler lifetimes, not a hard count of upstream sockets. No fallback provider/network exists.

JSON operational logs contain only generated request ID, fixed endpoint, duration, HTTP status, safe error code, simulation category, verdict category and validation success where present. They never log bodies, full XDR, addresses, intent, artifacts or secrets. Provider/proxy logging and distributed quotas require deployment review. Process-local quotas reset on restart and do not coordinate across instances; no IP or forwarding-header trust is claimed.

## Client lifecycle

`src/lib/api-client.ts` centralizes requests, safe errors, cancellation, deadlines and runtime response parsing. An advertised API envelope must validate its version, request ID and structure; malformed envelopes never fall back to legacy domain parsing. Revalidation must preserve the exact original review expiration. Existing endpoints retain their top-level fields during migration. `useTransactionReview` owns REVIEWING, ELIGIBLE, BLOCKED, VALIDATING_ARTIFACT, STALE, EXPIRED, INVALIDATED and ERROR states, guards duplicate actions, aborts/discards old replies and removes expired reports/artifacts. Transactions refreshes the existing Varial session before review/revalidation. Wallet identity/network/disconnection remounts the secure form; edits clear its draft, declaration and review. Inspector has no wallet dependency. Review tokens are held only in React memory, never localStorage. Phase 8 adds a separate gated execution action described in secure-execution.md; the original Phase 7 review pipeline remains read-only.
