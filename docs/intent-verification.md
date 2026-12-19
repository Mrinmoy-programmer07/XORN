# Independent intent verification

Intent is a declaration supplied independently before interpreting transaction evidence. The Transactions form captures its own explicit recipient, amount, source, supported asset and fee cap before building XDR. The Inspector accepts manually entered source, expected asset contract, recipient, exact base-unit amount, maximum gross outflow and fee, without auto-populating those expectations from decoded XDR. The fixed native asset identity is a supported-registry selection, not evidence of what the user intended.

No intent is a valid observational request, but cannot produce intent verification, NO_FLAGS or signing-review eligibility. Invalid/unsupported intent is rejected, not silently converted to observation or reconstructed from XDR. Declaration is not proof of account ownership, authenticity or benign behavior.

## Schema 1.1

The security schema extends the existing builder intent snapshot: UUID `id`, `schemaVersion: "1.1"`, `network: "TESTNET"`, checksum-valid G `sourceAccount`, `action: "CONTRACT_INVOCATION"`, `intendedAction: "TOKEN_TRANSFER"`, `expectedAsset` (NATIVE or checksum-valid CONTRACT identity), `expectedRecipients`, `expectedAmount`, `maximumOutflow`, optional `minimumReceipt`, `permittedContracts`, `permittedAuthorizationActions: ["transfer"]`, required `maximumFee`, `tokenDecimals: 7`, `createdAt` and `expiresAt`.

Native amounts are canonical integer base-unit strings bounded by positive int64 for the exact amount and nonnegative int64 for caps/receipt. No floating point, exponents, leading zero variants, rounding or unit inference. Fee cap is a canonical nonnegative uint32 stroop string. Exact amount must not exceed maximum outflow; optional minimum recipient receipt must not exceed exact amount. Expected asset contract must be permitted. Recipient/contract sets cannot duplicate values. Intent lifetime must be positive and at most five minutes; engine checks it against review time. Unsupported actions/classic/muxed/delegate semantics are rejected or remain explicitly outside eligible scope.

`minimumReceipt` means the summed supported native transfers from the intended source to permitted recipients, not source-account inflow or a swap/slippage quote. Initial eligible scope contains a single direct transfer. Additional policy restrictions intersect intent. Policy cannot authorize a recipient/amount/action forbidden by intent.

The old unsigned builder still accepts its earlier snapshot shape and optional fee for backward-compatible construction/simulation. Security review additionally requires schema 1.1 expiration/action data and an explicit maximum fee. The browser instructs a user with no fee cap to capture a new declaration. It never silently assigns a fee cap or derives trusted expectations from the transaction.

## Immutability and canonical fingerprints

Runtime validation makes a fresh copy, freezes the snapshot plus its nested asset and arrays, and fingerprints that copy. Mutating caller data does not alter the reviewed declaration. Browser edits clear pending reports/requests; changed wallet/account/network clears only the secure transaction workflow, not unrelated Inspector analysis.

Canonical serialization uses JSON scalar encoding, recursively sorts object keys by JavaScript UTF-16 ordinal order, omits absent object properties, preserves ordinary array order, and sorts serialized entries only for explicitly unordered sets: expectedRecipients, permittedContracts, permittedAuthorizationActions, allowedRecipients, allowedAssets, allowedContracts, allowedAuthorizationActions and requiredCoverage. Inputs contain bounded JSON values and finite integers. Arrays with semantic order, including authorization arguments/evidence, retain order. SHA-256 hashes UTF-8 canonical bytes. Sorted set order does not alter meaning; different amount, source, expiration or policy changes its fingerprint.

Policy and full normalized simulation receive separate fingerprints. Report ID hashes every report field except `id`, including explicit generation time and bound artifact metadata. Rule/finding outputs are deterministic for the same validated evidence, time and configuration. Simulation UUID and timestamps are explicitly nondeterministic metadata supplied by the actual pipeline.

Unkeyed hashes detect local consistency, not who created a declaration/report. Nothing stored in the browser is a trusted execution authorization. Future signing must rerun trusted server checks or verify authenticated review artifacts, exact prepared bytes and current wallet identity; Phase 6 implements no signing or submission.

## Manual demonstration

On Transactions, connect Varial yourself to Testnet, enter the supported recipient/amount and an explicit fee cap, confirm declaration, build, then select Simulate and Verify. Inspect expected/observed effects, all rules, findings, requested scopes, evidence and expiry. Signing stays unavailable.

On Inspector, paste a fresh original unsigned native-transfer XDR, decode, then Analyze Security for observational mode. For intent verification, enable separately declared expectations and enter values independently. One XLM equals 10000000 base units. Select Simulate and Verify. Lower the declared maximum/exact amount or independently declare a different controlled recipient to demonstrate genuine evidence mismatches; changing expectations invalidates the old review. Never modify RPC responses to manufacture a live result.

Change XDR/intent/account/network or wait for expiry and confirm old results disappear. Exported JSON is evidence for inspection, not an authenticated Phase 8 execution permit. See IMPLEMENTATION.md for actual live and mocked verification results and remaining manual gaps.

## Phase 7 integration

Transactions now offers Simulate and Verify directly from the independent declaration form through unified BUILD_AND_REVIEW; the older Build and Simulate remains available without security approval. Inspector uses wallet-free INSPECT_XDR and is always inspection-only. Unkeyed report JSON remains evidence, while eligible secure server reviews can additionally issue HMAC artifacts; see review-artifacts.md for exact binding, freshness, secret setup and replay limits.
