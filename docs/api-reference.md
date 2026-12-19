# XORN API — schema 1.0

## Phase 10 versioned analysis API

Five wallet-independent endpoints use an explicit v1 envelope: `{apiVersion:"1",schemaVersion:"1.0",requestId,success,data}` or `{apiVersion:"1",schemaVersion:"1.0",requestId,success:false,error:{code,message,retryable}}`. Request IDs are returned in X-Request-Id. No-store applies to all responses. Existing unversioned application routes retain their original contracts.

| Method/path                | Input                                     | Successful data                                                                       |
| -------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------- |
| GET `/api/v1/health`       | None                                      | available:true, actual verified RPC readiness/latest ledger, limitations and boundary |
| GET `/api/v1/capabilities` | None                                      | Actual versions, supported envelopes/operations/assets/categories,16 rules and limits |
| POST `/api/v1/decode`      | `{xdr,network?:"TESTNET"}`                | boundary and structural transaction (hash, operations, signatures, limits)            |
| POST `/api/v1/simulate`    | `{xdr,network?:"TESTNET"}`                | boundary and normalized actual simulation                                             |
| POST `/api/v1/analyze`     | `{xdr,intent,policy?,network?:"TESTNET"}` | boundary, advisory report, simulation and intelligence                                |

POST bodies are strict JSON objects, maximum110000 actual bytes; decoded XDR maximum65536 bytes (or stricter configured limit). Signed envelopes are structural-decode-only. Intent schema1.1 is independently declared with exact integer-string financial values; policy reuses actual supported restrictive engine controls. Unknown input fields, fabricated verdicts/artifacts, invalid XDR/network/intent/policy are rejected. Public report omits signing eligibility, wallet context and internal report ID; engineReportFingerprint is opaque correlation, never authorization. Boundary is always `{mode:"ANALYSIS_ONLY",executionEnabled:false,artifact:null}`.

Valid findings/failed/restore/inconclusive simulations remain domain data with actual status and evidence. Transport/schema errors use structured4xx/5xx; rate rejection429 has Retry-After60. Public process-local quota:2 concurrent,20 starts/minute shared across callers. It is neither distributed nor per-IP protection. Response limit2097152 bytes; SDK default timeout45s without retries. Existing RPC timeout/freshness controls still apply.

OPTIONS is deliberately supported only here. Exact allowed origins come from `XORN_DEVELOPER_ORIGINS` (comma-separated HTTPS origins or HTTP loopback), plus same-origin; requests omit credentials. Unknown origins fail403, invalid allowlist configuration503 for origin-bearing requests, unsupported preflight methods/headers400. No-Origin Node clients remain public. No wildcard, credentialed browser access or CORS expansion to execution routes. API console and type/schema references: [SDK](sdk-reference.md), [integration guide](integration-guide.md), `/developers`.

All endpoints are Testnet-only and no-store. Read/review services remain public; Phase 8 execution endpoints require authenticated short-lived review artifacts and verified source signatures, not a browser eligibility assertion. No user-login system is introduced. Success uses `{success:true, requestId, schemaVersion:"1.0", data, limitations}`. Existing top-level domain fields remain alongside `data` for backward compatibility; new consumers should use `data`. The typed client rejects malformed or unsupported API envelopes instead of interpreting their legacy top-level fields as success. `X-Request-Id` matches the generated UUID. Never treat a nested eligibility boolean or report hash as an authenticated approval. Review modes use the unified top-level issuance eligibility.

Errors use `{success:false, requestId, schemaVersion:"1.0", error:{code,message,retryable,action?}}`. High-risk/blocked reports are successful API responses with a blocked domain outcome, not server exceptions. Degraded health uses HTTP 503. Unknown internal errors use 500 without stacks. JSON POST bodies reject extra fields and caller RPC URLs. The limits and process-local quota scope are in [backend orchestration](backend-orchestration.md).

| Method and route                         | Input / data                                                                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| GET `/api/health`                        | Offline app liveness, engine version, artifact configuration status; RPC unchecked and execution readiness false pending live verification. |
| GET `/api/stellar/health`                | Real RPC status, Testnet identity, latest ledger, engine/configuration readiness; 503 on upstream degradation.                              |
| GET `/api/stellar/account?address=G…`    | One checksum-valid public G-account, supported classic totals; never a spendable estimate.                                                  |
| GET `/api/stellar/assets`                | Server-verified native XLM SAC registry or explicitly unavailable asset.                                                                    |
| POST `/api/stellar/decode`               | `{network:"TESTNET",xdr}`; structural envelope/coverage only. Signed envelopes remain inspection-only.                                      |
| POST `/api/transactions/build`           | `{input,intent}`; existing exact unsigned build, no security approval.                                                                      |
| POST `/api/simulate`                     | `{network:"TESTNET",xdr}`; actual normalized simulation/preparation with explicit status.                                                   |
| POST `/api/transactions/intelligence`    | Above plus optional reviewedAccount; one simulation plus supported evidence intelligence.                                                   |
| POST `/api/security/analyze`             | Above plus optional independent intent, restrictive policy and public Testnet wallet assertion; existing Phase 6 report, no artifact.       |
| POST `/api/transactions/review`          | Discriminated BUILD_AND_REVIEW / INSPECT_XDR below.                                                                                         |
| POST `/api/transactions/review/validate` | Authenticated integrity/freshness validation below.                                                                                         |

## Unified review

BUILD_AND_REVIEW request fields:

```ts
{
  mode: "BUILD_AND_REVIEW";
  input: {
    network: "TESTNET"; sourceAccount: string; recipient: string;
    assetId: "testnet-xlm-sac"; amount: string; maximumFee?: string;
  };
  intent: SecurityIntent; // independently supplied schema 1.1, explicit maximumFee
  policy?: RestrictivePolicy;
  wallet: { account: string; passphrase: typeof Networks.TESTNET };
}
```

The decimal XLM construction amount is converted exactly to seven-decimal base units, compared with intent and capped at positive int64. Input fee must match declared intent fee. Only the verified native SAC is supported. The wallet assertion is required by this secure workflow but does not authenticate ownership. Intent is never populated from XDR.

INSPECT_XDR accepts `{mode:"INSPECT_XDR",network:"TESTNET",xdr,intent?,reviewedAccount?,policy?}`. No wallet, artifact, client report or verdict input is accepted. All Inspector reviews remain inspection-only.

Data: `reviewId`, `mode`, `draft` (build only), `originalXdr`, `preparedXdr|null`, `analysis:{intelligence:{simulation,report},security}`, `eligibility:{eligibleForSigningReview,blockingReasons}`, `artifact|null`, `expiresAt|null`, `limitations`. Every financial value crosses JSON as an exact decimal string. The authenticated top-level decision may be blocked by missing secret/Inspector mode even when nested deterministic engine prerequisites pass. Original, simulated and prepared hashes remain distinct report fields; only the exact reviewed prepared hash can be authenticated for future signing review.

Independent intent and policy schemas: [intent verification](intent-verification.md), [security rules](security-rules.md), and source runtime schemas. Policy cannot disable mandatory checks or widen freshness. Complete original/prepared evidence is returned, not fabricated success placeholders.

## Review validation

`{artifact,xdr,network:"TESTNET",intent,policy?}`: XDR must be the **prepared unsigned** transaction, intent must be the same validated independent snapshot, and supported policy inputs must resolve to the same exact policy. No report/eligibility input is accepted.

Success data: `{valid:true,reviewId,preparedHash,expiresAt,latestLedger,limitations}`. Failure is a structured non-2xx result, never `valid:true` with missing evidence. It cannot extend expiry, consume a token, sign or submit. Freshness policy and key setup: [review artifacts](review-artifacts.md).

| HTTP | Representative code and recovery                                                                                                               |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 400  | INVALID_REQUEST / INVALID_REVIEW_ARTIFACT / unsupported input: correct the supported schema or request a new review.                           |
| 409  | REVIEW_BINDING_MISMATCH / REVIEW_STALE: changed or stale payload/context; run a new review.                                                    |
| 410  | REVIEW_EXPIRED: run a new review; validation does not renew.                                                                                   |
| 413  | XDR_SIZE_LIMIT_EXCEEDED / RESPONSE_SIZE_LIMIT: reduce input/evidence to supported bounds.                                                      |
| 429  | RATE_LIMITED: Retry-After 60; global process-local request budget, not per-account/IP.                                                         |
| 503  | RPC_TIMEOUT / RPC_UNAVAILABLE / REVIEW_LEDGER_UNAVAILABLE / REVIEW_AUTH_UNAVAILABLE: upstream/configuration unavailable; no eligible artifact. |
| 500  | INTERNAL_ERROR: safe opaque failure; request ID correlates operational logs.                                                                   |

Legacy normalized UNSUPPORTED/FAILED/RESTORE_REQUIRED/UNAVAILABLE simulation outcomes can remain HTTP 200 and always block issuance. A successful prediction never certifies security or future execution. No automatic retry of review POSTs is performed by the client.

## Phase 8 execution endpoints

| Method / route                           | Strict request / result                                                                                                                                                                                                                                                                                         |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST `/api/transactions/prepare-signing` | `{artifact, network:"TESTNET", xdr, intent, policy?}`; exact unsigned prepared body, authenticated fresh review and current source signing/sequence verification. Returns hash/review/expiry, source signer, ledger, exact summary and limitations. No wallet call.                                             |
| POST `/api/transactions/validate-signed` | `{artifact, network:"TESTNET", signedXdr, intent, policy?}`; same checks plus cryptographic supported source signature and complete-body binding. Never submits.                                                                                                                                                |
| POST `/api/transactions/submit`          | Above plus optional `retry:boolean` (default false); independently repeats the trusted gate and sends only that exact signed envelope. Returns original hash, normalized state, actual RPC acknowledgement, available error/diagnostic XDR and limitations. Requires separate explicit user approval in the UI. |
| GET `/api/transactions/status?hash=`     | Exactly one canonical lowercase 64-hex hash; trusted network status and optional confirmed receipt. No wallet/artifact required for public lookup; never executes.                                                                                                                                              |

Read [execution scope and limitations](secure-execution.md). Requests cap signed XDR at 91480 characters plus the existing decoded-byte/stream/resource limits; no reports, eligibility flags, RPC URLs or network switches are accepted. Source signatures and HMAC verification occur server-side; wallet connection is not API authentication. Pre-sign/validate-signed return `{valid:true,hash,reviewId,expiresAt,latestLedger,summary,signer,limitations}` inside the standard API envelope. Error results use existing safe status codes including 400 invalid request/signature/scope, 409 binding/staleness/sequence conflict, 410 expiry, 413 size, 429 process limits and 503 unavailable evidence/configuration.

Status states: `CONFIRMED`, `FAILED`, `NOT_FOUND`, `UNKNOWN`, `RPC_UNAVAILABLE`. Submission states: `PENDING_CONFIRMATION`, `CONFIRMED`, `FAILED`, `UNKNOWN_OUTCOME`. `PENDING`/`DUPLICATE` are not confirmation; timeout/NOT_FOUND never authorize automatic replacement. Status polling has a separate global process-local quota of four concurrent/120 starts per minute. Review/write quota remains two concurrent/20 starts per minute; neither is durable/distributed abuse protection. Authentication artifacts remain reusable until expiry; cache/locks are process-local only.

Success envelopes may retain `error:null` from legacy domain responses, as assets and health do. The typed client accepts that exact successful shape while still requiring valid request ID/schema/envelope metadata; malformed/unsupported advertised envelopes never fall back to permissive legacy parsing.

Independent Phase8 review: confirmed status/receipt hashes and ledgers must match, and a claimed confirmed submission requires actual confirmation evidence. Optional normalized `sourceAccount` comes from the hash-verified included envelope for both successful and failed transactions; it is not a Stellar RPC wire field. Account-scoped Activity uses it to reject foreign/missing ownership. REVIEW_CLOCK_SKEW is a409 rejection for a verified ledger timestamp more than two seconds ahead of the server; the tolerance has not changed.

## Phase 9 simulation-only Playground

`GET /api/playground/scenarios` exposes six predefined scenarios and configuration-only availability. `POST /api/playground/run` accepts only `{scenarioId,evidenceMode?:"LIVE_TESTNET"}` (1024-byte limit), runs existing engines and returns actual evidence, intent, comparison and disabled execution. `GET /api/playground/health` verifies real Testnet ledger, native SAC and configured accounts, returns observed per-scenario prerequisites and sets ready only when all six are available (including the alternate recipient). It does not certify spendability or guarantee later simulation outcomes. Run/health have dedicated process-local two-concurrent/twelve-per-minute limits, not per-IP or distributed protection. All use the existing envelope/no-store/safe logging/2 MiB response boundaries. See [full Playground contract](playground.md).
