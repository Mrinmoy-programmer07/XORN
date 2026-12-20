---
name: "XORN"
description: "Know what you sign, before you sign."
colors:
  primary: "#d5ff70"
  primary-foreground: "#152000"
  evidence: "#a5f5e9"
  background: "#050907"
  foreground: "#f2f6ef"
  glass-base: "#0f1914"
  glass-raised: "#14211b"
  glass-focused: "#1a2a22"
  border: "#2f4339"
  muted-foreground: "#a3b5a9"
  reading-copy: "#c3d3c7"
  verdict-pass: "#8fdcae"
  verdict-caution: "#f5c46b"
  verdict-blocked: "#ff8f8a"
  verdict-inconclusive: "#9aa7a0"
typography:
  display:
    fontFamily: "Geist, sans-serif"
    fontSize: "clamp(3rem, 5.6vw, 5rem)"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.04em"
  page-title:
    fontFamily: "Geist, sans-serif"
    fontSize: "2rem"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  section-title:
    fontFamily: "Geist, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.35
  button:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.8125rem"
    lineHeight: 1.55
rounded:
  control: "10px"
  action: "14px"
  panel: "20px"
  vault: "28px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.button}"
    rounded: "{rounded.action}"
    padding: "0 20px"
    height: "44px"
  button-glass:
    backgroundColor: "{colors.glass-raised}"
    textColor: "{colors.foreground}"
    typography: "{typography.button}"
    rounded: "{rounded.action}"
    padding: "0 18px"
    height: "44px"
  nav-item:
    textColor: "{colors.muted-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
    height: "40px"
  nav-item-active:
    backgroundColor: "{colors.glass-focused}"
    textColor: "{colors.foreground}"
  glass-base:
    backgroundColor: "{colors.glass-base}"
    rounded: "{rounded.panel}"
    padding: "{spacing.xl}"
  glass-raised:
    backgroundColor: "{colors.glass-raised}"
    rounded: "{rounded.panel}"
    padding: "{spacing.xl}"
  glass-focused:
    backgroundColor: "{colors.glass-focused}"
    rounded: "{rounded.vault}"
    padding: "{spacing.2xl}"
  verdict-badge:
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
    height: "26px"
  coverage-meter:
    backgroundColor: "{colors.glass-base}"
    rounded: "{rounded.pill}"
    height: "10px"
  slide-confirm:
    backgroundColor: "{colors.glass-raised}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.pill}"
    height: "56px"
  evidence-step:
    textColor: "{colors.reading-copy}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "{spacing.md}"
---

<!-- TARGET SYSTEM: Glass Vault was chosen by the user on 2026-12-20 and is applied in stages (see AGENTS.md). Until stage 7, shipped routes may still carry the superseded liquid-glass treatment; re-run /impeccable document after the build so these tokens describe shipped code. -->

# Design System: XORN

### Shipped Overview illustration refinement (2026-12-20)

Headline motion: binary 0/1 glyphs resolve left-to-right into the exact headline over approximately 1.45 seconds. Invisible original letters reserve stable widths, and words retain natural wrapping. The complete accessible heading name never changes; reduced motion and missing JavaScript show finished text. The existing intro event starts the sequence. No fade/blur entrance, clipping mask, scroll pinning or repeated loop is used.

Shared shell refinement: header wallet controls carry visible Details text; utility links reflow according to workspace width and stay visible on mobile. Contents has a labelled Hide control; retracting to a 76px icon rail releases width to the main grid, with explicit accessible destination labels. Desktop navigation shares a 20px icon column and consistent text padding. These presentation changes retain the current paper/ink vocabulary.

The current paper/ink Overview uses `src/ui/overview/verification-scene.tsx` for an interactive comparison lens: separate paths carry declared intent and illustrative predicted effects into an SVG aperture, with a confined scan line. Matching, excessive-amount and changed-recipient controls update two readable input columns and a finding. Matching fields never guarantee safety. The component inherits shipped `--px-*` tokens and Mona Sans in `proof.css`; the broader Glass Vault target above remains a separate pre-existing migration. Motion pauses off-screen, in hidden tabs or through its pause control; reduced motion removes spatial animation. The hero has no scroll pinning, overlapping sheets or headline splitting. Both columns resize in normal flow with the sidebar, and the lens stacks below the headline on mobile. Examples never represent real evidence or execution approval. No new raster assets, fonts or dependencies were added.

## Overview

**Creative North Star: "The vault opens one layer at a time"**

XORN is the room between a transaction and a signature. Glass Vault renders that room as stacked frosted layers over a near-black green ground: each layer is a piece of evidence, and the user sees deeper only as decoding, simulation, rules and review actually arrive. Nothing is revealed early, and nothing looks finished when evidence is missing.

The scene: a Stellar developer or careful user at a desk, often late, next to a dark editor and a wallet extension, deciding whether to sign. That scene forces a dark, low-glare, calm surface. The previous liquid-glass system was maximalist; Glass Vault keeps its black-green, lime and cyan materials but trades spectacle for depth, order and restraint. Purple and emojis remain excluded.

**Key Characteristics:**

- Three glass levels (base, raised, focused) over a single dark ground, never deeper than two nested layers.
- Staged evidence reveal: decode, simulate, rules, review, sign, submit, confirm.
- An earned coverage meter that fills only from evidence that arrived.
- Lime is action only; verdicts have their own colour family, always paired with an icon and a word.
- The 3D sculpture lives on the overview only, calmer and fully stoppable.

## Colors

Restrained strategy: tinted green neutrals carry roughly 90% of every screen, one acid-lime accent marks what the user can do, one icy-cyan hue marks evidence, and a separate four-colour verdict family reports outcomes.

### Primary

Acid lime (primary) marks the primary action, focus rings and the current selection. Dark ink (primary-foreground) sits on lime.

**The Action Color Rule.** Lime identifies action, focus or selection; it never communicates a safety verdict, connection health or success.

### Evidence

Icy cyan (evidence) marks data that came from the network: decoded fields, simulation values, ledger numbers, explorer links and hover-linked XDR ranges.

**The Evidence Hue Rule.** Cyan means "this came from Testnet evidence". Never use it for decoration, marketing copy or anything the user typed.

### Neutral

Near-black green (background) is the ground. Glass levels (glass-base, glass-raised, glass-focused) are the opaque fallbacks of translucent layers; the sidecar holds their alpha recipes. Mineral white (foreground) carries headings and key values; reading-copy carries prose; muted-foreground carries secondary labels; border separates controls.

### Verdict

Jade (verdict-pass), amber (verdict-caution), coral (verdict-blocked) and slate (verdict-inconclusive) report analysis outcomes. Coral also serves form and system errors.

**The Verdict Pairing Rule.** A verdict is always colour plus icon plus word. Inconclusive and unsupported use slate with a dashed edge (badges) or diagonal hatch (meters) and never borrow jade; "no flags" is shown as jade text with an explicit "not a safety guarantee" note.

## Typography

Geist (bundled locally) for everything human-readable; the system monospace stack for XDR, hashes, addresses and base-unit amounts, with tabular figures. Display appears only on the overview hero. Workspace pages start at page-title. Labels use sentence case at label size, never tiny tracked uppercase. Body copy caps at 68ch.

**The Exact Amount Rule.** Amounts render from decimal base-unit strings in mono with tabular figures; never round, abbreviate or compact a financial value on a review surface.

## Layout

Desktop shell: fixed 248px sidebar, 64px header, workspace capped at 1440px with 32px gutters. Review surfaces (Transactions, Inspector) use an evidence column (1fr) beside a sticky 360px verdict rail holding the verdict badge, coverage meter, evidence timeline and the primary action. Below 1100px the sidebar becomes a drawer opened from the header and the verdict rail stacks above the evidence; below 768px gutters drop to 16px; below 480px actions go full width. Spacing follows a 4px base (xs to 3xl), with more space above a heading than below it.

## Elevation & Depth

Depth comes from three frosted levels: base (16px backdrop blur, 55% fill), raised (24px blur, 68% fill) and focused (32px blur, 78% fill, a faint lime inner rim). Each has a 1px pale top highlight and a soft black drop shadow; exact recipes live in the sidecar. Without backdrop-filter support each level falls back to its opaque colour token. Text always sits on at least 55% fill and keeps WCAG AA contrast.

**The Two Layer Rule.** Glass may nest once (a raised card inside a base panel). Never place glass inside nested glass; use a border or divider instead.

Motion: the staged reveal brings each evidence layer in over 240ms (cubic-bezier(0.22, 1, 0.36, 1)) with 80ms stagger; the coverage meter fills over 600ms; controls transition over 160ms. Reduced motion removes all transitions, the sculpture frame loop and the reveal stagger, showing final states immediately.

**The Earned Fill Rule.** The coverage meter and timeline advance only when real evidence arrives. Missing, stale or unsupported evidence remains a visible empty hatched segment; animation never runs ahead of data.

## Shapes

Soft but not bubbly: controls 10px, actions 14px, panels 20px, the outer review vault 28px, badges and meters fully rounded. Lucide stroke icons at 1.75px stroke. The oversized outlined wordmark and orbital lines may appear on the overview only.

## Components

### Buttons

Primary is a solid lime fill with dark ink, 44px tall, one per view. Glass buttons use the raised level for secondary actions. Destructive actions use coral outline, never fill. All buttons keep a 2px lime focus ring at 3px offset.

### Navigation

The sidebar lists the eight destinations with Lucide icons; the active item sits on the focused level with aria-current. The header carries the Testnet scope label, the global Varial control and a command palette trigger (Ctrl/Cmd+K) for destinations and transaction-hash lookup.

### Glass panels

GlassPanel exposes level="base | raised | focused". Panels own padding by level (24px, 24px, 32px).

### Verdict badge and coverage meter

The badge shows icon, word and colour from the verdict family. The meter is segmented per evidence source, each segment filled, hatched (missing or unsupported) or empty (pending), with a text summary for screen readers.

### Evidence timeline

A vertical list of decode, simulate, rules, review, sign, submit and confirm. Each step is pending, active, complete, blocked or skipped, with a timestamp or ledger when evidence exists.

### Slide to Confirm

A 56px pill track whose handle must travel the full width, followed by a confirmation step; keyboard users press and hold Enter or use the explicit button fallback. It only opens the existing explicit signing or submission approval and resets on any change to account, network, transaction, intent, policy or simulation freshness.

### Intent vs simulation diff and XDR split view

Two columns, "You declared" and "Simulation shows", with mismatches marked by coral rows and exact values. The XDR view pairs raw encoding with the decoded tree; hovering or focusing either side highlights the matching range in cyan.

### Artwork

The React Three Fiber sculpture stays on the overview only: slower, smaller, behind the content, with visible pause, reduced-motion stop and a static fallback. It is decorative and never evidence.

## Do's and Don'ts

### Do:

- **Do** use background (#050907) as the only page ground and the three glass levels for every surface.
- **Do** reserve primary (#d5ff70) for actions, focus and selection, and evidence (#a5f5e9) for network-derived data.
- **Do** pair every verdict colour with an icon and a word, and hatch inconclusive or missing evidence.
- **Do** keep visible keyboard focus, skip navigation, reduced-motion support and the opaque glass fallbacks.
- **Do** render amounts and hashes in mono with tabular figures, exact and unabbreviated.

### Don't:

- **Don't** use purple or emojis.
- **Don't** let lime, jade or any animation imply safety before evidence exists.
- **Don't** nest glass more than two levels deep.
- **Don't** present the sculpture, diagrams or examples as blockchain evidence.
- **Don't** let a slide, gesture or motion replace an explicit signing or submission approval.
