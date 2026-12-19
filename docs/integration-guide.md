# Integrate XORN analysis

XORN is a standalone application and reusable analysis infrastructure. Its public SDK is advisory and wallet-independent. It cannot authorize, sign or submit a transaction. Use a trusted XORN deployment origin; TLS and the deployment operator remain part of your trust boundary. Never put server secrets, wallet credentials or private keys in SDK configuration.

## Install and connect

Build the local archive with `npm ci`, `npm run sdk:build`, `npm run sdk:test`, `npm run sdk:pack`. In a separate ESM application, install its absolute path with `npm install /path/to/xorn-sdk-0.1.0.tgz`. It is not published to npm. The project and SDK use the user-selected MIT license.

```ts
import { XornClient, XornError } from "@xorn/sdk";
const xorn = new XornClient({
  baseUrl: "http://localhost:3000",
  network: "TESTNET",
  timeoutMs: 45000,
});
const health = await xorn.health();
const capabilities = await xorn.getCapabilities();
```

Use HTTPS outside loopback development. Only an origin is accepted: no URL credentials, path, query or fragment. RPC/Horizon overrides, unknown options and non-Testnet networks are rejected. Node24.21.0 ESM is verified; modern browser bundling uses the same public package in `/developers`.

## Declare intent before obtaining a transaction

Read trusted user-action fields first: source, intended recipient, exact amount, maximum outflow, fee cap, permitted contracts and authorization actions. Record immutable intent independently of transaction decoding. Do not infer what the user wanted from XDR or overwrite expectations to make a report pass. The payment example's `declareTransfer` accepts trusted fields and returns a validated intent. Intent expires within five minutes; refresh from an explicit current user declaration instead of silently extending it.

All amounts are decimal integer strings in base units. Native XLM uses seven decimals (`"10000000"` is one XLM); this is not a generic token-decimal assumption. Never use floating-point conversion. Full supported analysis currently covers the verified Testnet native XLM SAC, not arbitrary tokens/contracts.

```ts
const result = await xorn.analyze({
  xdr: unsignedXdr,
  intent: independentlyDeclaredIntent,
  policy: { maximumTransfer: "100000000", maximumFee: "100000" },
});
// Render result.report.verdict, findings, rules, coverage and limitations.
// Do not convert NO_FLAGS into execution authorization.
```

Policies reuse actual engine controls: `maximumTransfer`, `maximumFee`, `allowedRecipients`, `allowedAssets`, `allowedContracts`, `allowedAuthorizationActions`, `requiredCoverage`, `maximumAgeMs` and `maximumLedgerDrift`. They may restrict supported behavior; mandatory coverage cannot be disabled. Unsupported keys and invalid exact amounts fail validation. No policy overrides Testnet or turns missing evidence into safety.

## Handle results and failures

Present findings and evidence for all five verdicts. HIGH_RISK and INCONCLUSIVE resolve normally; transport/input errors throw `XornError`. Surface retryability without automatically retrying; request cancellation is available through `{signal}`. Do not log raw XDR, full intent or sensitive transaction diagnostics by default. See [SDK reference](sdk-reference.md) and the exhaustive verdict example.

Simulation is ledger-scoped prediction. Preserve original and prepared hashes separately. Reanalyze transaction, account, network, intent, policy or stale evidence changes. Independently bind any later payload shown to a wallet to the exact reviewed transaction; public SDK responses and fingerprints are not execution artifacts. The application's Phase8 execution gate remains a separate authenticated workflow with explicit signing and separate submission approval. No example calls it.

## Browser origins and limits

Same-origin requests require no extra configuration. Cross-origin analysis requires the operator's `XORN_DEVELOPER_ORIGINS` comma-separated exact HTTPS origins (HTTP loopback permitted for development). Wildcards, credentials and path-bearing origins are invalid. Only `/api/v1` analysis endpoints opt into this policy; execution endpoints gain no CORS access. SDK requests omit credentials. CORS does not authenticate Node clients or prevent network abuse.

The public process-local quota is shared across callers, two concurrent requests and twenty starts/minute. A multi-instance deployment needs separately designed infrastructure controls. `Retry-After:60` is returned on quota rejection; the SDK never retries. Bound input/response sizes and timeouts are listed in capabilities and the reference.

## Try the integration

Open `/developers`, choose a read-only method and explicitly execute. For analysis, enter unsigned XDR and independently declared intent, or generate the clearly identified controlled Testnet sample. The sample uses operator accounts and the existing Playground; it does not access your wallet. Responses display actual status, elapsed time and JSON only after requests. Copy SDK/fetch/cURL examples are generated from validated input. [Runnable examples](../examples/README.md) and the [live verification record](../IMPLEMENTATION.md) distinguish offline fixtures from actual Testnet results.
