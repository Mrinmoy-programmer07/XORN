# Controlled Playground Testnet setup

Use Node 24 and npm 11. Install with `npm ci`, copy `.env.example` to an untracked `.env.local`, and configure public accounts you control. Never enter wallet secrets, seed phrases or deployment credentials.

```dotenv
XORN_NETWORK=TESTNET
STELLAR_RPC_URL=https://soroban-testnet.stellar.org
STELLAR_HORIZON_URL=https://horizon-testnet.stellar.org
XORN_DEMO_SOURCE_ADDRESS=<funded-public-G-account>
XORN_DEMO_RECIPIENT_ADDRESS=<public-G-account-A>
XORN_DEMO_ALTERNATE_RECIPIENT_ADDRESS=<distinct-public-G-account-B>
XORN_DEMO_TOKEN_CONTRACT=CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
```

The contract is independently derived using the installed SDK's `Asset.native().contractId(Networks.TESTNET)` and checked against the configured value. Every build verifies the actual SAC executable and seven-decimal metadata on verified Testnet RPC. Mainnet, Futurenet, custom or unknown networks and non-native contracts are rejected. Missing token configuration does not silently substitute a default. Missing alternate address disables the recipient mismatch scenario; invalid/duplicate addresses disable configuration.

Manually fund the three accounts using official Testnet tools outside XORN; the source needs more than 100 XLM plus reserves for the excessive-transfer simulation. XORN never invokes Friendbot or deploys a contract. Account ownership is the operator's assertion, not cryptographically proven by the Playground. Recheck public account existence after every Testnet reset.

`XORN_DEMO_AUTH_CONTRACT` is reserved for a future optional educational contract and is unused in Phase 9. Do not configure arbitrary contracts expecting the current Playground to invoke them. No Rust contract is included or deployed; therefore no Rust contract tests apply.

Run `npm run dev`, visit `/api/playground/health` and verify configured accounts, Testnet identity and native SAC readiness, then open `/playground`. The server-only Phase 7 review secret is unnecessary for Playground and must never be exposed or shared. Existing secure Transactions may keep their separate Git-ignored secret configuration.

Offline tests use only synthetic injected adapters. Opt into actual unsigned Testnet tests in PowerShell by setting the four public demo variables in the current process, then:

```powershell
$env:XORN_PLAYGROUND_LIVE='1'
npx vitest run --config vitest.live.config.ts tests/live/phase9.test.ts
```

The test runner does not automatically load `.env.local`. Set only the public demo values in its process; never print or export the review secret. These six tests call real read/simulation APIs and never request a signature or broadcast a transaction. They assert actual outcomes and fail honestly when freshness, RPC or account evidence differs from the expected teaching target. Do not rerun a financial transaction to repair a failed simulation demonstration.
