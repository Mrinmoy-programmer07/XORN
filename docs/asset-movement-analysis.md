# Asset movement analysis - Phase 5

## Supported identity and scope

The live registry contains only the verified Stellar Testnet native XLM SAC. Runtime identity derives from the official SDK with Networks.TESTNET and is verified on-chain before simulation. The same verified metadata is retained on that simulation and used by all analyzers. A symbol, function name or event descriptor alone cannot establish asset identity. Classic wallet totals are not an additional verified SAC registry. Other tokens remain unsupported in the public workflow.

Sources checked: [SAC semantics](https://developers.stellar.org/docs/tokens/stellar-asset-contract), [CAP-0067 unified asset events](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0067.md), [SEP-41](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0041.md), installed SDK17.5.0 generated XDR classes and actual protocol30 Testnet responses.

## Event interpretation

The bounded decoder reads raw DiagnosticEvent XDR, its successful-call flag and emitting ContractId. It interprets only a successful contract event from a verified supported asset. Current native SAC transfer layout is four topics: transfer symbol, ordinary sender address, ordinary recipient address and verified asset descriptor string native; data is a non-negative i128 quantity. Amounts remain exact base-unit strings and use the known seven-decimal native precision.

Live audit at ledger6285705 on 2026-12-16T20:16:23.647Z observed this exact layout. Modern muxed recipient map data, legacy three-topic SAC events and unknown layouts remain explicitly unsupported. A separate SEP41 three-topic layout is available only to pure analyzer tests with an explicitly supplied verified fixture registry; it does not add live token support. Unknown or forged token-like contracts, malformed addresses/quantities, mint/burn/clawback/allowance events and failed-call wrappers never become transfers. Failed or restoration-dependent simulations expose diagnostics without successful movement predictions.

Movement IDs include simulation/event position. Identical repeated events remain separate movements; no value-based deduplication occurs. Every row records verified identity/contract/symbol/issuer/precision, sender/recipient, exact/human amount, direction relative to the reviewed account, evidence IDs and confidence explanation.

## Native ledger corroboration

Only complete native AccountEntry before/after pairs are implemented. The ledger key, both embedded account identities and non-negative int64 balances must agree. Missing halves are unavailable, not assumed zero. Duplicate account changes are ambiguous. Trustlines, arbitrary contract storage and contract-address balance representations remain unsupported. Native deltas are stored separately and never manufacture a recipient or transfer.

Corroboration sums event credits/debits per contract/account and compares the resulting net amounts with available ledger differences. Matching reliable endpoint pairs can corroborate event totals; this does not prove every individual internal call. Contradiction or an unexplained nonzero balance change makes evidence incomplete. Movements are never added a second time from ledger deltas. Fee-like deltas are not guessed into transfers; transaction fee estimates are separate.

## Exact totals and uncertainty

Per asset contract and reviewed account, aggregation calculates gross supported inflow, gross supported outflow, signed net, supported movement count and unique counterparties. Self transfers contribute to both gross sides while netting to zero. Contract identity separates assets with identical symbols. BigInt arithmetic and decimal strings avoid floating-point loss, including sums larger than a single protocol amount; aggregate formatting uses the existing exact amount utilities.

Complete predicted totals are available only for the fresh narrowly supported, corroborated transfer case with no unsupported event/state evidence. Partial/conflicting evidence leaves predictedInflow/predictedOutflow/predictedNet null; supported-event subtotals remain explicitly limited. No movements produces an empty result with unavailable totals, never a guaranteed zero outflow. Net is not the maximum amount requested for transfer.

Native XLM transfer is the only implemented movement type. MINT, BURN, CLAWBACK and UNKNOWN remain model variants for explicit future support, not implemented interpreters. See [transaction intelligence](transaction-intelligence.md) for API, coverage and actual verification.
