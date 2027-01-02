import { Capacitor } from '@capacitor/core';
import { ANDROID_APK_DOWNLOAD_URL } from './appInstall';
import { getNativeAppInfo, openExternalUrlNative } from './haptics';

declare const __APP_BUILD_ID__: string;

export const APP_VERSION = '1.9.27';
export const REQUIRED_ANDROID_VERSION_CODE = 3;
export const REQUIRED_ANDROID_VERSION_NAME = '1.2.1';

export interface PatchNoteEntry {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

export const PATCH_NOTES: PatchNoteEntry[] = [
  {
    version: '1.9.27',
    date: 'Jan 2, 2027',
    title: '15 Mythic Rods, Reels & Braids + Mythic Chassis',
    highlights: [
      'Added 15 new Mythic powers (5 Rods, 5 Reels, 5 Braids) with built-in Mythic Chassis stats: 4 upper-half stats (2 Extra-Rare) on Rods/Reels, and Unbreakable + Infinite Spool + Stealth + 2 bonus perks on Braids.',
      'Rods: Apex Filter, Sovereign Core (+2 to highest Set), Live Sonar Blank (3 cyan hotspots), Apex Activity, and Predator Call (ambush up to 65 cm).',
      'Reels: Echo Spool (90s buoy & 3× escalating chain), Momentum Gearbox (0–5 catch streak), Chrono-Winch (2× retrieve/drain & no slack throws), Sovereign Amplifier (1.5× Set bonuses + ★5 temper cap), and Vault Forger (Trophy crates/pity + free reroll tokens).',
      'Braids: Over-Cap Filament (1.15× record cap), Tandem Weave (35% double landing), Pheromone Silk (species lock), Prismatic Thread (+1 to all Sets), and Depth-Lock Singularity (continuous locked depth).',
      'Enforced strict 1-Mythic-total cap across Rod, Reel, Braid, Rig, and Leader (in loadout, presets, lootbox/Black Market equip, and Marketplace metadata).',
      'Mythic Rods, Reels & Braids drop from both top 3% Trophy catches and the Sovereign Mythic Vault (1% Mythic roll).',
    ],
  },
  {
    version: '1.9.26',
    date: 'Jan 1, 2027',
    title: 'Mythic Vault Rebalance: Rare Cut & 4–5 Stat Drops',
    highlights: [
      'Slashed Sovereign Mythic Vault Rare chance from 55% to 10% and boosted Unique to 89% (Set 60% primary / 40% bonus, 1% Mythic kept).',
      'Mythic Vault Unique and Set gear, braids, and lures now always roll 4–5 bonuses packed with Rare & Extra-Rare/Chase perks (lure species perks stay matched to light/heavy pools).',
      'Added a dedicated Mythic Vault terminal roller so leaders & rigs also roll 4–5 stacked bonuses.',
    ],
  },
  {
    version: '1.9.25',
    date: 'Jan 1, 2027',
    title: 'Workshop Fusion: Same Set, Any Size/Test',
    highlights: [
      'Workshop Duplicate Fusion now matches items by model group, rarity, and exact Set — letting you fuse different tests/sizes of the same rod or reel (e.g., Stella 2500 + Stella 4000) while strictly blocking cross-Set or Set/non-Set fusion.',
      'Donor cards now display each duplicate’s exact variant name and test/size.',
      'Updated Workshop fusion copy across EN, RU, and KA.',
    ],
  },
  {
    version: '1.9.24',
    date: 'Jan 1, 2027',
    title: 'True-Scale Lakes, Nano Softbaits & Gear Set Rebalance',
    highlights: [
      'Expanded Lisi (2.8×), Bazaleti (1.5×), Tbilisi Sea (2.0×), and Algeti (1.8×) horizontally toward their real sizes while keeping depth, casting distances, piers, lamps, trees, reeds, and anglers at true 1:1 human scale (Turtle Lake unchanged).',
      'Rebalanced camera far planes, fog haze, shoreline maps, and live scanner heatmaps to stay aligned across the larger lakes.',
      'Rebalanced all 16 small softbaits (1.1"–2.5") to realistic nano weights (0.08g–1.3g), lowered Mormyshka rig hardware overhead to 0.04g, capped rig hardware overhead on light sinkers, and added 0.15g & 0.2g nano sinkers.',
      'Rebalanced all 17 Gear Sets with strict rod test and reel size ranges (no more light rods in heavy catfish/pike sets or tiny reels on offshore combos) and added lossless profile migration preserving all stats, upgrades, temper ranks, locks, and presets.',
    ],
  },
  {
    version: '1.9.23',
    date: 'Jan 1, 2027',
    title: 'New Timed Events & Golden Ring Window',
    highlights: [
      'Added 3 new Open Cup competition formats: Most Fish Caught, Heaviest Total Bag, and Species Hunter (all fish on the event lake count!).',
      'Added 3 new bonus windows: Golden Ring Event (every 5 catches spawns a Golden Ring — strictly non-duplicated with the Mythic Golden Ring perk), 2× Lootbox Keys, and +30% Trophy Size.',
      'Full EN/RU/KA labels and format-specific leaderboards inside Timed Events.',
    ],
  },
  {
    version: '1.9.22',
    date: 'Jan 1, 2027',
    title: 'Marketplace Trade Refund Fix',
    highlights: [
      'Raised the Marketplace trade delivery inventory limit from 80 to 500 (matching server rules) and ensured each category cap is only checked when items are added to that category.',
      'Fixed declined/expired trade offers silently failing to return items when holding more than 80 rods, reels, or braids — pending refunds now return automatically on reload.',
      'Added a warning toast if a trade claim ever encounters an error.',
    ],
  },
  {
    version: '1.9.21',
    date: 'Jan 1, 2027',
    title: 'Rig Hook Orientation Fix',
    highlights: [
      'Inverted the hook bend on the 3D rig model so the hook point faces upward instead of downward.',
    ],
  },
  {
    version: '1.9.20',
    date: 'Jan 1, 2027',
    title: 'Whitefish on Drop Shot & Carolina (Any Weight)',
    highlights: [
      'Drop Shot and Carolina rigs now allow catching all Whitefish (Carp, Grass Carp, Crucian, Chub, Roach, Tench) with any sinker weight since the softbait moves freely from the weight.',
      'Removed the sinker-weight penalty for Whitefish and passive finesse presentations on Drop Shot & Carolina (softbait size limits still apply).',
      'Updated Drop Shot and Carolina descriptions across EN, RU, and KA.',
    ],
  },
  {
    version: '1.9.19',
    date: 'Jan 1, 2027',
    title: 'Black Market No-Downgrade Fix',
    highlights: [
      'Fixed Set lures and braids sometimes reading as Rare in the Black Market Trader — items with a Set ID are now always treated and grouped as Set.',
      'Trading 3 Set items (lures or braids) is now guaranteed 100% Set and can no longer downgrade to Unique or Rare.',
      'Hardened Black Market rarity rounding and normalized Set rarity on newly added lures and braids.',
    ],
  },
  {
    version: '1.9.18',
    date: 'Jan 1, 2027',
    title: 'Mythic Titan Drag (50kg) Fix',
    highlights: [
      'Removed the 1.15× weakest-line cap on the Mythic 50kg Drag perk so it truly sets max reel drag to 50kg regardless of equipped reel, braid, or leader.',
      'Updated the in-game HUD drag pill and fight drag label to show the 50kg max clearly (e.g., 25/50kg, or 50kg at 100%) with a subtle mythic crimson-orange accent.',
      'Updated Titan Drag (50kg) descriptions across EN, RU, and KA.',
    ],
  },
  {
    version: '1.9.17',
    date: 'Jan 1, 2027',
    title: 'Black Market Braids & Same-Set Reforge',
    highlights: [
      'Brought braided Lines back to the Black Market Trader (7 categories: Lines, Rigs, Wire, Fluoro, Spoons, Hardbaits, and Softbaits) with Set chance on every tier.',
      'Same-Set Braid Reforge: trade 3 Set braids from the same Set to guarantee keeping that exact Set with 2–4 freshly rolled bonuses and boosted rare/chase odds.',
      'Smart Auto-Fill now prioritizes completing a matching Set triplet for Lines when available.',
    ],
  },
  {
    version: '1.9.16',
    date: 'Dec 31, 2026',
    title: 'Black Market Rigs & 0.01% Mythic Chance',
    highlights: [
      'Added Rigs to the Black Market Trader alongside Wire, Fluoro, Spoons, Hardbaits, and Softbaits (6 categories total) with built-in weights and 10-pack output.',
      'Set the Mythic drop chance across Rigs, Wire, and Fluoro to 0.01% on every tier (now displayed accurately in the live odds strip as 0.01% / 99.99%).',
      'Enforced the 1-Mythic equip limit when quick-equipping a Mythic rig from the trader.',
    ],
  },
  {
    version: '1.9.15',
    date: 'Dec 31, 2026',
    title: 'Highlight Unique Bonuses in Market & Workshop',
    highlights: [
      'Extra-rare, chase, and mythic bonuses now glow amber-gold / crimson-orange with a sparkles icon inside the Black Market Trader, Duplicate Fusion donor cards, Marketplace (Browse, Offers & Sell), and Trade Offer modal — matching inventory and lootboxes so good rolls stand out.',
      'Trade Offer modal now displays up to 4 stat chips per item so no unique bonus is hidden.',
    ],
  },
  {
    version: '1.9.14',
    date: 'Dec 31, 2026',
    title: 'Black Market Trader — Lines Removed',
    highlights: [
      'Removed braided lines from the Black Market Trader. Tradeable categories are now Wire, Fluoro, Spoons, Hardbaits, and Softbaits.',
      'Balanced the 5-category selector cleanly as a 2+3 grid on mobile and a single 5-column row on wider screens.',
    ],
  },
  {
    version: '1.9.13',
    date: 'Dec 31, 2026',
    title: 'Black Market Same-Quality Fusion & Random Bonus Rolls',
    highlights: [
      'Black Market Trader now strictly requires 3 items of the exact same quality (Basic, Uncommon, Rare, Unique, or Set) — mismatched qualities dim automatically and Auto-Fill 3 respects your active quality.',
      'Set items can now drop from every Black Market tier for lines, spoons, hardbaits, and softbaits (starting at 3% on 3× Basic up to 65% on 3× Set), with Mythic leaders rolling on 3× Rare (2%) and 3× Unique (7%).',
      'Output bonus count (0–4 stats; Mythic perk + 0–2 bonus leader stats) and bonus tier (standard / rare / chase) now roll randomly independently of item rarity.',
    ],
  },
  {
    version: '1.9.12',
    date: 'Dec 31, 2026',
    title: 'Workshop Black Market Trader (3-for-1 Exchange)',
    highlights: [
      'Added the Black Market Trader tab inside the Workshop to turn clutter into upgrades: trade 3 unlocked, unequipped items of the same type (Lines, Wire, Fluoro, Spoons, Hardbaits, Softbaits) for 1 fresh item of the same type with live upgrade odds.',
      'Higher-rarity inputs boost output rarity odds (up to Set drops for lines/lures and 5% Mythic Leader chance on 3× Unique leaders), with best-of-2 bonus rolling on upgrades and Auto-Fill 3 for fast cleanup.',
      'Full EN / RU / KA localization, 1-Mythic equip protection on quick-equip, and preset/lock safety checks.',
    ],
  },
  {
    version: '1.9.11',
    date: 'Dec 31, 2026',
    title: 'Marketplace Bonus Search & Set Names on New Filter',
    highlights: [
      'Marketplace (Browse & Sell tabs) and Trade Offer modal now search across rolled RPG stats, Mythic perks, Set bonuses, and installed rod/reel upgrades in EN / RU / KA with amber-gold match highlighting on matching chips.',
      'Fixed missing Set names on Inventory New-filter and unified search cards for rods, reels, lines, and lures — they now display the iridescent Set · ShortName pill and accent color just like regular tabs.',
    ],
  },
  {
    version: '1.9.10',
    date: 'Dec 31, 2026',
    title: 'Guaranteed Golden Ring Bite & Charge Protection',
    highlights: [
      'Fixed a bug where landing a Golden Ring cast consumed all 35 charges immediately on splashdown before a fish actually bit, allowing short casts (~14m) to finish with zero fish and a wiped charge.',
      'Golden Cast now blocks snags until strike, resets bite cooldown, boosts activity to 5.5×, guarantees a strike within 2.8s (or ≤4m from shore) with 35% Goldfish upgrade odds, and only consumes the 35-catch charge once a fish actually strikes.',
      'Restored ტყვნარტურჩიკ’s Golden Ring catch counter to 33/35.',
    ],
  },
  {
    version: '1.9.9',
    date: 'Dec 31, 2026',
    title: 'Cleaner Lake Map Modal',
    highlights: [
      'Removed the horizontal bottom preset spot pill bar from the lake map modal — map pins and tap-anywhere shoreline teleport stay intact.',
      'Tightened safe-area height and title truncation polish on compact 320px–390px viewports.',
    ],
  },
  {
    version: '1.9.8',
    date: 'Dec 31, 2026',
    title: 'Lootbox Instant Sell & Inventory Filter by New',
    highlights: [
      'Added individual Sell buttons on every sellable lootbox reward (primary gear/lure, bonus lures, bonus braid, and full terminal rig/leader packs) plus a Sell All button at the exact 20% inventory refund rate (softbaits remain non-sellable).',
      'Added a New filter pill beside the inventory search bar showing your unread count across all categories — filter straight to newly acquired gear, combine with search, see NEW badges consistently, and sell unwanted drops right from the list.',
      'Full EN / RU / KA localization and balanced 320px–390px mobile button wrapping.',
    ],
  },
  {
    version: '1.9.7',
    date: 'Dec 31, 2026',
    title: 'Full Lure-Type Set Coverage, Mythic Leaders & 1-Mythic Limit',
    highlights: [
      'Every one of the 17 Gear Sets now includes at least 1 softbait, 1 spoon, and 1 hardbait so you can complete set bonuses with any lure style.',
      'Added Mythic Leaders (50/50 Trophy drop split with Mythic Rigs, always indestructible) sharing all 8 Mythic perks plus 3 new leader-exclusive perks: Phantom Wire (100% bite-proof + 1.45× ghost stealth), Apex Knot (zero short-strike misses, +50% shock cushion, +60% fatigue), and Phase Leader (100% snag immunity + +35% fish size).',
      'Enforced a 1-Mythic-at-a-time equip limit (Rig OR Leader) with auto-swap and localized EN / RU / KA notices across loadout equipping, Presets, Item Info, Catch Showcase, Marketplace, and Trade Offers.',
    ],
  },
  {
    version: '1.9.6',
    date: 'Dec 31, 2026',
    title: 'Mythic Bonus Descriptions Everywhere',
    highlights: [
      'Every Mythic item now displays its full localized bonus description (EN / RU / KA) directly in its description across Rig cards, global search, Item Info modal, Lootbox reveals, Marketplace listings/offers/sell cards, and Trade Offer modal.',
      'Compact lure-tab rig chips now show the Mythic perk short name, with a full active Mythic rig banner underneath and the Mythic perk tag in Presets.',
      'Styled crimson Mythic stat chips with crisp borders, sparkle icons, and mobile-safe wrapping across 320px–390px screens.',
    ],
  },
  {
    version: '1.9.5',
    date: 'Dec 31, 2026',
    title: 'Golden Ring Visibility & Cast-Range Spawn Fix',
    highlights: [
      'Clamped Mythic Golden Ring spawn distance to 7.5–18m (and within 80% of rod max cast distance) and tightened spawn yaw to ±4° so it always appears dead-center inside portrait phone view and within easy cast range.',
      'Added a vertical additive golden light pillar and rising golden halo ring above the water surface so the Golden Ring is unmistakable in waves, rain, and daylight.',
      'Slowed ring expiry while a cast is mid-air, reduced missed-ring retry cooldown from 30s to 10s, lowered minimum water ray requirement to 7.5m, and credited double catches toward the 35-catch charge.',
    ],
  },
  {
    version: '1.9.4',
    date: 'Dec 31, 2026',
    title: 'Roulette Mode & True Fishing-Winner Hardcore Mode',
    highlights: [
      'Renamed the previous D100 dice-roll challenge mode to Roulette with its own distinct purple-gold theme, RL HUD pill, and full EN / RU / KA localization.',
      'Added a true Hardcore mode where all caught fish FC AND every loot drop are escrowed into one winner-takes-all pool — the actual top fishing winner takes everything (supporting both Total cm and Target Species rules).',
      'If a Hardcore challenge ends in an exact tie (or 0 qualifying catches) with escrowed drops in the pool, tied anglers roll a sudden-death D100 tiebreaker.',
      'Replaced the toggle with a 3-way Standard / Hardcore / Roulette selector, polished for 320px–390px screens.',
    ],
  },
  {
    version: '1.9.3',
    date: 'Dec 31, 2026',
    title: 'Fix Indestructible Lure Loss in Snags & Set-Bonus Protection',
    highlights: [
      'Fixed a bug where Indestructible lures granted by 3pc/4pc Gear Sets (Topwater Phantom, Apex Surface King, Zephyr Overlord, Apex Leviathan, Ambush Stalker) could still be lost when cutting or snapping a snag.',
      'Updated consumeOneLureUnit and applySoftbaitHitWear to honor set-granted Indestructible alongside rolled Indestructible stats across all snag, cut, crack-off, snap, and pike bite-off checks.',
      'Restored affected set lures to Soulkalmakhi and Qouva in Firestore.',
    ],
  },
  {
    version: '1.9.2',
    date: 'Dec 31, 2026',
    title: 'Full EN / RU / KA Localization for In-Game Messages & Toasts',
    highlights: [
      'Translated over 100 in-game messages, warnings, and toast notifications into Russian and Georgian — including bites, hooksets, pike/trout candle leaps, ambush attacks, snags, line snaps, lucky finds, loot drops, and Hardcore escrow notices.',
      'Localized party, challenge, marketplace, workshop, Fishpedia, contract, timed event, scanner summary, and account recovery notifications.',
      'Replaced remaining hardcoded English HUD and Party Lobby labels (Max cast distance, Drag label, You, In Game, Party Full, Join Lobby, password placeholders, and lake selection).',
    ],
  },
  {
    version: '1.9.1',
    date: 'Dec 31, 2026',
    title: 'Splash Ring Fix, Lakebed Clearance & Cleaner Transparent HUD',
    highlights: [
      'Fixed ripple/splash rings occasionally punching a dark donut hole through the water surface by disabling depthWrite on water overlays and hiding idle rings.',
      'Improved hooked fish lakebed clearance along shallow slopes using 7-point floor sampling, look-ahead depth checks, extra shallow pebble clearance, and smooth nose-up slope pitch.',
      'Moved Presets, Active Buffs, and Golden Ring pills up directly under Tackle & Map with a downward-opening popover, mutual popover closing, and shifted top alerts.',
      'Made the sonar radar and walk D-pad substantially more transparent with crisp text/icon shadows and fixed Georgian walk label wrapping.',
    ],
  },
  {
    version: '1.9.0',
    date: 'Dec 31, 2026',
    title: 'Hardcore Challenge Mode — Escrowed Drops & D100 Showdown',
    highlights: [
      'New Hardcore toggle when creating a party challenge: all caught fish FC AND every bonus loot drop (keys, rods, reels, braids, leaders, rigs, lures) are escrowed into one shared winner-takes-all pool.',
      'High-anticipation final 1–100 D100 dice showdown when the timer hits 0:00 — animated roll reveal with audio/haptics, 45s round timer, and live contender board.',
      'Sudden-death tiebreaker rounds automatically advance tied top rollers until a sole winner claims the entire pot and all escrowed drops.',
      'Leaving, closing, or timing out forfeits your rewards straight into the pool for the remaining anglers. Full EN / RU / KA localization and compact mobile polish.',
    ],
  },
  {
    version: '1.8.2',
    date: 'Dec 31, 2026',
    title: 'High-Detail Blender 3D Rods, Reels, Lures & K-Frame Guides',
    highlights: [
      'Rebuilt all 41 rod handles in Blender 5.3 with fluted aluminum locking nuts, Fuji/Skeleton/Carbon Monocoque seats, stepped anodized winding checks, wire hook keepers, and 4 new flagships (Evergreen Squidlaw, Superior, Zephyr & Zenaq Snipe S76X).',
      'Rebuilt all 27 spinning reels with sculpted Monocoque bodies, torx screws, ported AR-C spools with wound line, Air Rotor & tubular Air Bail wire, line roller, size-accurate I/T/SW-power knobs, plus Daiwa 22 Exist LT.',
      'Rebuilt all 37 lures (15 hardbaits, 17 softbaits, 5 spoons): ribbed boot-tail shads, clawed crawfish, nymph larva, translucent coffin diving bills, cupped feathered poppers, articulated V-jointed swimbaits, 3D eyes/trebles, and cupped hammered spoons (player color tinting preserved).',
      'Upgraded Workshop & Item 3D rod previews with angled dual-leg K-frame guides, SiC ceramic inner rings, and metallic thread-wrap binding collars.',
    ],
  },
  {
    version: '1.8.1',
    date: 'Dec 30, 2026',
    title: 'Per-Crate 10-Open Lootbox Pity & +50% Workshop Pricing',
    highlights: [
      'Each Playstyle Lootbox now tracks its own independent Set Item pity counter (cannot build pity on cheaper Wildcard crates to cash out on specialized vaults).',
      'Raised the guaranteed Set Item pity threshold to 10 opens per crate (with a clean 10-segment progress bar reviewed for 320px–390px EN/RU/KA displays).',
      'Increased all Workshop FC costs by +50% (part upgrades, Tap-to-Reroll, and Duplicate Fusion / Tempering) to keep progression balanced.',
    ],
  },
  {
    version: '1.8.0',
    date: 'Dec 30, 2026',
    title: 'Workshop Overhaul: Duplicate Fusion, Stat Reroll, Masterwork 5/5 & Zenaq Naming Fix',
    highlights: [
      'Fixed the Workshop rod/reel selector strip collapsing to a sliver — added flex-shrink guards so all rods and reels stay cleanly browsable and tappable.',
      'Slashed Workshop FC part upgrade costs (~4–5× cheaper) and added a 5/5 Masterwork Bonus (+15% to all rolled stats on fully fitted rods & reels).',
      'Added Tap-to-Reroll: select any rolled stat on Uncommon/Rare/Unique/Set gear and reroll it for FC while preserving its tier and temper rank.',
      'Added Duplicate Fusion / Tempering (★1 → ★2 → ★3): sacrifice 1 unlocked, unequipped duplicate of the same model & rarity to permanently boost all rolled stats (refunds 50% of donor upgrade FC and retargets presets safely).',
      'Fixed Zenaq rod naming duplicating the brand name (Zenaq Zenaq Snipe S76X → Zenaq Snipe S76X across all variants).',
      'Full EN/RU/KA translations and ui-ux-designer small-display (320px–390px) review polish.',
    ],
  },
  {
    version: '1.7.9',
    date: 'Dec 30, 2026',
    title: '3-Tier Snag Severity System (Bonus-Only Dead Snags)',
    highlights: [
      'Snags now roll one of three severities: Light Snag (easy recovery), Heavy Snag (faster overload & progress slips when resting — pulse carefully!), and Dead Snag (wedged solid).',
      'Dead Snags cannot be pulled free on plain/no-bonus gear (progress locks at Jammed) — you need 15%+ Un-Snag bonus or Unbreakable Line to pry them free, otherwise Cut Line or risk snapping (Lucky Salvage / Indestructible lures still protect on snap).',
      'Weedless Texas rigs, Snag Resistance, and heavier braids lower Dead Snag odds and improve recovery; clearing harder snags scales bonus loot rates (still cooldown-gated).',
      'Updated the in-game Snag HUD card with severity badges, jammed hazard bar, escape guidance, full EN/RU/KA translations, and small-display (320px–390px) UI/UX polish.',
    ],
  },
  {
    version: '1.7.8',
    date: 'Dec 30, 2026',
    title: 'Smooth 1-Second Event Countdown Timer',
    highlights: [
      'Fixed the HUD and menu Timed Event countdown freezing for 5+ seconds and jumping — timers now tick smoothly on every exact second boundary using an isolated LiveCountdown component.',
      'Uses tabular-nums so digits never shift width on compact mobile screens, and resyncs immediately when returning from background.',
      'Replaced the coarse 5-second App-level polling interval with an exact event boundary timeout for on-time start/end transitions with lower re-render overhead.',
    ],
  },
  {
    version: '1.7.7',
    date: 'Dec 30, 2026',
    title: 'Unbreakable + Titan Drag Snap Fix & Indestructible Leader Immunity',
    highlights: [
      'Fixed a bug where the final tension snap check still bypassed Unbreakable immunity when Titan Drag (50kg) was equipped, snapping thin Unbreakable braids under normal 5000-reel drag.',
      'Unbreakable braided lines are now consistently snap-proof across all fight phases even when paired with Titan Drag (50kg), and HUD tension tones match.',
      'Indestructible leaders now also block pike razor-teeth bite-offs and display Safe bite-off risk in tackle stats.',
      'Fixed the LINE SNAPPED toast displaying Tension (0.0kg) after resetting state, and fixed false negative line-loss meters on Infinite Spool / Unbreakable lines.',
    ],
  },
  {
    version: '1.7.6',
    date: 'Dec 30, 2026',
    title: 'Party Member Kick (Blocked During Challenges)',
    highlights: [
      'Party leaders can now kick members from the Party Lobby using a compact 36×36px action button with an inline confirmation strip.',
      'Kicking is automatically disabled and rejected server-side while a challenge is pending, counting down, or active.',
      'Removed players immediately exit the party on their device with a localized notification toast.',
      'Added full EN/RU/KA translations and small-display (320px–390px) responsive polish.',
    ],
  },
  {
    version: '1.7.5',
    date: 'Dec 30, 2026',
    title: 'Unbreakable Line Fight Power & Tension Cap Fix',
    highlights: [
      'Unbreakable braided lines now transmit your reel’s full drag class instead of locking tension, pumping leverage, and fight control at the thin line’s nominal break limit.',
      'Skipped thin-line fray/fatigue accumulation and found-lure snaps when Unbreakable is active.',
      'Updated the HUD tension bar limit and color tone on Unbreakable setups to reflect your reel’s true drag ceiling without false redline panic.',
      'Mythic 50kg Drag still bypasses Unbreakable only when pushed above both the reel’s native drag and 1.15× line break.',
    ],
  },
  {
    version: '1.7.4',
    date: 'Dec 30, 2026',
    title: 'Cloud Sync Cutoff Fix, Retrieve Depth Physics & Android Gyro Flick Fallback',
    highlights: [
      'Fixed a Firestore security-rule delta cap (totalCatches <= 5) that silently blocked cloud sync after offline/retry gaps, raised instance caps to 250, and made preset & reward claims sync immediately to the cloud.',
      'Hardened cloud-vs-local profile tie-breaking so opening the app on a second phone never overwrites unsynced catches or presets from another device.',
      'Rebalanced sinking retrieve physics so weighted rigs (5g–20g+) and spoons hold realistic mid/deep depth instead of climbing straight to the surface on 3000–4000 reels.',
      'Added Android flick-detection fallbacks (high-pass accelerationIncludingGravity + orientation-delta angular velocity) when e.acceleration or rotationRate is missing.',
      'Blocked equipping softbait rigs onto spoons/hardbaits so loadouts never store invalid rig/weight combinations.',
    ],
  },
  {
    version: '1.7.3',
    date: 'Dec 30, 2026',
    title: 'Realistic Shore-Distance Fish Distribution & Sizing',
    highlights: [
      'Smaller and juvenile fish (Small Perch, Small Pike, Roach, Crucian Carp, Chub) now statistically favor waters closer to shore.',
      'Bigger species (Large Pike, Zander, Wels Catfish, Common & Grass Carp, Asp) now prefer offshore water and only patrol close to shore occasionally — with higher nearshore chances at night or inside reed beds.',
      'Specimen size tiers (small / big / trophy) and within-tier lengths now scale with true distance from the nearest shoreline (using shoreline polygon distance so casting parallel along the bank still reads as nearshore).',
      'Myths & Golden Ring guaranteed Trophy casts remain unaffected.',
    ],
  },
  {
    version: '1.7.2',
    date: 'Dec 30, 2026',
    title: 'Complete Gear Set Rework & Lossless Item Migration',
    highlights: [
      'Replaced all 6 overlapping Gear Sets with brand-new unique archetypes & mechanics: Carp Sovereign (2.5× Carp & Grass Carp), Ambush Stalker (3× Ambush Double-Catch up to 55cm, Apex predator never lets go & 2× Ambush Payout), Mythic Seeker (2× Mythic Rig drop rate & +1 Specimen/Giant drop), Tournament Blitz (Zero Short-Strike Misses & +45% Activity/Fatigue), Storm Breaker (Storm/Bad-Weather Immunity), and Marsh Botanist (2.5× Tench, Crucian & Chub).',
      'Split Brown Trout (Alpine Trout Hunter: 2.5× Brown Trout & Candle-Jump Anchor), Asp (Silver Torpedo: 2.5× Asp & +30% Cast Distance), and Topwater Phantom (+50% Surface Strike on all topwater species) so all 17 Gear Sets have distinct identities.',
      'Automatic lossless migration converts existing owned items, presets, and Marketplace snapshots to the new sets while preserving every stat, upgrade, lock, and quantity.',
      'Added full EN/RU/KA translations and Active Buffs Modal readouts for all 13 new set mechanics.',
    ],
  },
  {
    version: '1.7.1',
    date: 'Dec 30, 2026',
    title: 'Distinct Identities for All 5 Duplicate Gear Set Pairs',
    highlights: [
      'Reworked Night Sentinel (precision jigging, hookset, Ghost Stealth & snag/softbait save) vs Abyssal Zander King (trophy boss drag overdrive, hook hold, +45% Trophy FC & +20% Size).',
      'Reworked Surface Predator (heavy-cover ambush pike with Chameleon, Snag Resist & Razor Guard) vs Apex Surface King (heavy swimbait trophy pike with Cast Weight/Distance & Indestructible Lure).',
      'Differentiated Lisi Perch Hunter (economical softbait starter) vs Perch Monarch (key-farming & bite sensitivity royal set), Mormish Whisperer (hook hold & shock cushion) vs Nano Grandmaster (unbreakable UL giant-slayer), and Treasure Diver (snag-free salvage diver) vs Gilded Fortune (key, jackpot & +20% Goldfish farmer).',
      'Updated all EN/RU/KA set bonus translations across the game.',
    ],
  },
  {
    version: '1.7.0',
    date: 'Dec 30, 2026',
    title: 'Mythic Rarity & 8 Independent Mythic Rigs',
    highlights: [
      'Introduced the new crimson-orange MYTHIC rarity tier — independent non-set chase items that are always indestructible (1×) and never drop from lootboxes.',
      'Mythic Rigs drop exclusively from Trophy-tier catches of non-juvenile species (guaranteed on top 3% record-breakers, scaling across the Trophy bracket).',
      '8 unique game-changing Mythic Rig perks: Twin Echo (2× numeric Rod/Reel/Braid stats), Titan Drag (50kg, capped at 1.15× line strength), Omni-Test (0.1–100g), Double Spoils (2× FC & drops), Horizon Cast (200m), Golden Ring (35-catch charge → 5s water ring → guaranteed Trophy or 10× Goldfish), Ascended Drops (+1 rarity tier & 2× Set chance), and Key Surge (2× chance & +1 key).',
      'Full 3D Golden Ring water beacon, Catch Showcase Mythic drop banner, Active Buffs & Item Info support, Marketplace Mythic filter, and complete EN/RU/KA translations with small-display polish.',
    ],
  },
  {
    version: '1.6.32',
    date: 'Dec 30, 2026',
    title: 'Batch Sell, Indestructible Selling & Marketplace Support for Leaders & Rigs',
    highlights: [
      'Leaders and Rigs can now be instant-sold as a full stack ("Sell All ×N") or one at a time ("Sell 1×"), with distinct amber vs slate buttons in the Sell dialog.',
      'Indestructible rolled leaders and rigs can now be sold cleanly while remaining completely unbreakable during fishing.',
      'Added full Player Marketplace listing, buying, trade offers, and item locking for Leaders and Rigs (with updated Firestore security rules).',
      'Refined Marketplace filter pills into compact horizontal single-row scroll strips (Type + Rarity) with full EN/RU/KA labels for small displays.',
    ],
  },
  {
    version: '1.6.31',
    date: 'Dec 30, 2026',
    title: 'Removed Floating Rarity Rings on 3D Rods & Reels',
    highlights: [
      'Removed the glowing pink/purple/gold rarity halo rings around equipped rods and reels in-game and in 3D item previews for a cleaner, realistic look.',
    ],
  },
  {
    version: '1.6.30',
    date: 'Dec 30, 2026',
    title: 'Wels Catfish Minimum Bite Depth Lowered to 3m',
    highlights: [
      'Lowered Wels Catfish minimum prime bite depth from 4.0m (3.2m spec) to 3.0m across bite physics, scanner hotspots, and habitat fallbacks — making Bazaleti Lake’s reachable 3–4m zones genuinely viable for catfish hunting.',
    ],
  },
  {
    version: '1.6.29',
    date: 'Dec 30, 2026',
    title: 'Streamlined Rigs & Lossless Reallocation',
    highlights: [
      'Removed Tokyo Rig, Ned Rig, Shallow Stinger Rig, and Free Rig to keep the rig lineup tight and clear.',
      'Automatic v4 migration losslessly reallocates every owned pack (keeping quantities, rarities, rolled stats, durability, and built-in weights): Ned → Drop Shot, Free → Carolina, Tokyo → Jig Rig, Stinger → Classic Jig Head.',
      'Expanded Jig Head, Cheburashka, and Jig Rig weight pools up to 40–80g, transferred rig presentation bonuses to the remaining rigs, updated lootbox pools, and refreshed EN/RU/KA descriptions and tips.',
    ],
  },
  {
    version: '1.6.28',
    date: 'Dec 30, 2026',
    title: 'Ambush Double-Catch Fix & Full Stability Audit (21 Fixes)',
    highlights: [
      'Fixed the predator ambush double-catch bug where fish.ambushChecked was set before rolling, causing a 0% ambush rate! Chance tuned to 2.5–5.0% on eligible catches, with full Fishpedia, Contracts, and trophy/set coin credit for the prey fish.',
      'Fixed cloud sync race & migration overwrite risk, enforced item locks on instant-sell and marketplace lure listings, fixed stale-ID sell/refund edge cases, and bumped marketplaceRevision on every sell.',
      'Fixed instance ID tracking across starter bundles, lootbox equips, account restore, presets, and Customize equips; cleared legacy loose sinker stock on v3 migration; added weight-safe rig fallback and live HUD rig quantity.',
      'Fixed unconditional 1.03× snap bypassing the 2.2s hookset grace, tilt-up zero-peel winch exploit, candle-jump false slack, 0m braid aiming strobe, stuck Walk D-pad / REEL button deadlock, Walk-the-Dog splash coords, candle splash haptics, snap lure/braid consumption, and iOS double-tap guard regressions.',
    ],
  },
  {
    version: '1.6.27',
    date: 'Dec 30, 2026',
    title: 'Hotfix: False Slack-Line Hook Throws While Reeling',
    highlights: [
      'Fixed a bug where removing the fake drag tension floor in v1.6.26 caused smaller fish to trigger false "slack line" hook-throws even while continuously holding REEL.',
      'Scaled low-tension and candle-jump slack checks to fish pull force so actively reeling or pumping keeps the line tight.',
    ],
  },
  {
    version: '1.6.26',
    date: 'Dec 30, 2026',
    title: 'Size-Realistic Fish Fights & Trophy Tank Drag-Peeling',
    highlights: [
      'Removed artificial drag-based tension floors and the 0.4 m/s pause-peel minimum so small fish (like a 25 cm pike) no longer generate multi-kg phantom tension or peel heavy drag.',
      'Smaller fish now burst more often with brief, light darts and tire quickly when pressured; pike and brown trout candle jumps now require realistic minimum sizes (42 cm / 28 cm).',
      'Big & trophy fish (especially 65–110 cm zander, pike, carp & catfish) now burst less frequently but maintain massive steady tank resistance and steadily peel drag even between bursts.',
    ],
  },
  {
    version: '1.6.25',
    date: 'Dec 30, 2026',
    title: 'Unified Weighted Rigs & Cleaner Rigs Inventory',
    highlights: [
      'Removed the separate loose Sinker Weights sections from Tackle Setup (Rigs & Lures), inventory search, Shop, and Presets.',
      'All Basic rigs now carry built-in weights just like Rare & Unique rigs — pick your preferred weight right on each rig card in Shop → Rigs (with exact per-weight stock counts).',
      'Automatic v3 migration gives existing Basic rigs realistic built-in weights and converts any owned loose sinkers into matching weighted rig packs so nothing is lost.',
    ],
  },
  {
    version: '1.6.24',
    date: 'Dec 29, 2026',
    title: 'Sharper Inventory Search & Rounded Focus Ring',
    highlights: [
      'Removed item and stat descriptions from inventory search criteria so queries match strictly against names, brands, specs, rarities, colors, set names & bonuses, upgrades, and stat labels.',
      'Fixed the square focus outline inside the rounded inventory search bar — the purple focus stroke now cleanly hugs the pill border.',
    ],
  },
  {
    version: '1.6.23',
    date: 'Dec 29, 2026',
    title: 'General Inventory Search (Names, Stats, Sets & Weights)',
    highlights: [
      'Added a cross-category search bar in the inventory that searches item names, brands, rolled RPG stats, innate traits, set names & set bonuses, upgrades, colors, rod actions, and weights in EN/RU/KA.',
      'Searching terms like "gold" surfaces every rod, reel, braid, lure, rig, or set item carrying a Goldfish bonus with glowing amber highlights showing why each item matched.',
      'Tap any search result to equip it directly without clearing the search so you can assemble full themed loadouts in seconds.',
    ],
  },
  {
    version: '1.6.22',
    date: 'Dec 29, 2026',
    title: 'Weighted 10× Rig Drops, Type Filter & Weight Sort',
    highlights: [
      'Lootbox rigs now always drop in 10× packs with realistic built-in sinker weights (e.g., 10× 5g Cheburashka Rig + rolled RPG bonuses) — no loose sinker consumed when lost.',
      'Existing dropped RPG rigs automatically migrate to weighted 10× packs matching their rig class.',
      'Added rig type filter pills (with red new-item dots) and a Weight / Rarity / Name sort bar in Rigs & Sinkers and softbait rigging.',
    ],
  },
  {
    version: '1.6.21',
    date: 'Dec 29, 2026',
    title: 'RPG Leaders & Rigs (Separate Cards, Rarities & Rolled Bonuses)',
    highlights: [
      'Leaders and Rigs are now full RPG item instances with Uncommon, Rare, and Unique rarities, 1–3 randomly rolled bonus stats (including the Unique Indestructible chase perk!), and separate inventory cards for every lootbox drop.',
      'Automatic lossless migration splits previously stacked extra crate packs into brand-new Rare & Unique RPG Leader/Rig cards with rolled bonuses so every player keeps 100% of their dropped packs.',
      'Upgraded Tackle Setup, Lootbox reveals, Item Info 3D modal, Active Buffs modal, and Presets to show rarity borders, innate vs rolled stat chips, and indestructible durability bars across EN/RU/KA.',
    ],
  },
  {
    version: '1.6.20',
    date: 'Dec 29, 2026',
    title: 'Disabled iOS Double-Tap Magnifying Glass',
    highlights: [
      'Blocked the iOS Safari / WKWebView double-tap and double-tap-and-hold magnifying glass (loupe) and stray text selections across the game UI.',
      'Preserved smooth scrolling, form inputs/selects, and rapid button taps via safe synthetic click replay.',
    ],
  },
  {
    version: '1.6.19',
    date: 'Dec 29, 2026',
    title: 'Smooth Zero-Jump Sticky UI, Custom Tackle Icons & Bait Badges',
    highlights: [
      'Rebuilt the pinned upper header and sticky tackle dock with out-of-flow fixed positioning, constant in-flow spacers, and smooth grid-row collapse animations — zero layout jumps when scrolling.',
      'Replaced the horizontal scrolling tackle bar with a compact 6-column grid that fits every phone screen with no horizontal scroll, using short EN/RU/KA labels and bespoke SVG icons (rod, spinning reel, braid spool, leader knot, lure fish, and sinker).',
      'Added glowing red "new" dot badges on the Softbaits, Hardbaits, and Spoons bait-type tabs whenever you have unseen lures in that category.',
    ],
  },
  {
    version: '1.6.18',
    date: 'Dec 29, 2026',
    title: 'Sticky Setup Header & Tackle Dock',
    highlights: [
      'Pinned the upper setup header (player greeting, FishCoins, shop/settings, Back to Game, and Party Lobby) so all mid-page content scrolls smoothly underneath it.',
      'Active Set Bonuses and Tackle Folder Tabs now stick cleanly underneath the fixed header once you scroll past them, keeping gear slots accessible at all times.',
      'Added automatic compact mode on scroll for small mobile screens (side-by-side quick buttons + collapsible set bonus summary pills).',
    ],
  },
  {
    version: '1.6.17',
    date: 'Dec 29, 2026',
    title: 'Reed Stalker Set Rework (Shallow Reed-Edge Finesse)',
    highlights: [
      'Reworked Reed Stalker from a weaker Topwater Phantom clone into a distinct emerald Shallow Reed-Edge Finesse set for chub, tench, whitefish & big perch.',
      'Updated set gear to Pitbull 4 PE 0.4 / PE 0.8 braids and Jackall Chubby Popper, Jackall Chubby & Reins Aji Ringer Worm (existing PE 1.5 pieces keep their set bonus).',
      'New bonuses — 2pc: +100% Whitefish (2×) & +35% Big Perch; 3pc: Ghost Stealth & +40% Snag Resist; 4pc: All-Weather Topwater Edge, +20% Bite Sensitivity & +25% 2× Payout.',
      'Moved Reed Stalker from the Predator Crate & heavy trophy drops into the Finesse Crate & finesse trophy drop pool, with updated EN/RU/KA translations.',
    ],
  },
  {
    version: '1.6.16',
    date: 'Dec 29, 2026',
    title: 'Instant Event Lake Entry',
    highlights: [
      'Tapping "Go to Lake & Join" in Timed Events now joins the event and takes you straight into fishing on that lake instead of leaving you on the setup screen.',
      'Players on the setup screen who already joined the active event can still tap the button to jump straight in-game to the event lake.',
    ],
  },
  {
    version: '1.6.15',
    date: 'Dec 29, 2026',
    title: 'Test-Scaled Rod Blank Thickness & Guide Ring Sizes',
    highlights: [
      'Lower-test rods (Nano / UL / Light) now render with physically thinner blanks and smaller, tighter-hugging guide rings, scaling smoothly up to the full default thickness and ring size on 80g+ Heavy / XH rods.',
      'Matched the exact same blank & guide ring scaling inside 3D inventory previews and item thumbnails.',
    ],
  },
  {
    version: '1.6.14',
    date: 'Dec 29, 2026',
    title: 'Elastic Rod Blank Physics (Action & Test-Power Wiggle)',
    highlights: [
      'Added a 2-axis elastic cantilever rod blank spring-damper simulation in 3D driven by real rod action (Slow → Extra Fast) and max test weight (1.2g Nano → 110g XH).',
      'Lower-test Slow / Mod-Slow / Moderate rods flex deeper through the blank and wiggle visibly longer during jigging, mormyshing micro-twitches, and casts; higher-test and Fast / Extra Fast rods stay crisp, tight, and fast-recovering.',
      'Inertial tip lag and 2nd-mode S-wave whip scale with rigged lure + sinker weight, with automatic tension damping during fish fights and snags.',
    ],
  },
  {
    version: '1.6.13',
    date: 'Dec 29, 2026',
    title: 'Guaranteed Different Daily Contract Reroll',
    highlights: [
      'Fixed daily contract rerolls occasionally rolling the exact same contract objective (50% on Easy, 25% on Medium/Hard). Rerolls now guarantee a different objective type and avoid duplicating other active daily contracts.',
    ],
  },
  {
    version: '1.6.12',
    date: 'Dec 29, 2026',
    title: 'Playstyle Lootboxes, Set Pity Timer & Leader/Rig Synergies',
    highlights: [
      'Rebalanced Lootboxes into 4 Playstyle Crates: Finesse & UL Vault (5 keys), Predator & Trophy Vault (5 keys), Lure & Braid Vault (5 keys · 100% Braid + 2× Lures + terminal pack), and Wildcard Mystery Crate (3 keys).',
      'Added a Set Item Pity Timer (0/4 → guaranteed Set item on the 4th crate without a Set drop), with an iridescent armed indicator and SET PITY reward badge.',
      'Wired new rig presentation synergies: Mormyshka Rig boosts mormyshing (+32%), Free Rig boosts fall flutter (+28%), Ned Rig boosts finesse bottom pauses, Tokyo Rig boosts deep bottom jigging, and Stinger Rig boosts big-shad (≥100mm) predator bites & hooksets.',
      'Added full EN/RU/KA translations for all 12 Leaders & 12 Rigs, localized Shop/Item Info metadata, updated softbait & warning descriptions, and added Leader & Rig bonuses directly into the Active Buffs HUD & modal.',
    ],
  },
  {
    version: '1.6.11',
    date: 'Dec 29, 2026',
    title: 'Cast Check Fix, Found Lure Rarities & Consumable Leaders/Rigs',
    highlights: [
      'Fixed the "need to be facing water" cast bug near shallow shorelines, gentle slopes, and pier approaches with a hybrid ray-march + border-crossing check.',
      'Pressing "Cast Now" on the selected lake now launches straight into that lake without an extra lake-picker prompt (Change Lake still lets you switch).',
      'Found lures retrieved from water or snags now roll Uncommon, Rare, or Unique rarities with rolled stats (boosted by Treasure Magnet).',
      'Added 6 new Leaders (Varivas Super Trout FC, Seaguar AbrazX, Sunline V-Hard, YGK FC Absorber, AFW Micro Titanium, Savage Gear 7×7 Wire) and 5 new Rigs (Mormyshka, Ned, Free, Tokyo, Shallow Stinger) with gameplay bonuses (Snag Res., Shock Cushion, Hookset, Hook Hold, Cast, Sensitivity, Bite Bonus).',
      'Leaders (×5 fluoro / ×3 wire) and softbait Rigs (×5) are now replenishable packs with active-piece durability! Loss rules: Fluoro is lost on pike cutoff, snag, or snap; Wire is lost on snag or snap only; Sinkers & Rigs are lost on pike cutoff, snag, or snap.',
    ],
  },
  {
    version: '1.6.10',
    date: 'Dec 29, 2026',
    title: 'Trophy Specimen Loot Drop Fix',
    highlights: [
      'Fixed specimen bonus drops triggering on top-end Small Perch (e.g. 24 cm) and Small Pike (55–59 cm) while missing genuine Trophy Big Pike (e.g. 123 cm).',
      'Specimen bonus drops are now gated strictly to the Trophy tier (excluding small_perch and small_pike) and scale inside the trophy bracket: 1 guaranteed item (<50%), 2 items (50–84%), or 3 items (85%+).',
      'Heavy-predator trophies (Big Pike, Wels Catfish, Zander) now bias specimen drops toward heavy gear/lures instead of balanced rolls.',
    ],
  },
  {
    version: '1.6.9',
    date: 'Dec 29, 2026',
    title: 'Sonar Radar Depth Accuracy & Flat 25m Fix',
    highlights: [
      'Unified depth sampling across physics, aiming, and the HUD sonar radar (combining live scanner bathymetry and 3D underwater floor mesh), synced to the player’s live walked position, and locked the drawn floor line through the lure’s exact bottom contact depth.',
      'Fixed the fallback bathymetry IDW smoothing bug that caused a flat ~25m wall on large reservoirs when live scanner data was missing or initializing.',
      'Added lake-switch scanner reset & request-sequence guards plus proper script load/retry handling so stale depth grids never get stuck until restart.',
    ],
  },
  {
    version: '1.6.8',
    date: 'Dec 29, 2026',
    title: 'Rod Action System (XF / F / MF / M / MS / S)',
    highlights: [
      'Added real-world Rod Action (Extra Fast, Fast, Mod-Fast, Moderate, Mod-Slow, Slow) to every rod in the game, synced directly to 3D rod bend curves.',
      'Technique & fight effects: Slow / Mod-Slow / Moderate boost mormyshing (+14% to +28%), UL casts, shock cushion & hook hold (+12% to +22%); Extra Fast / Fast boost jigging (+16% to +24%), dropshot, sensitivity & hooksets; Fast / Mod-Fast boost twitching & walk-the-dog (+18% to +20%).',
      'Added color-coded Rod Action tags in Tackle Setup, Shop, Presets, and Workshop, plus an interactive bend-curve technique card inside the long-press Item Info modal (EN/RU/KA).',
    ],
  },
  {
    version: '1.6.7',
    date: 'Dec 29, 2026',
    title: 'Mormyshing Lure-Size Fix & Cleaner Reel Names',
    highlights: [
      'Fixed mormyshing not triggering on 1.6"–2.2" micro/nano softbaits (like Reins Aji Ringer Worm 1.6" / 40mm): unified all 5 mormyshing checks under MORMYSH_MAX_SINKER_G (1.0g) and MORMYSH_MAX_LURE_MM (56mm).',
      'Removed redundant gear-ratio speed suffixes (XG, HG, PG, XH, H, P) from all 32 reel names & variant labels while keeping body/spool codes and saved reel IDs intact.',
    ],
  },
  {
    version: '1.6.6',
    date: 'Dec 29, 2026',
    title: 'High-Visibility Chosen Items & NEW Acquisition Badges',
    highlights: [
      'Upgraded chosen/selected/equipped item cards across Tackle Setup, Workshop, Presets, Trade Picker, and Shop with a crisp white + emerald outer focus halo, luminance lift, and a top-right solid emerald checkmark seal — preserving every rarity and animated iridescent set border untouched.',
      'Added glowing NEW / НОВОЕ / ახალი badges on newly acquired items (Shop, Lootbox, catch drops, Marketplace purchases/trades, found lures), inline counter pills on inventory folder tabs, and an unseen dot on the Tackle dock button. Badges automatically clear when you equip or inspect an item.',
      'Cancelled listings and refunded/declined trade returns do not falsely trigger NEW badges.',
    ],
  },
  {
    version: '1.6.5',
    date: 'Dec 28, 2026',
    title: 'European Record Max Sizes for Tench, Brown Trout & Asp',
    highlights: [
      'Adjusted max lengths, weights, and Small/Big/Trophy tier thresholds for Tench (18–70 cm, up to 6.8 kg), Brown Trout (20–95 cm, up to 12.5 kg), and Asp (28–104 cm, up to 12.5 kg) to match realistic European rod-and-reel records.',
    ],
  },
  {
    version: '1.6.4',
    date: 'Dec 28, 2026',
    title: 'New Species Gear Sets, Lure Bonuses & Descriptions Sync',
    highlights: [
      'Added 2 new Gear Sets tailored to the new species: Alpine Trout Hunter (mid-tier, Daiwa Presso/Favorite Balance + Smith Pure/D-Contact/Jackall Tricoroll) and Silver Torpedo (flagship, Favorite Black Swan/Gekkabijin/BlueCurrent + Towadi/Bonnie/Pure/Grace Area), both included in finesse lootbox bias.',
      'Added unique lure trait 2× Trout & Asp (+100%) with full EN/RU/KA translations, Active Buffs panel readout, and physics wiring for Brown Trout & Asp.',
      'Updated existing bonus descriptions across EN/RU/KA (Predator Strike now notes Brown Trout & Asp; 2× Whitefish now notes Tench; Trophy Payout clarifies Big & Trophy of any species) and added Brown Trout/Asp/Tench to Tackle Setup color-fit previews.',
      'Updated species affinities and descriptions on micro/finesse softbaits, area & casting spoons, trout/asp hardbaits, and all 7 rigs for Tench, Brown Trout, and Asp.',
    ],
  },
  {
    version: '1.6.3',
    date: 'Dec 28, 2026',
    title: 'Realistic Dark Brown & Bronze Tench Texture Update',
    highlights: [
      'Recolored Tench (Tinca tinca) 2048×2048 PBR atlas to authentic dark mossy espresso-brown & tarnished coppery-bronze with warm dusky ochre belly, dark smoky chocolate leathery fins, ultra-fine velvety micro-scales, glossy wet roughness, and fiery orange-red eyes.',
      'Bumped FISH_ASSET_VERSION to v7 so the updated Tench atlas loads fresh everywhere.',
    ],
  },
  {
    version: '1.6.2',
    date: 'Dec 28, 2026',
    title: 'Authentic Wild Brown Trout 3D Redesign',
    highlights: [
      'Redesigned Brown Trout (Salmo trutta) geometry with realistic plump rounded fusiform proportions (1.54× wider than Asp), blunt snout with subtle jaw kype, deep muscular caudal peduncle, broad square tail, rounded-rectangular dorsal fin, and fleshy coral-tipped adipose fin.',
      'Rebuilt Brown Trout 2048×2048 PBR atlas with delicate velvety salmonid scales, warm coppery cheek blush, spaced sepia spots on back/gill plate/upper tail, crimson haloed flank ocelli, and creamy-white dark-rimmed leading edges on pelvic and anal fins.',
      'Set BrownTrout_Idle as the default straight pose and bumped FISH_ASSET_VERSION to v6.',
    ],
  },
  {
    version: '1.6.1',
    date: 'Dec 28, 2026',
    title: 'Upgraded Tench, Brown Trout & Asp 3D Eyes & 2K PBR Atlases',
    highlights: [
      'Rebuilt Tench, Brown Trout, and Asp in Blender 5.3 with sculpted 3D convex eyeball domes, radial fibrous iris eyes (amber-red Tench, golden Brown Trout, silver-gold Asp), and full 2048×2048 PBR atlases matching existing fish models.',
      'Added high-definition overlapping scale normals, painted gill seams and mouth slits, curved tube barbels on Tench, and dedicated fin UV tiles across all 3 species.',
      'Bumped FISH_ASSET_VERSION to v5 so updated models and textures load fresh everywhere.',
    ],
  },
  {
    version: '1.6.0',
    date: 'Dec 28, 2026',
    title: 'Finesse & Collector Update: 3 New Species, Mastery Perks & Specimen Drops',
    highlights: [
      'Added 3 sculpted Blender 3D collector species with 2K PBR maps & animations: Tench (Lisi, Bazaleti, Tbilisi Sea, Algeti), Brown Trout (Tbilisi Sea, Algeti — frequent acrobatic Candle leaps!), and Asp (Turtle Lake, Tbilisi Sea).',
      'Added Species-Percentile Specimen Drops (top 12% of any species drop 1–2 items, heavily biased toward UL/Nano/Finesse sets & gear on small species) while Giant fish (>150cm / >20kg) now bias toward Medium/Heavy/Leviathan gear.',
      'Added permanent one-time Fishpedia Mastery Perks for all 13 species (e.g. +5% Goldfish Rate for Crucian, +5% Softbait Save for Roach, +5% Finesse for Tench, +5% Hook Hold for Brown Trout) plus +2% Workshop Promote Luck per 100%-completed lake.',
      'Added UL/Mormyshing Contracts, Daily Lake Grand Slam (4 species/day for +400 FC & +1 Key), Goldfish Sense / Goldfish Caller chase traits, and Daytime Whitefish & Finesse Timed Events.',
      'Small-display (320px–390px) UI/UX audit & permanent mandatory UI/UX review rule (.agents/rules/ui-ux-figma-review.md) covering all new cards, badges, 4-pill sort bars, and long EN/RU/KA labels.',
    ],
  },
  {
    version: '1.5.25',
    date: 'Dec 28, 2026',
    title: 'Giant Fish Bonus Drops (1–10 Random Drops)',
    highlights: [
      'Fish over 150 cm and/or over 20 kg now grant 1 to 10 additional random drops (rods, reels, braids, softbaits, hardbaits, spoons) scaling up smoothly with length and weight.',
      'Higher giant-catch drop counts roll stronger tiers with boosted Unique and Set chances, sorted rarest-first inside the scrollable Catch Showcase drop tray.',
      'Added localized EN/RU/KA Giant Catch Bonus Drops headers and catch toast notifications.',
    ],
  },
  {
    version: '1.5.24',
    date: 'Dec 28, 2026',
    title: 'Reel Size Sorting & Rarity Sorting Across Gear',
    highlights: [
      'Added Reel sorting by Size (1000–8000), Rarity, Name, and Price across Inventory, Presets, Workshop, and Shop (Shop hides Rarity since shop items are Basic).',
      'Added Rod sorting by Rarity, Test weight, Name, and Price across Inventory, Presets, Workshop, and Shop, removing the old tier split in Inventory so sorting works across all owned rods and reels.',
      'Added Rarity sorting (Set → Unique → Rare → Uncommon → Basic) to Braided Lines and Lures in Inventory and Presets with persistent sort preferences and EN/RU/KA labels.',
    ],
  },
  {
    version: '1.5.23',
    date: 'Dec 28, 2026',
    title: 'Show Set Name Pills on All Lootbox & Drop Reveals',
    highlights: [
      'Added setId to LootboxReward, LootboxBonusLure, and LootboxBonusBraid and rendered iridescent Set Name pills on all 3 lootbox reveal slots (primary rod/reel, bonus lure, and bonus braid).',
      'Showed full Set Names on Goldfish jackpot drops, Catch Showcase bonus lure rows, and Workshop item chips/blueprints.',
    ],
  },
  {
    version: '1.5.22',
    date: 'Dec 28, 2026',
    title: 'Small-Screen Responsive UI Overhaul (320px–390px)',
    highlights: [
      'Fixed bottom navigation dock overflow and floating safe-area gap with an edge-to-edge obsidian skirt, minmax(0, 1fr) columns, fluid label sizing, and single-line ellipsis so all 5 slots (including Presets) fit cleanly on narrow Georgian/Russian screens.',
      'Fixed clipped activity ring label (აქტიური), 3-column bento stat labels, and 2-column Workshop/Lootbox/Fishpedia/Contracts cards using minmax(0, 1fr), fluid clamp() typography, and hiding decorative chevrons below 390px.',
      'Added <=390px, <=385px, and <=365px responsive refinements across Setup header, hero lake card, in-game HUD top bar & pills, Shop grid, Fishpedia stamps, and v1.5 modal footers.',
    ],
  },
  {
    version: '1.5.21',
    date: 'Dec 28, 2026',
    title: 'Show Set Name on Lootbox Bonus Drops',
    highlights: [
      'Lootbox reveal subtitles now display [SET: <Set Name>] on bonus lure and bonus braided line Set drops, matching the primary rod/reel reveal format.',
    ],
  },
  {
    version: '1.5.20',
    date: 'Dec 28, 2026',
    title: 'Softbait Durability Wear Toned Down',
    highlights: [
      'Reduced softbait rip-off chances (regular catch 4.5%→1.5%, pike 12%→5%, short-strike 6.5%→2%).',
      'Lowered durability damage per hit (regular 24–46%→8–16%, pike 45–80%→22–38%, short-strike 12–26%→4–10%) so softbaits last ~8–9 regular fish instead of 2–4.',
      'Set-bonus Indestructible (lureCannotLose) now protects softbaits from durability wear & rip-offs.',
    ],
  },
  {
    version: '1.5.19',
    date: 'Dec 28, 2026',
    title: 'Underwater Fish Bottom-Clipping Fix',
    highlights: [
      'Added getVisualFloorY() accounting for the GPU underwater lakebed undulation peak (+0.095m) and removed the shore cutoff in getUnderwaterFloorDepth().',
      'Clamped hooked 3D fish against a 5-point rendered lakebed footprint (center, nose, tail, both flanks) with length-scaled belly clearance, plus physics clamping against the live floor mesh.',
      'Validated every ambient 2D underwater fish against its full 12-point figure-8 patrol path so swimming fish never clip through slopes or bottom bumps.',
    ],
  },
  {
    version: '1.5.18',
    date: 'Dec 28, 2026',
    title: 'Whitefish & Mormyshing Bite Rate Rebalance',
    highlights: [
      'Raised Carp, Grass Carp, and Crucian Carp abundance weights (0.0095→0.028, 0.008→0.022, 0.014→0.045) so whitefish are genuinely catchable instead of getting buried under Small Perch.',
      'Boosted active mormyshing multipliers for Carps (1.55×→3.8×), Roach (1.45×→2.6×), and Chub (2.0×), and eased midday Roach double-penalty (0.52×→0.78×).',
      'Trimmed Small Perch micro-finesse dominance during active mid-water mormyshing (0.55×) so cyprinids get a strong share of bites.',
    ],
  },
  {
    version: '1.5.17',
    date: 'Dec 28, 2026',
    title: 'Mormyshing Mid-Depth Micro-Pauses & Slow Retrieve Fix',
    highlights: [
      'Enabled mid-depth reel micro-pauses (up to 2.6s paused above bottom after a gentle flick/tremble) to keep Mormyshing active for both bite math and the depth meter badge.',
      'Added ultra-slow 1× creep speed (0.30×) and gentler line lift for mormyshing gear (<= 1.0g, <= 39mm softbait) so the lure holds mid-depth instead of climbing quickly to the surface.',
      'Calmed micro-twitch and gentle hop upward velocities on mormyshing gear and slowed mid-water rhythm energy decay (0.65 → 0.24/s).',
    ],
  },
  {
    version: '1.5.16',
    date: 'Dec 28, 2026',
    title: 'Hookset Flick Detection Fix',
    highlights: [
      'Split standard flick and micro-twitch cooldown timers so the initial ramp-up of a hookset swing never triggers a micro-twitch that blocks the peak hookset flick.',
      'Slightly lowered the standard flick trigger threshold (68→60 deg/s, 4.2→3.8 m/s²) while suppressing trailing deceleration micro-twitches after a full flick.',
    ],
  },
  {
    version: '1.5.15',
    date: 'Dec 28, 2026',
    title: 'Unique Vault Rebalance & 6 New Flagship Sets',
    highlights: [
      'Removed Budget rods, reels, and braids from 8-key Unique Vaults (now 0% Budget / 35% Mid / 65% Flagship) and upgraded Rare Tackle Box weights (10% / 62% / 28%).',
      'Added 6 new Flagship Gear Sets to 8-key Unique Vaults & Goldfish jackpots: Perch Monarch, Topwater Phantom, Nano Grandmaster, Abyssal Zander King, Apex Surface King, and Gilded Fortune (9 Flagship sets total).',
      'Increased set drop chances across Unique (22% primary / 16.5% lure & braid) and Rare (16% / 12%) crates with cross-tier set pools on Uncommon & Rare boxes.',
      'Localized all 6 new set bonus tiers in English, Russian, and Georgian.',
    ],
  },
  {
    version: '1.5.14',
    date: 'Dec 28, 2026',
    title: 'Braided Line Sorting by PE Size',
    highlights: [
      'Added a persistent sort bar for braided lines in both Inventory (Lines) and the Tackle Shop (Lines) with PE, Name, and Price sorting (defaults to PE ascending).',
      'Localized braid sort labels in English, Russian, and Georgian.',
    ],
  },
  {
    version: '1.5.13',
    date: 'Dec 28, 2026',
    title: 'Main Screen Next Event Banner Fix',
    highlights: [
      'Fixed the main screen timed event banner showing the already-finished event during cooldown (:30–:59) — it now displays the upcoming event alongside "Next event in".',
    ],
  },
  {
    version: '1.5.12',
    date: 'Dec 28, 2026',
    title: 'Mormyshing Micro-Twitch Sensitivity Fix',
    highlights: [
      'Added dedicated pitch/roll micro-twitch detection (125 ms cooldown) so delicate wrist trembles register effortlessly for mormyshing without triggering false yaw-turn impulses or misfiring hooksets/snags.',
      'Rebalanced standard flick strength scaling and slightly lightened rod pitch/roll smoothing while keeping horizon yaw dampening steady.',
      'Scaled vertical hop velocity for micro-twitches and ultra-light mormyshing gear (<= 1.0 g, <= 39 mm) so the lure quivers in mid-water instead of rocketing to the surface.',
      'Widened gentle-jig threshold (0.75 -> 0.92) and mid-water mormysh zone (24–76% -> 16–84%) using shared constants between bite math and the depth meter technique badge.',
    ],
  },
  {
    version: '1.5.11',
    date: 'Dec 28, 2026',
    title: 'Live Fishing Technique Indicator on Depth Meter',
    highlights: [
      'Added a live color-coded technique badge on the right side of the depth meter footer alongside the sink speed / On Bottom / Flick to Jig readout.',
      'Detects Mormyshing (emerald glow), Walk-the-Dog, Surface Pause, Drop Shot, Twitching, Suspend Hold, Hard Jig, Micro Jig, Jigging, Finesse Pause, Slow Fall, Free Fall, Slow Walk, steady retrieve speeds (1×/2×/3×), and Resting — matching the exact bite-evaluation predicates.',
      'Localized technique labels and sonar footer statuses in English, Russian, and Georgian.',
    ],
  },
  {
    version: '1.5.10',
    date: 'Dec 28, 2026',
    title: 'Timed Event Rewards Fix & Results Claim UI',
    highlights: [
      'Fixed Timed Event competition rewards missing finished events at :30–:59, never re-checking when an event ended while playing, or skipping competitions older than 1 hour (now scans the last 48h safely).',
      'Added cloud-sync ordering & revision safety so event payouts cannot be overwritten.',
      'Timed Events modal now displays just-finished competition results with a Claim Reward / Claimed badge.',
      'Fixed Catch Showcase FC display during +40% FishCoins bonus events and added ambush prey submission for competitions.',
    ],
  },
  {
    version: '1.5.9',
    date: 'Dec 28, 2026',
    title: 'Whitefish Softbait Range Expanded to 3.5"',
    highlights: [
      'Increased maximum softbait size for Common Carp, Grass Carp, Crucian Carp, European Chub, and Common Roach up to 3.5" (90 mm) so full Evergreen Sovereign 4-piece setups can target all whitefish.',
      'Raised allowed sinker weights to 3.5 g (Crucian/Roach) and 5.0 g (Carp/Grass Carp/Chub) with smooth finesse scaling while preserving the micro-mormishing bonus.',
    ],
  },
  {
    version: '1.5.8',
    date: 'Dec 28, 2026',
    title: 'Solar-Aware Timed Events',
    highlights: [
      'Timed Event competitions now match real sunrise/sunset windows in Georgia.',
      'Nighttime events only run on nocturnal lakes (Bazaleti, Tbilisi Sea, Algeti) and strictly target Zander & Wels Catfish — no more night Carp or whitefish competitions.',
      'Bright midday competitions focus on daytime-active species (Perch, Pike, Carp & Whitefish), while dawn/dusk allow the full lake roster.',
    ],
  },
  {
    version: '1.5.7',
    date: 'Dec 28, 2026',
    title: 'Trades-Only Firestore Rules Fix & Global Toasts',
    highlights: [
      'Deployed the updated Firestore security rules allowing Trades-Only (0 FC) marketplace listings (the earlier rules deploy skipped rules).',
      'Promoted toast notifications to a global top-layer overlay so confirmations and errors are always visible on Tackle Setup, Workshop, Lootboxes, and above every modal.',
    ],
  },
  {
    version: '1.5.6',
    date: 'Dec 28, 2026',
    title: 'Instant-Live Timed Events (No 3-Angler Minimum)',
    highlights: [
      'Removed the 3-angler activation requirement on hourly Timed Events — Competitions and Bonus Windows are now live immediately even solo.',
      'Updated the event banner, modal, and auto-entry catch submission so qualifying catches create/enter the competition right away and pay out Top 3 prizes normally.',
    ],
  },
  {
    version: '1.5.5',
    date: 'Dec 28, 2026',
    title: 'Big-Bait Trophy Balance, Pike Softbait AI & Sinker Physics',
    highlights: [
      'Rebalanced lure size vs fish size & Trophy odds so larger 5"–7" baits strongly filter out small fish and dramatically boost Big & Trophy chances per bite (plus higher within-tier length rolls).',
      'Widened Zander preferred lure range to 175 mm and scaled Wels Catfish softbait bite rate by bait length (rare on 2.5" perch jigs, strong on big swimbaits).',
      'Pike now prefer softbaits over hardbaits & spoons when passive, and LOVE oversized softbaits (120 mm+) in every activity state.',
      'Added a linear oversized-sinker bite penalty for small softbaits on attached rigs (Jig Head, Cheburashka, Texas, Jig Rig) with a setup warning — Drop Shot & Carolina rigs are exempt.',
    ],
  },
  {
    version: '1.5.4',
    date: 'Dec 28, 2026',
    title: 'Trades-Only Marketplace Listings & Timed Events Fix',
    highlights: [
      'Added an "Only accept trades (no FC price)" toggle when listing on the Marketplace (0 FC listing fee; buyers can send trade offers only, enforced in Firestore security rules).',
      'Fixed duplicate Timed Events showing during the 30-minute cooldown so the top card shows the current/up-next event and the row underneath shows the following event.',
    ],
  },
  {
    version: '1.5.3',
    date: 'Dec 27, 2026',
    title: 'Square 3D Item Thumbnails Fix',
    highlights: [
      'Fixed horizontally stretched 3D item thumbnails in the Tackle Shop caused by .shop-item-top > div flex expansion.',
      'Locked all item thumbnails strictly to 1:1 square dimensions (44×44 md, 36×36 sm) across Shop, Inventory, Marketplace, and Trade views.',
    ],
  },
  {
    version: '1.5.2',
    date: 'Dec 27, 2026',
    title: 'Iridescent Moving-Gradient Set Gear Visuals',
    highlights: [
      'Replaced the green Set item palette (which looked too close to Uncommon) with a moving holographic pearl / iridescent gradient system.',
      'Added animated iridescent borders, subtle opalescent washes, badges, pills, 3D thumbnail rims, and dots across Inventory, Marketplace, Trades, Workshop, Active Buffs, Presets, Lootboxes, and Catch Drops.',
      'Updated Set accent colors to distinct pearlescent jewel hues and added prefers-reduced-motion support.',
    ],
  },
  {
    version: '1.5.1',
    date: 'Dec 27, 2026',
    title: 'Fishpedia History Sync & Live Event Gameplay Polish',
    highlights: [
      'Automatically backfills every player’s Fishpedia from their past catches saved in Firestore leaderboards (non-destructive merge preserving PB, stamps & catch counts).',
      'Wired live 3-angler Timed Event bite modifiers (2x Goldfish rate during goldfish_2x and +30% bite activity during activity_plus_30).',
      'Added near-shore thrashing water ripples during close fights, bursts, head-shakes, and pike candle jumps.',
      'Drag click/zip audio pitch now climbs dynamically with live line tension.',
    ],
  },
  {
    version: '1.5.0',
    date: 'Dec 27, 2026',
    title: 'Tevzavi v1.5 — Fishpedia, Contracts, Timed Events & GLB Fish',
    highlights: [
      'Converted all 9 fish models from FBX to GLB (16.5 MB → 2.17 MB, -86.8% smaller & faster catch previews) with code-split lazy loading.',
      'Added Fishpedia (Catch Book) with per-lake & global Regular/Big/Trophy stamps, personal bests, and FC/Key mastery rewards.',
      'Added Daily Contracts (Easy/Medium/Hard + 1 free reroll + Daily Bonus Key) and a Weekly Trophy Contract.',
      'Added hourly Timed Events (Competitions & Bonus Windows) featuring a 3-Angler Activation Meter — invite friends so events ignite!',
      'Added Item Lock protection, Equipped/In-Preset badges, Quick-Compare stat deltas, 3D thumbnails in Marketplace/Shop/Trades, 3D listing inspection, and 72h trade auto-expiration.',
      'Added topwater splash ripples, live Walk-the-Dog technique feedback, dynamic ambient lake soundscape, tension-scaled drag zip pitch, and a 3-step first-cast onboarding bar.',
    ],
  },
  {
    version: '1.3.31',
    date: 'Dec 27, 2026',
    title: 'Mobile Layout Fixes (Trade Offer Footer & Party Invite)',
    highlights: [
      'Portaled the Offer Trade modal and Marketplace confirmation dialogs to the root viewport and constrained height to safe-area bounds so the Send Trade Offer button is always visible on mobile.',
      'Fixed the incoming Party Invite banner appearing halfway off-screen by replacing conflicting transform centering with clean margin centering and a vertical slide-in animation.',
      'Fixed horizontal centering on the Lootbox OPENING badge.',
    ],
  },
  {
    version: '1.3.30',
    date: 'Dec 27, 2026',
    title: 'Red Marketplace Dot, 3D Item Thumbnails & 3D Inspector',
    highlights: [
      'Added a pulsing red shining dot on the Marketplace icon (HUD & Tackle menu) whenever there is marketplace activity (sold items, incoming trade offers, or pending trade claims).',
      'Fixed vanished item names in the 2-column inventory cards (removed column flex-basis collapse) across all languages.',
      'Added cached 3D studio thumbnails inside every inventory card (rods, reels, braids, colored lures, leaders, rigs & sinkers).',
      'Added an interactive drag-to-rotate 3D model viewer at the top of the long-press item info window.',
    ],
  },
  {
    version: '1.3.29',
    date: 'Dec 27, 2026',
    title: 'Marketplace Trade Offers & Item Card Lettering Fix',
    highlights: [
      'Added Offer Trade to Marketplace listings: offer up to 8 items (rods, reels, braids, lures) and/or Fish Coins with a live 20% direct sell valuation comparison.',
      'Added the Offers tab (Incoming & Sent) with Accept Trade (automatically removes all other offers on that listing), Decline, and Withdraw Offer — all atomic & crash-safe.',
      'Fixed crushed vertical item lettering in 2-column inventory cards by stacking rarity/set/upgrade pills cleanly above full-width item titles across EN, RU & KA.',
    ],
  },
  {
    version: '1.3.28',
    date: 'Dec 27, 2026',
    title: 'Scrollable Goldfish Rewards & In-Game Active Buffs HUD',
    highlights: [
      'Fixed Goldfish jackpot rewards not scrolling on mobile: pinned header & Sell footer, added a smooth touch-scrollable drop tray with drop counter and swipe hint.',
      'Added a UI/UX-designed Buffs pill beside the Preset selector in the fishing HUD with live count badge and power-tier glow (Active / Mythic / Set).',
      'Added the Active Buffs bottom-sheet modal showing Active Set Bonuses, Unique & Mythic Traits, categorized Total Stat Bonuses, and a By-Gear breakdown across Rod, Reel, Braid & Lure (EN / RU / KA).',
    ],
  },
  {
    version: '1.3.27',
    date: 'Dec 27, 2026',
    title: 'Lure Sorting by Name, Size & Weight',
    highlights: [
      'Added a persistent Sort bar (Name / Size / Weight with ↑ / ↓ toggle, localized in EN, RU & KA) across Tackle Inventory, Tackle Shop, and the Presets lure picker.',
    ],
  },
  {
    version: '1.3.26',
    date: 'Dec 27, 2026',
    title: 'Turtle Lake East Pier Relocation & Full Pier Walkability',
    highlights: [
      'Relocated Turtle Lake’s large hero pier from the West bank to the opposite East shore (facing West across the full lake) and cleared the old overlapping inland dock.',
      'Updated walkable rects, map landmarks, and default Spot #1 to East Pier, and fixed map tapping & shore-to-pier stepping so all piers are cleanly walkable.',
    ],
  },
  {
    version: '1.3.25',
    date: 'Dec 27, 2026',
    title: 'Fixed Underwater Seabed Displacement Scale',
    highlights: [
      'Fixed giant lakebed spikes caused by applying world-meter vertex displacement before Meshopt node scaling (195×–1498× across the 5 lakes) by dividing by modelMatrix Y scale and softening undulation and shimmer to realistic shallow-water scale.',
    ],
  },
  {
    version: '1.3.24',
    date: 'Dec 27, 2026',
    title: 'Lively Underwater Seabed, Swaying Weeds & Ambient Fish',
    highlights: [
      'Added subtle submerged seabed micro-undulation, animated underwater UV refraction shimmer, sandbar mottling, and shallow dancing caustics directly in the terrain shader.',
      'Populated the visible shallow lakebed with mossy submerged boulders and extended river-pebble beds inside existing instanced meshes (0 extra draw calls).',
      'Added 100% GPU swaying underwater pondweed/eelgrass clumps and flat 2D ambient fish silhouettes cruising in small schools and solo patrols (only 2 new draw calls total, <1% GPU cost).',
    ],
  },
  {
    version: '1.3.23',
    date: 'Dec 27, 2026',
    title: 'Zero-Thrash Planar Reflections & Fast Layer-1 Depth Pass',
    highlights: [
      'Replaced renderer.clippingPlanes and shadowMap toggling during planar reflections with Lengyel oblique near-plane clipping (eliminates Three.js shader program thrashing across all 80 Lisi Lake meshes!).',
      'Moved water-edge depth prepass to Layer 1 (terrain, piers & shoreline rocks only) and skipped re-rendering completely when the camera is static.',
      'Switched mobile planar reflection RT to 32-bit RGBA8 (192–224px short side, motion-aware 2–6 frame stride), halved horizon mist sprite overdraw, reduced cloud FBM octaves, and change-gated idle React HUD updates.',
    ],
  },
  {
    version: '1.3.22',
    date: 'Dec 27, 2026',
    title: 'Mobile GPU & Frame-Rate Optimizations',
    highlights: [
      'Switched shadow maps to on-demand updates (re-bake only when moving >2.5m, changing weather, or switching quality) instead of every frame.',
      'Optimized terrain shaders with conditional biome/normal fetches and a lightweight planar reflection fast-path, while skipping grass/pebbles in depth & reflection passes and reducing depth RT resolution.',
      'Enabled Early-Z on water by removing fragment discard, compacted active ripple loops, reduced High water mesh density, capped mobile DPR (1.35× Med / 1.65× High) and night PointLights, and removed hot-loop Vector3/array allocations.',
    ],
  },
  {
    version: '1.3.21',
    date: 'Dec 27, 2026',
    title: 'Upgraded Normal Maps & Zero-Pass Stylized AO',
    highlights: [
      'Regenerated all 8 environment normal maps using seamless multi-scale Scharr synthesis (macro/mid/fine relief, no 4:2:0 chroma smearing) for crisp rocks, masonry, wood planks, bark, pebbles, foliage, and grass.',
      'Wired distance-faded normal map splatting directly into the terrain shader (Medium/High) with live quality toggling.',
      'Added zero-pass stylized ambient occlusion across terrain, piers, rocks, bark, foliage, bushes, grass roots, and pebbles for richer 3D grounding with near-zero mobile GPU cost.',
    ],
  },
  {
    version: '1.3.20',
    date: 'Dec 27, 2026',
    title: 'Depth-Texture Soft Water Edge Fade',
    highlights: [
      'Upgraded shoreline edge fading on Medium/High graphics to a lightweight depth-only prepass (THREE.DepthTexture) for pixel-exact soft blending where water meets banks, rocks, boulders, and piers.',
      'Anchored shoreline foam directly to real 3D contact depth and guarded against foreground bush/rock silhouette halos, while keeping live planar mirror water reflections intact.',
    ],
  },
  {
    version: '1.3.19',
    date: 'Dec 27, 2026',
    title: 'Real-Time Planar Mirror Water Reflections',
    highlights: [
      'Replaced static cubemap reflections with live planar mirror water reflections that accurately mirror shoreline headlands, rocks, bushes, trees, piers, lamps, mountains, and sky right beneath themselves with gentle wave ripple distortion.',
      'Optimized for mobile with a low-res shadowless reflection pass updated every 2nd frame (~30 Hz) on Medium/High graphics and disabled on Low, plus deeper nighttime water contrast for crisp moonlight reflections.',
    ],
  },
  {
    version: '1.3.18',
    date: 'Dec 27, 2026',
    title: 'Crisp Open-Water Reflections Fix',
    highlights: [
      'Fixed invisible water reflections by moving the 256×256 cubemap camera out over open water (never buried inside shoreline banks), removing double gamma/tone-mapping darkening, calming reflection wave normals, and boosting stylized Fresnel reflection visibility.',
    ],
  },
  {
    version: '1.3.17',
    date: 'Dec 27, 2026',
    title: 'Hand-Painted WoW-Style Textures & Brighter Night Lighting',
    highlights: [
      'Replaced dark realistic photo textures with vibrant, bright hand-painted World of Warcraft-inspired stylized textures and soft painterly normal maps across all 5 lakes.',
      'Removed harsh darkening multipliers on terrain, foliage, rocks, and pebbles, and brightened moonlit night lighting for crisp readability.',
    ],
  },
  {
    version: '1.3.16',
    date: 'Dec 27, 2026',
    title: 'Realistic PBR Textures & Finger-Slide Camera While Reeling',
    highlights: [
      'Replaced flat untextured Valheim-style surfaces across all 5 lakes with seamless 512×512 photorealistic PBR diffuse + normal maps (grass, cliff rock, shoreline gravel, wood planks, concrete, asphalt, tree bark, and foliage).',
      'Added world-space height/slope terrain splatting with dual-scale tiling breakup, wet shoreline darkening & sheen, and textured instanced rocks, pebbles, and shrubs.',
      'Added finger-slide camera look (horizontal + vertical, multi-touch safe) while retrieving, biting, fighting, or snagged so you can look around freely while holding REEL.',
    ],
  },
  {
    version: '1.3.15',
    date: 'Dec 27, 2026',
    title: 'Soft Water Edge Fade, Reflections & Richer Shorelines',
    highlights: [
      'Baked real 3D terrain depth into the water plane so shorelines fade smoothly into banks and rocks with terrain-hugging foam.',
      'Added spot-captured cubemap reflections (Medium/High) reflecting surrounding hills, trees, clouds, and live sky lighting with near-zero GPU overhead.',
      'Added thousands of instanced grass tufts, shrubs, rocks, and river-pebble clusters around every lake in just 4 draw calls.',
    ],
  },
  {
    version: '1.3.14',
    date: 'Dec 26, 2026',
    title: 'Mythic Goldfish & Treasure Bundle',
    highlights: [
      'Added a rare shimmering Goldfish (20–150 cm) to every lake — takes any lure at any depth, time, or weather (~1 bite per ~1 hour of active fishing).',
      'Low fatigue and 1.2× fight power compared to fish of the same size.',
      'Landing a Goldfish awards 3–16 Lootbox Keys plus 6 guaranteed high-tier drops (1 rod, 1 reel, 1 braid, 1 softbait pack, 1 hardbait, 1 spoon), each with 1–4 unique traits scaling with fish size and a chance for flagship Set items.',
    ],
  },
  {
    version: '1.3.13',
    date: 'Dec 26, 2026',
    title: 'Activity-Driven Ambient Water Ripples',
    highlights: [
      'Added occasional concentric surface ripples across open water driven by total lake fish activity (rare on calm days, gently livelier during peak bite windows, with rare paired dimples).',
    ],
  },
  {
    version: '1.3.12',
    date: 'Dec 26, 2026',
    title: 'Subsurface Hardbait Wobble Feel',
    highlights: [
      'Added alternating left/right asymmetric CoreHaptics wobble waves when reeling subsurface hardbaits (crankbaits, VIBs, and minnows) so a single motor feels side-to-side.',
      'Paired the wobble with a soft stereo-panned underwater thrum and synchronized 3D rod-tip lateral wobble.',
    ],
  },
  {
    version: '1.3.11',
    date: 'Dec 26, 2026',
    title: 'Bundled Scanner, Party-Gated Presence & Top-10 Records',
    highlights: [
      'Bundled the 5 lake scanner scripts locally inside the app so startup no longer downloads remote JS.',
      'Online presence now writes once on login (throttled when solo) and only runs the 3-minute heartbeat while the Party Lobby is open or inside a party.',
      'Filtered unclaimed Marketplace sales listeners and claims to sold, unclaimed listings only (with a new composite Firestore index).',
      'Capped all leaderboards to Top 10 entries per board with bounded fallback queries.',
    ],
  },
  {
    version: '1.3.10',
    date: 'Dec 26, 2026',
    title: 'Instant Suggested Marketplace Prices',
    highlights: [
      'Suggested listing prices on the Marketplace are now calculated instantly from internal item sell value (rarity, set bonus, and installed upgrades) with zero Firestore reads.',
    ],
  },
  {
    version: '1.3.9',
    date: 'Dec 26, 2026',
    title: 'Scalability, Shared Weather Cache & Tightened Security',
    highlights: [
      'Paginated the global Marketplace (40 items/page with Load More), capped history/price estimate queries, debounced non-critical profile syncs (4s), reduced presence heartbeats (3 min), and added indexed prefix player search.',
      'Added a shared 10-minute Firestore cache for live lake weather so all online players share a single external forecast fetch per lake.',
      'Added graceful Firebase Anonymous Auth support and tightened Firestore security rules with backward-compatible ownership locks, state-transition enforcement, and anti-cheat bounds.',
    ],
  },
  {
    version: '1.3.8',
    date: 'Dec 26, 2026',
    title: 'Marketplace Permissions Fix',
    highlights: [
      'Published the missing marketplace_listings Firestore security rules so global Marketplace browsing, listing, buying, canceling, and payouts work live.',
      'Improved Marketplace error reporting and mobile list scrolling.',
    ],
  },
  {
    version: '1.3.7',
    date: 'Dec 26, 2026',
    title: 'Always-Visible Save Preset Button',
    highlights: [
      'Fixed the Preset Editor modal scrolling and portal mounting so the gold Save Preset button is always pinned and visible on every screen size.',
      'Pre-filled new presets with a default editable name so you can save in 1 tap.',
    ],
  },
  {
    version: '1.3.6',
    date: 'Dec 26, 2026',
    title: 'Meadows Music, Full SFX & Update Version Fix',
    highlights: [
      'Fixed the "New version available" modal so it always displays the real latest app version instead of the old Android APK version.',
      'Added a mellow, seamlessly looping acoustic pastoral background theme inspired by calm Nordic meadows.',
      'Added procedural sound effects for UI, casting, reeling, topwater pops, splashes, hooksets, drag zips, snags, footsteps, workshop, lootboxes, and catch fanfares.',
      'Added separate Music and SFX toggle buttons in both the main Settings menu and the in-game More menu.',
    ],
  },
  {
    version: '1.3.5',
    date: 'Dec 26, 2026',
    title: 'Tackle Presets & In-Game Quick Select',
    highlights: [
      'Replaced the bottom-nav Spot button with Presets (shore spots remain accessible by tapping the spot name on the lake card).',
      'Create up to 5 named presets (Rod, Reel + Ratio, Braid, Leader, Lure + Rig/Weight) with 20 distinct colored icons (duplicates restricted).',
      'Added a Quick Select preset pill right above the in-game depth meter for instant switching when idle (auto-locks while casting or fighting).',
    ],
  },
  {
    version: '1.3.4',
    date: 'Dec 26, 2026',
    title: 'General Predator & Whitefish Color Multipliers',
    highlights: [
      'Replaced Perch/Pike-only lure color multipliers with concise lake-aware Predators & Whitefish multipliers (localized in EN / RU / KA).',
    ],
  },
  {
    version: '1.3.3',
    date: 'Dec 26, 2026',
    title: 'Full Bonus/UI Localization & Long-Press Item Info',
    highlights: [
      'Translated all gear, braid, lure, set, and Workshop upgrade bonuses and descriptions across English, Russian, and Georgian.',
      'Added 1-second long press on inventory items to open a detailed Item & Bonus Info popup explaining exactly what each bonus does, plus a hint strip above inventory cards.',
    ],
  },
  {
    version: '1.3.2',
    date: 'Dec 26, 2026',
    title: 'Smooth Fish Fight Orientation & 2× Burst Swim',
    highlights: [
      'Fixed hooked fish heading for all 9 species so fish face away while bursting/running (at 2× swim animation speed) and face toward you while being reeled in.',
      'Added critically damped U-turn smoothing with banking roll, hysteresis anti-jitter, and smooth swim speed blending.',
    ],
  },
  {
    version: '1.3.1',
    date: 'Dec 26, 2026',
    title: 'Marketplace Login Hint',
    highlights: [
      'Added a 3-second localized tooltip hint pointing at the Community Marketplace button on login (tap it to jump straight in).',
    ],
  },
  {
    version: '1.3',
    date: 'Dec 26, 2026',
    title: 'Community Marketplace, Set Items & JDM Flagships',
    highlights: [
      'Community Marketplace: Buy & sell rods, reels, braids, and lures globally with Market / Your Items / History tabs, 10% listing fee, approximate market price hints, 20% instant sell option, and glowing sale alerts in-game.',
      'Crash-Safe Transactions: Every marketplace listing, purchase, cancel, and payout runs in an atomic Firestore transaction so coins and items stay safe across crashes, calls, and freezes.',
      '9 Gear Set Collections (3 Budget, 3 Mid, 3 Flagship): Set items carry 2 normal bonuses individually and unlock 1 / 2 / 4 Unique bonuses at 2 / 3 / 4 equipped pieces (mixed 2×2 sets fully supported).',
      'New JDM Flagships: Daiwa Exist LT (6 sizes), Zenaq rods (5 models), Evergreen Superior (6), Evergreen Squidlaw Imperial (4), Evergreen Zephyr Avantgarde (4), and Jackall Bonnie topwater walker (85 / 95 / 107 / 128).',
      'Gameplay Polish: 3-tier Small / Big / Trophy size categories, rebalanced giant-fish fights, Unique 2× species lure bonuses, multi-touch Drag + 1x/2x/3x speed while reeling, and phantom line-spooling fix.',
    ],
  },
  {
    version: '1.2.1',
    date: 'Dec 24, 2026',
    title: 'Multi-Lake Expansion & Live Scanner',
    highlights: [
      'Added Turtle Lake, Tbilisi Sea, Bazaleti Lake, and Algeti Reservoir with real bathymetry, mountain heights, and per-lake leaderboards.',
      '4-player Party Lobby, challenges, live invites, and EN / RU / KA localizations.',
      '3-axis predator ambush double-catches, topwater walk-the-dog strikes, and boosted haptics.',
    ],
  },
];

const DEVICE_ID_STORAGE_KEY = 'tevzavi_device_id_v1';

interface RemoteVersionJson {
  appVersion?: string;
  webBuildId?: string;
  requiredAndroidVersionCode?: number;
  requiredAndroidVersionName?: string;
}

export interface UpdateRequirement {
  kind: 'android_apk' | 'web_reload';
  currentVersion: string;
  latestVersion: string;
  apkUrl: string;
}

function getPlatformSafe(): string {
  try {
    return Capacitor.getPlatform();
  } catch {
    return 'web';
  }
}

function generateFallbackUuid(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fallback below
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Returns a stable device ID for binding usernames to a phone:
 * - Android native APK v2+: hardware-scoped ANDROID_ID (`and_<id>`) that survives uninstalls!
 * - Web / iOS: persistent UUID stored in localStorage (`web_<uuid>`).
 */
export async function getOrCreateDeviceId(): Promise<string> {
  if (getPlatformSafe() === 'android') {
    const info = await getNativeAppInfo();
    if (info?.androidId && info.androidId.trim().length > 0) {
      const bound = `and_${info.androidId.trim()}`;
      try {
        localStorage.setItem(DEVICE_ID_STORAGE_KEY, bound);
      } catch {
        // Ignore storage errors
      }
      return bound;
    }
  }
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim().length >= 6) {
      return existing.trim();
    }
  } catch {
    // Ignore storage errors
  }
  const fresh = `web_${generateFallbackUuid()}`;
  try {
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, fresh);
  } catch {
    // Ignore storage errors
  }
  return fresh;
}

/**
 * Checks whether the current Android APK or live web bundle is outdated.
 * Returns null if up to date (or during local dev server).
 */
export async function checkAppUpdateStatus(): Promise<UpdateRequirement | null> {
  const platform = getPlatformSafe();
  const localBuildId = typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__ : 'dev';

  let remote: RemoteVersionJson | null = null;
  if (localBuildId !== 'dev' && typeof fetch === 'function') {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        remote = (await res.json()) as RemoteVersionJson;
      }
    } catch {
      // Offline or unreachable — don't lock the player out on transient network errors
    }
  }

  const requiredAndroidCode =
    remote?.requiredAndroidVersionCode && remote.requiredAndroidVersionCode > 0
      ? remote.requiredAndroidVersionCode
      : REQUIRED_ANDROID_VERSION_CODE;
  const requiredAndroidName = remote?.requiredAndroidVersionName || REQUIRED_ANDROID_VERSION_NAME;

  // 1. Check installed Android APK version (strictly gated to native Android only!)
  if (platform === 'android') {
    const info = await getNativeAppInfo();
    const installedCode = info?.nativeVersionCode ?? 1;
    if (installedCode < requiredAndroidCode) {
      return {
        kind: 'android_apk',
        currentVersion: info?.nativeVersionName ?? info?.versionName ?? '1.0.0',
        latestVersion: requiredAndroidName,
        apkUrl: ANDROID_APK_DOWNLOAD_URL,
      };
    }
  }

  // 2. Check live web bundle version (web, iOS, and Android APK live shell)
  if (
    localBuildId !== 'dev' &&
    remote?.webBuildId &&
    remote.webBuildId !== 'dev' &&
    remote.webBuildId !== localBuildId
  ) {
    return {
      kind: 'web_reload',
      currentVersion: APP_VERSION,
      latestVersion: remote.appVersion || APP_VERSION,
      apkUrl: ANDROID_APK_DOWNLOAD_URL,
    };
  }

  return null;
}

export async function runAutoUpdate(
  req: UpdateRequirement
): Promise<{ status: 'reloading' | 'opened_browser' }> {
  if (req.kind === 'web_reload') {
    try {
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
    } catch {
      // Proceed to reload anyway
    }
    window.location.reload();
    return { status: 'reloading' };
  }

  // Android APK update: open download in the system browser (no REQUEST_INSTALL_PACKAGES needed!)
  const openedNative = await openExternalUrlNative(req.apkUrl);
  if (!openedNative) {
    try {
      const win = window.open(req.apkUrl, '_system');
      if (!win) {
        window.location.href = req.apkUrl;
      }
    } catch {
      window.location.href = req.apkUrl;
    }
  }
  return { status: 'opened_browser' };
}
