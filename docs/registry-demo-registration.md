# Approved registry demonstration: registered and verified

The user approved **one** Testnet registration of the exact pair below on December 20, 2026 and executed it manually from their own CLI identity. Transaction `3345c48f73f80e8eac764fb2af4da6d092f5151d94d2c99f2adf7649377dbbd4` succeeded at ledger 6352546 (2026-12-20T17:06:26Z). It was independently verified read-only: direct RPC shows a single `register_review` invoke on the registry with exactly the approved author and fingerprint, signed by the author, returning record ledger 6352546 / schema 1; the public `POST /api/registry/verify` on https://xorn.vercel.app returns `REGISTERED` with matching fields; and the live registry suite passed (3 passed, 1 skipped probe). **The approval is now used. Do not run the command below again** or register another report under it. Registration records authorship only; it does not certify safety or permit execution.

| Field                     | Approved value                                                                             |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| Registry                  | CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE                                   |
| Author                    | GDGEDPM2LD5QX3KNIWIHB7OU63R3D5TEIJEZGJTPR44XQSBUZR6N6TQM                                   |
| Fingerprint               | 8d6b8cc468e8ddc9329d4e3861f642f100805ba8d61ef52bd4b3dbca150c316f                           |
| Fingerprint format        | XORN_REGISTRY_REPORT_V1, computed by fingerprintRegistryReport                             |
| Actual report observation | Ledger 6347747, 2026-12-20T10:26:32.754Z                                                   |
| Report source             | Real public-host legitimate-payment Playground simulation; NO_FLAGS within supported scope |
| Original hash             | 38fcad889d49aabe88f7858d16b98ea97772fa847e272c0413ef3d2e5cdf7408                           |
| Prepared hash             | 43d28ef7a7cd3c0a7cbbf89a00a3ed8c2b82faf329ba6fc79b4d9c147acd5870                           |

This report is separate from the confirmed 20-base-unit transfer. The report's full/canonical content stays off-chain in the local ignored review directory. Registration records author/fingerprint/time; it does not certify safety, renew a review or permit execution. Tests/build and contract identity were verified before approval. Only registry transaction/storage fees are authorized, not token transfers, funding or another deployment.

## Run privately in Ubuntu/WSL

Use the same existing identity used to deploy. Never share its files, keys or recovery phrase. This command checks its public address before invoking the one approved registration:

```bash
export PATH="$HOME/.cargo/bin:$HOME/.local/bin:$PATH"

if [ "$(stellar keys public-key xorn_registry_deployer --config-dir "$HOME/.config/xorn-testnet")" = "GDGEDPM2LD5QX3KNIWIHB7OU63R3D5TEIJEZGJTPR44XQSBUZR6N6TQM" ]; then
  stellar contract invoke \
    --id CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE \
    --source-account xorn_registry_deployer \
    --config-dir "$HOME/.config/xorn-testnet" \
    --rpc-url https://soroban-testnet.stellar.org \
    --network-passphrase 'Test SDF Network ; September 2015' \
    --send yes \
    -- register_review \
    --author GDGEDPM2LD5QX3KNIWIHB7OU63R3D5TEIJEZGJTPR44XQSBUZR6N6TQM \
    --fingerprint 8d6b8cc468e8ddc9329d4e3861f642f100805ba8d61ef52bd4b3dbca150c316f
else
  echo "Stopped: CLI author does not match the approved address."
fi
```

If your actual alias differs, verify its public address privately before changing only the alias. Do not generate/import a new identity or fund an account as part of this step. If a send times out ambiguously, retain its original hash and check network status; do not automatically repeat the write.

## Verify after actual submission

Share only the public transaction hash or safe error. In [public Settings](https://xorn.vercel.app/settings#security-registry), enter the approved author/fingerprint and choose Verify Registration. Require actual REGISTERED status and matching record fields; ABSENT_OR_ARCHIVED is not positive evidence. Independently verify the successful transaction, contract/function/arguments/author signature, record ledger/timestamp/schema and public API response before updating release status.

After positive state exists, set public XORN_REGISTRY_TEST_AUTHOR/FINGERPRINT and run the live registry suite against https://xorn.vercel.app. A skipped test or unsigned simulation must not be counted as committed record verification. See [deployment runbook](contract-deployment.md) for recovery/archival limits.
