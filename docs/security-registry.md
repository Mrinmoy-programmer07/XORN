# Security Registry - Phase 11.1

**Deployment status: VERIFIED on Stellar Testnet. Contract: `CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE`.** The registry is a user-authored content commitment system, not an official XORN attestation issuer. Any author can authorize any fingerprint under their own address. Registration does not prove XORN produced the report, the verdict is truthful, a transaction executed, a review is fresh or a transaction is safe/eligible.

## Contract and fingerprint

Source: contracts/xorn-registry/src/lib.rs. Pinned SDK30.1.0/Rust1.100.1, Cargo.lock included. The four methods are register_review/get_review/verify_review/version. Native author.require_auth() guards registration, including duplicates. Persistent keys contain both author and32-byte fingerprint. Original records survive duplicate calls unchanged; no privileged mutator/upgrade/token path exists. Reads require no authorization.

`fingerprintRegistryReport` in src/core/registry/fingerprint.ts validates a domain SecurityReport and reuses deterministic canonical serialization/SHA-256. Format XORN_REGISTRY_REPORT_V1 binds TESTNET, report schema1.0, engine1.0.0, original/simulated/prepared transaction identities and validated report contents, including restrictive normalized policy. It omits existing report ID, wallet context and eligibility; unknown wrapper fields are discarded by schemas. Output hex is64 lowercase characters and bytes is exactly32 bytes. It is deliberately different from the existing report ID or HMAC review artifact. Reordering object keys/declared sets is canonical; semantic report changes produce another commitment.

Only author and fingerprint enter registration. Full report/canonical content stays off-chain. Do not pass a unified review wrapper, credentials or signed XDR. Public fingerprints/author pairs are linkable and guessable low-entropy report content may be correlated. This is not encryption or confidential storage. The utility does not turn a client-authored report into authenticated evidence.

## Application reads

Settings contains Security Registry at `/settings#security-registry`. It shows verified contract identity/version/ledger with copy/explorer actions only after real identity checks. The public form accepts an account or contract author address and a32-byte lowercase hex fingerprint, without wallet connection. No registration/signing/submission UI is added.

`GET /api/registry/info` returns fixed registry name, TESTNET, configured address, availability, actual verified version/Wasm identity/ledger when available and limitations. Missing configuration is NOT_CONFIGURED; bad identity/configuration or RPC outage is UNAVAILABLE. Neither is a deployed-contract claim.

`POST /api/registry/verify` accepts strictly `{author,fingerprint}` only. It validates addresses/checksums, hex, streamed2KiB body and existing process-local transaction quotas. Extra network/contract/eligibility fields fail. Responses are uncached correlated existing API envelopes. There is no execution artifact or generic call interface.

The reader reuses the existing official Stellar SDK/RPC adapter, verifies Testnet identity and configured contract instance against the trusted manifest's **locally built Wasm hash**, then checks instance Schema1. Records are read with exact persistent author/fingerprint keys and strict field/identity/type/ledger checks. It does not construct or simulate a transaction. `getVersion`, `getReview`, `verifyReview` are reusable methods; version comes from the matching contract's constructor schema marker. The contract's public version method is tested independently by Rust.

REGISTERED means a matching accessible record exists (exists:true). Empty ledger results are ABSENT_OR_ARCHIVED (exists:null), because RPC cannot establish whether that key never existed or archived. Outage/malformed/stale/mismatched evidence is UNAVAILABLE (exists:null). No empty/error response becomes verified absence, safety or zero risk. This consciously conservative API differs from the contract's bool getter under accessible state.

## Lifetime and trust

New records target172800 ledgers capped by network max TTL. Reads/duplicates do not renew. Persistent archival, instance/code availability, rent, restoration and resets are explicit limits; the app never automatically restores. Host/provider remain trusted observations, not independently verified consensus proofs. Wasm matching identifies code; it does not professionally certify that code or its reports. A reset may require a new approved deployment/address and new registrations.

The existing native-XLM-only execution rules/artifact/signature gates are unchanged. Registry records are never consulted for eligibility. Optional wallet registration is deferred because arbitrary registry invocation lies outside the audited transfer scope. Developer CLI registration/deployment are separately approved operator actions, never application credential paths.

Official references: [authorization](https://developers.stellar.org/docs/learn/fundamentals/contract-development/authorization), [storage and archival](https://developers.stellar.org/docs/build/guides/storage/choosing-the-right-storage), [deployed-contract verification](https://developers.stellar.org/docs/build/guides/conventions/verify-deployed-contract). Local byte-hash comparison is not a published source-build attestation or professional audit.

## Actual deployment verification

User-executed upload9207346868d4f95d99ead1cb17c9c976f4a9bcef97376c54900f7c60dcc406df succeeded at6334956; creation `09007859d1fba12570f749220951af8b5e3052b60c7bf4dd009c42a4f3aa80bd` succeeded at6334957 (2026-12-19T16:40:40Z). Independent RPC verification matched returned address, contract instance Schema1, stored Wasm hash and actual downloaded3532-byte code SHA-256. Version simulation returned1; it did not sign/submit. XORN_REGISTRY_CONTRACT_ID is configured locally with this public address. Demo registration remains separately unapproved; no registered record is invented.
