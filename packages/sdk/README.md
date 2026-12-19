# @xorn/sdk 0.1.0

Read-only, wallet-independent TypeScript/ESM client for the XORN analysis API. **Unpublished**; no npm registry installation is advertised. MIT licensed. Stellar Testnet exclusively. No React, Next.js, Varial or Stellar SDK dependency; Zod is the sole runtime dependency.

## Build, test, pack and install locally

From the XORN repository using Node24/npm11:

```sh
npm ci
npm run sdk:sync    # only when canonical domain schemas change
npm run sdk:build   # checks schema snapshots, then independently compiles the package
npm run sdk:test
npm run sdk:pack
```

The archive is `.impeccable/review/xorn-sdk-0.1.0.tgz`. In a separate application:

```sh
npm install /absolute/path/to/Stellar/.impeccable/review/xorn-sdk-0.1.0.tgz
```

The package itself builds with `npm run build --workspace @xorn/sdk`, or `npm install && npm run build` in an isolated copy of packages/sdk. A root npm workspace links just this package; it does not replace the application architecture. npm publication remains disabled with private:true and requires separate authorization.

## Initialize

```ts
import { XornClient, XornError } from "@xorn/sdk";
const client = new XornClient({
  baseUrl: "http://localhost:3000", // trusted XORN deployment origin
  network: "TESTNET",
  timeoutMs: 45000,
  // fetch: customFetch, // optional test adapter
});
const health = await client.health();
const capabilities = await client.getCapabilities();
```

Use HTTPS for a deployed XORN origin and HTTP only for localhost/127.0.0.1/[::1]. Do not configure a Stellar RPC/Horizon provider. No URL credentials, query, fragment, path, API key, private key or wallet configuration is accepted. The fixed /api/v1 paths and runtime envelope checks reject ordinary RPC responses; developers remain responsible for trusting the selected API deployment/TLS origin. The SDK does not attest ownership of a backend or its evidence.

Modern Node22+ and browsers providing Fetch, streams, AbortController, TextEncoder/TextDecoder and BigInt are supported by design. Verified runtime in this repository: Node24.21.0/ESM and the Next browser bundle; other runtime versions require their own interoperability checks. CommonJS/UMD and automatic polyfills are not provided.

## Methods

Each method accepts optional `{ signal: AbortSignal }`. POST request network may be omitted and defaults to TESTNET; any other network is rejected.

| Method                                          | Route                    | Result data                                                                                |
| ----------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------ |
| health(options?)                                | GET /api/v1/health       | API availability, actual current RPC readiness/ledger, boundary, limitations               |
| getCapabilities(options?)                       | GET /api/v1/capabilities | Supported envelope/operations/assets/categories,16 real rule definitions, versions, limits |
| decode({xdr,network?},options?)                 | POST /api/v1/decode      | Structural transaction, hash, operations, signature presence (not verified), limitations   |
| simulate({xdr,network?},options?)               | POST /api/v1/simulate    | Normalized real simulation and evidence, unsigned preparation if available                 |
| analyze({xdr,intent,policy?,network?},options?) | POST /api/v1/analyze     | Advisory report plus original simulation/intelligence and explicit analysis-only boundary  |

Decoding supports envelopeTypeTx and reports unsupported operations. Full simulation/intelligence/security scope is one unsigned direct native XLM SAC transfer. Classic payments are structural-only; arbitrary contracts, fee bumps, address/delegate authorization and multisig execution are not full supported analysis. Unsupported or missing evidence cannot mean safe. Successful simulation does not guarantee execution.

## Independent intent and policy

```ts
const result = await client.analyze({
  xdr: unsignedXdr,
  intent: independentlyDeclaredIntent,
  policy: { maximumTransfer: "100000000", maximumFee: "100000" },
});
console.log(
  result.report.verdict,
  result.report.findings,
  result.report.coverage,
);
```

Capture `independentlyDeclaredIntent` from your trusted user-action flow before construction; never derive trusted expectations solely from decoded XDR. Complete schema1.1 fields: id (UUID), createdAt/expiresAt (within five minutes), intendedAction TOKEN_TRANSFER, action CONTRACT_INVOCATION, network TESTNET, standard G sourceAccount, expectedAsset NATIVE or CONTRACT, expectedRecipients, expectedAmount, maximumOutflow, maximumFee, permittedContracts, permittedAuthorizationActions, tokenDecimals7; optional minimumReceipt. See `examples/payment-review/index.mjs` for runnable declaration construction. Native SAC identity is independently verified by the backend; expected CONTRACT identity must be permitted.

All amounts and fees are **canonical exact base-unit decimal strings**, never floating point values. Ten native XLM is "100000000" base units at seven decimals. Source/contract validation is lightweight address shape in this SDK; the backend's checksum, protocol identity and transaction checks remain authoritative.

The actual existing policy schema supports maximumTransfer, maximumFee, allowedRecipients, allowedAssets, allowedContracts, allowedAuthorizationActions, maximumAgeMs (1000-60000), maximumLedgerDrift (0-12) and requiredCoverage. Required areas DECODING, ASSET_IDENTITY, ASSET_MOVEMENTS, LEDGER_STATE, AUTHORIZATIONS, FEES, FRESHNESS and PREPARED_BINDING cannot be removed; DIAGNOSTICS may be added. No policy can turn incomplete evidence into a positive decision.

## Reports are advisory

NO_FLAGS means no detected flags within supported scope, never safe or approved. WARNING and HIGH_RISK are findings requiring review. INCONCLUSIVE and SIMULATION_FAILED never count as successful verification. High-risk/inconclusive results are valid fulfilled responses, not transport exceptions.

The public report retains actual verdict, findings, rule evaluations, exact movements, requested authorizations, diagnostics, coverage, evidence, original/prepared hashes, ledger, dates and limitations. Internal eligibility, wallet context and internal report id are omitted. `engineReportFingerprint` is an opaque **unkeyed consistency reference**, not authentication. Every response has boundary `{mode:"ANALYSIS_ONLY",executionEnabled:false,artifact:null}`. Prepared XDR is unsigned evidence, never an approval.

No public SDK method signs, submits, creates authenticated artifacts or proves wallet ownership. Integrators must independently compare the exact body/hash presented for signing with the analyzed transaction, obtain explicit user authorization and reanalyze material changes/stale evidence. Reports are dated observations, not durable/current permission. Recording-mode requested authorization is not a grant or signature. XORN cannot intercept other applications.

## Errors and lifecycle

```ts
try {
  await client.analyze(request, { signal: controller.signal });
} catch (error) {
  if (error instanceof XornError) {
    console.error(error.code, error.status, error.requestId, error.retryable);
    // No full XDR/payload logging required.
  }
}
```

XornError provides code, message, status, requestId, retryable and original serverCode when present. Categories include INVALID_CONFIGURATION, INVALID_REQUEST, UNSUPPORTED_NETWORK, UNSUPPORTED_API_VERSION, INVALID_XDR, REQUEST_TIMEOUT, REQUEST_ABORTED, API_UNAVAILABLE, RPC_UNAVAILABLE, RATE_LIMITED, INVALID_RESPONSE and INTERNAL_ERROR. Client validation errors have no HTTP status. Invalid JSON, mismatched context/intent/policy, inconsistent rules or malformed envelopes fail response parsing. Constructor errors throw synchronously; method errors reject promises.

Timeout defaults45seconds, configurable100-180000ms. A bounded streamed response reader enforces2MiB and structural depth/node limits. Requests cap at110000bytes, decoded XDR at64KiB (backend may configure a lower bound). No automatic retries, response-body logging or credential forwarding. Cancellation ends client waiting and aborts Fetch; it cannot guarantee that a server already performing bounded read-only work has stopped.

## Browser origins and abuse controls

Same-origin needs no additional browser setup. Operators set XORN_DEVELOPER_ORIGINS to exact comma-separated HTTPS origins (HTTP loopback permitted for development). Only versioned analysis routes implement CORS; no credentials, wildcard or privileged execution origins. This is browser access control, not API authentication. No browser secret key is required.

The backend has a dedicated process-local/global pool:2 concurrent,20 starts/minute, with429 and Retry-After. It is not durable, distributed, per-IP or enterprise abuse protection. Public API responses use apiVersion1/schemaVersion1.0, requestId and data/error; unsupported versions fail closed. Additive/mutating contract changes require compatibility tests and an appropriate API/package version before release.

## Shared model strategy and verification

Inspect `simulation.status` alongside the report verdict. The existing engine can return SIMULATION_FAILED for an UNSUPPORTED simulation: this means supported simulation could not be performed, not on-chain transaction failure. Missing original simulation hash/ledger evidence remains null and no prepared payload is available. Such advisory outcomes resolve normally; observed simulation evidence must still satisfy the canonical identity checks.

Canonical application models remain under src/core. `scripts/sync-sdk-contracts.mjs` generates portable schema snapshots, removing framework/blockchain runtime imports and replacing address checks with documented lightweight shapes. No security rule, RPC adapter or issuer is copied. A drift check runs before application dev/typecheck/build and SDK build. Public projection and response-consistency validation reuse these schemas; the client never generates security verdicts.

Package tests use clearly labelled synthetic HTTP fixtures, not blockchain evidence. The application bridge test checks existing engine outcomes against the public contract. Optional tests/live/phase10.test.ts runs the **compiled SDK** through actual HTTP/Testnet without signing/submission; see IMPLEMENTATION.md for the commands actually executed and results. `npm pack` allowlists compiled dist, this README and MIT license; tests, environment, root app, source credentials and examples are excluded.
