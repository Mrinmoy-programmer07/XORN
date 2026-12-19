# Secure execution design and implemented boundary

Phase 7 supplies authenticated review artifacts. Phase 8 implements the narrow gated execution flow in [secure execution](secure-execution.md): explicit Varial envelope signing, trusted exact-body/signature/account validation, separate Testnet submission approval, bounded confirmation and real receipts. Inspector remains inspection-only. Phase 9 is not authorized.

Authenticate the complete prepared body and independent intent/policy; recheck current Testnet identity/ledger/sequence/thresholds and expiry; never mutate after review or automatically execute. RECORD simulation is not authorization enforcement. Independent Soroban address/delegate signing remains unsupported and blocked.

The original design proposed durable cross-instance idempotency. The Phase 8 brief permits lightweight process-local controls with honest disclosure and no database. This implementation locks same-hash requests and caches bounded hash/results in one Node process. Artifacts remain reusable until expiry. No distributed single-use enforcement or global duplicate-payment guarantee is claimed. Network hash/sequence semantics and original-hash reconciliation complement these limited controls.

See [lifecycle](transaction-lifecycle.md), [API](api-reference.md) and [manual wallet verification](manual-wallet-testing.md). Mocked, real read-only and manual transfer evidence are recorded separately in IMPLEMENTATION.md. Manual wallet signing and confirmed transfer remain required for full Phase 8 certification.
