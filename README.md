# XORN — Transaction Security for Stellar

**Know what you sign, before you sign.**

XORN decodes a Stellar transaction, simulates it on Testnet and compares what it would really do with what you independently said you meant, before anything is signed.

**[Open the live app → xorn.vercel.app](https://xorn.vercel.app)** · **[Watch the demo video on YouTube](https://www.youtube.com/watch?v=nJDMGG4dFvU)**

[![XORN demo with narration on YouTube](https://i.ytimg.com/vi/nJDMGG4dFvU/hqdefault.jpg)](https://www.youtube.com/watch?v=nJDMGG4dFvU)

Stellar Testnet only · Soroban · Varial Wallet · TypeScript SDK · MIT

![XORN overview: the headline beside a compact comparison of independent intent against an illustrative simulation](docs/screenshots/overview.png)

## Contents

- [At a glance](#at-a-glance)
- [The problem](#the-problem)
- [How XORN solves it](#how-xorn-solves-it)
- [Features](#features)
- [Screenshots](#screenshots)
- [Smart contract](#smart-contract)
- [System architecture](#system-architecture)
- [Security rules](#security-rules)
- [Developer API and SDK](#developer-api-and-sdk)
- [Technology stack](#technology-stack)
- [Run it locally](#run-it-locally)
- [Testing](#testing)
- [Security model and limitations](#security-model-and-limitations)
- [Project status](#project-status)
- [Hackathon](#hackathon)
- [Author](#author)
- [License](#license)

## At a glance

|                            |                                                                                                                                                                         |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Live application           | [https://xorn.vercel.app](https://xorn.vercel.app)                                                                                                                      |
| Network                    | Stellar **Testnet** only (Mainnet and other networks are rejected)                                                                                                      |
| Registry contract          | [`CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE`](https://stellar.expert/explorer/testnet/contract/CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE) |
| Confirmed wallet transfer  | [`c19f2a24…541a5a`](https://stellar.expert/explorer/testnet/tx/c19f2a24763987b8ae5b9750a2f17e286c9a61cf93b22d805d067ca3ff541a5a) (ledger 6347670)                       |
| Registry demo registration | [`3345c48f…7dbbd4`](https://stellar.expert/explorer/testnet/tx/3345c48f73f80e8eac764fb2af4da6d092f5151d94d2c99f2adf7649377dbbd4) (ledger 6352546)                       |
| Wallet                     | [Varial](https://varialwallet.com/) (public account access, explicit signing)                                                                                           |
| Source                     | [github.com/Mrinmoy-programmer07/XORN](https://github.com/Mrinmoy-programmer07/XORN)                                                                                    |

You can explore the Inspector, Playground, Developer Hub and registry lookup without a wallet or an account.

## The problem

A wallet prompt shows a summary, but a signature authorizes the whole transaction. Raw XDR, nested Soroban authorization requests, token amounts and resource fees are hard to read, and a successful simulation alone does not tell you whether the transaction does what you intended. A changed recipient or an extra zero on the amount can look identical in a signing prompt.

## How XORN solves it

1. **Declare intent independently.** You state the recipient, asset, exact amount and limits yourself. XORN never fills these in from the transaction.
2. **Inspect the real payload.** XORN decodes the unsigned XDR and checks network, asset and account identity.
3. **Simulate on Testnet.** A verified Stellar RPC runs the transaction. Failed, missing or unsupported results are reported as they are, never guessed.
4. **Compare evidence with intent.** Sixteen deterministic rules check asset movement, recipients, authorization, fees, integrity and freshness.
5. **Sign only what was reviewed.** If the review is eligible, you approve signing in Varial. The server verifies the signed body matches the reviewed one.
6. **Submit separately.** Submission is a second, separate approval. XORN then tracks the transaction until the network confirms it and shows a receipt.

A `NO_FLAGS` result means nothing was detected within the supported scope. It is never a safety guarantee.

## Features

**Secure Transactions** (wallet required)

- Unsigned native XLM transfers through the verified Stellar Asset Contract, with exact base-unit amounts.
- Real Testnet simulation, asset movement, requested authorization trees and resource-fee context.
- Fail-closed eligibility: missing, stale, unsupported or failed evidence blocks signing.
- Two separate approvals: Varial signs, then you approve Testnet submission. Confirmation, receipt and local Activity follow.

**Transaction Inspector** (no wallet)

- Paste any Base64 envelope to see its source, sequence, fee, hash, signatures and operations.
- Optional simulation and security analysis against expectations you enter separately.

**Security Playground** (no wallet)

- Six predefined scenarios run live on Testnet: matching intent, excessive amount, changed recipient, unexpected authorization, failed simulation and tampered review.
- Each run shows the expected outcome next to the actual live verdict. The Playground never signs or submits.

**Developer Hub**

- Versioned, analysis-only HTTP API and a standalone TypeScript SDK.
- A live API console and the SDK source, viewable in the browser.

**Security Registry**

- A Soroban contract where an author can register a report fingerprint.
- Read-only lookup on the website (Settings → Security Registry).

## Screenshots

All screenshots were taken from the live site at [xorn.vercel.app](https://xorn.vercel.app) on December 20, 2026. The Inspector shows a locally built unsigned transaction, and the Playground and registry results are real Testnet responses.

| Transaction Inspector                                                                                                      | Security Playground                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| ![Inspector showing a decoded 1.5 XLM payment: source, sequence, fee, hash and operations](docs/screenshots/inspector.png) | ![Playground live run on Testnet: expected NO FLAGS, actual NO FLAGS at ledger 6352668](docs/screenshots/playground.png) |
| Decodes an unsigned envelope without a wallet.                                                                             | A live scenario: expected and actual verdicts side by side.                                                              |

| Security Registry lookup                                                                                            | Anatomy of a review                                                                              |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| ![Settings registry lookup reporting REGISTERED for the demo author and fingerprint](docs/screenshots/registry.png) | ![Overview section explaining the six layers of a review](docs/screenshots/overview-anatomy.png) |
| The demo registration, verified on Testnet.                                                                         | The six layers every review passes through.                                                      |

| Secure Transactions                                                                                    | Developer Hub                                                             |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| ![Transactions page prompting to connect Varial to Stellar Testnet](docs/screenshots/transactions.png) | ![Developer Hub with the SDK quickstart](docs/screenshots/developers.png) |
| Connect Varial to build and review a transfer.                                                         | SDK quickstart, API reference and live console.                           |

| Collapsed sidebar                                                                                                                | Mobile                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Inspector with the sidebar collapsed to an icon rail and content using the full width](docs/screenshots/sidebar-collapsed.png) | <img src="docs/screenshots/mobile-overview.png" alt="Overview on a 390px phone" width="190"> <img src="docs/screenshots/mobile-menu.png" alt="Mobile navigation menu open on the Inspector" width="190"> |
| The sidebar retracts; the page refits.                                                                                           | Overview and the navigation menu at 390px.                                                                                                                                                               |

## Smart contract

**XORN Security Attestation Registry — Stellar Testnet**

```text
CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE
```

| Field                   | Value                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Explorer                | [stellar.expert](https://stellar.expert/explorer/testnet/contract/CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE)                                              |
| Creation transaction    | [`09007859…0bd`](https://stellar.expert/explorer/testnet/tx/09007859d1fba12570f749220951af8b5e3052b60c7bf4dd009c42a4f3aa80bd) · ledger 6334957 · 2026-12-19 16:40:40 UTC |
| Wasm upload transaction | [`92073468…06df`](https://stellar.expert/explorer/testnet/tx/9207346868d4f95d99ead1cb17c9c976f4a9bcef97376c54900f7c60dcc406df)                                           |
| Wasm SHA-256            | `e6b431da9ceb3c0fad708ede0e3fe53d304772bfa968b4f83e88aff2ea02104a` (3,532 bytes, verified byte-for-byte against the local build)                                         |
| Schema version          | 1                                                                                                                                                                        |
| Source                  | [`contracts/xorn-registry/src/lib.rs`](contracts/xorn-registry/src/lib.rs) · [deployment manifest](contracts/xorn-registry/deployments/testnet.json)                     |
| Toolchain               | Rust 1.100.1, Soroban SDK 30.1.0, Stellar CLI 30.1.0, target `wasm32v1-none`                                                                                             |

**Methods**

| Method                                 | Who can call                       | What it does                                                                                              |
| -------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `register_review(author, fingerprint)` | The author (native `require_auth`) | Stores a persistent author + 32-byte fingerprint record. A duplicate keeps the original record unchanged. |
| `get_review(author, fingerprint)`      | Anyone                             | Returns the stored record, if present.                                                                    |
| `verify_review(author, fingerprint)`   | Anyone                             | Returns whether the pair is registered.                                                                   |
| `version()`                            | Anyone                             | Returns the schema version.                                                                               |

The contract has no admin, upgrade or token functions. Only the author and fingerprint go on-chain; the report itself stays off-chain.

**Demo registration.** Fingerprint `8d6b8cc4…c316f` is registered under author `GDGEDPM2…6TQM` in transaction [`3345c48f…7dbbd4`](https://stellar.expert/explorer/testnet/tx/3345c48f73f80e8eac764fb2af4da6d092f5151d94d2c99f2adf7649377dbbd4) at ledger 6352546. The live site reports it as `REGISTERED`.

A registration records who registered a fingerprint and when. It is **not** an XORN endorsement, proof that the report is true, or permission to execute anything. Records can be archived under Testnet rent rules, and Testnet can be reset. See [registry semantics](docs/security-registry.md) and the [deployment runbook](docs/contract-deployment.md).

## System architecture

### Components

```mermaid
flowchart LR
  subgraph Browser["Browser (Next.js client)"]
    UI["UI shell and pages<br/>src/ui, src/components"]
    WP["Wallet provider<br/>@stellar/varial-sdk"]
  end
  subgraph Server["Next.js API routes on Vercel"]
    HTTP["HTTP adapters<br/>src/server"]
    Core["Domain engines<br/>src/core"]
  end
  subgraph Stellar["Stellar Testnet"]
    RPC["Soroban RPC"]
    Horizon["Horizon"]
    Registry["Registry contract"]
  end
  Varial["Varial extension"]
  SDK["@xorn/sdk<br/>packages/sdk"]
  CLI["Author's Stellar CLI"]

  UI --> HTTP
  WP <--> Varial
  UI --> WP
  HTTP --> Core
  Core --> RPC
  Core --> Horizon
  Core -->|read only| Registry
  SDK -->|/api/v1| HTTP
  CLI -->|register_review| Registry
```

- **Domain engines (`src/core`)** contain all decoding, simulation, analysis and rule logic. They do not depend on React, Next.js or HTTP, so the same engine serves the website, the public API and the SDK.
- **HTTP adapters (`src/server`)** validate every request with Zod, enforce Testnet, apply quotas and call the engines. Read-only, simulation and execution adapters are separate modules.
- **Pages and components (`src/app`, `src/ui`, `src/components`)** stay thin and only present results.
- **The SDK (`packages/sdk`)** talks to the versioned `/api/v1` endpoints and has no signing or submission methods.
- **Registry writes** happen only through the author's own CLI. The application can only read the contract.

### Review and execution pipeline

```mermaid
flowchart TD
  Intent["Independent intent and restrictive policy"] --> Builder["Unsigned transaction preparation"]
  Wallet["Varial public account and Testnet check"] --> Builder
  Builder --> Simulation["Verified Testnet RPC simulation"]
  Simulation --> Evidence["Asset movement, requested authorization, diagnostics"]
  Intent --> Rules["Intent validation and 16 security rules"]
  Evidence --> Rules
  Rules --> Gate{"Complete, fresh, supported, no flags?"}
  Gate -->|No| Blocked["Blocked or inconclusive, with the evidence explained"]
  Gate -->|Yes| Artifact["Server-authenticated review of the exact payload"]
  Artifact --> Approval1["Approval 1: sign in Varial"]
  Approval1 --> Signed["Server verifies body, signature, account and freshness"]
  Signed --> Approval2["Approval 2: submit to Testnet"]
  Approval2 --> Confirm["Network confirmation, receipt and Activity"]
  Rules -.-> Public["Analysis-only API and SDK"]
```

### Signing and submission sequence

```mermaid
sequenceDiagram
  actor User
  participant App as XORN app
  participant API as XORN API
  participant RPC as Stellar Testnet RPC
  participant Varial
  User->>App: Declare recipient, amount and limits
  App->>API: Build and review
  API->>RPC: Simulate unsigned transaction
  RPC-->>API: Simulation evidence
  API-->>App: Verdict and short-lived review artifact
  User->>App: Approve signing
  App->>Varial: Sign the exact reviewed envelope
  Varial-->>App: Signed envelope
  App->>API: Validate signed body, signature and freshness
  User->>App: Approve submission
  App->>API: Submit
  API->>RPC: sendTransaction, then poll status
  RPC-->>API: Confirmed result
  API-->>App: Receipt
```

Any change to the account, network, transaction, intent or policy, or a stale simulation, invalidates the review and any pending approval.

### Repository layout

```text
src/
  app/            Next.js routes and API route handlers
  core/           Domain engines: stellar, transactions, simulation, analysis, security, registry, playground
  server/         HTTP adapters for each API area
  ui/             Current interface: shell, overview, motion, 3D intro
  components/     Feature components used by the Inspector, Transactions, Playground, Developer Hub and Settings
  hooks/          Client hooks for simulation, analysis and review
  providers/      Wallet and execution state providers
  config/         Environment and registry configuration
packages/sdk/     @xorn/sdk TypeScript client
contracts/        xorn-registry Soroban contract (Rust) and deployment manifest
examples/         Runnable SDK examples
tests/            Offline unit tests and opt-in live Testnet tests
docs/             Architecture, security, API, deployment and release documents
scripts/          SDK sync and pack, deployment smoke test, stylesheet generator
```

More detail: [architecture](docs/architecture.md) · [security model](docs/security-model.md) · [secure execution](docs/secure-execution.md) · [simulation engine](docs/simulation-engine.md) · [transaction lifecycle](docs/transaction-lifecycle.md).

## Security rules

| ID       | Rule                                      |
| -------- | ----------------------------------------- |
| XORN-001 | Excessive or mismatched asset outflow     |
| XORN-002 | Unexpected recipient                      |
| XORN-003 | Unexpected asset                          |
| XORN-004 | Unexpected requested authorization        |
| XORN-005 | Unexpected observed contract              |
| XORN-006 | Unexpected token approval                 |
| XORN-007 | Excessive transaction fee                 |
| XORN-008 | Network mismatch                          |
| XORN-009 | Failed or unavailable simulation          |
| XORN-010 | Incomplete essential evidence             |
| XORN-011 | Stale simulation                          |
| XORN-012 | Transaction integrity mismatch            |
| XORN-013 | Unexpected source account                 |
| XORN-014 | Unsupported transaction behavior          |
| XORN-015 | Expired or invalid transaction and intent |
| XORN-016 | Missing independent intent                |

Rules are deterministic and evidence-bound. The verdict is one of `NO_FLAGS`, `WARNING`, `HIGH_RISK`, `SIMULATION_FAILED` or `INCONCLUSIVE`; anything other than `NO_FLAGS` blocks execution. See [security rules](docs/security-rules.md) and [security engine](docs/security-engine.md).

## Developer API and SDK

The public API is analysis-only: it never issues execution artifacts and has no signing or submission endpoint.

| Endpoint                    | Purpose                                        |
| --------------------------- | ---------------------------------------------- |
| `GET /api/v1/health`        | API and RPC readiness                          |
| `GET /api/v1/capabilities`  | Versions, supported scope and rule definitions |
| `POST /api/v1/decode`       | Structural decoding                            |
| `POST /api/v1/simulate`     | Unsigned Testnet simulation                    |
| `POST /api/v1/analyze`      | Intent and security analysis                   |
| `GET /api/registry/info`    | Verified registry identity and availability    |
| `POST /api/registry/verify` | Look up an author and fingerprint              |

Try it:

```sh
curl https://xorn.vercel.app/api/v1/health
```

The `@xorn/sdk` 0.1.0 package (ESM, TypeScript, MIT) wraps these endpoints. It is not published to npm yet; build and pack it from this repository:

```sh
npm run sdk:build
npm run sdk:pack
```

```ts
import { XornClient } from "@xorn/sdk";

const xorn = new XornClient({
  baseUrl: "https://xorn.vercel.app",
  network: "TESTNET",
});
const result = await xorn.analyze({
  xdr: unsignedXdr,
  network: "TESTNET",
  intent: independentlyDeclaredIntent,
});
console.log(result.report.verdict);
```

Amounts are decimal base-unit strings. Browser calls from other origins are blocked unless listed in `XORN_DEVELOPER_ORIGINS`. See the [API reference](docs/api-reference.md), [SDK reference](docs/sdk-reference.md), [integration guide](docs/integration-guide.md) and [examples](examples/README.md).

## Technology stack

| Area           | Technology                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------------- |
| Application    | Next.js 16.5.1 (App Router), React 19.3.1, TypeScript 5.9.3 (strict)                                |
| Styling and UI | Tailwind CSS 4.3.5, Base UI, Lucide icons, Mona Sans                                                |
| Motion and 3D  | GSAP 3.15.1, Lenis 1.3.32, Three.js 0.187, React Three Fiber 9.8.2, Drei 10.7.9 (presentation only) |
| Validation     | Zod 4.6.7                                                                                           |
| Stellar        | `@stellar/stellar-sdk` 17.5.0, `@stellar/varial-sdk` 7.0.0, Soroban RPC and Horizon (Testnet)       |
| Contract       | Rust 1.100.1, Soroban SDK 30.1.0                                                                    |
| Testing        | Vitest 5.1.2, Testing Library, ESLint, Prettier                                                     |
| Hosting        | Vercel, Node 24                                                                                     |

## Run it locally

Requires Node 24 and npm 11.

```sh
git clone https://github.com/Mrinmoy-programmer07/XORN.git
cd XORN
npm ci
cp .env.example .env.local     # PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Open the URL Next.js prints. `.env.example` already contains the public Testnet endpoints, the registry address and the public demo accounts, so read-only features work immediately.

**Optional:** to enable Secure Transactions, set `XORN_REVIEW_SECRET` in `.env.local` to 32 random bytes in base64url. It is the only sensitive value; never commit it or prefix it with `NEXT_PUBLIC_`.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

| Variable                                               | Purpose                                                                                       |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `XORN_NETWORK`                                         | `TESTNET` (the only accepted value)                                                           |
| `STELLAR_RPC_URL` / `STELLAR_HORIZON_URL`              | Official Testnet endpoints                                                                    |
| `STELLAR_REQUEST_TIMEOUT_MS` / `STELLAR_MAX_XDR_BYTES` | Request timeout and XDR size limit                                                            |
| `XORN_REVIEW_SECRET`                                   | Server-only key for review artifacts. Without it, execution is disabled and reads still work. |
| `XORN_REGISTRY_CONTRACT_ID`                            | The registry address above                                                                    |
| `XORN_DEMO_*`                                          | Public Testnet accounts used by the Playground                                                |
| `XORN_DEVELOPER_ORIGINS`                               | Optional allowed origins for browser API calls                                                |

The full list, including opt-in live-test variables, is in [`.env.example`](.env.example) and the [deployment guide](docs/DEPLOYMENT.md).

## Testing

```sh
npm run lint
npm run typecheck
npm run format:check
npm run test          # offline unit tests
npm run sdk:test
npm run build
```

Contract tests, from `contracts/xorn-registry`:

```sh
cargo test --locked
cargo fmt --check
```

Live checks against Testnet are opt-in and never sign or submit:

```sh
npm run test:stellar:live                              # needs the live-test variables in .env.example
npm run test:deployment -- https://xorn.vercel.app     # public smoke test of a deployment
```

Latest results (December 20, 2026): 599 unit tests, 37 SDK tests, the production build and `npm audit` (0 vulnerabilities) pass. Against the live site, the smoke test passes and the live suites pass, including all six Playground scenarios and the registry lookup. See the [test matrix](docs/test-matrix.md) and [verification history](IMPLEMENTATION.md).

## Security model and limitations

- **Testnet only.** Mainnet, Futurenet and custom networks are rejected.
- **No keys.** XORN never requests or stores private keys or recovery phrases. Varial holds credentials; XORN only receives the public account and signed envelopes you approve.
- **Two explicit approvals.** Signing and submission are separate decisions. No visual control replaces either one.
- **Narrow execution scope.** Only a direct native XLM transfer between standard accounts with a single master-key signature can be executed. Everything else can be inspected but not executed.
- **Fail closed.** Missing, stale, unsupported or failed evidence blocks execution.
- **Not a guarantee.** `NO_FLAGS` is not a safety guarantee, requested authorization is not a complete execution trace, and XORN is not a complete smart contract auditor.
- **Not a firewall.** XORN does not intercept transactions from other applications.
- **Quotas are per server instance.** Public rate limits are not shared across Vercel instances; a public launch should add platform-level abuse protection.

Details: [security model](docs/security-model.md) · [security audit](docs/security-audit.md) · [release readiness](docs/release-readiness.md).

## Project status

Live on Testnet at [xorn.vercel.app](https://xorn.vercel.app). Verified so far:

- the public deployment and its read-only smoke test;
- a real Varial-signed transfer, confirmed on-chain at ledger 6347670;
- the registry contract and its demo registration;
- the narrated demo video, published on [YouTube](https://www.youtube.com/watch?v=nJDMGG4dFvU).

Still open:

- manual wallet failure-path and accessibility checks;
- platform-level abuse protection.

The machine-readable status is in [`docs/release-status.json`](docs/release-status.json).

## Hackathon

XORN was built for **Stellar Build Your Bridge**, Open / Builder Tools track. Watch the [demo video](https://www.youtube.com/watch?v=nJDMGG4dFvU), and see the [three-minute demo script](docs/DEMO.md) and the [submission notes](docs/HACKATHON_SUBMISSION.md).

## Author

Built by [@Mrinmoy-programmer07](https://github.com/Mrinmoy-programmer07).

## License

MIT. See [LICENSE](LICENSE). Built with the official Stellar, Soroban and Varial tooling and the open-source libraries listed in `package.json` and `Cargo.lock`.
