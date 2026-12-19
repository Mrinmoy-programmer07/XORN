---
version: 1
slug: "src-app-activity-page-tsx"
primary_target: "src/app/activity/page.tsx"
related_targets: ["src/components/activity/activity-list.tsx", "src/app/xorn.css"]
---

# Local activity — Phase 8

Mode: Operate. Ordinary code-led extension; no approved system change.

THESIS: Keep the original Testnet transaction hash available without presenting browser metadata as blockchain history.

OWN-WORLD: Preserve black-green liquid glass, lime actions, cyan details, Geist, wrapping monospace identifiers and the shared eight-destination shell. No purple, emojis, new imagery or continuous motion.

STORY: Connect the public account, read its locally recorded statuses/hashes/timestamps, explicitly check an individual hash against Testnet, or clear this account's local metadata. Disconnected and empty-account states explain why no records appear. Current network feedback is separate from untrusted cached labels.

FIRST VIEWPORT: Local activity heading followed by the shared activity panel and scope disclaimer. Populated records are a semantic list with wrapped hashes and per-hash network controls. Mobile retains visible navigation and stacks content. Clearing metadata does not cancel a submitted transaction.

FORM: seed: none (pinned). Inherits the Phase 8 Transactions direction contract and the user's confirmed lime/cyan material system. No comp or shipping raster created.

## Implementation comparison and evidence

### Independent review correction comparison (2026-12-18)

Rechecked `activity-list.tsx`, `execution-model.ts` and `phase8-interface.test.tsx`. Explicit Testnet hash refresh persists terminal status/ledger to this account's local metadata only when its verified source matches the account. Both CONFIRMED and FAILED inclusion evidence can supply `sourceAccount`; confirmed receipt source is the fallback. Missing or mismatched source leaves local metadata unchanged and explains that the network outcome cannot be matched to this account. Three failed-outcome regression cases cover matching, mismatched and missing source. Hash/receipt/ledger bindings reject inconsistent confirmation. Account-keyed content aborts an outstanding lookup on account change/unmount, preventing its stale result from updating the next account's view. Local labels remain untrusted metadata; no receipt or signed payload is persisted by this correction. These are code/test-source observations, not a live account-switch or network certification; this documentation pass did not execute tests.

Opened `.impeccable/review/phase-8-independent/activity/{1440x900,390x844}-full.png` and the same two Settings captures, plus all five Transactions and Inspector widths recorded in the Transactions brief. Activity/Settings show startup wallet checking and disconnected-account prompts, with readable copy and wrapping navigation. No populated rows, terminal refresh, clearing action, account-switch behavior or keyboard interaction is visually certified. The ordinary extension adds no palette, layout, token, motion or raster change. DESIGN.md and `.impeccable/design.json` are preserved entirely; their pre-existing earlier-shell/planned-capability drift is reported without repair.

Compared PRODUCT.md, DESIGN.md, `.impeccable/design.json`, `activity-list.tsx`, route source and Phase 8 CSS. Shared palette, body copy and navigation remain consistent with the incumbent. The local 16px panel radius and translucent card fill are route treatments, not new global tokens. DESIGN.md and sidecar are preserved entirely.

Viewed `.impeccable/review/phase-8/current-activity/{1440x900,390x844}-full.png`. These show startup wallet checking and the disconnected-account prompt; desktop and mobile content fits the available width. They do not verify populated activity, clearing records, live hash checks, keyboard behavior or network confirmation. No manual signing or confirmed transfer is certified.
