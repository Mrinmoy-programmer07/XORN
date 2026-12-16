---
version: 1
slug: "src-app-inspector-page-tsx"
primary_target: "src/app/inspector/page.tsx"
related_targets: ["src/components/inspector/transaction-inspector.tsx"]
---

# Phase 2 structural Inspector extension

THESIS: Make real transaction structure inspectable without presenting decoding as security analysis.

OWN-WORLD: Preserve the existing sidebar/header, black-green liquid glass, lime actions, cyan/chrome overview and Geist typography. No purple, emojis or dashboard redesign.

STORY: Paste a Base64 envelope, explicitly use Testnet context, decode, read summary/operations/coverage, copy exact JSON or clear. Show loading/errors honestly and discard pending results after edits. Wallet remains disabled.

FIRST VIEWPORT: Existing workspace with Transaction Inspector heading, concise structural-only boundary and labelled multiline envelope input. Actions follow the input. A decoded result adds exact source/sequence/fee/hash, unverified signatures, operation/source/recipient/contract/function details, raw JSON disclosures and coverage warnings. Narrow screens wrap long identifiers and stack summary rows; no meaning depends on color.

FORM: seed: none (pinned). The user's detailed Phase 2 specification explicitly requests a minimal real XDR interface and forbids redesign, fake findings, simulation, signing and submission. Extend the established Operate surface directly with native form controls and existing glass material. No new raster.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Keep the incumbent DESIGN.md system; integration architecture/behavior and actual checks are documented in docs/stellar-integration.md and IMPLEMENTATION.md.
