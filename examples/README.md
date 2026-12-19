# Read-only SDK examples

First run `npm ci` and `npm run sdk:build` from the repository root, then start XORN with `npm run dev`. These ESM modules import compiled `@xorn/sdk` through the npm workspace; they do not import `src/core` or call signing/submission endpoints. For another project, install the local archive described in [SDK reference](../docs/sdk-reference.md).

| Example                      | Use                                                                                                                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `payment-review/index.mjs`   | Import `declareTransfer` to freeze trusted native SAC payment intent before XDR, then `reviewPayment({baseUrl,xdr,independentIntent,policy})`. Classic payments are structural-only. |
| `soroban-analysis/index.mjs` | Import `inspectSoroban` to expose advisory findings, requested scopes and coverage. Arbitrary contracts are not full supported analysis.                                             |
| `review-decision/index.mjs`  | Import `advisoryMessage` to exhaustively map all five advisory verdicts to presentation.                                                                                             |
| `node-cli/index.mjs`         | Run unsigned XDR and a separate independent intent JSON file through a real XORN API.                                                                                                |

```sh
node examples/node-cli/index.mjs http://localhost:3000 /path/unsigned.xdr /path/intent.json
node examples/node-cli/index.mjs http://localhost:3000 /path/unsigned.xdr /path/intent.json --json
```

CLI exit codes: 0 for advisory NO_FLAGS, 2 for another valid domain verdict, 1 for input/transport failures. NO_FLAGS is not a safety or execution guarantee. Input files must contain a fresh supported unsigned Testnet transaction and independently declared schema1.1 intent. Do not use a recorded report or silently refresh expired intent. All financial values stay base-unit strings. No example constructs trusted intent by decoding the supplied XDR, requests credentials, connects a wallet or executes a payment. See [integration guide](../docs/integration-guide.md).
