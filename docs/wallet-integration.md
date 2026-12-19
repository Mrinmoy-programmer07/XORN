# Varial wallet integration - Phase 3

## Status, package and sources

XORN uses the official pinned `@stellar/varial-sdk@7.0.0` for the Varial desktop extension. The legacy `@stellar/freighter-api` dependency was not installed, so there was no dependency removal. User-facing provider references now say Varial. Historical Phase 1/2 reports retain their original context. SDK paths, `FreighterApiError`, messaging identifiers and upstream repository URLs intentionally retain the old name; XORN does not rename or invoke extension internals.

Sources verified against the installed package source/declarations and source map: [official connection documentation](https://github.com/stellar/freighter-developer-docs/blob/main/extension/connecting.md), [installation](https://github.com/stellar/freighter-developer-docs/blob/main/extension/installation.md), [reading data](https://github.com/stellar/freighter-developer-docs/blob/main/extension/reading-data.md), [official Varial site](https://varialwallet.com/), and the package repository at stellar/freighter. Stable registry tag was 7.0.0; beta 7.0.1-beta.0 was not selected. No additional wallet provider, global state library or service was added.

## Verified adapter methods

| SDK method            | Verified response / XORN usage                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `isConnected()`       | `{isConnected:boolean,error?}`; extension availability, not account authorization.                                     |
| `isAllowed()`         | `{isAllowed:boolean,error?}`; check permission before silent public account reads.                                     |
| `requestAccess()`     | `{address:string,error?}`; explicit connection action only, public permission and account retrieval.                   |
| `getAddress()`        | `{address:string,error?}`; revalidate a standard checksum-valid G-address. Empty/unsupported is not connected.         |
| `getNetworkDetails()` | `{network,networkUrl,networkPassphrase,sorobanRpcUrl?,error?}`; use passphrase/name only; ignore wallet endpoint URLs. |
| `disconnect()`        | `{error?}`; revoke current active account/network permission where extension supports it.                              |

SDK 7.0.0 exposes `WatchWalletChanges(timeout)` with `watch(callback)` and `stop()`. Source inspection shows polling public-key/network calls without authorization checks and possible callbacks after `stop()` when a request is already running. XORN wraps that official watcher at a restrained 60-second interval for visible authorized sessions, suppressing duplicate initial signals and guarding late callbacks after stop. Independent visible-only 30-second snapshots plus focus/visibility refresh recheck authorization, allowing serialized reads and generation guards at every boundary. Watcher payloads trigger revalidation and are never accepted as session evidence. No Ethereum events or undocumented provider access is assumed. Detection and silent adapter reads/disconnect have an eight-second XORN deadline; SDK detection/public-key/disconnect also have their own timeouts. A permission popup has no automatic retry/deadline: it stays gated until the extension settles so a timeout cannot open a second popup. Close a pending request in Varial if necessary.

Structured errors are checked even when promises resolve. Verified declined code -4 becomes WALLET_CONNECTION_REJECTED. Locked/internal both use -1; only the exact verified locked message becomes WALLET_LOCKED, while other/unknown/malformed responses become WALLET_API_UNAVAILABLE. Unrecognized lock variants remain unavailable rather than inventing error codes. SDK error messages are never echoed. All wallet errors carry a stable XORN code, safe message, retryability and recommended action.

## Architecture and workflow

`src/core/wallet/types.ts`, `errors.ts`, `network.ts`, `account.ts` and `session.ts` are domain/session code independent of React/Next/HTTP. `varial.ts` owns browser-only lazy SDK access and six supported operations; Phase 8 additionally exposes explicit envelope-only signing through the verified SDK method, with pre/post account, authorization and Testnet checks; submission is a separate server concern. `src/providers/wallet-provider.tsx` mounts once above the shared shell, owns the session and exposes `useWallet`. Global header and Transactions components consume it. No wallet initialization gates the Inspector.

Connect checks presence, requests public-account permission, validates the returned address, rechecks authorization, reads network/address/network, compares the official `Networks.TESTNET` passphrase, then retrieves supported balances. A valid account can be connected on an unsupported network, clearly labelled with balance reads paused. A matching display name does not prove Testnet. No automatic network switch is attempted.

Initialization checks extension and existing authorization without permission popups. Previously authorized sessions restore silently unless intentionally disconnected. Only `xorn.wallet.restore=on|off` is stored in sessionStorage; no address, balance or credentials are stored. The preference persists within the browser-tab session, not as a cross-device account setting. Storage failure does not prevent in-memory connection/disconnection.

Refresh clears prior balances, verifies current permission/identity/network and confirms identity again after account retrieval before publishing results. Revisions invalidate future account-dependent drafts/reviews; Phase 8 invalidates pending execution reviews on identity/network changes. Epochs and fetch aborts reject obsolete responses after disconnect/unmount, and duplicate connection requests share one operation. Focus/visibility and visible-only polling revalidate accounts, networks, permissions and availability; detection is not instantaneous. Signing gates revalidate independently, after asynchronous wallet reads and immediately before the popup. Permission revocation stops automatic reconnection and requires an explicit connect action. Lock/unavailability clears public state and can recover on refresh.

Disconnect clears local session/balances/errors immediately, disables restoration and aborts account fetches. Extension revocation is serialized against reconnect, and failure leaves the local session disconnected with a visible limitation. Varial revokes only the active account/network, not every historical permission. An outstanding permission popup must still be closed in Varial; its late result cannot reconnect XORN.

## Account API and balance limits

`GET /api/stellar/account?address=PUBLIC_G_ADDRESS` accepts exactly one address. It validates using Phase 2 utilities, ignores no extra fields, and rejects duplicates, other address families and oversized URLs. It reuses `createAccountService` and trusted server Testnet configuration, verifying Horizon root passphrase before reads. No browser endpoint/network override is accepted. Success returns `{network:"TESTNET",retrievedAt,account}` with normalized existence, sequence, native/classic totals, issuers/codes, liabilities, trustline information and limitations. Responses are no-store; actual chain errors are sanitized. Verified missing accounts return exists=false/balances=null; failure never becomes zero.

Process-local protection allows four concurrent reads and sixty starts per minute, returns 429/Retry-After on capacity, and stores no IP/address tracking data. It is not distributed abuse protection; deployment must add cross-instance/provider quota controls. Phase 2 per-request upstream timeouts and response limits apply; browser account fetch has a 20-second deadline. Relevant response fields are runtime validated before client use.

All quantities are exact base-unit strings. Classic tokens use seven decimals; totals are not spendable funds. Spendable balance stays null. Arbitrary Soroban contract tokens and liquidity-pool semantics are not supported. Account modification ledger is not a current ledger snapshot. Retrieval timestamp reflects completion of the reads, not guaranteed chain freshness.

The dropdown provides public address/copy, network/connection status, totals, refresh and disconnect. Transactions shows account/funding status and actual supported balances. Unfunded accounts remain wallet-connected with official Testnet funding instructions; XORN never funds them. Phase 4 adds verified native XLM SAC unsigned construction and real Testnet simulation in this workspace; see [Transaction builder](transaction-builder.md) and [Simulation engine](simulation-engine.md). Supported intent/security analysis and separately approved narrow Testnet execution are now available; see secure-execution.md. Wallet connection is not backend authentication or execution approval.

## Testing and manual verification

Offline tests mock the adapter or SDK boundary and exercise missing extension, authorization, explicit/silent connect, structured errors, invalid addresses, network mismatches, lock/rejection/retry, changes, duplicate prevention, disconnection, obsolete replies, balance errors/unfunded states, shared state across route children, StrictMode lifecycle, API boundaries and UI controls. Mocked tests do not establish actual browser-extension compatibility. Actual commands and results, live Testnet checks and any pending extension verification are recorded in IMPLEMENTATION.md.

For real desktop verification:

1. Without Varial, confirm Details offers installation/retry and Inspector still decodes.
2. Install/enable Varial from the official site; unlock it yourself and select a Testnet account. Never share credentials with XORN or the agent.
3. Select Connect Wallet, reject the public-account request and verify recovery; connect again and approve yourself.
4. Compare the full public address, passphrase-derived network status and supported totals with trusted Testnet tooling. Check both funded and unfunded accounts.
5. Switch accounts and away from Testnet; focus XORN or wait for its visible refresh. Old balances must clear, unsupported network must pause account reads, and returning to Testnet must recover.
6. Revoke XORN permission or lock the extension. Check safe unavailable/unauthorized state without a popup loop; unlock/reconnect explicitly as appropriate.
7. Disconnect, refresh the page, and confirm no automatic reconnect. Check the extension's active-account permission; do not assume every other account/network was revoked.
8. Navigate between Transactions and Inspector; public wallet state remains global and the Inspector works disconnected. No signing, submission or transaction construction request should occur.

Real extension testing is pending until the user completes any required unlock/permission prompts; no mocked result is reported as extension proof.

Phase 5 adds intelligence after the existing unsigned workflow using the same provider and identity/network invalidation. No additional wallet permission or signing method is introduced. Inspector public reviewed-account inputs are context, not ownership claims.

Phase 8 requires a signing review guard: `beforeRequest` performs the trusted fresh preflight after wallet reads, and `assertCurrent` rejects expiry/session invalidation immediately before and after approval. The SDK itself still receives only the verified `networkPassphrase` and `address` options. No SDK API was invented or expanded.
