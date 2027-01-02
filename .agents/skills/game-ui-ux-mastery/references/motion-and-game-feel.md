# Motion, Micro-Interactions & Game Feel

Distilled from **Apple HIG (Spring Physics & Direct Manipulation)**, **Material Design 3 Expressive Motion**, and **Game Juice / Feel principles**.

---

## 1. Two Motion Schemes (Match Physics to Intent)

1. **Standard (Utilitarian UI — Zero Distraction):**
   - Smooth, brisk deceleration with **no bounce** (`cubic-bezier(0.22, 1, 0.36, 1)`).
   - Use for: tab switches, modal enter/exit, drawers, filters, tooltips, HUD collapsible panels, sliders.
2. **Expressive (Hero Moments & Rewards):**
   - Lively spring/overshoot curve (`cubic-bezier(0.22, 1.4, 0.36, 1)` or damped spring).
   - Use for: 3D lootbox lid burst, reward reveal pop, trophy/bonus-loot sheen, `"არი ნანინაააა"` rare celebration, challenge win banner.

---

## 2. Tevzavi Timing & Easing Reference

| Interaction | Duration | Curve / Behavior | Notes |
|---|---|---|---|
| **Button Press (`pointerdown`)** | `80–120ms` | Instant `scale(0.95–0.96)` | Respond on **pointer-down**, never wait for `click` (Apple HIG direct manipulation). |
| **Tab / Filter / Chip Toggle** | `140–180ms` | `ease-out` | Crisp state shift; avoid sluggish cross-fades. |
| **Modal / Panel Enter** | `180–220ms` | `cubic-bezier(0.22, 1, 0.36, 1)` | Slight `translateY(8px) scale(0.97) → identity`. |
| **Toast / Invite Banner** | `200–240ms` | `cubic-bezier(0.22, 1, 0.36, 1)` | Slide from safe-area top edge; auto-dismiss cleanly. |
| **Login Hint Tooltip** | `3000ms` total | `10%` enter → `10–85%` hold/float → `100%` exit | Play once per session; dismiss instantly on tap. |
| **Reward Card Reveal Pop** | `320–440ms` | Expressive overshoot + light sheen | Pair with rarity glow & bonus pop. |
| **3D Lootbox Anticipation** | `1.45s / 2.25s / 3.15s / 4.10s` | Turntable align + PointLight swell (`1.2→4.5`) | Anticipation builds value linearly with rarity tier. |
| **2% `"არი ნანინაააა"` Easter Egg** | `2000ms` composite | `ariPopBounce` + `ariSpin` + `ariConfettiFall` | Rare peak moment (Peak-End Rule). |

---

## 3. Multi-Sensory Feedback Stacking (Juice Without Clutter)

Whenever an action matters in gameplay or economy, stack **2–3 synchronized channels**:
- **Visual:** Micro-scale compression, color/border shift, progress rail fill, particle/sheen flash.
- **Haptic:** Distinct tactile rhythm (`soft tick` for UI/drag step, `sharp knock` for bite/hookset, `heavy thump` for big-fish initial push, `triple pulse` for trophy/burst).
- **Audio:** Crisp pitched confirmation scaling with item rarity or catch size.

---

## 4. Interruptibility, Performance & Reduced Motion

- **Interruptible Over Locked:** Users should always be able to release a cast-cancel slide, tap outside a dismissing toast, or adjust drag while reeling (independent `pointerId` capture per control).
- **60fps GPU-Only Properties:** Animate strictly `transform` and `opacity` (and lightweight `box-shadow` only on small focal badges). Never animate `width`, `height`, `top`, `left`, or `filter: blur()` on full-screen mobile overlays.
- **Accessibility Mandatory:** Always respect `@media (prefers-reduced-motion: reduce)` by collapsing animations/transitions to instant state changes while preserving visual clarity and haptics.
