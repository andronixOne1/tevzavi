---
trigger: always_on
---

# Mandatory New-Gear Translation, Synergy & Description Rule

Whenever **any** new or reworked gear is added in Tevzavi (rods, reels, braids, leaders, rigs, lures, sinkers, upgrades, lootboxes, or sets):

1. **Full Localization (`EN / RU / KA`)**: Always check and add complete English (`en`), Russian (`ru`), and Georgian (`ka`) translations for item categories, descriptions, bonus labels, shop metadata, lootbox labels, warnings, and toasts in `src/i18n/translations.ts` and `src/i18n/bonusTranslations.ts` — never leave raw English or internal enum keys visible.
2. **Gear & System Synergies**: Always verify and wire how the new gear interacts with rod actions, fishing techniques (`detectFishingTechnique`, `evaluateFishBite`, `evaluateHooksetSuccess`), snag/durability/loss rules, Gear Sets, Playstyle Lootbox pools, and UI readouts (`ActiveBuffsModal`, `FishingHUD`, `ItemInfoModal`, `TackleSetup`, `ShopModal`, `PresetsPanel`, `LootboxPage`).
3. **Existing Item Descriptions & Warnings**: Always audit existing rods, reels, braids, lures, rigs, leaders, sets, `FISH_ACTIVITY_LEVELS.tacticsTip`, and warning/tip strings (`warn.*`, `setup.*`, bite-off/snag toasts) and update any that should mention or clarify the newly added gear.
