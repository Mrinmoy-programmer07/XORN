# XORN submission material

Status: **draft, Phase 12 PARTIAL PASS**. Public deployment, real analysis and a separately approved Varial transfer/confirmation passed. Remaining interactive checks, committed registry demonstration and video are tracked in the release record. This file does not submit an entry or publish a release.

| Field                  | Verified value / current status                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Project                | XORN                                                                                                                              |
| Track                  | Open / Builder Tools, as requested in the project brief                                                                           |
| Event                  | Stellar Build Your Bridge, as named in the brief; organizer eligibility/deadlines must be checked separately                      |
| One-line pitch         | Know what you sign, before you sign: compare Stellar transaction intent with simulation evidence before explicit wallet approval. |
| Live application URL   | https://xorn.vercel.app (public HTTPS read-only checks passed)                                                                    |
| Public GitHub          | https://github.com/Mrinmoy-programmer07/XORN                                                                                      |
| Soroban network        | Stellar Testnet exclusively                                                                                                       |
| Registry contract      | CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE                                                                          |
| Schema / version       | 1                                                                                                                                 |
| Wasm SHA-256           | e6b431da9ceb3c0fad708ede0e3fe53d304772bfa968b4f83e88aff2ea02104a                                                                  |
| Creation transaction   | 09007859d1fba12570f749220951af8b5e3052b60c7bf4dd009c42a4f3aa80bd                                                                  |
| Creation ledger / time | 6334957 / 2026-12-19T16:40:40Z                                                                                                    |
| Demo video URL         | Pending; no video uploaded or fabricated URL                                                                                      |
| License                | MIT                                                                                                                               |

## Description

XORN is an open-source desktop-first transaction inspection, simulation and independently declared intent verification workspace for Stellar/Soroban. Its three product modes are Secure Transactions, wallet-free Inspector and simulation-only Security Playground. A standalone TypeScript SDK exposes the same analysis backend without granting execution rights.

## Problem and proposed solution

Wallet approval can expose an opaque payload without making intended recipients, exact amounts, contract identity and requested authorization clear. XORN preserves an independent intent snapshot, constructs or inspects an unsigned transaction, reuses real Testnet RPC simulation and evaluates deterministic evidence-bound rules. Missing/stale/unsupported evidence blocks the supported signing path. A successful simulation is not a security or execution guarantee.

## Target users

Stellar application developers, wallet users checking supported transfers, integration teams and hackathon judges exploring transaction intent and evidence. The current executable scope is deliberately one direct native XLM SAC transfer with source-master envelope authorization. It is not an arbitrary contract execution console or system-wide firewall.

## Key innovations

- Independent, immutable intent compared with exact base-unit movements and requested authorization evidence.
- Original/prepared payload distinction, authenticated expiring review binding and server-side signed-body/account/signature enforcement.
- Separate explicit Varial signing and submission approvals, bounded confirmation tracking and verified receipt evidence.
- Wallet-free live scenario Playground, expected-versus-actual outcomes and public analysis-only SDK/API.
- Soroban author-authenticated report fingerprint registry with read-only application verification. Registry existence records authorship, not safety endorsement or execution approval.

## Stellar ecosystem and stack

Official Stellar SDK, Testnet RPC/Horizon, Soroban native XLM Stellar Asset Contract, XDR/ScVal, official Varial SDK and a Rust Soroban registry using soroban-sdk. Next.js App Router, React, strict TypeScript, Tailwind, accessible shared components, Node 24/npm 11, Zod, Vitest/Testing Library and Rust tests. See package-lock.json and contracts/xorn-registry/Cargo.lock for exact dependencies. SDK package is prepared, not published to npm.

[Registry explorer](https://stellar.expert/explorer/testnet/contract/CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE) · [actual creation transaction](https://stellar.expert/explorer/testnet/tx/09007859d1fba12570f749220951af8b5e3052b60c7bf4dd009c42a4f3aa80bd) · [deployment manifest](../contracts/xorn-registry/deployments/testnet.json).

## Evidence and readiness

Use [IMPLEMENTATION.md](../IMPLEMENTATION.md), [release readiness](release-readiness.md) and [test matrix](test-matrix.md) for commands actually run, live observations and remaining gates. Existing screenshots are explicitly local captures. The approved demo registration is committed and verified: transaction `3345c48f73f80e8eac764fb2af4da6d092f5151d94d2c99f2adf7649377dbbd4` (ledger 6352546) registered the approved author/fingerprint pair, and the public site reports it as REGISTERED. Public source was already accessible, but the prepared working-tree changes remain unpushed. A submitted repository link must point to the reviewed revision after a separately authorized push.

## Future roadmap

Evaluate additional transaction types only with explicit scope, trustworthy evidence and regression tests; improve authorization explainability, distributed abuse controls, deployment observability and broader accessibility/browser verification. Keep the permanent Testnet-only constraint. No roadmap statement authorizes implementation, automatic signing or a Mainnet mode.

## Before submitting

- Public HTTPS deployment and read-only smoke are verified at https://xorn.vercel.app; preserve availability and repeat checks after runtime changes.
- Current-host Varial signing, separately approved submission and actual receipt/Activity/balance checks passed for the user-approved 20-base-unit transaction at ledger 6347670; remaining negative/browser checks are tracked separately.
- Finish interactive accessibility/error-state checks and infrastructure configuration review.
- Record and upload the three-minute [demo](DEMO.md), then replace pending URL fields only with verified URLs.
- One exact demo report registration is separately approved and awaiting [manual execution/positive committed verification](registry-demo-registration.md); do not imply the unsigned probe is a committed record.
- Satisfy release criteria before the conditional final commit/tag; obtain authorization before push/release publication. Do not submit an outdated GitHub revision.
