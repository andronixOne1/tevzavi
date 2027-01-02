# Visual Craft, Dark Mode & Accessibility

Distilled from **Refactoring UI**, **Material Design 3**, **Apple HIG**, **Game UI Database**, and **Game Accessibility Guidelines**.

---

## 1. Dark-Mode Surface Elevation Ladder (Arcadia / Nexus Tokens)

In dark UIs, drop shadows vanish against deep backgrounds. Communicate depth through **progressive lightness shifts + crisp 1px hairlines** (never heavy gray box borders around everything):

| Elevation | Token / Hex | Role |
|---|---|---|
| **Level 0 (Void)** | `--bg-void` `#0b0d14` | Full-screen backdrop, recessed text inputs, track troughs. |
| **Level 1 (Surface)** | `--bg-surface` `#10131e` | Primary modal shells, drawer sheets, inset stat boxes. |
| **Level 2 (Card)** | `--bg-card` `#161a29` | Resting list cards, bento metrics, quick-hub tiles, tabs. |
| **Level 3 (Elevated)** | `--bg-card-elev` `#1d2235` | Selected cards, hover/active rows, popovers, nested dialogs. |
| **Scrim / Overlay** | `rgba(7, 9, 15, 0.84–0.96)` | Modal backdrops separating UI from live 3D WebGL lake. |

**Android PowerVR WebGL Rule:** NEVER put `backdrop-filter` on `.catch-modal-backdrop` — keep `backdrop-filter: none; background: rgba(7, 9, 15, 0.96);` over the shared WebGL canvas.

---

## 2. Color, Contrast & Colored-Background Rules

- **Avoid Pure Black (`#000000`) & Unmuted Neon:** Keep surfaces deep slate (`#0b0d14`) and soften saturated accents on dark fills so text doesn't halate/vibrate.
- **Colored Surface Text Rule (Refactoring UI):** Never put neutral flat gray text on top of a green, amber, cyan, or violet tinted card — it reads muddy. Use `#ffffff` / `rgba(255,255,255,0.78–0.92)` or a bright tint of that same hue (e.g., `#a7f3d0` on emerald, `#fde68a` on amber, `#cffafe` on cyan).
- **WCAG 2.2 Minimums:** `≥4.5:1` contrast for body/UI labels; `≥3:1` for large headings (`≥18px` bold / `≥24px`) and meaningful icon strokes.
- **Live 3D Scrim Rule:** Game HUD elements floating over sunlit water, foam, or sky must always sit on a semi-opaque dark plate (`rgba(15,18,30,0.78–0.92)`) or carry crisp text shadow.

---

## 3. Typography Hierarchy & Multilingual Craft (`EN / RU / KA`)

- **Size Is a Blunt Instrument (Refactoring UI):** Combine **font weight**, **color/opacity**, and **size** so you don't need giant titles to separate sections.
  - Display/Headings/Numbers: `Space Grotesk` (`700` Bold — note max weight in Figma is `Bold`, never `ExtraBold`).
  - Body/UI/Labels: `Plus Jakarta Sans` (`400 / 500 / 600 / 700 / 800`).
  - Georgian Fallback: `Noto Sans Georgian` (`Regular / Bold / Black`).
- **Tabular Numerals Everywhere:** Apply `font-variant-numeric: tabular-nums` on FC balances, countdown timers, fish lengths/weights, drag %, tension kg, and cast distance so digits never jitter during live updates.
- **Line-Height Ratios:** Display titles `1.08–1.2`; body/descriptions `1.42–1.55`.
- **Multilingual Expansion Budget:** Georgian (`ka`) and Russian (`ru`) labels often expand **+20% to +35%** beyond English. Always set `min-width: 0` on flex children, `minmax(0, 1fr)` on grids, and choose clean `overflow-wrap: anywhere` or single-line ellipsis intentionally.

---

## 4. Optical Alignment & The Squint Test

1. **Squint Test:** Blur or step back from every screen. Primary CTA + active state + core metric should dominate visually. If card borders, metadata timestamps, or secondary pills compete equally, reduce their opacity or border weight.
2. **Icon-to-Text Optical Centering:** Icons carry uneven visual mass. Check `12–16px` Lucide icons beside uppercase badges or lowercase labels and nudge `±0.5–1px` if they feel heavy/low.
3. **Play Triangle Offset:** A centered right-pointing triangle (`▶`) looks shifted left inside a circle/pill because its mass sits left of its bounding-box center — nudge **`+1px` to `+2px` right**.
4. **Tighter Inside, Looser Outside (Gestalt Proximity):** Keep padding *inside* related rows/groups smaller than gaps *between* separate sections so relationships read instantaneously without extra divider lines.

---

## 5. Colorblind-Safe Rarity & Fight-State Encoding

Never communicate state by hue alone (supports **Protanopia**, **Deuteranopia**, and **Tritanopia**):

| Tier / State | Color | Mandatory Secondary Cue |
|---|---|---|
| **Basic** | Slate `#94a3b8` | Plain hairline border + `BASIC` pill |
| **Uncommon** | Emerald `#4ade80` | Subtle tinted border + `UNCOMMON` pill |
| **Rare** | Sky `#38bdf8` | Crisp cyan/blue glow + `RARE` pill |
| **Unique** | Amber `#f59e0b` | Bright gold border + `✦` Sparkles icon + `UNIQUE` pill |
| **Set Item** | Emerald/Accent | `SET` pill + Set short-name chip + piece count (`3/4`) |
| **Fish Fight: Fatigued / Pull / Burst** | Green / Amber / Coral | Distinct uppercase status word (`FATIGUED · PUMP` / `PULL` / `BURST`) + bar fill width + haptic rhythm |
| **Online / Offline** | Green / Gray | Filled bright dot vs muted dot **plus** explicit `Online` / `Offline` text |
