# Manual Varial and real Testnet verification

Unit tests use synthetic wallet/RPC responses and random ephemeral offline keys. Live tests read Testnet and simulate; they never open Varial, fund, sign or broadcast. Neither certifies a real transfer.

Open the browser with Varial installed at <http://localhost:3000/transactions>, or run `npm run dev`. This local workspace has a generated Git-ignored server review key in .env.local; no wallet credentials are used. For normal development configure your own untracked `XORN_REVIEW_SECRET` per README. Never share it or wallet credentials.

1. Connect your controlled funded Varial account on Stellar Testnet. Unlock only in the wallet. Check the source, network validation and actual balances.
2. Enter controlled funded recipient `GBM5YYLSZOKQ25AVT3VWT3C2NIKTYPVFXOBW7GHK5KDVVPJRWLHIMZUH`, amount `0.0000002` XLM and independent maximum fee `100000` stroops (0.01 XLM). The user-supplied source was `GDC347XD3YFOE4V53HZUEEXCBRL3AUAASZE7U6WPBFKHVXWRZBXI2YY5`; use it only if it is your controlled selected account. A public address never proves ownership.
3. Confirm independent intent and choose **Simulate and Verify**. Check actual transfer, fee, source, native contract, prepared hash, coverage and eligibility. Stop if blocked. Reviewing does not sign.
4. Open **Review signing request**, verify the payload and choose **Request Varial signature**, then manually approve in Varial. This approves signing only. Rejection must submit nothing. Expiry still blocks after a slow wallet approval; never extend it.
5. Inspect **AWAITING SUBMISSION APPROVAL**. No submit request should have occurred. If expired, discard and review again.
6. Separately open **Review Testnet submission**, recheck details and choose **Submit exact signed transaction** only when ready. This explicitly approves broadcast. Agents must not approve wallet dialogs or handle credentials.
7. Preserve the original hash. Pending/duplicate acknowledgements are not confirmation. On timeout, NOT_FOUND or outage, refresh that hash; never assume failure or automatically replace payment.
8. Verify **CONFIRMED**, actual ledger/close time, result fee and supported committed event evidence. Compare the explorer hash, download receipt, check balance refresh and Activity entry. Indexing may lag; no optimistic deduction is allowed.
9. Reload Activity and manually check the hash. Verify account isolation and absence of signed XDR/artifacts in storage. Disconnect during pending and verify in-app hash tracking survives; disconnect does not cancel execution.
10. Test account/network/intent/fee/policy changes and expiry before execution: each invalidates pending state. Inspector stays wallet-free and inspection-only.

Record browser/extension versions, timestamp, public source/recipient, amount, prepared fee/hash, approvals actually performed, network status/ledger, explorer match, receipt, balance refresh and Activity results. Report an executed hash only after confirmation. Never paste signed XDR or artifacts into chat/issues.

**2026-12-18 update:** The user reported successful Varial signing, separate submission, confirmed receipt, wallet balance refresh and matching local Activity. Independent Testnet RPC verified hash `587948df17b8690aa442e773d9049f5ab4f175fd1b3094b2c9eda92b7d4cdb61` at ledger 6313302 and an earlier distinct transfer at ledger 6313287. See IMPLEMENTATION.md for both hashes, exact fees/events, remaining visual/freshness limitations and verification results. This is historical evidence, not certification of the current Phase 11 build. Current-release Varial execution verification remains a release blocker until manually repeated with separate explicit signing and submission approvals. Do not automatically execute another transfer.
