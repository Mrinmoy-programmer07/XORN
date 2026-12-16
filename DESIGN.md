---
name: "XORN"
description: "Know what you sign, before you sign."
colors:
  primary: "#d5ff70"
  primary-foreground: "#152000"
  cyan: "#a5f5e9"
  background: "#070c0a"
  foreground: "#f4f7f0"
  card: "#14211b"
  secondary: "#203128"
  secondary-foreground: "#edf6e9"
  muted: "#1b2b23"
  muted-foreground: "#aabdb0"
  accent: "#263b2c"
  border: "#385044"
  destructive: "#ff9494"
  reading-copy: "#bccfc1"
  nav-text: "#bac8bc"
  nav-active-text: "#efffda"
typography:
  display:
    fontFamily: "Geist, sans-serif"
    fontSize: "clamp(3.75rem, 6.6vw, 6rem)"
    fontWeight: 600
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Geist, sans-serif"
    fontSize: "clamp(2.5rem, 5vw, 4.5rem)"
    fontWeight: 500
    lineHeight: 1.06
    letterSpacing: "-0.04em"
  section-heading:
    fontFamily: "Geist, sans-serif"
    fontSize: "clamp(2rem, 3.8vw, 3.25rem)"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Geist, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 500
  body:
    fontFamily: "Geist, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
  navigation:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
  button:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
  mono:
    fontFamily: "ui-monospace, monospace"
    fontSize: "0.875rem"
rounded:
  control: "12px"
  action: "15px"
  panel: "24px"
  banner: "20px"
  selected: "10px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  card: "28px"
  development: "44px"
components:
  button-primary:
    textColor: "{colors.primary-foreground}"
    typography: "{typography.button}"
    rounded: "{rounded.action}"
    padding: "0 23px"
    height: "52px"
  button-outline:
    textColor: "{colors.foreground}"
    typography: "{typography.button}"
    rounded: "{rounded.action}"
    padding: "0 23px"
    height: "52px"
  navigation:
    textColor: "{colors.nav-text}"
    typography: "{typography.navigation}"
    rounded: "{rounded.control}"
    padding: "11px 16px"
  navigation-active:
    textColor: "{colors.nav-active-text}"
  glass-panel:
    rounded: "{rounded.panel}"
  planned-label:
    textColor: "{colors.primary}"
    padding: "5px 10px"
  development-panel:
    rounded: "{rounded.panel}"
    padding: "{spacing.development}"
  workflow-option:
    rounded: "{rounded.selected}"
    height: "39px"
---

# Design System: XORN

## Overview

**Creative North Star: "Liquid glass before the signature"**

Liquid glass makes the moment before signing tangible: blackened green, acid lime, icy cyan, reflective silver and translucent optical layers. The user explicitly replaced the original violet foundation with this maximalist direction. Purple and emojis are excluded.

Large Geist typography and layered surfaces provide the visual energy; readable copy, visible controls and honest development states preserve the Phase 1 boundary. The procedural chrome sculpture is decorative, never transaction evidence.

**Key Characteristics:**

- Black-green ground with acid-lime actions and icy-cyan details.
- Refractive panels, thin light-catching borders and silver chrome imagery.
- Large typography, responsive visible navigation and explicit planned states.

## Colors

The frontmatter records the effective palette in src/app/xorn.css, which follows generated shadcn defaults. Alpha gradients are compositing recipes, documented in the sidecar rather than individual color tokens.

### Primary

Acid lime (primary) anchors actions, selection, icons and focus; primary-foreground provides dark ink on lime.

### Secondary

Icy cyan (cyan) marks supporting optical details and the evidence annotation. Silver is carried by the reflective sculpture and pale highlights, rather than a separate flat chrome token.

### Neutral

Black-green (background) anchors the page. Pale mineral white (foreground) carries headings; muted-foreground, reading-copy and nav-text support secondary prose and navigation. Card, secondary, muted and accent are dark green surface roles; border supplies generated control boundaries. Destructive is the generated error role, with no analysis verdict implemented.

**The Action Color Rule.** Lime identifies action, focus or selection; it never communicates a safety verdict. The Testnet label identifies configured scope, not connection health.

## Typography

Geist is bundled locally in regular, medium, semibold and bold weights. Display uses tight leading and negative tracking; internal page titles and section headings use medium weight. Body keeps generous leading. Technical fragments alone use system monospace. The frontmatter records roles as observed, without inventing a geometric scale.

At widths up to 1100px the hero uses clamp(3.5rem, 7vw, 5.4rem); up to 900px it uses clamp(3.75rem, 10vw, 6rem); up to 560px it uses clamp(3.3rem, 13vw, 4.65rem). Internal mobile titles use 2.75rem. Navigation reduces to 0.75rem on narrow screens. Small metadata stays subordinate to readable explanatory copy.

## Layout

The shared shell caps at 1320px with 40px side clearance, reducing to 24px up to 900px and 16px up to 560px. Repeated gaps are 12?24px. Cards use 28px padding; development panels use 44px, reducing to 27px on narrow screens. Descriptions cap at 65ch; documentation at 72ch.

The overview uses a 1fr / 1.08fr hero, three staggered capability columns and broad closing space. At 900px the hero stacks, navigation becomes a visible full-width wrapping row, the capabilities become two columns with the first spanning both, and the documentation index moves above the text. At 560px capability cards become one column. Actions wrap. The header scanner shortcut hides at 1100px while navigation remains available. Footer information stacks at 900px. The desktop documentation grid is 205px / 1fr with a 64px gap.

## Elevation & Depth

Glass is the shared material: translucent directional green gradients, a thin pale border, inset highlights and a soft black shadow. Base panels blur their backdrop by 22px with 130% saturation; floating labels use 24px blur and the workflow console 28px. These layers intentionally replace the old flat-surface rule. The sidecar preserves exact recipes. Opaque green is the fallback for shared panels and header without backdrop-filter support.

**The Optical Surface Rule.** Compose depth with translucent gradients, fine highlights, inset light and diffuse shadow over the dark ground. Keep text opaque and readable; use the opaque fallback when backdrop filtering is unavailable.

Links and buttons transition over 180ms with ease-out. The user-authorized React sculpture rotates slowly and bobs gently. A visible pause/resume button controls motion. Reduced-motion preference stops the frame loop; offscreen and hidden-document states also suspend it. Reduced-motion preference removes CSS transitions and animations. Focus retains a 2px lime outline with 5px offset, with generated controls also retaining their ring.

## Shapes

Broad rounded panels, softer rectangular controls and thin light-catching borders carry the material. Panels and header use the panel radius; action links use the action radius; navigation uses the control radius. The workflow console has a local 25px radius, reducing to 20px on narrow screens. Circular orbital lines and the outlined oversized footer wordmark extend the optical language. Use Lucide SVG strokes for icons.

## Components

### Buttons

Primary overview actions are lime-gradient links with a pale border, inset highlight and soft lime shadow. Hover brightens the fill and lifts by 2px. Secondary actions use translucent green glass with 12px backdrop blur. Desktop actions are at least 52px tall; mobile actions are at least 49px. Generated shadcn variants remain available, but route CSS defines these shipping treatments. Disabled and invalid APIs are not exposed as product flows yet.

### Navigation

Visible links use rounded hover fills and a translucent gradient for the active page, with aria-current. The skip link appears on focus. Documentation inline links are underlined. The Testnet label is descriptive text with a Lucide globe, not a connection indicator.

### Cards / Containers

GlassPanel composes the shared material with route-specific fills. Capability cards use staggered silhouettes on desktop and clearly state their planned phases. Development panels contain an icon, an In development heading, explanatory limitations and a documentation link. Phase 2 adds a labelled multiline XDR form and structural decoded summary with exact quantities, raw-JSON disclosures, copy/clear actions and explicit coverage limits. No security report, chart or safety verdict is implemented.

### Planned workflow explorer

Intent, Evidence and Review are native buttons in a labelled group. Lime selection is exposed through aria-pressed; the explanation updates in a polite atomic live region. Pointer and keyboard activation change explanatory content only. The console sits over the decorative sculpture without claiming analysis.

### Artwork

The hero is live React Three Fiber geometry, loaded only on the client: a chrome torus knot, transmissive lime/cyan rings and silver droplets. Three.js supplies procedural studio reflections; no external textures, HDRI requests, drag surface or raster image is used. Preserve the silver, lime and cyan palette and keep this decoration separate from transaction evidence.

The frame loop rotates and floats the sculpture without React updates on each frame. Pause/resume, reduced motion, viewport intersection and document visibility control playback. Device pixel ratio is capped at 1.25. A static CSS sculpture appears during loading or when WebGL fails; workflow buttons remain independently usable. The previous generated artwork is retained as a reference asset, with provenance in docs/asset-provenance.md.

## Do's and Don'ts

### Do:

- Do use the black-green, lime, cyan and silver material system across routes.
- Do retain visible keyboard focus, wrapping navigation and reduced-motion support.
- Do keep generated imagery decorative and label planned capabilities clearly.

### Don't:

- Don't use purple or emojis.
- Don't present the workflow explorer, diagrams or artwork as real blockchain evidence.
- Don't replace translucent glass with the superseded flat violet system.
