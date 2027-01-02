---
name: game-ui-ux-mastery
description: >-
  Applies Principal Game UI/UX design craft distilled from authoritative free sources
  (Apple HIG, Material Design 3, NN/g, Laws of UX, Celia Hodent's The Gamer's Brain / GDC,
  Refactoring UI, Game UI Database, and Game Accessibility Guidelines). Use before designing,
  reviewing, auditing, or building any Tevzavi screen, HUD control, modal, card, icon,
  typography rule, rarity system, animation spec, or Figma design.
---

# Game UI/UX Mastery — Principal Design Workflow

Load this skill whenever designing, refining, or reviewing Tevzavi UI/UX in **Figma** or **code**.
Read the targeted reference handbooks on demand (progressive disclosure) rather than guessing:

- [Ergonomics, UX Laws & Game Psychology](./references/ergonomics-and-ux-laws.md) — Thumb zones, Fitts's/Hick's/Miller's/Jakob's laws, NN/g progressive disclosure for inventory/shop modals, Celia Hodent's Cognitive Economy & FTUE.
- [Visual Craft, Dark Mode & Accessibility](./references/visual-craft-darkmode-accessibility.md) — Refactoring UI + M3/HIG dark elevation ladder, typography hierarchy, optical alignment, Squint Test, colorblind-safe rarity & tension encoding, PowerVR WebGL safety.
- [Motion, Micro-Interactions & Game Feel](./references/motion-and-game-feel.md) — Spring physics, M3 Standard vs Expressive schemes, timing/easing table, Anticipation → Climax → Follow-Through, multi-sensory (Visual + Haptic + Audio) feedback.

## 7-Step Principal UI/UX Review & Build Workflow

1. **Cognitive Load & Progressive Disclosure Audit**
   - Cap each card's resting layer at **3–4 scannable chunks** (Miller's Law). Hide lore, full stat breakdowns, drop tables, and secondary actions behind tap-to-inspect drawers, tabs, or accordions.
   - Keep destructive or irreversible actions clearly separated from frequent actions.

2. **Thumb-Zone Ergonomics & Fitts's Law**
   - Place high-frequency gameplay controls (`Cast / Reel`, `Walk D-pad`, `1x/2x/3x`, `Drag`) inside the bottom **natural green arc**.
   - Reserve top corners for low-frequency passive info/menus (`Settings`, `Coins`, `More`).
   - Enforce minimum **44×44px** tap targets (or invisible hit-slop padding around compact `28–36px` visual icons) and **≥64–84px** primary action orbs.

3. **Visual Hierarchy & 4px/8px Spatial Rhythm**
   - Run the **Squint Test** on every screenshot: if a decorative border, badge, or secondary label pops harder than the primary title or CTA, de-emphasize it (drop contrast/weight/border opacity).
   - Build hierarchy with **weight + color/opacity + size**, not size alone. Stick to the `4px / 8px` spatial scale and tighter intra-group gaps than inter-group gaps (Gestalt Proximity).

4. **Dark-Mode Tonal Elevation & Optical Craft**
   - Communicate depth through the **surface lightness ladder** (`#0b0d14` → `#10131e` → `#161a29` → `#1d2235`) and crisp `1px` low-opacity hairline borders — not heavy drop shadows.
   - Never place muddy gray text on tinted/colored banners; use white at `70–90%` opacity or a bright tint of the surface hue.
   - Apply **tabular numerals** (`font-variant-numeric: tabular-nums`) to live counters, prices, timers, lengths, and tension readouts.
   - Nudge asymmetrical glyphs optically (e.g., play triangles `+1px` right, icons `±0.5–1px` vertically) and budget **+30–35% text expansion** for Russian (`ru`) and Georgian (`ka`).

5. **Colorblind-Safe & Multi-Sensory Encoding**
   - **Never encode game state by color alone.** Pair rarity tiers, tension zones, online presence, and fish burst/fatigued states with **distinct labels, icons, border weights/patterns, or shapes**.
   - Maintain **WCAG ≥4.5:1** contrast on body text and **≥3:1** on large text/active UI. Over live 3D WebGL scenes, use backing scrims/dark plates instead of raw text over water/sky.
   - Preserve Android PowerVR WebGL safety: **never** add `backdrop-filter` to `.catch-modal-backdrop`.

6. **Physics-Based Motion & Instant Feedback**
   - Respond on **`pointerdown` (`<16ms`)**, not `click`, for tactile mobile feel (`scale(0.95–0.96)` + haptic pulse + optional audio cue).
   - Match easing to intent: **Standard** (`180–220ms`, crisp ease-out) for utilitarian UI; **Expressive** (`320–450ms`, slight overshoot) for rewards, loot bursts, and rare celebrations.
   - Animate **only GPU-composited `transform` and `opacity`**, and honor `@media (prefers-reduced-motion: reduce)`.

7. **Small-Display & Live QA Gate (`320×568` & `390×844`)**
   - Verify **zero horizontal overflow**, **zero clipped badges**, **zero overlapping controls**, and clean scrolling inside `max-height` / `env(safe-area-inset-*)` bounds — including long `ka` / `ru` strings.
   - Inspect rendered Figma frames or live browser screenshots before claiming completion.

## Free Live Benchmark Sources (Use `search_web` When Exploring New Patterns)

- **Game UI Database** (`gameuidatabase.com`) — Real AAA/indie game HUD, inventory, shop, and modal references filterable by genre & element.
- **Interface In Game** (`interfaceingame.com`) — High-resolution screenshots and animated game UI captures.
- **Laws of UX** (`lawsofux.com`) — Cognitive psychology heuristics mapped to product decisions.
- **Nielsen Norman Group** (`nngroup.com`) — Progressive disclosure, cognitive load, mobile usability, and modal UX research.
- **Apple Human Interface Guidelines** (`developer.apple.com/design/human-interface-guidelines`) — Spring motion, direct manipulation, touch targets, Dynamic Type, dark materials.
- **Material Design 3** (`m3.material.io`) — Tonal dark elevation, state layers, Standard vs Expressive physics motion.
- **Game Accessibility Guidelines** (`gameaccessibilityguidelines.com`) — Colorblind-safe cues, motor comfort, subtitle/UI legibility.
- **Celia Hodent / GDC Vault** (`celiahodent.com`, `gdcvault.com`) — *The Gamer's Brain*, affordances/signifiers, feedback loops, active-learning FTUE.
- **Figma Best Practices** (`figma.com/best-practices`) — Variable modes, semantic tokens, Auto Layout craft, component architecture.
