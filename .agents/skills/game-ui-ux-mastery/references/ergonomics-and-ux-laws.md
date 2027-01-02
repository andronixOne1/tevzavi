# Ergonomics, UX Laws & Game Psychology

Distilled from **Apple HIG**, **Material Design 3**, **NN/g**, **Laws of UX**, and **Dr. Celia Hodent's *The Gamer's Brain* (GDC)**.

---

## 1. Mobile Thumb-Zone Map (Portrait & One-Handed Reach)

- **Green Zone (Natural Arc — Bottom Third & Lower Corners):**
  - Lowest fatigue, highest accuracy, fastest reaction time.
  - **Tevzavi placement:** Primary `Cast / Reel` orb (with slide-up boost/cancel rail), `Walk D-pad`, `1x/2x/3x` speed switcher, floating bottom navigation dock (`Tackle / Shop / Fish / Records / Spot`).
- **Yellow Zone (Stretch Band — Middle Third):**
  - Requires deliberate thumb stretch; fine for occasional toggles.
  - **Tevzavi placement:** Collapsible Sonar card, Fight Tension + Multi-Touch Drag slider, Hero Lake swipe card, Quick-Hub bento cards (`Workshop`, `Lootboxes`).
- **Red Zone (Hard-to-Reach — Top Corners):**
  - Highest stretch & accidental-tap friction.
  - **Tevzavi placement:** Passive readouts & low-frequency menus ONLY (`FC Balance`, `Settings`, `Recenter Gyro`, `More`, `Party pill`, `Challenge Live Bar`). **Never** place urgent fight controls or unconfirmed destructive actions here.

---

## 2. Core UX Laws Mapped to Tevzavi

| Law | Principle | Tevzavi Application |
|---|---|---|
| **Fitts's Law** | Acquisition time depends on distance `D` and target width `W`. | Keep primary `Cast / Reel` orb `76–88px` diameter; pad compact icon buttons (`28–34px` visual) with invisible hit-slop to `≥40–44px` tap area. Keep `1x/2x/3x` and `Drag` clustered in thumb reach for simultaneous multi-touch reeling. |
| **Hick's Law** | Decision time rises with number and complexity of choices. | Segment Tackle Setup into folder tabs (`Rods / Reels / Lines / Leaders / Lures / Rigs`); split Marketplace into `Market / Yours / History` with concise `Kind` + `Rarity` filter pills. Avoid flat 40-item walls. |
| **Miller's Law (Chunking)** | Working memory holds ~3–4 chunks simultaneously. | Cap resting gear/listing cards at 3–4 visual groups: *(1) Identity/Rarity badge, (2) Title/Price, (3) Top 1–2 rolled stats, (4) Single primary action*. |
| **Jakob's Law** | Users prefer patterns matching apps/games they already know. | Top-right `X` closes modals; swipe left/right cycles Hero Lake & 3D Lootbox carousels; bottom dock uses familiar 5-slot center-CTA pattern. |
| **Von Restorff Effect** | One distinct element stands out best. | Keep **one** pure-white primary CTA (`#ffffff` / `#0b0d14`) per viewport/modal (`Cast Now`, `Buy`, `Accept`, `Start Challenge`). Secondary actions stay glass/ghost so the eye locks immediately. |
| **Peak-End Rule** | Players remember emotional peaks and endings most. | Invest craft in the **bite → fight → catch showcase**, **3D lootbox lid burst**, **challenge victory payout**, and rare **2% `"არი ნანინაააა"`** celebration. |

---

## 3. NN/g 2-Level Progressive Disclosure (Inventory, Shop & Marketplace)

1. **Level 1 — Scannable Summary View (Grid / List Card):**
   - Show only what ~80% of players need to decide: **Kind + Rarity badge**, **Name**, **Key Stat / Price**, **Stack count (`×N`) / EQ tag**, and **single CTA**.
   - Avoid stacking full drop-rate essays, upgrade history, or 5+ bonus descriptions directly inside every collapsed card.
2. **Level 2 — On-Demand Depth (Drawer / Modal / Expanded Accordion):**
   - Put full RPG bonus rolls, species activity breakdown, bundle contents, fee formulas (`10% listing fee`, `net payout`), and tiebreaker rules inside the tap-to-open detail view or collapsible drawer (`Species & Tactics`).
   - Always provide an effortless escape hatch (`Back`, `X`, backdrop tap when safe).

---

## 4. Celia Hodent's Game UX Framework (*The Gamer's Brain* / GDC)

- **Cognitive Economy & Noise Removal:** The brain conserves energy aggressively. Every unnecessary border, blinking dot, or redundant label drains attention from the core fishing loop. Audit every badge: *"Does this help the player act right now?"*
- **Affordances & Signifiers:**
  - *Affordance:* What the player *can* do (slide up to boost reeling, swipe lake card, drag 3D rod).
  - *Signifier:* The perceivable cue showing *how* (`▲ FAST` / `▲ CANCEL` vertical rail, `< • • • • • >` pager dots, `Drag to rotate 3D` hint, `3s` Marketplace login tooltip).
- **Tight Feedback Loops:** Every tap, cast, nibble, drag adjustment, purchase, or sale must confirm immediately via visual + haptic + audio response so cause-and-effect anchors cleanly in memory.
- **Active-Learning FTUE (Zero Text Walls):** Teach mechanics in context through brief signifiers and safe practice rather than upfront prose paragraphs.
