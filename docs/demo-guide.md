# Phase 9 Playground walkthrough (historical)

For the current full-product demonstration, use [DEMO.md](DEMO.md). This guide records the narrower Phase 9 walkthrough.

Prerequisite: the operator completes [Testnet setup](testnet-setup.md) and checks `/api/playground/health`. No visitor registration, extension installation, wallet connection or funding is needed. Keep the default lime/cyan appearance; global Varial controls are optional and unrelated to the examples.

1. **0:00-0:40 — Legitimate payment.** Open `/playground`. Read the simulation-only boundary and independent 10 XLM expectation. Choose Legitimate payment and Run live scenario. Read actual NO_FLAGS only if real evidence supports it; point out ledger, timestamp, expected versus actual comparison and the statement that no verdict guarantees safety. This does not send 10 XLM.
2. **0:40-1:20 — Excessive transfer.** Select Excessive transfer and run. Compare independently declared 10 XLM maximum with actual 100 XLM construction and predicted gross outflow. Show XORN-001 and the 90 XLM difference. Select Unexpected recipient if desired; actual recipient B is compared with independently expected A.
3. **1:20-1:50 — Authorization.** Run Unexpected authorization. The restrictive declaration permits no actions while the real native SAC simulation requests transfer authorization. Expand the requested tree and XORN-004. Explicitly say this is requested scope, not a granted permission, signature or token allowance exploit.
4. **1:50-2:20 — Failure and integrity.** Run Failed transaction to show the observed total-plus-one attempt and actual failed RPC result, without guessing an opaque error's cause. Run Review tampering: read original/modified hashes, original valid binding and modified rejection. This is a local consistency demonstration, not an authenticated execution approval.
5. **2:20-3:00 — Evidence export.** Expand coverage/diagnostics and raw details, copy or download report JSON. Open in Inspector: only unsigned XDR is transferred and further inspection is explicit. There is no Playground sign/submit action. Return and use Run again for a fresh observation.

If live prerequisites fail, show the real error and setup instructions. Do not describe a teaching target as an actual result, use screenshots as fresh evidence, or substitute synthetic tests for the network. A baseline-invalid tampering example is inconclusive about that comparison. Old evidence remains a dated observation and never authorizes execution.

The six successful real simulation observations from 2026-12-18 are recorded in IMPLEMENTATION.md. No new blockchain transaction was signed or submitted during Phase 9. Optional recorded replay, custom Rust contracts, deployment and advanced authorization remain deferred. This is a historical Phase 9 record; later SDK and release work is documented in IMPLEMENTATION.md.
