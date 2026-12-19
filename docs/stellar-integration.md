# Stellar integration - Phase 2 foundation

Phase3 reuses these read-only services through the bounded public account endpoint and Varial session layer. See [wallet integration](wallet-integration.md) and the latest IMPLEMENTATION.md report; Phase2 verification entries below remain historical.

## Implemented scope and sources

`@stellar/stellar-sdk@17.5.0` is pinned in the npm lockfile, compatible with Node 24 (SDK requires Node >=22.12). The package supplies its TypeScript declarations. SDK v17's current `fromXdr`/`toXdr` helpers and discriminated XDR properties are used rather than deprecated aliases. `server-only@0.0.1` prevents network/configuration modules from entering a Next client bundle. Phase 2 installed no wallet package; Phase 3 subsequently added the official Varial SDK.

Verified references: [SDK source and releases](https://github.com/stellar/js-stellar-sdk), [official networks](https://developers.stellar.org/docs/networks), [RPC getNetwork](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getNetwork), [RPC getHealth](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getHealth), [RPC getLatestLedger](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getLatestLedger), [Horizon account object](https://developers.stellar.org/docs/data/apis/horizon/api-reference/resources/accounts/object), and installed SDK declarations/implementation. Official docs and SDK declarations differ on whether protocolVersion is numeric or a decimal string; runtime validation accepts both. The actual Testnet result was numeric protocol 30.

## Configuration and boundaries

| Environment                | Default / permitted value                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| XORN_NETWORK               | TESTNET only                                                                                      |
| STELLAR_RPC_URL            | https://soroban-testnet.stellar.org only                                                          |
| STELLAR_HORIZON_URL        | https://horizon-testnet.stellar.org only                                                          |
| STELLAR_REQUEST_TIMEOUT_MS | 8000; integer 100-30000                                                                           |
| STELLAR_MAX_XDR_BYTES      | 65536; integer 1024-65536                                                                         |
| STELLAR_TEST_ACCOUNT       | Optional user-supplied public G-address for the separate live test; not an application credential |

Network passphrase comes from `Networks.TESTNET`, not a duplicated literal. Endpoints are server-owned, HTTPS-only and allowlisted; untrusted requests cannot select hosts or pass credentials. Alternate providers require a deliberate future configuration change. No private credentials are introduced. Errors redact environment values and SDK internals. Network clients refuse redirects and cap each SDK HTTP response at 2 MiB. The SDK aborts timed-out HTTP requests; an independent bounded wait also protects injected services (an arbitrary injected promise itself cannot be cancelled).

`src/config/stellar.ts` is server-only. `src/core/stellar/client.ts` and `account.ts` own network I/O. The pure barrel exports only address, decoder, ScVal and error utilities; it never reexports network clients. The domain contracts remain free of React/Next/HTTP dependencies. Decoding currently targets the Node runtime and uses Buffer for binary serialization.

## Read-only services

RPC uses official `Server.getNetwork`, `getHealth`, `getLatestLedger` and `getAccount`. SDK getAccount uses ledger-entry retrieval and supplies account identity/sequence for future construction, not all balances. Every account or latest-ledger operation verifies the RPC passphrase first. Public wrappers expose no simulation or submission method. Health distinguishes HEALTHY, UNHEALTHY and UNAVAILABLE; error codes further distinguish network mismatch, timeout and malformed response. Network verification is separately reported even if a later request fails. A healthy result is node connectivity, never a transaction-safety finding.

The account service uses `Horizon.Server.root()` to verify Testnet, then `loadAccount(publicAddress)` for native XLM and classic credit-asset totals, issuer/code, buying/selling liabilities and available trustline permissions/limits. Sequence and financial quantities are exact decimal strings. `lastModifiedLedger` is account modification provenance, not a current snapshot ledger. Unsupported balance families, including liquidity-pool shares, are identified separately. A verified HTTP 404 returns `exists: false`, `ACCOUNT_NOT_FOUND` and `balances: null`; transport failure never becomes an unfunded or zero-balance result.

Totals are **not spendable balances**. Reserve/subentry/sponsorship context is retained, but spendableBalance remains null because reserves, liabilities, sponsorship, fees and other constraints have not been evaluated. Horizon does not enumerate arbitrary Soroban contract-token balances. This service has no public account endpoint in Phase 2; future wallet code can consume it server-side. No account is created, funded or given credentials.

## Address and exact amount utilities

SDK StrKey checksum validation classifies standard accounts, contracts and muxed accounts. Other checksum-valid public identifier families are unsupported; malformed/checksum-invalid input is invalid. Account readers accept standard G-addresses only. Classification does not mean an account exists, a contract exists or an address is approved for execution. No execution support exists in this phase.

Amount conversions require an explicit known decimal precision (supported 0-38); classic amounts use seven decimals and signed-int64's non-negative maximum. Generic contract amounts default to non-negative signed-int128 range. BigInt implements conversion, comparison, addition and subtraction. Precision overflow, negative transfers, exponents, signs, separators, whitespace, unknown precision and out-of-range integers fail explicitly, without rounding. Formatting trims insignificant trailing zeros. Large values remain decimal strings through JSON. ScVal integer decoding also supports exact signed/unsigned 32/64/128/256-bit values, including negative diagnostic/argument values, independently of transfer-input restrictions.

## Envelope and operation decoding

`decodeTransaction(xdr, "TESTNET", maxBytes?)` accepts canonical padded Base64 (ASCII spaces/newlines/tabs permitted). It bounds encoded input before allocation, enforces decoded bytes, uses official XDR parsing and rejects trailing bytes. The SDK binary reader also enforces a nesting bound; XORN further bounds the resulting evidence structure to depth 64 and 20000 nodes, and interpreted ScVals to depth 32, 2048 nodes and 64 KiB per value. Over-limit values are rejected, not silently truncated.

Supported envelope: v1 `envelopeTypeTx`. V0 and fee-bump envelopes are explicitly UNSUPPORTED_TRANSACTION; unknown/malformed XDR is INVALID_XDR. Supported structural operations: payment, createAccount, changeTrust, setOptions, accountMerge, contract-function invokeHostFunction, extendFootprintTtl and restoreFootprint. Other SDK-recognized operations remain UNSUPPORTED with their type, source and complete raw XDR. Non-invocation host functions retain their payload/authorization entries, are marked uninterpreted and count toward unsupported coverage. No raw operation is silently dropped.

The result includes source, sequence, total fee bid in stroops/XLM, operation count, memo, time/ledger bounds, complete preconditions, existing authorization entries, Soroban data, envelope signature count, supplied-context hash and complete canonical envelope XDR. Raw envelope/operation XDR preserve security-relevant fields even where no semantic interpretation is offered. This is structural inspection, not full protocol validity, signature validation, simulation, predicted movements, granted-authorization analysis or an execution preflight.

Unsigned XDR does not independently prove its network; the caller's explicit Testnet context determines hashing/signing semantics. Signed envelopes are inspection-only. Signature presence never establishes validity or threshold sufficiency. Contract function names/arguments are untrusted declarations and do not prove transfer effects. Authorization entries are retained, not treated as granted permissions.

ScVal results preserve type and exact integers; bytes use labelled Base64. Vectors/maps recursively preserve their structure and typed keys. Void is null. Unsupported values retain raw XDR with `supported: false`; contract-specific semantics are never guessed. Operation coverage counts describe operation structure only and do not certify interpretation of every argument or future analysis area.

Text interpretation uses fatal UTF-8 decoding, preserving valid leading BOMs. Invalid strings/symbols retain raw XDR as uninterpreted; invalid function names make the operation unsupported. Vectors/maps propagate unsupported children. `coverage.unsupportedValues` counts uninterpreted function-argument leaves; the Inspector displays partial-value coverage separately from operation coverage. Generated XDR graphs are checked before recursive JSON/binary serialization, after bounded SDK binary parsing.

Horizon classic asset-code/type pairs must match SDK classification; duplicate supported identities are rejected as invalid evidence. Oversized body handling does not await stream cancellation; broken client streams return structured invalid-request errors.

## API and Inspector

| Endpoint                 | Behavior                                                                                                                                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET /api/health          | Uncached application liveness; no remote calls. Links to the separate Stellar health endpoint.                                                                                                                                 |
| GET /api/stellar/health  | Uncached network, RPC status, networkVerified, latestLedger, timestamp and sanitized error. 200 on complete healthy verification; 503 on upstream/identity failure.                                                            |
| POST /api/stellar/decode | Strict JSON `{ "xdr": "BASE64_ENVELOPE", "network": "TESTNET" }`; rejects extra fields, including endpoint overrides. Returns transaction, supportedOperations, unsupportedOperations, warnings and coverage. No remote calls. |

Decode requires application/json and enforces actual streamed bytes as well as declared Content-Length: `ceil(maxXdrBytes / 3) * 4 + 8192` JSON bytes, with an 8-second body deadline. It also enforces Base64 whitespace allowance and decoded-XDR limits. Responses are no-store. Invalid input is HTTP 400; oversized requests 413; unavailable chain services 503. No simulated findings, NO_FLAGS or SAFE verdict is returned. There is no sign, simulate or submit endpoint.

`/inspector` provides labelled multiline input, explicit Testnet context, decode/clear/loading/error states, summary/operations/contract details, warnings and copyable complete JSON. Changes/clear abort and invalidate pending UI results. Clipboard failure offers manual copying. Input is processed in memory for the request and is not intentionally retained/logged by XORN; hosting/proxy logging and retention must be reviewed before public deployment. Existing sidebar, legacy /scanner redirect, wallet placeholder and animated overview are preserved.

## Stable errors

BlockchainError serializes code, safe message, retryable and optional safe context, without a stack or SDK/request data. Codes: INVALID_XDR, XDR_SIZE_LIMIT_EXCEEDED, INVALID_ADDRESS, UNSUPPORTED_ADDRESS_TYPE, UNSUPPORTED_TRANSACTION, UNSUPPORTED_OPERATION, INVALID_AMOUNT, INVALID_TOKEN_DECIMALS, ACCOUNT_NOT_FOUND, NETWORK_MISMATCH, RPC_UNAVAILABLE, RPC_UNHEALTHY, RPC_TIMEOUT, INVALID_RPC_RESPONSE, VALUE_LIMIT_EXCEEDED and INVALID_REQUEST. Unsupported operations normally return retained evidence rather than throwing UNSUPPORTED_OPERATION. Network failures/timeouts/unhealthy nodes are retryable; invalid inputs and network mismatch are not automatically retried.

## Verification

`npm run test` is the default offline suite with SDK-generated synthetic identities/envelopes and injected RPC/Horizon readers. Fixtures are structural test inputs, never claims of live transactions; signed-fixture keys are ephemeral test-only values. No real wallet secrets are stored. Component transport fixtures are explicitly test-only.

Run `npm run test:stellar:live` separately for actual read-only Testnet health, passphrase and latest ledger. Optionally set STELLAR_TEST_ACCOUNT to your own public funded Testnet G-address to exercise RPC/Horizon account retrieval. The test does not create accounts, access keys, fund, sign or submit. Missing account configuration is reported as a skipped account test, not a pass. Network failures fail the live test.

Observed on 2026-12-15: actual RPC HEALTHY, Testnet passphrase verified, ledger 6267100, protocolVersion 30, closeTime 1797359153; 1 live test passed and 1 account test skipped because STELLAR_TEST_ACCOUNT was absent. No real funded-account retrieval or live balance normalization is claimed. Full final lint/typecheck/test/build, HTTP and UI results are recorded in IMPLEMENTATION.md.

Phase 4 adds a separate server-only Soroban simulation reader, verified native asset registry, unsigned builder and assembly. Existing read-only wrappers and classic inspection remain intact. See [transaction builder](transaction-builder.md) and [simulation engine](simulation-engine.md) for current support and actual RPC shape/fee/restoration semantics.

Phase 5 retains the read-only foundation and Phase 4 simulation service. See [transaction intelligence](transaction-intelligence.md) for verified native event semantics, bounded authorization analysis, native balance corroboration and actual live evidence.

## Phase 9 simulation-only Playground

Phase 9 reuses the existing installed SDK 17.5.0 unsigned builder, recording-mode simulation adapter and verified Horizon/RPC readers. No new SDK methods or contract IDs are invented. The native SAC ID is derived with Networks.TESTNET and verified on-chain each build. Public demo accounts are operator-configured and independent of Varial. See [Playground](playground.md) and [setup](testnet-setup.md).
