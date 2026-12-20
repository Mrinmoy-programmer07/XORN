---
version: 1
slug: "src-app-layout-tsx"
primary_target: "src/app/layout.tsx"
related_targets: ["src/app/page.tsx","src/components/layout/site-sidebar.tsx"]
---

# Lava Lamp redesign (whole application, fresh UI layer)

Scope: replacement visual world for every route, built as a new UI tree under src/ui without editing the legacy components; routes move over one at a time, then xorn.css and legacy presentation are removed. This round: design system, shell, Overview. Modes: Persuade for Overview (audience: hackathon judges), Operate for workspace routes, Read for Documentation. Product truth, routes, APIs, Varial behaviour and every approval gate stay unchanged. Avoid: laggy effects, generic neon-on-black crypto look.

## Direction contract

THESIS: Verification you can watch: two warm liquids, your declared intent and the simulated evidence, rise in one glass lamp and only fuse when they agree. Refuses the category default of a black page with a neon accent and a premature green check.

OWN-WORLD: Warm putty room ground (#ddd6c9 to #ece7de), deep teal lamp liquid (#1f6f6d), tangerine wax for actions only (#e8703a), slate ink (#1b2529), brushed-chrome caps and bases, clear frosted glass panels with a bright top edge. Verdicts use a separate green/amber/red/slate family, always icon plus word. Unbounded display, Geist body, Geist Mono tabular data.

STORY: Judges grasp in seconds that XORN compares independently declared intent with real Testnet simulation before signing, see a live ledger pulse proving it is connected, connect Varial from the lamp's base, then choose Secure Transactions, Inspector or Playground.

FIRST VIEWPORT: A tall glass lamp fills the centre of the main column; the headline is set inside the glass over the rising teal liquid; live Testnet ledger readout and Connect Varial sit on the chrome base; three leader-line annotations name Intent, Evidence and Verdict around it.

FORM: Assigned grounded candidate 6 of 7 (lava lamp) after one re-roll; seed:b319af666e6aec27.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

Signature interaction: canvas metaball wax; pointer warms the liquid; an "Intent matches / Intent differs" switch makes the two labelled blobs fuse or repel (labelled illustration); each real new Testnet ledger releases one bubble. Motion has mass and damping; static under reduced motion; paused off-screen and in hidden tabs. Stale evidence keeps a fading afterglow, missing evidence clouds the glass.

Open decisions: legacy routes render inside the new shell on a dark legacy panel until migrated.
