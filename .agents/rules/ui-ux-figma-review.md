---
trigger: always_on
---

# Mandatory UI/UX & Small-Display Review Rule

For **every** new or modified UI/UX element in Tevzavi (modals, buttons, cards, badges, tabs, HUD overlays, forms, or layout rules):

1. **Design Agent Review**: Route the UI/UX design and changes through the `ui-ux-designer` agent (using Figma MCP design checks/specs when available) before finalizing or shipping.
2. **Small-Display Verification (`320px–390px`)**: Ensure every screen and new element fits cleanly without horizontal overflow, clipped text, overlapping controls, or inaccessible buttons on compact mobile viewports (`320px–390px`), including long Georgian (`ka`) and Russian (`ru`) labels.
3. **Required Layout Safeguards**:
   - Use `minmax(0, 1fr)` on grid columns and `min-width: 0` on flex children.
   - Use `clamp()` fluid typography/spacing and `overflow-wrap: anywhere` or clean single-line ellipsis (`overflow: hidden; text-overflow: ellipsis; white-space: nowrap`) where appropriate.
   - Keep scrollable areas inside `max-height` containers with pinned action bars and proper `env(safe-area-inset-*)` padding.
   - Preserve existing interactive hit targets (minimum ~36–40px tap comfort) and high contrast on dark obsidian surfaces.
4. **Principal UI/UX Skill Standards**: Load and apply the `game-ui-ux-mastery` skill (`.agents/skills/game-ui-ux-mastery/SKILL.md`) for every design, HUD, modal, animation, or Figma review — enforcing thumb-zone ergonomics, Fitts's/Hick's/Miller's laws, NN/g progressive disclosure, dark-mode tonal elevation, colorblind-safe non-color cues, optical alignment / Squint Test, and physics-based motion rules.
