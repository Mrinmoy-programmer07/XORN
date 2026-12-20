# XORN development instructions

Read this file and inspect existing code, PROJECT_SPEC.md, and IMPLEMENTATION.md before changing the project.

## Identity and scope

XORN: **Know what you sign, before you sign.** Open-source transaction inspection, simulation, and independently declared intent verification for Stellar and Soroban. The entire MVP and every subsequent development phase are permanently Stellar Testnet-only; Mainnet, Futurenet, custom and unknown network execution are forbidden. Build incrementally; implement only the phase the user authorizes. Phases 1 and 1.1 provide a desktop-first transaction security workspace foundation, not security analysis. Three product modes: Secure Transactions, wallet-free Transaction Inspector, and Security Playground. Phase 2 is authorized for read-only Testnet connectivity, account/balance retrieval, validation, exact amounts and structural XDR inspection only. Phase 3 is authorized for Varial public-account connection, Testnet network checks, session monitoring and read-only supported balances. Phase 4 is authorized for verified native XLM SAC unsigned construction, independent intent capture, real Testnet simulation and unsigned preparation. Phase 5 is authorized for deterministic asset movement, authorization, diagnostics and coverage intelligence using the existing simulation evidence. Phase 6 is authorized for independently declared intent validation, deterministic security rules/policies, evidence-bound reports and fail-closed eligibility for future signing review. Phase 7 is authorized for unified server review orchestration, authenticated short-lived artifacts, exact prepared-payload validation, fresh Testnet ledger checks and API/client consolidation. Inspector remains inspection-only and cannot issue execution artifacts. Phase 8 is authorized for narrowly supported native XLM SAC execution: explicit Varial envelope signing, trusted signed-body/signature/account validation, separately approved Testnet submission, confirmation, receipts and local metadata activity. Phase 9 is authorized for a wallet-free, simulation-only public Playground using operator-configured Testnet accounts, predefined unsigned scenarios and the existing analysis engines. Playground must never sign, submit, fund, deploy, use visitor wallet balances or issue execution-capable artifacts. Expected outcomes must remain separate from actual evidence. Phase 10 is authorized for a standalone read-only, wallet-independent TypeScript HTTP SDK, versioned analysis-only APIs, restrictive policies, examples and Developer Hub console. Public analysis must never issue artifacts or expose signing/submission. Phase 11 is authorized for feature-frozen final audit, confirmed-issue remediation, regression tests, measured optimization and release-readiness documentation. It does not authorize live signing/submission without their separate explicit user approvals. Phase 12, deployment and publication remain unauthorized.

Phase 11.1 authorizes the Testnet-only Rust security attestation registry, canonical content fingerprints and read-only application verification. Registry existence is never execution approval. The native-transfer signing gate must not be expanded. Contract deployment and demo registration require separate explicit user approval after tests/build; CLI credentials remain outside XORN and must never be read by the assistant or application. Phase 12 remains unauthorized.

Phase 12 authorizes bounded production fixes, Vercel preparation/deployment, public read-only smoke verification, release documentation and hackathon materials. It preserves Testnet, Varial, the existing visual identity and all execution controls. Any wallet signature, transaction submission or registry registration still requires separate explicit approval. The final release commit/tag are conditional on satisfying all release criteria; do not push, change repository visibility or publish a release without explicit authorization. Earlier Phase12 restrictions above are superseded by this authorization.

The full frontend rebuild is authorized (user decisions, 2026-12-20). It supersedes the Phase 12 "existing visual identity" constraint for presentation only. The chosen direction is a light liquid-glass world with a Three.js hero, built as a fresh UI layer under src/ui (legacy components are not edited; routes migrate one at a time, then xorn.css and legacy presentation are removed). DESIGN.md is rewritten from the shipped build. Three.js, @react-three/fiber and @react-three/drei are authorized for presentation only. GSAP (with @gsap/react, including ScrollTrigger and SplitText) and Lenis are authorized for presentation-only scroll animation and smooth scrolling (user decision, 2026-12-20). The redesign changes no domain logic, API, network, Varial behaviour, analysis result or approval gate; it keeps every route reachable (five sidebar destinations plus header/footer utilities), wallet-free Inspector, /scanner redirect, keyboard access and reduced motion. A visual control (for example Slide to Confirm) never replaces or weakens an explicit wallet-signing or submission approval, and verdict colour never comes from the action colour.

## Architecture and conventions

- Use Next.js App Router, strict TypeScript, React, Tailwind, shadcn/ui, and npm.
- Canonical inspector route is `/inspector`; `/scanner` permanently redirects there. Keep the five-destination desktop sidebar (Overview, Transactions, Transaction Inspector, Playground, Developer Hub), with Activity, Documentation and Settings reachable from the shared header utilities and footer (user decision, 2026-12-20), and the globally accessible Varial connection control. Keep the Inspector wallet-free.
- Keep routes and components thin. Domain types and future engines must not depend on React, Next.js, or HTTP handlers.
- Put runtime input schemas in `src/core`; application configuration in `src/config`; UI in `src/components`.
- Prefer composition, discriminated unions, explicit errors, and small modules. Inject future RPC adapters into services; avoid speculative abstraction.
- Use `@/` imports, named domain exports, accessible semantic HTML, and responsive layouts. Format with Prettier.
- Inspect installed types and official documentation before relying on an API. Never invent SDK methods or response shapes.

## Mandatory security rules

- Never request, access, store, expose, or log private keys, recovery phrases, or wallet credentials. Phase 3 requests public account permission only. Phase 4 simulates without execution; never call signing, authorization signing, deployment, funding or submission methods. Never automatically sign or submit. Phase 8 wallet signing and Testnet submission each require separate explicit user authorization at their respective steps; only the dedicated reviewed execution path may perform them.
- Never silently modify a reviewed transaction. Account, network, transaction, intent, policy or stale simulation changes invalidate the review and pending approvals. Verify the exact reviewed payload before wallet signing and verify the signed response before submission.
- Block XORN submission of high-risk, failed, unsupported or inconclusive transactions. No-flags is not a safety guarantee. XORN does not intercept unrelated applications or provide a system-wide transaction firewall.
- Use Testnet exclusively. Never manufacture RPC responses or present examples as real blockchain evidence.
- Unsupported, missing, stale, or incomplete evidence cannot mean safe. No guarantee of safety or future execution; no claim of complete vulnerability detection.
- Use integer arithmetic for financial comparisons; decimal base-unit strings across JSON boundaries. Never use floating-point token amounts.
- Intent must be declared independently of the transaction. Validate all external inputs and reject unsupported inputs explicitly.
- Distinguish requested from granted authorization. Authorization trees are not complete internal execution traces. Contract events are untrusted evidence.
- Keep secrets out of Git. Minimize logs, dependencies, external requests, and data retention. Document limitations.

## Dependencies, verification, and documentation

- Use supported Node 24 and npm 11; commit `package-lock.json`. Use `npm ci` in CI.
- Install stable compatible packages only when the authorized phase needs them. The official Stellar SDK and @stellar/varial-sdk are authorized for the read-only chain and Phase 3 wallet layer; no additional wallet providers, charts, database, auth or paid services. Keep server-only clients separate from pure decoding utilities; simulation belongs only to its dedicated Phase 4 service. Keep existing read-only/simulation wrappers free of signing and submission. Phase 8 uses a dedicated gated execution adapter; never expose arbitrary writes.
- Unit tests must be offline. Test boundaries, failure paths, schemas, health, and accessible navigation; add integration tests when real adapters exist.
- Before completing a phase run `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run test`, and `npm run build`.
- Verify affected routes and desktop/mobile rendering when tools permit. Report commands actually executed, failures, and verification limits honestly.
- Update IMPLEMENTATION.md and CHANGELOG.md after every phase, including decisions, acceptance results, limitations, and unresolved blockers. Keep README and architecture/security docs aligned.

## Git and phase workflow

- Inspect status and preserve unrelated changes. Do not delete user work or secrets to make checks pass.
- Work in small reviewable changes; no commits, pushes, publication, or deployments without user authorization.
- Complete the active phase's acceptance criteria before proposing the next one. Never silently start the next phase.
- Definition of done: requested functionality and docs exist, required checks pass, actual verification is recorded, no secrets or fabricated functionality, remaining limitations are explicit. A blocked check is not a passing check.
