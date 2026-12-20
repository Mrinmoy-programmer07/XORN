# XORN security model

## Phase 10 public analysis boundary

The SDK trusts a selected XORN HTTPS origin; HTTP is restricted to loopback development. Runtime response validation detects malformed/inconsistent contracts, not a malicious backend returning mutually consistent fabricated evidence. The SDK has no RPC provider override, credentials, wallet methods, signing, submission or artifact issuance. The server remains authoritative for checksum validation, verified Testnet RPC identity and actual analysis. Mainnet/Futurenet/custom/unknown networks are rejected.

Public `/api/v1` requests accept bounded unsigned XDR and independent intent/restrictive policy, never client verdicts, artifacts or wallet assertions. Decode alone may structurally inspect signed envelopes; it does not verify their signatures. Simulate/analyze explicitly reject signed envelopes. Reports omit execution eligibility and wallet context and always carry an analysis-only boundary. Opaque fingerprints are correlation fields without authorization value. Public analysis does not call the artifact issuer or execution service; a valid NO_FLAGS report cannot authorize Phase8 signing/submission.

Exact-origin CORS is limited to analysis routes through `XORN_DEVELOPER_ORIGINS`, without wildcard or credentials; privileged routes retain existing same-origin guards. This is browser isolation, not authentication. Developer concurrency/rate quotas are shared process-local limits, not distributed/per-IP abuse protection; proxy headers are not trusted for identity. SDK request/response/JSON bounds, abortable total timeout and no retries bound transport work. Existing RPC controls remain authoritative. Logs retain only the existing allowlisted request metadata, never raw payloads or secrets. No signed envelopes are persisted by the SDK or console.

Integrators must preserve independent intent, exact amounts, evidence freshness and original/prepared hash distinction, and independently bind any future wallet payload. Unsupported/missing evidence is inconclusive, successful simulation is not future execution, requested authorization is not granted authorization, and NO_FLAGS is never a safety guarantee. See [integration guide](integration-guide.md).

Current trusted review and narrow execution capability is documented in the Phase 7/8 sections below, review-artifacts.md and secure-execution.md. Earlier numbered phase sections preserve their stage-specific controls/limitations; raw decoding, simulation and intelligence do not themselves issue security decisions.

## Phase 2 trust boundary

The application now accepts bounded envelope XDR for structural decoding and performs read-only Testnet connectivity/account reads. Phase 4 simulates supported unsigned native XLM SAC transfers without executing them. The Phase 4 simulation service cannot approve, sign or submit; later security and execution services retain separate boundaries. The Inspector remains wallet-free. Phase 8 execution uses a separate strictly gated service; Phase 9 Playground is simulation-only and Settings provides restrictive preferences. Phase 3 connects Varial for public-account permission only; account totals remain independent Testnet service reads. The shared Testnet label is configured context; actual node identity is separately verified by the Stellar health, account, asset, builder and simulation services rather than inferred from that label. Wallet credentials are never requested or retained. Phase 8 Activity stores bounded public metadata only, never signed envelopes or authentication artifacts.

## Assets and adversaries

Protected assets are user intent, signing decisions, accurate normalized evidence, and report integrity. Adversarial inputs include malformed XDR, misleading transaction descriptions, malicious contracts, forged diagnostic claims, unexpected RPC data, oversized inputs, stale evidence, and mismatched networks. Users may also supply incomplete intent accidentally.

## Mandatory invariants

- Never ask for private keys or recovery phrases; never retain wallet credentials. Never automatically sign or submit transactions.
- Wallet signing and Testnet submission are permitted only after separate explicit user authorization at their respective steps, exact review matching and fail-closed checks. Wallet connection alone is not approval to sign or submit.
- Never silently modify a reviewed transaction. Account/network changes, transaction modifications and stale simulation results invalidate the previous review and pending approvals. Intent/policy changes and disconnect also invalidate them.
- Verify that the payload to sign is the reviewed payload; verify the returned signed transaction before a separately authorized submission. Track actual confirmation, not just submission acknowledgement.
- Do not submit high-risk, failed, unsupported or inconclusive transactions through XORN. Missing evidence and invalidated review cannot be bypassed by user approval.
- XORN cannot intercept transactions from unrelated applications and is not a system-wide transaction firewall.
- Testnet exclusively for the entire MVP and every later development phase; no Mainnet/Futurenet/custom-network execution. Mainnet is rejected by the current environment and intent schemas.
- Validate external inputs before use. Set explicit payload, timeout, recursion and resource limits when relevant parsers/adapters are introduced.
- All financial comparisons use integers; JSON quantities are canonical decimal base-unit strings. No floating-point conversions.
- Intent comes from an independent declaration. An untrusted transaction cannot silently populate its own acceptance criteria.
- Never fabricate RPC output, simulation evidence, analytics or reports. Examples must be clearly labeled and must not masquerade as live evidence.
- Treat arbitrary contract events as untrusted evidence. Structural validation does not establish event truth.
- Keep requested and granted authorization distinct. Neither authorization trees nor diagnostics are complete internal execution traces.
- Keep coverage, provenance and limitations attached to the result. Partial, unsupported or unavailable analysis is never safe by default.

## Verdict semantics

| Verdict             | Meaning                                                              |
| ------------------- | -------------------------------------------------------------------- |
| `NO_FLAGS`          | No rule flags within explicit analysis coverage; no safety guarantee |
| `WARNING`           | Findings require user review                                         |
| `HIGH_RISK`         | High-risk behavior found under defined rules                         |
| `SIMULATION_FAILED` | Simulation failed; not a prediction of all future executions         |
| `INCONCLUSIVE`      | Evidence or supported coverage is insufficient                       |

The Phase 6 engine evaluates these verdicts; raw decoding, simulation and intelligence alone generate no security verdict. `SUCCESS` simulation cannot alone imply `NO_FLAGS`. Server orchestration enforces consistency between coverage, simulation status, findings, and verdict; TypeScript models alone cannot establish this invariant.

## Signing and submission threat boundary

The [14-step lifecycle](transaction-lifecycle.md) and [wallet integration](wallet-integration.md) describe the dedicated Phase 8 execution path. Current-release manual extension verification is tracked in [release readiness](release-readiness.md). Wallet APIs receive an exact reviewed unsigned transaction, never private keys. A signed response must be decoded and checked for expected payload, source, Testnet network and valid expected signatures. Reject unsupported envelope wrappers and unexpected modifications. Approval records must be transaction-specific and invalidated on session changes or stale evidence; guard asynchronous results against obsolete sessions. Disconnect clears the XORN session without promising extension permission revocation.

No-flags is no guarantee of safety. Simulation predicts against a ledger and can differ from execution. Freshness and validity criteria must be defined before enabling execution. A wallet rejection never triggers an automatic retry or submission. A transport timeout after submission is an unknown result until reconciled with the network, not permission to retry.

## Implemented controls

Strict TypeScript, Testnet-only Zod configuration, strict intent/asset schemas, canonical bounded amount strings, explicit unsupported operation type, explicit simulation outcome union, dedicated authenticated signing/submission gates separated from read-only wrappers, server-only review authentication configuration, minimal dependencies, server-allowlisted public Testnet RPC/Horizon reads, non-cached health output, and basic response hardening headers. Errors do not echo environment values. Header navigation includes keyboard focus and a skip link.

## Limits and future controls

Checksum-aware account/contract validation, runtime evidence schemas, bounded Soroban decoding, exact fees, restoration classification, freshness and restricted RPC endpoints are implemented. Supported full analysis and execution remain limited to one direct native XLM SAC transfer with source-account authorization. Arbitrary contracts, comprehensive allowances and internal traces are unsupported. Simulation predicts against a ledger and may differ from execution. XORN cannot guarantee safety or detect every smart contract vulnerability. See [the Phase 11 audit](security-audit.md) for current verification and deployment limitations.

Envelope data is processed in memory for structural decoding and is not intentionally retained or logged by XORN. Hosting/proxy request logging and retention require review before deployment. Future retention and telemetry decisions require documentation before introduction. User-installed agent skills are development tools outside application runtime; their local settings and hooks are excluded from project Git tracking.

## Reporting issues

Do not place private keys, recovery phrases, or sensitive transaction data in public issues or logs. No vulnerability-reporting mailbox has been established; maintainers must establish a private reporting channel before public launch. Do not invent a contact address or disclosure policy.

## Implemented Phase 2 controls and limits

Generated XDR graphs are bounded before recursive JSON/binary serialization, following the SDK parsing step. Text uses strict UTF-8 interpretation; invalid text remains unsupported raw evidence. Nested value coverage propagates uninterpreted children and counts unsupported argument leaves independently of operation coverage. Stream cancellation cannot delay an oversized-body response indefinitely. Inconsistent classic asset types and duplicate supported balances are rejected rather than normalized into misleading funds.

The official SDK is pinned. Pure parsing and network clients are separated; server-only markers prevent client imports of network configuration. Endpoint URLs are server-configured HTTPS allowlist literals, not request-controlled URLs. Mainnet/other passphrases are rejected. SDK HTTP requests refuse redirects, have explicit aborting timeouts and 2 MiB response limits; independent wait deadlines protect injected transports. Runtime schemas validate relevant RPC and Horizon fields before normalization. Errors never serialize raw SDK exceptions, credentials, request bodies or stacks.

Decode requests require explicit TESTNET and xdr fields, reject extras, bound streamed body bytes with or without Content-Length and impose a body-read deadline. Base64, decoded bytes, full evidence nesting/nodes and interpreted ScVal depth/nodes/bytes are bounded; malformed/unsupported/oversized cases fail explicitly. Raw XDR preserves uninterpreted security-relevant information. Do not present structurally decoded contents as protocol-valid execution or a complete vulnerability check.

Unsigned XDR does not identify its network. Supplied context affects hashing and eventual signing. Signed envelopes and authorization entries are inspection-only: signatures are not verified, authorizations are not treated as granted, contract events/arguments are not movements, and no decoding result becomes SAFE or NO_FLAGS. Coverage distinguishes unsupported operation semantics and explicitly leaves simulation/security NOT_RUN.

Horizon classic balances are totals with liabilities/trustline context, not spendable funds; spendableBalance is null. Unknown data stays unavailable, and a transport failure cannot become a zero balance or nonexistent account. Horizon does not enumerate arbitrary Soroban tokens. Phase 11 live checks verified configured public funded accounts; no private credentials were used. Offline fixtures are synthetic and never presented as actual network transactions. Future deployment still needs provider/rate/concurrency/retention review; Phase 3 adds a bounded read-only public account API; no deployment or wallet execution is added.

## Phase 3 public wallet session

Varial permission grants access to a public account, not authentication to a backend identity and not permission to sign or submit. The adapter imports the official SDK only in the browser and never calls signing, token installation or network-switch methods. Wallet-supplied endpoint URLs are ignored. Only the official Testnet passphrase permits account reads; a connected unsupported network is visibly distinct.

Only an on/off restoration preference is stored in sessionStorage. No address, balance, credential, signed transaction or approval is persisted. Cached public data is never connection proof. Permission revocation, lock/errors and changes invalidate balances. Generation guards, identity confirmation after retrieval and abort signals reject stale results; polling cannot guarantee instantaneous change detection. Future execution must independently revalidate at its own gates. Disconnect clears local data immediately and reports failed extension-side revocation; SDK revocation covers only the currently active account/network. User-initiated disconnect suppresses automatic restoration for the browser-tab session.

The public account endpoint accepts no host/network override and exposes public chain totals only. Invalid inputs and capacity limits fail explicitly, with sanitized errors and no-store responses. Process-local rate/concurrency caps are not distributed abuse protection; public deployment requires provider quotas, cross-instance limits and proxy/log retention review. No wallet permission is required by the public account endpoint. Real browser-extension compatibility must be reported separately from mocked adapter tests.

## Phase 4 construction and simulation controls

All MVP phases remain permanently Testnet-only. Environment endpoints, RPC/Horizon passphrases, wallet passphrase, SDK construction/hash/assembly context and strict API networks are separate controls. No fallback or caller-selected endpoint is accepted. Public supplied accounts do not prove ownership; anonymous build/simulate endpoints do not grant wallet access or authenticate a caller. UI construction additionally revalidates the connected wallet context.

Native SAC identity is SDK-derived, verified as built-in on-chain, and checked against seven-decimal native metadata before every build or simulation. Only a single direct positive i128 transfer between standard G-accounts, bounded by classic account int64 capacity, is supported. Signed envelopes, existing authorization entries, non-native contracts, classic operations, deployment/restoration operations and unsupported inputs fail closed for simulation while structural inspection remains available where supported. No private keys, funding, trustline creation, deployment, signing or submission is performed.

Independent intent is captured from declared form values and frozen before construction. The API checks request-to-declaration consistency but does not implement Phase 6 intent comparison or a safety verdict. Original draft and prepared unsigned transaction XDR/hashes remain distinct. Preparation records footprint, authorization and fee changes, verifies unchanged invocation/source/sequence/bounds, and never obtains authorization signatures. Legacy restore preambles and modern archived-entry indices produce RESTORE_REQUIRED with no preparation.

A bounded raw invocation-response schema runs through the public SDK HTTP response interceptor before parsing can hide missing return/auth evidence, extra results or empty restoration preambles. Normalized result validation then enforces required evidence and bounded freshness for observed outcomes. XDR graph/depth/node limits, response/body limits and upstream deadlines constrain untrusted evidence. Requested authorization roots and raw XDR are retained without recursive risk analysis. Contract events are untrusted; missing ledger changes do not mean no effects. Observed current state-change types are documented strings despite the SDK numeric declaration; accepted numeric compatibility values are retained without invented semantics.

Simulation evidence expires after sixty seconds or transaction expiration, whichever is sooner; new drafts expire after five minutes. Input changes, wallet-bound identity/network/disconnect changes and timeout/expiry invalidate prior UI evidence and cancel/discard late responses. Prepared XDR is read-only and cannot be silently edited in this phase. These controls do not satisfy future execution review requirements: exact unsigned and signed response binding and fresh evidence must be independently enforced later.

Build/assets/simulation share a process-local cap of two concurrent requests and twenty starts per minute. This is not distributed abuse protection. Public deployment still requires cross-instance/provider quota, response-retention and proxy/log review. Request data is processed transiently; no user account or simulation is persisted by application code.

## Phase 5 evidence intelligence

Phase 5 explains supported effects without verdicts, scores, intent comparison or policy evaluation. The public intelligence endpoint accepts only XDR, Testnet and an optional reviewed G-account, then obtains evidence server-side. Client-supplied simulation, asset metadata, endpoints or authorizations cannot become genuine evidence. Actual Testnet node identity and Varial passphrase enforcement remain unchanged.

Only the verified native SAC registry is live. Transfer events require the emitting contract, successful-call flag, exact topic/asset descriptor layout, addresses and non-negative i128 amount. Unknown contracts, forged events, failed/conditional execution, mint/burn/allowance events, legacy layouts and muxed maps do not become transfers. Native before/after pairs validate account identity and balances; missing halves are never zero. State deltas remain distinct evidence, not guessed transfers. Contradictions leave complete totals unknown, without duplicate event/state counting.

Gross inflow/outflow and signed net are separate exact strings. Missing/incomplete/conflicting evidence leaves complete predicted totals null. CORROBORATED means event aggregates agree with known balances, not safety or individual-call causality. Events remain untrusted until identity and semantics justify interpretation.

Source credentials derive identity from operation/transaction context. Address and V2 credentials expose nonce/expiry and unverified signature presence. Delegates and creation scopes remain unsupported. Trees are requested scopes, not granted permissions or complete execution traces. Depth8/node128/argument16 and 4KiB-per-argument/64KiB-total budgets protect decoding after existing bounded XDR parsing. No signature verification or signing is claimed.

Reports bind to original XDR, simulation UUID/hash/ledger/time, reviewed account and prepared hash. Byte comparison permits only documented assembly edits and checks exact resource/authorization/fee data. Prepared bytes were not independently simulated. Reports clear on stale or changed input. Raw evidence is referenced rather than multiplied. Numerical contract errors are not assigned guessed causes. Quotas remain process-local. No Phase 6 or execution functionality is introduced.

## Phase 6 current deterministic review

The initial security scope is an unsigned single direct native XLM SAC transfer between standard G-accounts, with one source-account requested transfer scope. All sixteen rules run with PASS/FAIL/INCONCLUSIVE/NOT_APPLICABLE outcomes. Unsupported nested/address/delegate/creation behavior stays blocked; nested scope mismatches are detected where decoded. Exact event/ledger corroboration, verified contract identity and independently supplied expectations are required. Native approve requests can be flagged when their verified interface and argument types match; comprehensive allowance state is unsupported.

Verdict precedence: confirmed HIGH/CRITICAL failure, unsuccessful simulation, incomplete evidence, other violations/warnings, then NO_FLAGS. Only fresh complete NO_FLAGS with valid independent intent and bound unsigned prepared bytes is eligible for future signing review. Phase 8 adds only supported, explicitly approved execution through trusted gates; no bypass or override is implemented. Report hashes establish local consistency only; the public API never accepts client-manufactured evidence. Future execution must revalidate on a trusted server or introduce authenticated review artifacts and independently verify the live wallet and exact signed payload.

Default freshness is less than 60000 ms, at most 12 observed ledgers of drift, a latest ledger close time within that age (up to 2 seconds future clock tolerance), and earlier intent/transaction/simulation expiration. Policies can only tighten this. Reports record the ledger check at generation; the UI expires them by time, not continuous ledger monitoring. Phase 8 rechecks ledger/network/session and source signing configuration immediately before signing and submission. RPC RECORD mode is not authorization enforcement; source-account credentials defer actual authorization to future signature verification. NO_FLAGS never guarantees execution, sequence/reserve/fee validity or safety.

The security API validates checksum addresses, contract identities, exact int64-range native amounts, uint32 fee caps, canonical decimal strings, five-minute intent lifetime and strict policy fields. Invalid/unsupported intent receives a structured request error rather than a positive review. Missing intent is valid observational mode, always ineligible. No report, simulation or eligibility is persisted or authenticated; process-local quotas and upstream proxy/retention review remain deployment limitations.

## Phase 7 authenticated server boundary (current)

Only trusted BUILD_AND_REVIEW obtains an authenticated signing-review artifact. Browser reports, unkeyed hashes and browser eligibility never authorize issuance. The HMAC binds exact prepared hash, original identity, independent intent, restrictive policy, report, source, Testnet, engine/rules, ledger/time and expiry. Missing/invalid secret, unknown latest ledger, unsupported or incomplete evidence, any blocked verdict and all Inspector requests fail closed for artifact issuance. The Inspector stays wallet-independent and inspection-only. Top-level unified eligibility is authoritative; nested engine prerequisite eligibility is not an execution permit.

The verifier authenticates bounded canonical tokens with Node cryptography, enforces strict context/versions, recomputes exact prepared unsigned hash and intent/policy fingerprints and independently refreshes actual Testnet identity/latest ledger. Expiry, simulation age/drift, close time and transaction/intent bounds are checked without renewing. Complete artifact/report bindings do not establish ownership, granted authorization, safety or future success. No wallet signature is requested and no transaction can be submitted in this phase.

The server secret stays outside frontend imports, logs and Git; runtime key shape validation cannot prove operator-generated entropy. Configure random 256-bit canonical base64url on all instances and rotate to invalidate outstanding artifacts. Tokens are authenticated but not encrypted, short-lived and reusable until expiration; no single-use claim is made. Cross-instance submission idempotency, exact signed-body/signature verification, current sequence and separate user approval remain Phase 8 prerequisites. No database has been added.

Structured logs are allowlisted operational categories only; request IDs are generated server-side. Bounded bodies/responses/deadlines, strict schemas, allowlisted RPC, bounded read retries and process-local shared quotas apply. No arbitrary client forwarding-header trust. Distributed abuse protection, hosting/proxy retention and complete extension/visual testing remain deployment/manual limitations. See [backend orchestration](backend-orchestration.md), [artifact authentication](review-artifacts.md) and [future execution](secure-execution-design.md).

## Phase 8 execution controls

Only authenticated eligible secure builds can reach separate explicit signing/submission approvals. Complete prepared-body Testnet hash binding, current source master/threshold/sequence state, exact intent/policy fingerprints, fresh verified RPC ledger/bounds/expiry and one valid source Ed25519 signature are independently checked before broadcast. Independent Soroban address/delegate authorization signing, multisig/additional signers, fee bumps and arbitrary operations are rejected. No private wallet keys are accessed; Varial signs, and signed XDR stays in memory. The SDK write method exists only in the dedicated gated execution adapter, without write retries.

Uncertain submission retains and queries its original hash. Actual matching successful RPC inclusion/result is required for confirmation; NOT_FOUND is never proof of failure. Read-only results, local metadata and client booleans cannot authorize execution. Local activity is untrusted account-scoped public metadata, never signed envelopes/artifacts. Duplicate locks/caches and quotas are process-local, not durable/distributed controls. Full reload loses the in-memory payment lock; reconcile stored hashes before another payment. Review expiry never renews, even during wallet approval. Network state can change after validation; safety and execution are never guaranteed. See secure-execution.md and manual-wallet-testing.md for limits and actual certification requirements.

## Phase 9 simulation-only Playground

The Phase 9 public Playground is simulation-only. No signing/submission, authenticated review issuance, funding, deployment or visitor wallet balances. Every response explicitly disables execution; untouched engine prerequisites are not authorization. Strict IDs, bounded JSON, verified Testnet/native SAC and account existence, immutable independent intent, honest failed/missing evidence and dedicated process-local limits apply. Unsigned XDR-only Inspector handoff transfers no approval. See [Playground security boundaries](playground.md).

## Phase 11.1 user-authored registration

Registry author authorization proves only that the author authorized storing a content fingerprint. Any author may register any fingerprint under their own address. It does not authenticate XORN provenance, verdict truth, transaction inclusion or current execution eligibility. Registration never feeds signing/submission gates. Website reads require the configured Testnet contract to match the trusted local compiled Wasm hash and schema; addresses alone are insufficient. Public ledger absence is reported ABSENT_OR_ARCHIVED/unknown, not a negative security verdict; outage is UNAVAILABLE. Credentials and artifacts are never registration arguments. Correlation of public author/fingerprint pairs, archival/rent/restoration and Testnet resets remain limitations. No administrator, upgrade/removal interface or token custody exists. CLI deployment and registration stay outside the application, separately approved.
