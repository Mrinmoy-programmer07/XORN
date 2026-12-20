# Verified registry deployment and reproduction runbook

Current instance: `CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE`. Independently verified against Testnet and the exact local Wasm. **Do not redeploy this instance by repeating the instructions.** The commands below document the completed manual workflow and support a future separately approved reset/recovery. Demo registration is still a separate approval.

**Deployment VERIFIED: `CBVQYBECWUP55K3Z4JRE6GHD3FDRY7QHSZ3M73NLUZT2RKFFUZFNKSLE`. Creation transaction `09007859d1fba12570f749220951af8b5e3052b60c7bf4dd009c42a4f3aa80bd`. No demo registration is claimed.** The local contract/tests/build are prepared. The user approved deployment of the exact Wasm after testing and chose to execute it manually. The assistant has not deployed anything; demo registration is still separately unapproved. Never fabricate a manifest address or reuse another application's contract.

## Tools and signing prerequisite

Verified locally: Rust1.100.1, Cargo1.100.1, Stellar CLI30.1.0, Soroban SDK30.1.0, wasm32v1-none. Windows uses Ubuntu WSL. Native Windows tools were absent; WSL build-essential/pkg-config/libssl-dev and the single Rust toolchain were installed, official CLI prebuilt archive verified against its GitHub SHA-256. No CLI identity was configured when checked.

The initially supplied public address was `GDC347XD3YFOE4V53HZUEEXCBRL3AUAASZE7U6WPBFKHVXWRZBXI2YY5`. The actual verified deployer is the separately created CLI account `GDGEDPM2LD5QX3KNIWIHB7OU63R3D5TEIJEZGJTPR44XQSBUZR6N6TQM`. A public address alone cannot sign. Future deployment/recovery requires a privately configured developer-controlled CLI identity and new approval. Never paste a secret/recovery phrase into chat or put one in application env. Inspect `stellar keys --help` locally; only share alias/public address. Do not let the assistant read identity files. Confirm `stellar keys address YOUR_ALIAS` matches the intended public account before any approved write. If no identity controls that account, choose a separately authorized developer account rather than importing a website wallet through chat.

## Build and approve exact bytes

From contracts/xorn-registry:

```sh
cargo test --locked
cargo fmt --check
stellar contract build --manifest-path Cargo.toml --out-dir target/wasm
sha256sum target/wasm/xorn_security_registry.wasm
```

Prepared Wasm SHA-256: `e6b431da9ceb3c0fad708ede0e3fe53d304772bfa968b4f83e88aff2ea02104a`,3532 bytes. Confirm no source/build drift. Approval must cover upload/instance creation fees on Testnet for these exact bytes and the selected public deployer. No approval for Mainnet, funding, registry registration or future transfers is inferred.

The following CLI30.1.0 deploy/fetch/invoke flags were checked with installed --help. Use the official Testnet RPC URL/passphrase explicitly to avoid an alias selecting another network. Run outside any directory that auto-loads untrusted dotenv settings; do not use verbose output that might expose transaction payloads. Store public outputs only. The alias option overwrites an existing contract alias, so check locally before choosing xorn_registry.

After **explicit deployment approval only**, using your private local CLI identity:

```sh
stellar contract deploy --wasm target/wasm/xorn_security_registry.wasm --optimize=false --source-account YOUR_ALIAS --rpc-url https://soroban-testnet.stellar.org --network-passphrase 'Test SDF Network ; September 2015' --alias xorn_registry
```

Do not run this with a bare public source and expect signing. Do not expose private material as a command argument. --optimize=false preserves the already optimized approved artifact. Capture the actual public contract ID; capture transaction hash/ledger/time only if available, otherwise leave those fields null. The command may involve code upload and instance creation. The user subsequently performed this deployment manually; the assistant performed read-only verification.

## Independently verify before configuring

Use official SDK checksum validation on the returned C-address, verify getNetwork passphrase against Networks.TESTNET, then fetch actual on-chain code:

```sh
stellar contract fetch --id ACTUAL_CONTRACT_ID --rpc-url https://soroban-testnet.stellar.org --network-passphrase 'Test SDF Network ; September 2015' --out-file target/wasm/onchain.wasm
sha256sum target/wasm/onchain.wasm
stellar contract invoke --id ACTUAL_CONTRACT_ID --source-account YOUR_PUBLIC_ADDRESS --rpc-url https://soroban-testnet.stellar.org --network-passphrase 'Test SDF Network ; September 2015' --send no -- version
```

Require identical Wasm SHA-256 and version1. Independently read the contract instance/code through verified RPC; CLI simulation is not transaction inclusion. Update deployments/testnet.json with real address, available public hashes/ledger/times/deployer, verification status and actual Testnet explorer URL only after evidence exists. No fabricated fields. Configure XORN_REGISTRY_CONTRACT_ID server-side; restart the app and check /api/registry/info reports AVAILABLE/version1 with the same code hash. The app pins the manifest hash even if a configured address differs from an as-yet-pending manifest; once an address is recorded, it must match too.

## Separately approved demo registration

Select a non-sensitive real report and compute fingerprintRegistryReport(report).hex locally. Preserve the report off-chain. **Request separate approval** for one author/fingerprint registration; never silently register the report after deploy. With the approved CLI identity controlling author:

```sh
stellar contract invoke --id ACTUAL_CONTRACT_ID --source-account YOUR_ALIAS --rpc-url https://soroban-testnet.stellar.org --network-passphrase 'Test SDF Network ; September 2015' --send yes -- register_review --author YOUR_PUBLIC_ADDRESS --fingerprint APPROVED_HEX_FINGERPRINT
stellar contract invoke --id ACTUAL_CONTRACT_ID --source-account YOUR_PUBLIC_ADDRESS --rpc-url https://soroban-testnet.stellar.org --network-passphrase 'Test SDF Network ; September 2015' --send no -- get_review --author YOUR_PUBLIC_ADDRESS --fingerprint APPROVED_HEX_FINGERPRINT
```

Verify author/fingerprint/ledger/timestamp/schema from committed network data and capture public transaction hash if available. An authorized repeat returns the original record with no new event; do not submit a duplicate just to test without explicit approval (it still costs fees). Verify incorrect fingerprint via --send no or the read-only website; empty direct ledger reads remain ABSENT_OR_ARCHIVED. Authorization simulations/mocks do not prove wallet integration. No full report/artifact/signed XDR should be published.

## Integration checks and recovery

Set public XORN_REGISTRY_LIVE=1, XORN_REGISTRY_CONTRACT_ID, XORN_TEST_BASE_URL and (after approved registration) XORN_REGISTRY_TEST_AUTHOR/FINGERPRINT. Run `npm run test:stellar:live`; the two registry tests skip without these prerequisites and must be reported as skipped, not passing chain verification. Existing read-only suites remain independent.

Persistent records/code/instance can expire; maintain TTL/rent with separately approved official tooling. Archived lookups may require restoration, which XORN does not perform. After Testnet reset, mark the manifest unavailable/pending, rebuild/approve redeployment and update configuration; old registrations are not assumed present.

## Copyable WSL steps for the selected manual workflow

These create a dedicated CLI-only Testnet deployer; do not import your Varial phrase. All identity files stay outside the repository. Execute commands yourself, without sharing key/seed output.

1. In PowerShell run `wsl -d Ubuntu`, then in Ubuntu:

```sh
export PATH="$HOME/.cargo/bin:$HOME/.local/bin:$PATH"
cd /mnt/c/Users/DELL/Desktop/Stellar/contracts/xorn-registry
XORN_CLI_DIR="$HOME/.config/xorn-testnet"
XORN_TESTNET_RPC="https://soroban-testnet.stellar.org"
XORN_TESTNET_PASSPHRASE="Test SDF Network ; September 2015"
mkdir -p "$XORN_CLI_DIR"
chmod 700 "$XORN_CLI_DIR"
```

2. Generate a new local identity (do not use --overwrite), manually fund it on Testnet and print its public address:

```sh
stellar keys generate xorn_registry_deployer --config-dir "$XORN_CLI_DIR"
stellar keys fund xorn_registry_deployer --config-dir "$XORN_CLI_DIR" --rpc-url "$XORN_TESTNET_RPC" --network-passphrase "$XORN_TESTNET_PASSPHRASE"
stellar keys public-key xorn_registry_deployer --config-dir "$XORN_CLI_DIR"
```

Generation/funding flags were verified with CLI30.1.0 help; these commands have not been run by the assistant. If the alias already exists, stop and check its public address instead of overwriting. The source is this new CLI account, not the previously supplied Varial account. Never share/read the identity file in chat.

3. Recheck the reviewed artifact; stop if tests/hash differ:

```sh
cargo test --locked
sha256sum target/wasm/xorn_security_registry.wasm
```

Expected hash e6b431da9ceb3c0fad708ede0e3fe53d304772bfa968b4f83e88aff2ea02104a. Rebuild if the artifact is absent, then verify the same hash before continuing.

4. Execute the approved deployment (pays Testnet deployment fees):

```sh
stellar contract deploy --wasm target/wasm/xorn_security_registry.wasm --optimize=false --source-account xorn_registry_deployer --config-dir "$XORN_CLI_DIR" --rpc-url "$XORN_TESTNET_RPC" --network-passphrase "$XORN_TESTNET_PASSPHRASE" --alias xorn_registry
```

5. Copy the actual returned C-address into this local variable, replacing the placeholder; do not use an asset address:

```sh
XORN_REGISTRY_ID='PASTE_THE_RETURNED_C_ADDRESS'
stellar contract fetch --id "$XORN_REGISTRY_ID" --config-dir "$XORN_CLI_DIR" --rpc-url "$XORN_TESTNET_RPC" --network-passphrase "$XORN_TESTNET_PASSPHRASE" --out-file target/wasm/onchain.wasm
sha256sum target/wasm/onchain.wasm
stellar contract invoke --id "$XORN_REGISTRY_ID" --source-account xorn_registry_deployer --config-dir "$XORN_CLI_DIR" --rpc-url "$XORN_TESTNET_RPC" --network-passphrase "$XORN_TESTNET_PASSPHRASE" --send no -- version
```

Require the same Wasm hash and version1. Share only the public C-address and any public deployment transaction hash. The assistant can then independently verify Testnet state, update the manifest and public app configuration, and enable the read-only lookup. Do not run register_review yet; that is a separate approval step after choosing a non-sensitive report fingerprint.
