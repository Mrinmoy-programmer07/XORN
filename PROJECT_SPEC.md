# XORN project specification

**Know what you sign, before you sign.**

Stellar Build Your Bridge · Open / Builder Tools · Stellar / Soroban · permanent MVP network: Stellar Testnet only.

## Overview and problem

XORN is a desktop-first, open-source blockchain transaction security, simulation, and intent verification workspace for Stellar and Soroban. Users cannot readily see what a transaction will authorize before signing. Developers need understandable execution evidence and failure diagnostics. Unexpected recipients, excessive outflows, unwanted authorizations, and predicted failures can otherwise go unnoticed.

## Proposed solution

Decode a transaction, obtain simulation evidence where supported, normalize asset and authorization information, and compare it with **independently declared** user intent. Produce an explainable report with evidence references, analysis coverage, uncertainty, and limitations. Expose the same deterministic logic through a dashboard, API, and reusable SDK in later phases.

## Target users

- Stellar/Soroban developers investigating transactions and integrating pre-sign checks.
- Wallet and dApp builders who need reusable inspection infrastructure.
- Users who need a comprehensible view of proposed actions before signing.

## Functional requirements

1. Decode supported XDR envelopes and identify unsupported operations explicitly.
2. Integrate official Stellar RPC and simulate supported Soroban transactions.
3. Describe predicted asset movements and requested authorization trees with provenance.
4. Surface diagnostics, restore requirements, unsupported cases, and unavailable evidence.
5. Compare evidence against user-declared source, asset, recipients, outflow, contracts, authorization actions, and fee constraints.
6. Evaluate configurable deterministic policies; produce versioned reports and stable rule identifiers.
7. Provide a dashboard with authorization and movement visualization.
8. Provide controlled Testnet examples, public API documentation, and a reusable developer SDK.

These are the product roadmap. Phase 2 implements read-only Testnet data and structural decoding only; Phase 4 implements supported unsigned native XLM SAC construction, independent intent capture and real Testnet simulation/preparation. Phase 5 adds deterministic supported movement, authorization, diagnostic and coverage intelligence. Phase 6 adds deterministic intent/policy verification and fail-closed signing-review eligibility; execution remains future work.

## Three primary modes

- **Secure Transactions** (`/transactions`): implemented Varial public-account connection and supported Testnet balances; Phase 4 adds independent intent, unsigned native XLM SAC construction and Testnet simulation/preparation. Phase 5 adds supported transaction intelligence; deterministic intent/security review is implemented in Phase 6; explicitly approved execution remains planned.
- **Transaction Inspector** (`/inspector`): implemented structural envelope decoding without requiring a wallet; wallet-free simulation of eligible unsigned native XLM SAC transfers is implemented. Phase 5 explains supported effects and requested scopes; Phase 6 adds wallet-free observational and independent-intent security review. `/scanner` is a permanent compatibility redirect.
- **Security Playground** (`/playground`): planned controlled real Stellar Testnet security demonstrations, never fabricated evidence.

Overview, Transactions, Transaction Inspector, Playground, Developer Hub, Documentation and Settings are the shared navigation destinations. Desktop has a persistent sidebar and a shared header with a configured-network indicator and Varial wallet control. Mobile navigation remains usable. This phase does not implement a complete dashboard.

## Planned wallet and execution

Varial through the pinned official @stellar/varial-sdk 7.0.0 is the implemented desktop wallet provider. Phase 3 covers connect, application-session disconnect, public address retrieval, network detection, balance retrieval through a verified chain adapter, rejection handling, and account/network changes. Signing is planned behind the reviewed execution gate in Phase 8. No wallet dependency or wallet calls are introduced in Phase 1.1. See [wallet plan](docs/wallet-integration.md) and the [14-step transaction lifecycle](docs/transaction-lifecycle.md).

## Non-functional requirements

Strict typing, modular testable engines, explicit error handling, secure defaults, accessible responsive UI, minimal dependencies, reproducible npm installation, and documented evidence limits. Unit tests run without the network. Business logic stays independent of React and route handlers. Financial arithmetic is integer-only; JSON carries decimal base-unit strings.

## MVP scope and phase boundary

The complete MVP targets Testnet decoding, Soroban simulation, movement/authorization analysis, intent verification, reports, demonstrations, and a usable interface. Phase 1 completed the Next.js shell, original routes, application-only health, portable domain contracts, environment validation, tooling, CI and documentation. Phase 1.1 refines the product architecture, sidebar/header, `/transactions`, `/inspector`, `/developers` and `/settings` route structures and security/roadmap documentation. It preserves the animated overview and existing pages. Phase 2 is now authorized for read-only Testnet RPC/Horizon account data, checksum-aware validation, exact amounts, structural XDR decoding, APIs and the minimal functional Inspector. Phase 3 authorizes public-account Varial connectivity, Testnet network enforcement, account balances and session monitoring. Phase 4 authorizes verified native XLM SAC unsigned construction, independent declaration, Testnet simulation and unsigned preparation. Phase 5 authorizes deterministic evidence-based asset movement, recursive authorization, diagnostics and coverage analysis. Phase 6 authorizes deterministic intent comparison, restrictive security policies and bound security reports. Phase 7+, signing, submission, deployment and funding remain unauthorized. See docs/stellar-integration.md.

## Optional features

Additional policy presets, richer report export, developer integration examples, and expanded visualization can be considered after the core evidence pipeline works. Mainnet, databases, authentication and AI services are outside this refinement. User-authorized wallet signing and Testnet submission are future MVP work, never automatic actions.

## Technical constraints

- Next.js App Router, React, TypeScript strict mode, Tailwind, shadcn/ui, Lucide, Zod, npm.
- Vitest, React Testing Library, ESLint, Prettier; Node 24 / npm 11.
- Pinned official Stellar JavaScript SDK 17.5.0 and read-only Testnet RPC/Horizon clients. Verify SDK types and official documentation before choosing normalized mappings.
- Future React Flow/Recharts, Rust demonstration contracts, SDK package, and Vercel deployment.
- No premature blockchain/visualization packages, paid services, automatic deployment, or fabricated data.

## Security model

XORN never requests keys or recovery phrases and never automatically signs or submits. Treat XDR, independent intent, RPC responses, events, and diagnostics as untrusted external input. Simulation is a prediction at a ledger, not a future-execution guarantee. Requested authorization does not imply granted authorization; a tree is not an execution trace. `NO_FLAGS` means no flags within stated coverage, never “safe.” Missing or unsupported evidence must be inconclusive. A reviewed transaction must never be silently modified. Changes to account, network, transaction, intent, policy or stale simulation invalidate the review and approvals. Match the exact reviewed transaction before signing, verify the returned signed transaction and submit only with explicit authorization. High-risk, failed, unsupported or inconclusive transactions must not be submitted through XORN. XORN is not a system-wide firewall and cannot intercept unrelated applications. See [security model](docs/security-model.md).

## Expected hackathon deliverables

Public source when publication is authorized, clear README, architecture and threat model, working Testnet demonstration, reproducible transaction scenarios, explained intent mismatch reports, tests, developer integration examples, and a submission walkthrough. Phase 1 contributes only the foundation and roadmap.

## Success criteria

Phase 1 succeeds when all required routes and domain contracts exist, application health works without RPC, automated checks pass, CI is configured, and incomplete blockchain functionality is clearly labeled. Final MVP success additionally requires reproducible real Testnet evidence, deterministic mismatch detection, explicit unsupported outcomes, and a developer integration that uses the same core engine.
