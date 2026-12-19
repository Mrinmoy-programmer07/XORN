# XORN SDK reference

`@xorn/sdk` 0.1.0 is an MIT, ESM-only TypeScript HTTP client. It is unpublished and private pending explicit publication authorization. The [package README](../packages/sdk/README.md) contains the full method, type, error and schema reference. The [integration guide](integration-guide.md) explains trust boundaries; [examples](../examples/README.md) are executable modules using the compiled package.

## Architecture and versions

The package has one runtime dependency, Zod. It has no React, Next.js, Stellar SDK, wallet, environment-secret or backend implementation dependency. `dist/index.js` and declarations form its sole exported entry point. It sends bounded requests to a trusted XORN origin; it does not contact Stellar RPC directly or implement a second rules engine.

Canonical domain schemas remain in `src/core`. `scripts/sync-sdk-contracts.mjs` creates schema-only local snapshots under `packages/sdk/src/models`; `npm run sdk:check` rejects drift. Generated files are portable validation contracts, not simulation/rule implementations. Address shape checks are intentionally lightweight; server checksum and verified Testnet identity checks are authoritative. Public report projection removes signing eligibility, wallet context and the internal report ID; an opaque engine fingerprint is retained for correlation, without execution authority.

Package version: 0.1.0. URL API version: `/api/v1`. Envelope: `apiVersion:"1"`, `schemaVersion:"1.0"`. Existing engine/rule versions remain 1.0.0/1.0 and intent schema remains 1.1. Unknown API versions fail explicitly; incompatible schemas fail runtime validation. Breaking public changes require a new major API/package contract. Additive capabilities must still satisfy supported runtime schemas; compatibility is tested rather than assumed.

## Methods

| Method                                   | HTTP endpoint              | Data                                                                       |
| ---------------------------------------- | -------------------------- | -------------------------------------------------------------------------- |
| `health()`                               | GET `/api/v1/health`       | API availability and actual RPC readiness                                  |
| `getCapabilities()`                      | GET `/api/v1/capabilities` | Real supported operations, assets, rules, limits and versions              |
| `decode({xdr,network?})`                 | POST `/api/v1/decode`      | Structural transaction, Testnet hash, operations, signature presence       |
| `simulate({xdr,network?})`               | POST `/api/v1/simulate`    | Normalized simulation, diagnostics, authorization evidence and preparation |
| `analyze({xdr,intent,policy?,network?})` | POST `/api/v1/analyze`     | Advisory security report with simulation and intelligence                  |

All methods accept optional `{signal}`. Testnet is the only valid network and the default when omitted. Decode does not verify signatures or assess safety. Simulate/analyze reject signed envelopes. Full supported analysis is one unsigned direct native XLM SAC transfer; classic payments are structural-only. Failed/restore/unsupported/missing evidence retains its actual status and limitations.

Every result carries an analysis-only boundary with `executionEnabled:false` and `artifact:null`. `NO_FLAGS`, `WARNING`, `HIGH_RISK`, `SIMULATION_FAILED` and `INCONCLUSIVE` are domain results, not transport exceptions. No result grants signing/submission permission.

Inspect the detailed simulation status as well as the engine verdict. The existing engine's SIMULATION_FAILED category includes unsupported simulations; simulation.status UNSUPPORTED means execution was not simulated, not that a submitted transaction failed. Missing simulation hashes/ledger evidence remain null, with no prepared payload or execution approval. Their absence must not turn a valid unsupported advisory result into an HTTP input error. Contradictory ready/ledger or structural operation/signature counts fail SDK response validation.

## Validation and errors

`XornError` preserves code, sanitized message, HTTP status, request ID, retryability and server code. Configuration, network, invalid XDR/input, timeout, abort, rate-limit, RPC-unavailable, transport, unsupported API and invalid-response failures are structured. Request IDs must agree with response headers when supplied. SDK response validation checks schema, report/evidence context and declared intent/policy preservation. It does not independently authenticate a remote server or cryptographically attest its RPC evidence.

Defaults: 45-second total SDK timeout, configurable 100–180000ms, 110000 request bytes, 65536 decoded XDR bytes, 2097152 response bytes. JSON nesting/node counts are bounded. There are no retries. The server additionally enforces current configured limits and its existing RPC timeout/freshness rules. Public developer quota is process-local, two concurrent requests and twenty starts/minute across callers; it is neither distributed nor per-IP abuse protection.

## Packaging and runtime

Run `npm ci`, `npm run sdk:build`, `npm run sdk:test`, `npm run sdk:pack` from the repository. Install the resulting `.impeccable/review/xorn-sdk-0.1.0.tgz` in a separate application. The allowlisted archive contains compiled JS, declarations, README, LICENSE and package metadata. Tests, fixtures, application files and secrets are excluded. Modern Node22+ and browser Fetch/streams/AbortController/TextEncoder/TextDecoder/BigInt runtimes are the design target; actual verified versions and limits appear in [IMPLEMENTATION.md](../IMPLEMENTATION.md). CommonJS, UMD, polyfills and npm publication are deferred.
