# XORN Security Attestation Registry

A user-authored, Testnet-only Soroban fingerprint registry. **Verified Testnet deployment: `CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE`.** No demonstration registration has been authorized or claimed. Public status: [manifest](deployments/testnet.json).

## Reproducible build

Pinned Rust1.100.1, Soroban SDK30.1.0, included Cargo.lock, target wasm32v1-none; locally verified Stellar CLI30.1.0. In this Windows workspace, Rust/CLI run in Ubuntu WSL. From this directory with the tools on PATH:

```sh
cargo test --locked
cargo fmt --check
stellar contract build --manifest-path Cargo.toml --out-dir target/wasm
```

Or from the repository root in Linux/WSL: `bash scripts/check-registry.sh test`, `fmt`, `build`. The helper puts compilation cache outside the Windows mount and copies final Wasm into `target/wasm/xorn_security_registry.wasm`. Install only the pinned Rust version and wasm32v1-none target; no Docker required. Never add CLI identity files to this project.

Actual local optimized Wasm:3532 bytes; SHA-256 `e6b431da9ceb3c0fad708ede0e3fe53d304772bfa968b4f83e88aff2ea02104a`. It exports constructor plus four public methods; rebuild and compare before approving deployment. Binary outputs and test snapshots are ignored; source/lockfile are retained.

## Interface and data

- `register_review(author: Address, fingerprint: BytesN<32>) -> ReviewRecord`: author.require_auth() runs before all storage checks. Key is persistent `DataKey::Review(author,fingerprint)`. Creates author/fingerprint/ledger/u64 timestamp/schema_version1; duplicate returns the original unchanged, emits no new event and does not renew lifetime. Unauthorized duplicates fail too.
- `get_review(author,fingerprint) -> Option<ReviewRecord>`: public accessible-state lookup, no authorization or lifetime mutation.
- `verify_review(author,fingerprint) -> bool`: accessible-state existence only. This is not report authenticity, endorsement or execution permission.
- `version() -> u32`:1. Constructor also stores instance DataKey::Schema1 for a fixed-schema ledger reader.

Every entry point, including constructor, checks env.ledger().network_id() against SHA-256 of the official Stellar Testnet passphrase. No token, custody, transfer, administrative update, delete, upgrade or arbitrary invocation function exists. Each author/fingerprint pair has its own key; the same fingerprint can be independently registered by different authorized authors.

A structured ReviewRegistered event has author/fingerprint topics and ledger/timestamp/schema data. It is emitted only on first successful registration. No reports, secrets, signatures or execution artifacts are event/registration arguments.

## Lifetime and limitations

On new registration, persistent TTL and contract instance/code TTL are extended through official storage APIs toward min(172800 ledgers, network maximum), using half that target as the extension threshold. Ledger duration varies; this is not permanent availability. Public reads and duplicates do not extend TTL. Operators must maintain code/instance/record lifetime and pay rent/transaction fees through separately approved official tooling.

Persistent state archives rather than being freely overwritten after expiry. Depending on network/SDK access, an archived footprint requires restoration; a failed or conditional lookup must not mean false. The application direct ledger reader reports absent-or-archived as unknown and never restores. Network resets remove Testnet availability; redeploy/reconfigure only with approval and update the manifest. Records have no authorized update/delete path, but availability and Testnet survival are not immutable guarantees.

Rust tests use the official native test environment and synthetic author authorization; they are not actual wallet or blockchain evidence. See [registry security](../../docs/security-registry.md) and [deployment guide](../../docs/contract-deployment.md).

## Verified deployment

Creation transaction `09007859d1fba12570f749220951af8b5e3052b60c7bf4dd009c42a4f3aa80bd`, ledger6334957,2026-12-19T16:40:40Z; deployer `GDGEDPM2LD5QX3KNIWIHB7OU63R3D5TEIJEZGJTPR44XQSBUZR6N6TQM`. Official Testnet RPC independently verified the successful creation/returned address, stored Schema1 and exact3532-byte Wasm hash. Read-only version simulation returned1 at6334984. No signing/broadcast by the assistant; deployment was performed manually by the user.
