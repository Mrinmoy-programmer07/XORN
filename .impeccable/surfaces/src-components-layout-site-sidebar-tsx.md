---
version: 1
slug: "src-components-layout-site-sidebar-tsx"
primary_target: "src/components/layout/site-sidebar.tsx"
related_targets: ["src/components/layout/site-header.tsx","src/components/layout/navigation.tsx","src/app/layout.tsx"]
---

# Phase 1.1 workspace refinement

Scope: extension of the established XORN liquid-glass interface, not a new identity or full dashboard. Operate mode for navigation; the existing overview remains a Persuade surface. Source: the user's Phase 1.1 specification.

THESIS: Make three future security modes discoverable through one honest desktop workspace without pretending wallet or analysis engines are connected.

OWN-WORLD: Preserve black-green, lime, cyan and silver, Geist typography, glass materials and the live React sculpture. No purple or emojis. Reuse the existing development-state and workflow components.

STORY: Choose Overview, Transactions, Transaction Inspector, Playground, Developer Hub, Documentation or Settings; understand the current boundary; locate the planned wallet entry globally. Inspector is wallet-free and /scanner redirects to /inspector.

FIRST VIEWPORT: A fixed 244px desktop sidebar holds seven icon/text links and current-page state. The shared header holds configured Testnet and a disabled Connect Wallet control with a visible Phase 3 label. The remaining width carries the preserved overview or a clearly labelled development page. Below 1101px, navigation flows below the header; narrow screens use two columns. Native links, keyboard focus and skip navigation remain available.

FORM: seed: none (pinned). The user explicitly requested a persistent desktop sidebar, shared header, global wallet entry, network indicator, wide workspace and consistent dark identity; existing DESIGN.md owns the material. The user forbids actual RPC, signing, submission, wallet connection, simulation, security analysis, fabricated data and unnecessary dependencies in Phase 1.1.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Documentation boundary: preserve the incumbent design system; record the workspace layout and responsive behavior in docs/architecture.md, product/spec/roadmap/security docs and the actual verification report. No raster is created or replaced in this extension. Existing generated image provenance remains in docs/asset-provenance.md, and the live sculpture is preserved.
