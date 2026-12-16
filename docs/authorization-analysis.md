# Authorization analysis - Phase 5

## Provenance and mode

The existing real RPC adapter explicitly calls simulateTransaction with record auth mode. Simulation retains requested authorizationMode RECORD; injected/older transports without a declared mode remain UNKNOWN. This mode is not silently changed. Recorded requirements are not granted permissions, successfully verified signatures or execution readiness.

Installed SDK17.5.0 generated SorobanCredentials, SorobanAddressCredentials, SorobanAuthorizedInvocation and SorobanAuthorizedFunction definitions were checked against [protocol XDR](https://github.com/stellar/stellar-xdr/blob/curr/Stellar-transaction.x) and [RPC simulation documentation](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction). No signing or authorization-enforcement method is called.

## Credential handling

- Source-account credentials contain no standalone address. The analyzer derives the effective operation source from the original transaction, falling back to transaction source.
- Address and AddressV2 variants use the installed shared address credential structure: address, exact signed nonce string, signature-expiration ledger and ScVal signature. Void/empty-vector signatures are ABSENT; any other representation is PRESENT_UNVERIFIED. No validity or grant claim follows.
- AddressWithDelegates is an installed protocol variant, deliberately marked UNSUPPORTED. Its raw entry and root scope remain inspectable; delegated identity/permission semantics are not invented. Unknown/malformed XDR also remains unsupported with its raw reference.

Each entry preserves ordering, stable ID, authorizer/provenance, credential type/state, nonce/expiry when available, root scope, evidence IDs and limitations.

## Bounded requested-scope trees

ContractFn scopes decode the exact address, function name and bounded ScVal arguments. Child ordering and parent IDs are retained; authorizing identity is inherited from the entry. Contract-creation and V2-creation scopes remain unsupported, with children/raw evidence preserved where within limits. They are never executed.

Limits: maximum root depth8 (root0), 128 nodes across all entries,16 arguments/node,4KiB per raw argument and64KiB total argument payload. Existing envelope/evidence transport, byte, depth and node bounds still apply. Limit violations mark the entry unsupported and preserve its raw evidence instead of showing a deceptively complete truncated tree. Binary parsing occurs through the installed SDK before typed-object traversal; this is not a complete hostile-parser sandbox.

The recursive React details component expands/collapses individual scopes, copies contract addresses and supported decoded arguments, and links to supporting raw entries. An authorization tree is a requested scope tree, not the complete internal execution trace. The contracts summary lists supported scopes rather than every executed contract.

## Recognized permission actions

Only a verified supported contract's transfer invocation with three verified address/address/i128 arguments is recognized as a token permission action. It remains REQUESTED_INVOCATION_ONLY. General functions are still structurally decoded, but a function called transfer on an unknown contract does not establish a token action.

transfer_from, approve, predicted allowance changes and previously existing allowances are UNSUPPORTED in this first integration. The current Phase 4 pipeline does not generate or simulate approval transactions, and no live allowance evidence was verified. No authorization request is labelled a vulnerability or given a risk score.

The summary records entries, identities, supported scope contracts, recognized actions, roots, nested-node count, unsupported entry count, completeness and limitations. Complex nested scenarios, delegated/creation variants and limits are deterministic synthetic SDK fixtures. Live direct native transfer source credentials are verified; complex contract scenarios remain pending the separately authorized Phase9 demonstration work. No deployment occurs in Phase5.
