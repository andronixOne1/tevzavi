import { getCurrentLang } from '../i18n/I18nContext';
import type { AppLang } from '../i18n/translations';
import {
  getLocalizedBraidStat,
  getLocalizedGearStat,
  getLocalizedLureStat,
  getLocalizedTerminalStat,
} from '../i18n/bonusTranslations';

export type ItemRarity = 'basic' | 'uncommon' | 'rare' | 'unique' | 'set' | 'mythic';

export type GearSetId =
  | 'set_tournament_blitz'
  | 'set_storm_breaker'
  | 'set_marsh_tench'
  | 'set_carp_sovereign'
  | 'set_ambush_stalker'
  | 'set_mythic_seeker'
  | 'set_evergreen_sovereign'
  | 'set_apex_leviathan'
  | 'set_zephyr_overlord'
  | 'set_perch_monarch'
  | 'set_topwater_phantom'
  | 'set_nano_grandmaster'
  | 'set_abyssal_zander'
  | 'set_apex_surface'
  | 'set_gilded_fortune'
  | 'set_stream_trout'
  | 'set_silver_torpedo';

export interface GearSetDef {
  id: GearSetId;
  tier: 'budget' | 'mid' | 'flagship';
  name: string;
  shortName: string;
  accentColor: string;
  rodGroups: string[];
  /** Inclusive [minMaxTestG, maxMaxTestG] filter applied against rod.maxTestG */
  rodTestRange?: [number, number];
  reelGroups: string[];
  /** Inclusive [minSize, maxSize] filter applied against reel.size */
  reelSizeRange?: [number, number];
  braidIds: string[];
  lureGroups: string[];
  bonusLabels: {
    two: string;
    three: string;
    four: string;
  };
}

export const GEAR_SETS: Record<GearSetId, GearSetDef> = {
  // === BUDGET SETS ===
  set_tournament_blitz: {
    id: 'set_tournament_blitz',
    tier: 'budget',
    name: 'Tournament Blitz',
    shortName: 'Blitz',
    accentColor: '#5eead4',
    rodGroups: ['Favorite Blue Bird'],
    reelGroups: ['Daiwa Legalis LT'],
    reelSizeRange: [1000, 3000],
    braidIds: ['sh_pitbull4_04'],
    lureGroups: ['Keitech Swing Impact', 'Yarie Dexter Micro', 'Jackall Chubby'],
    bonusLabels: {
      two: '+45% Fish Activity & +35% Hookset',
      three: 'Zero Short-Strike Misses & +45% Fish Fatigue',
      four: '+40% FishCoins + +30% 2× Payout & +35% Softbait Save',
    },
  },
  set_storm_breaker: {
    id: 'set_storm_breaker',
    tier: 'budget',
    name: 'Storm Breaker',
    shortName: 'Storm',
    accentColor: '#34d399',
    rodGroups: ['Favorite X1'],
    reelGroups: ['Daiwa Ninja LT'],
    braidIds: ['sh_pitbull4_04', 'sh_pitbull4_08'],
    lureGroups: ['Jackall Chubby Popper', 'Jackall Chubby', 'Reins Aji Ringer Worm', 'Smith Pure Spoon'],
    bonusLabels: {
      two: 'Storm Immunity (Negates Bad Weather/Passive) & +50% All-Weather',
      three: 'Chameleon Coat & +40% Snag Resist',
      four: '+35% Bite Sensitivity + +30% Cast Distance & +35% FishCoins',
    },
  },
  set_marsh_tench: {
    id: 'set_marsh_tench',
    tier: 'budget',
    name: 'Marsh Botanist',
    shortName: 'Marsh',
    accentColor: '#a3e635',
    rodGroups: ['Crazy Fish Optimus Nano'],
    reelGroups: ['Daiwa Crossfire LT'],
    reelSizeRange: [1000, 2000],
    braidIds: ['sh_pitbull4_04'],
    lureGroups: ['M.T. Baits Nano Larva', 'Yarie Dexter Micro', 'Smith Towadi'],
    bonusLabels: {
      two: '+150% Tench, Crucian & Chub (2.5×) & +30% Light Cast',
      three: 'Ghost Stealth & +40% Snag Resist',
      four: 'Hydro-Glide (+22% Finesse) + +35% Trophy FC & +25% Goldfish Sense',
    },
  },
  // === MID-RANGE SETS ===
  set_carp_sovereign: {
    id: 'set_carp_sovereign',
    tier: 'mid',
    name: 'Carp Sovereign',
    shortName: 'Carp Sov.',
    accentColor: '#eab308',
    rodGroups: ['Shimano Zodias', 'Favorite Rapid'],
    rodTestRange: [6, 24],
    reelGroups: ['Shimano Ultegra'],
    reelSizeRange: [2000, 4000],
    braidIds: ['ygk_upgrade_06'],
    lureGroups: ['Crazy Fish Polaris', 'Keitech Easy Shiner', 'Keitech Swing Impact', 'Smith Pure Spoon', 'Jackall Chubby'],
    bonusLabels: {
      two: '+150% Carp & Grass Carp (2.5×) & +35% Shock Cushion',
      three: 'Drag Overdrive (+30% Fatigue) & +35% Hook Hold',
      four: 'Unbreakable Line + +40% Trophy FC & +25% Bigger Fish',
    },
  },
  set_ambush_stalker: {
    id: 'set_ambush_stalker',
    tier: 'mid',
    name: 'Ambush Stalker',
    shortName: 'Ambush',
    accentColor: '#f43f5e',
    rodGroups: ['Favorite Shard'],
    reelGroups: ['Shimano Stradic'],
    reelSizeRange: [3000, 5000],
    braidIds: ['ygk_upgrade_20'],
    lureGroups: ['Jackall Bonnie', 'Keitech Easy Shiner', 'SV Fishing Pike Wobbler'],
    bonusLabels: {
      two: '3× Ambush Double-Catch Rate (≤55cm Prey) & +35% Razor Guard',
      three: 'Apex Ambush (+35% Larger Predator, Never Lets Go) & Chameleon',
      four: '2× Ambush Catch Payout + Indestructible Lure & +30% 2nd Strike',
    },
  },
  set_mythic_seeker: {
    id: 'set_mythic_seeker',
    tier: 'mid',
    name: 'Mythic Seeker',
    shortName: 'Mythic',
    accentColor: '#fb7185',
    rodGroups: ['Daiwa Tatula XT', 'Shimano Dialuna'],
    rodTestRange: [12, 52],
    reelGroups: ['Shimano Vanford'],
    reelSizeRange: [2500, 4000],
    braidIds: ['ygk_upgrade_10'],
    lureGroups: ['Jackall TN Vib', 'Crazy Fish Vibro Worm', 'Smith Pure Spoon'],
    bonusLabels: {
      two: '2× Mythic Drop Rate (Rigs & Leaders) & +25% Bigger Fish',
      three: '+1 Bonus Specimen/Giant Drop & Ignores Rod Weight Limit',
      four: 'Trophy Resonance (+30% Size & +35% Trophy FC) & +30% Key Finder',
    },
  },
  // === FLAGSHIP SETS ===
  set_evergreen_sovereign: {
    id: 'set_evergreen_sovereign',
    tier: 'flagship',
    name: 'Evergreen Sovereign',
    shortName: 'EG Sovereign',
    accentColor: '#67e8f9',
    rodGroups: ['Evergreen Superior'],
    rodTestRange: [2, 18],
    reelGroups: ['Daiwa Exist LT'],
    reelSizeRange: [1000, 3000],
    braidIds: ['vr_finesse_03'],
    lureGroups: ['Jackall Chubby', 'Keitech Swing Impact', 'Veduta Grace Area'],
    bonusLabels: {
      two: '+100% Big Perch & +100% Whitefish',
      three: 'Unbreakable Line',
      four: 'Ghost Stealth + Hydro-Glide + +30% Size & +35% Trophy FC',
    },
  },
  set_apex_leviathan: {
    id: 'set_apex_leviathan',
    tier: 'flagship',
    name: 'Apex Leviathan',
    shortName: 'Leviathan',
    accentColor: '#fb7185',
    rodGroups: ['Zenaq', 'Shimano Coltsniper XR'],
    rodTestRange: [50, 150],
    reelGroups: ['Daiwa Certate SW'],
    reelSizeRange: [5000, 10000],
    braidIds: ['vr_smp_50'],
    lureGroups: ['Strike Pro Pig Shad', 'Daiwa Chinook Spoon', 'Deps Slide Swimmer'],
    bonusLabels: {
      two: '+100% Big Catfish (2×)',
      three: 'Infinite Spool (Never Spools Out)',
      four: 'Drag Overdrive (+35% Fatigue) + Indestructible & +40% Trophy FC & +50% Keys',
    },
  },
  set_zephyr_overlord: {
    id: 'set_zephyr_overlord',
    tier: 'flagship',
    name: 'Zephyr Overlord',
    shortName: 'Zephyr',
    accentColor: '#e879f9',
    rodGroups: ['Evergreen Zephyr'],
    reelGroups: ['Daiwa Exist LT', 'Shimano Stella'],
    reelSizeRange: [2500, 5000],
    braidIds: ['ygk_bornrush_10'],
    lureGroups: ['Jackall Bonnie', 'Keitech Swing Impact Fat', 'SV Fishing Pike Wobbler'],
    bonusLabels: {
      two: '+100% Big Pike & +100% Big Zander',
      three: 'Chameleon Coat & Indestructible Lure',
      four: 'Apex Trophy (+25% Size & +25% 2nd Strike) + +25% 2× Payout & +35% Cast',
    },
  },
  set_perch_monarch: {
    id: 'set_perch_monarch',
    tier: 'flagship',
    name: 'Perch Monarch',
    shortName: 'Perch Mon.',
    accentColor: '#2dd4bf',
    rodGroups: ['Yamaga BlueCurrent III', 'Major Craft AJI-DO 5G', 'Crazy Fish Arion'],
    rodTestRange: [2.5, 12],
    reelGroups: ['Shimano Vanquish FC'],
    reelSizeRange: [1000, 2500],
    braidIds: ['ygk_bornrush_05'],
    lureGroups: ['Keitech Easy Shiner', 'Keitech Swing Impact', 'Veduta Grace Area', 'Jackall Chubby'],
    bonusLabels: {
      two: '+100% Perch (2×) & +20% Bite Sensitivity',
      three: 'Hydro-Glide (+22% Finesse, +24% Jig Crisp)',
      four: 'Chameleon Coat + +45% FishCoins & +40% Key Finder',
    },
  },
  set_topwater_phantom: {
    id: 'set_topwater_phantom',
    tier: 'flagship',
    name: 'Topwater Phantom',
    shortName: 'TW Phantom',
    accentColor: '#f472b6',
    rodGroups: ['Shimano World Shaula', 'Shimano Poison Adrena'],
    rodTestRange: [14, 50],
    reelGroups: ['Shimano 24 Twin Power'],
    reelSizeRange: [2500, 5000],
    braidIds: ['ygk_bornrush_10'],
    lureGroups: ['Megabass Giant Dog-X', 'Duo Realis Popper', 'Crazy Fish Vibro Fat', 'SV Fishing Pike Wobbler'],
    bonusLabels: {
      two: '+50% Surface Strike (All Topwater Species) & +55% Razor Guard',
      three: 'Indestructible Lure & All-Weather Topwater Edge',
      four: '+45% 2nd Strike + Chameleon Coat & +30% Trophy FC',
    },
  },
  set_nano_grandmaster: {
    id: 'set_nano_grandmaster',
    tier: 'flagship',
    name: 'Nano Grandmaster',
    shortName: 'Nano GM',
    accentColor: '#a78bfa',
    rodGroups: ['Graphiteleader Finezza Prototype', 'Tict Ice Cube', 'Favorite Black Swan'],
    rodTestRange: [1, 7],
    reelGroups: ['Daiwa Gekkabijin LT', 'Shimano Soare XR'],
    reelSizeRange: [500, 2000],
    braidIds: ['vr_finesse_01'],
    lureGroups: ['M.T. Baits Nano Larva', 'Reins Aji Ringer Worm', 'Yarie Dexter Micro', 'Smith Towadi'],
    bonusLabels: {
      two: '+100% Whitefish (2×) & +25% Finesse',
      three: 'Ghost Stealth & +25% Bite Sensitivity',
      four: 'Unbreakable Line + +45% Fatigue & +30% 2× Payout',
    },
  },
  set_abyssal_zander: {
    id: 'set_abyssal_zander',
    tier: 'flagship',
    name: 'Abyssal Zander King',
    shortName: 'Abyssal',
    accentColor: '#60a5fa',
    rodGroups: ['Favorite Skyline TZ', 'Daiwa Morethan Branzino EX', 'Evergreen Squidlaw'],
    rodTestRange: [18, 52],
    reelGroups: ['Shimano Twin Power', 'Shimano Stella'],
    reelSizeRange: [2500, 5000],
    braidIds: ['ygk_bornrush_08'],
    lureGroups: ['Fox Rage Zander Pro Shad', 'Narval Commander Shad', 'Daiwa Chinook Spoon', 'Rapala Deep Tail Dancer'],
    bonusLabels: {
      two: '+100% Big Zander (2×) & +20% Bite Sensitivity',
      three: 'Deep Nocturnal Edge (+30% Night & Sink) & +25% Hook Hold',
      four: 'Chameleon Coat + Drag Overdrive (+35% Fatigue) + +45% Trophy FC & +20% Size',
    },
  },
  set_apex_surface: {
    id: 'set_apex_surface',
    tier: 'flagship',
    name: 'Apex Surface King',
    shortName: 'Apex Surf.',
    accentColor: '#f59e0b',
    rodGroups: ['Shimano Coltsniper XR', 'Daiwa Morethan Branzino EX'],
    rodTestRange: [48, 150],
    reelGroups: ['Shimano Stella', 'Daiwa Certate SW'],
    reelSizeRange: [4000, 10000],
    braidIds: ['vr_smp_50'],
    lureGroups: ['Megabass I-Slide', 'O.S.P Rudra', 'Deps Balisong Minnow', 'Westin ShadTeez', 'Daiwa Chinook Spoon'],
    bonusLabels: {
      two: '+100% Big Pike (2×) & +25% Cast Weight',
      three: 'Indestructible Lure & +30% Cast Distance',
      four: 'Apex Trophy (+30% Size) + +35% 2nd Strike & +35% Trophy FC',
    },
  },
  set_gilded_fortune: {
    id: 'set_gilded_fortune',
    tier: 'flagship',
    name: 'Gilded Fortune',
    shortName: 'Fortune',
    accentColor: '#fbbf24',
    rodGroups: ['Shimano Soare XR', 'Favorite Impulse TZ', 'Favorite Rapid'],
    rodTestRange: [3, 16],
    reelGroups: ['Daiwa Airity LT', 'Shimano Vanford'],
    reelSizeRange: [1000, 3000],
    braidIds: ['ygk_bornrush_05'],
    lureGroups: ['Jackall TN Vib', 'Jackall Chubby', 'Smith D-Contact', 'Crazy Fish Polaris', 'Veduta Grace Area'],
    bonusLabels: {
      two: '+60% Key Finder & +45% Treasure Magnet',
      three: 'Ignores Rod Weight Limit & +20% Goldfish Sense',
      four: '+35% 2× Payout + Hydro-Glide & +25% Activity',
    },
  },
  set_stream_trout: {
    id: 'set_stream_trout',
    tier: 'mid',
    name: 'Alpine Trout Hunter',
    shortName: 'Trout Hunt.',
    accentColor: '#fb923c',
    rodGroups: ['Daiwa Presso Trout Spin', 'Favorite Balance NEW'],
    rodTestRange: [2, 16],
    reelGroups: ['Daiwa Caldia LT', 'Shimano Vanford'],
    reelSizeRange: [1000, 3000],
    braidIds: ['ygk_upgrade_06'],
    lureGroups: ['Smith Pure Spoon', 'Smith D-Contact', 'Jackall Tricoroll', 'FishUp Aji Scale'],
    bonusLabels: {
      two: '+150% Brown Trout (2.5×) & Candle-Jump Anchor (No Jump Throws)',
      three: 'Ghost Stealth & +30% Hook Hold',
      four: 'Chameleon Coat + +40% Trophy FC & +20% Goldfish Sense',
    },
  },
  set_silver_torpedo: {
    id: 'set_silver_torpedo',
    tier: 'flagship',
    name: 'Silver Torpedo',
    shortName: 'Torpedo',
    accentColor: '#38bdf8',
    rodGroups: ['Shimano Dialuna', 'Daiwa Gekkabijin MX', 'Yamaga BlueCurrent III'],
    rodTestRange: [8, 28],
    reelGroups: ['Daiwa Airity LT', 'Shimano Vanquish FC'],
    reelSizeRange: [2500, 4000],
    braidIds: ['ygk_bornrush_08'],
    lureGroups: ['Smith Towadi', 'Jackall Bonnie', 'Smith Pure Spoon', 'Veduta Grace Area', 'Keitech Easy Shiner'],
    bonusLabels: {
      two: '+150% Asp (2.5×) & +30% Cast Distance',
      three: 'Hydro-Glide (+22% Finesse, +22% Jig) & +25% Hook Hold',
      four: 'All-Weather Topwater Edge + +35% 2nd Strike & +25% Goldfish Rate',
    },
  },
};

export const LEGACY_GEAR_SET_MIGRATION: Record<string, GearSetId> = {
  set_night_sentinel: 'set_carp_sovereign',
  set_surface_predator: 'set_ambush_stalker',
  set_treasure_diver: 'set_mythic_seeker',
  set_lisi_perch: 'set_tournament_blitz',
  set_mormish_whisperer: 'set_marsh_tench',
  set_reed_stalker: 'set_storm_breaker',
};

export function resolveGearSetId(raw?: string | null): GearSetId | undefined {
  if (!raw) return undefined;
  const mapped = LEGACY_GEAR_SET_MIGRATION[raw] ?? raw;
  return mapped in GEAR_SETS ? (mapped as GearSetId) : undefined;
}

export function getGearSetDef(raw?: string | null): GearSetDef | undefined {
  const id = resolveGearSetId(raw);
  return id ? GEAR_SETS[id] : undefined;
}

export const ALL_GEAR_SET_IDS: GearSetId[] = Object.keys(GEAR_SETS) as GearSetId[];

export function getSetsForTier(tier: 'budget' | 'mid' | 'flagship'): GearSetDef[] {
  return ALL_GEAR_SET_IDS.map((id) => GEAR_SETS[id]).filter((s) => s.tier === tier);
}

export function doesRodMatchSet(
  rod: { modelGroup: string; maxTestG: number },
  setDef: GearSetDef
): boolean {
  if (!setDef.rodGroups.includes(rod.modelGroup)) return false;
  if (setDef.rodTestRange) {
    const [minMax, maxMax] = setDef.rodTestRange;
    if (rod.maxTestG < minMax || rod.maxTestG > maxMax) return false;
  }
  return true;
}

export function doesReelMatchSet(
  reel: { modelGroup: string; size: number },
  setDef: GearSetDef
): boolean {
  if (!setDef.reelGroups.includes(reel.modelGroup)) return false;
  if (setDef.reelSizeRange) {
    const [minSize, maxSize] = setDef.reelSizeRange;
    if (reel.size < minSize || reel.size > maxSize) return false;
  }
  return true;
}

export function doesBraidMatchSet(braid: { id: string }, setDef: GearSetDef): boolean {
  return setDef.braidIds.includes(braid.id);
}

export function doesLureMatchSet(lure: { modelGroup: string }, setDef: GearSetDef): boolean {
  return setDef.lureGroups.includes(lure.modelGroup);
}

export function findMatchingSetsForItem(
  kind: 'rod' | 'reel' | 'braid' | 'lure',
  groupOrId: string,
  spec?: { maxTestG?: number; size?: number }
): GearSetDef[] {
  return ALL_GEAR_SET_IDS.map((id) => GEAR_SETS[id]).filter((s) => {
    if (kind === 'rod') {
      if (spec?.maxTestG !== undefined) {
        return doesRodMatchSet({ modelGroup: groupOrId, maxTestG: spec.maxTestG }, s);
      }
      return s.rodGroups.includes(groupOrId);
    }
    if (kind === 'reel') {
      if (spec?.size !== undefined) {
        return doesReelMatchSet({ modelGroup: groupOrId, size: spec.size }, s);
      }
      return s.reelGroups.includes(groupOrId);
    }
    if (kind === 'braid') return s.braidIds.includes(groupOrId);
    return s.lureGroups.includes(groupOrId);
  });
}

export interface RarityMeta {
  id: ItemRarity;
  label: string;
  targetStats: number;
  sellMult: number;
  color: string;
  bgTint: string;
  borderColor: string;
  glow: string;
}

export const RARITY_ORDER: ItemRarity[] = ['basic', 'uncommon', 'rare', 'unique'];

export const RARITY_META: Record<ItemRarity, RarityMeta> = {
  basic: {
    id: 'basic',
    label: 'Basic',
    targetStats: 0,
    sellMult: 1.0,
    color: '#cbd5e1',
    bgTint: 'rgba(148, 163, 184, 0.12)',
    borderColor: 'rgba(148, 163, 184, 0.32)',
    glow: 'none',
  },
  uncommon: {
    id: 'uncommon',
    label: 'Uncommon',
    targetStats: 1,
    sellMult: 1.45,
    color: '#4ade80',
    bgTint: 'rgba(74, 222, 128, 0.12)',
    borderColor: 'rgba(74, 222, 128, 0.45)',
    glow: '0 0 14px rgba(74, 222, 128, 0.22)',
  },
  rare: {
    id: 'rare',
    label: 'Rare',
    targetStats: 2,
    sellMult: 2.1,
    color: '#38bdf8',
    bgTint: 'rgba(56, 189, 248, 0.13)',
    borderColor: 'rgba(56, 189, 248, 0.5)',
    glow: '0 0 18px rgba(56, 189, 248, 0.28)',
  },
  unique: {
    id: 'unique',
    label: 'Unique',
    targetStats: 3,
    sellMult: 3.2,
    color: '#f59e0b',
    bgTint: 'rgba(245, 158, 11, 0.15)',
    borderColor: 'rgba(245, 158, 11, 0.65)',
    glow: '0 0 22px rgba(245, 158, 11, 0.36)',
  },
  set: {
    id: 'set',
    label: 'Set',
    targetStats: 2,
    sellMult: 2.6,
    color: '#e879f9',
    bgTint:
      'linear-gradient(135deg, rgba(240, 171, 252, 0.14) 0%, rgba(129, 140, 248, 0.12) 48%, rgba(94, 234, 212, 0.13) 100%)',
    borderColor: 'rgba(232, 121, 249, 0.72)',
    glow: '0 0 22px rgba(232, 121, 249, 0.34), 0 0 12px rgba(94, 234, 212, 0.22)',
  },
  mythic: {
    id: 'mythic',
    label: 'Mythic',
    targetStats: 1,
    sellMult: 5.5,
    color: '#ff4d3d',
    bgTint:
      'linear-gradient(135deg, rgba(239, 68, 68, 0.22) 0%, rgba(249, 115, 22, 0.16) 100%)',
    borderColor: 'rgba(255, 77, 61, 0.85)',
    glow: '0 0 24px rgba(239, 68, 68, 0.48), 0 0 12px rgba(249, 115, 22, 0.36)',
  },
};

export type StandardStatId =
  | 'cast_distance'
  | 'durability'
  | 'light_lure_cast'
  | 'heavy_lure_tolerance'
  | 'snag_resist'
  | 'bite_sensitivity'
  | 'hookset_reliability'
  | 'hook_hold'
  | 'shock_absorption'
  | 'fish_fatigue'
  | 'retrieve_finesse'
  | 'snag_free_power'
  | 'drag_smoothness'
  | 'softbait_preservation'
  | 'jig_crispness';

export type ExtraRareStatId =
  | 'double_fish_price'
  | 'bigger_fish'
  | 'fish_activity'
  | 'key_finder'
  | 'treasure_magnet'
  | 'pike_hunter'
  | 'big_perch_specialist'
  | 'stealth_rig'
  | 'razor_guard'
  | 'lucky_salvage'
  | 'all_weather_edge'
  | 'trophy_payout'
  | 'second_chance_strike'
  | 'goldfish_sense';

export type GearStatId = StandardStatId | ExtraRareStatId;

export type LureStatId =
  | 'lure_snag_guard'
  | 'lure_cast_distance'
  | 'lure_attract_more'
  | 'lure_bigger_fish'
  | 'lure_deep_runner'
  | 'lure_predator_strike'
  | 'lure_chameleon'
  | 'lure_cannot_lose'
  | 'lure_perch_2x'
  | 'lure_whitefish_2x'
  | 'lure_big_zander_2x'
  | 'lure_big_pike_2x'
  | 'lure_big_perch_2x'
  | 'lure_big_catfish_2x'
  | 'lure_trout_asp_2x'
  | 'lure_goldfish_caller';

export interface GearStatDef {
  id: GearStatId;
  label: string;
  shortLabel: string;
  minPct: number;
  maxPct: number;
  tier: 'standard' | 'extra_rare';
  description: string;
}

export interface LureStatDef {
  id: LureStatId;
  label: string;
  shortLabel: string;
  isBoolean?: boolean;
  isChase?: boolean;
  uniqueOnly?: boolean;
  lurePool?: 'light' | 'heavy';
  minPct: number;
  maxPct: number;
  description: string;
}

export const STANDARD_GEAR_STATS: GearStatDef[] = [
  {
    id: 'cast_distance',
    label: 'Cast Distance',
    shortLabel: 'Cast Dist.',
    minPct: 3,
    maxPct: 10,
    tier: 'standard',
    description: 'Increases maximum cast distance.',
  },
  {
    id: 'durability',
    label: 'Durability',
    shortLabel: 'Durability',
    minPct: 8,
    maxPct: 25,
    tier: 'standard',
    description: 'Reduces cast breakage and overload wear.',
  },
  {
    id: 'light_lure_cast',
    label: 'Light Lure Cast',
    shortLabel: 'Light Cast',
    minPct: 6,
    maxPct: 18,
    tier: 'standard',
    description: 'Improves casting range with ultra-light lures under 5g.',
  },
  {
    id: 'heavy_lure_tolerance',
    label: 'Heavy Lure Tolerance',
    shortLabel: 'Heavy Tol.',
    minPct: 6,
    maxPct: 18,
    tier: 'standard',
    description: 'Boosts effective rod/reel ceiling for heavier rigs.',
  },
  {
    id: 'snag_resist',
    label: 'Snag Resistance',
    shortLabel: 'Snag Res.',
    minPct: 5,
    maxPct: 16,
    tier: 'standard',
    description: 'Lowers snag probability in reeds and on structure.',
  },
  {
    id: 'bite_sensitivity',
    label: 'Bite Sensitivity',
    shortLabel: 'Sensitivity',
    minPct: 4,
    maxPct: 12,
    tier: 'standard',
    description: 'Boosts haptic sensitivity & widens subtle bite detection.',
  },
  {
    id: 'hookset_reliability',
    label: 'Hookset Reliability',
    shortLabel: 'Hookset',
    minPct: 3,
    maxPct: 10,
    tier: 'standard',
    description: 'Higher chance strikes convert cleanly into hookups.',
  },
  {
    id: 'hook_hold',
    label: 'Hook Hold',
    shortLabel: 'Hook Hold',
    minPct: 8,
    maxPct: 22,
    tier: 'standard',
    description: 'Reduces fish throwing the hook during fights.',
  },
  {
    id: 'shock_absorption',
    label: 'Shock Absorption',
    shortLabel: 'Shock Abs.',
    minPct: 4,
    maxPct: 12,
    tier: 'standard',
    description: 'Extra cushion against sudden head-shakes & surges.',
  },
  {
    id: 'fish_fatigue',
    label: 'Fish Fatigue Rate',
    shortLabel: 'Fatigue',
    minPct: 5,
    maxPct: 15,
    tier: 'standard',
    description: 'Tires hooked fish faster so light gear lands trophies.',
  },
  {
    id: 'retrieve_finesse',
    label: 'Retrieve Finesse',
    shortLabel: 'Finesse',
    minPct: 4,
    maxPct: 12,
    tier: 'standard',
    description: 'Smoother slow presentation boosts passive fish bites.',
  },
  {
    id: 'snag_free_power',
    label: 'Snag Free Power',
    shortLabel: 'Un-Snag',
    minPct: 8,
    maxPct: 22,
    tier: 'standard',
    description: 'Increases chance to pop a snagged lure free cleanly.',
  },
  {
    id: 'drag_smoothness',
    label: 'Drag Smoothness',
    shortLabel: 'Drag Smooth',
    minPct: 5,
    maxPct: 14,
    tier: 'standard',
    description: 'Softens tension spikes when fighting on the drag.',
  },
  {
    id: 'softbait_preservation',
    label: 'Softbait Preservation',
    shortLabel: 'Bait Save',
    minPct: 8,
    maxPct: 22,
    tier: 'standard',
    description: 'Reduces softbait durability wear & rip-off chance.',
  },
  {
    id: 'jig_crispness',
    label: 'Jig Crispness',
    shortLabel: 'Jig Crisp',
    minPct: 5,
    maxPct: 15,
    tier: 'standard',
    description: 'Sharper rod-tip hop transfer & jig efficiency.',
  },
];

/**
 * Extra-rare stats can ONLY roll on UNIQUE items!
 */
export const EXTRA_RARE_GEAR_STATS: GearStatDef[] = [
  {
    id: 'double_fish_price',
    label: 'Double Fish Price Chance',
    shortLabel: '2x Payout',
    minPct: 3,
    maxPct: 12,
    tier: 'extra_rare',
    description: 'Chance to double the FishCoin payout when selling a catch.',
  },
  {
    id: 'bigger_fish',
    label: 'Bigger Fish Chance',
    shortLabel: 'Big Fish',
    minPct: 4,
    maxPct: 14,
    tier: 'extra_rare',
    description: 'Biases hooked fish toward larger specimens.',
  },
  {
    id: 'fish_activity',
    label: 'Fish Activity Boost',
    shortLabel: 'Activity+',
    minPct: 3,
    maxPct: 10,
    tier: 'extra_rare',
    description: 'Boosts effective fish bite activity while equipped.',
  },
  {
    id: 'key_finder',
    label: 'Lootbox Key Finder',
    shortLabel: 'Key Finder',
    minPct: 8,
    maxPct: 25,
    tier: 'extra_rare',
    description: 'Increases chance to recover Lootbox Keys while fishing.',
  },
  {
    id: 'treasure_magnet',
    label: 'Treasure Magnet',
    shortLabel: 'Treasure+',
    minPct: 10,
    maxPct: 30,
    tier: 'extra_rare',
    description: 'Increases chance to pull rare lures from water & fish.',
  },
  {
    id: 'pike_hunter',
    label: 'Pike Hunter',
    shortLabel: 'Pike Bite+',
    minPct: 6,
    maxPct: 18,
    tier: 'extra_rare',
    description: 'Boosts bite weight for elusive Lisi Lake Pike.',
  },
  {
    id: 'big_perch_specialist',
    label: 'Big Perch Specialist',
    shortLabel: 'Big Perch+',
    minPct: 6,
    maxPct: 16,
    tier: 'extra_rare',
    description: 'Attracts more trophy 26–55 cm Big Perch.',
  },
  {
    id: 'stealth_rig',
    label: 'Stealth Rig',
    shortLabel: 'Stealth+',
    minPct: 15,
    maxPct: 35,
    tier: 'extra_rare',
    description: 'Reduces leader visibility penalty on cautious fish.',
  },
  {
    id: 'razor_guard',
    label: 'Razor Guard',
    shortLabel: 'Pike Guard',
    minPct: 10,
    maxPct: 25,
    tier: 'extra_rare',
    description: 'Reduces pike tooth bite-off risk on fluorocarbon/braid.',
  },
  {
    id: 'lucky_salvage',
    label: 'Lucky Salvage',
    shortLabel: 'Salvage+',
    minPct: 6,
    maxPct: 18,
    tier: 'extra_rare',
    description: 'Chance to save your lure when a snag snaps.',
  },
  {
    id: 'all_weather_edge',
    label: 'All-Weather Edge',
    shortLabel: 'Weather+',
    minPct: 5,
    maxPct: 14,
    tier: 'extra_rare',
    description: 'Softens bad weather & mismatched lure color penalties.',
  },
  {
    id: 'trophy_payout',
    label: 'Trophy Payout Bonus',
    shortLabel: 'Trophy FC',
    minPct: 6,
    maxPct: 18,
    tier: 'extra_rare',
    description: 'Extra FC when selling Big and Trophy specimens of any species.',
  },
  {
    id: 'second_chance_strike',
    label: 'Second-Chance Strike',
    shortLabel: '2nd Strike',
    minPct: 8,
    maxPct: 20,
    tier: 'extra_rare',
    description: 'Chance to turn a missed short-strike back into a hookup.',
  },
  {
    id: 'goldfish_sense',
    label: 'Goldfish Sense',
    shortLabel: 'Goldfish+',
    minPct: 10,
    maxPct: 18,
    tier: 'extra_rare',
    description: 'Boosts Mythic Goldfish encounter odds while fishing.',
  },
];

export const ALL_GEAR_STATS: GearStatDef[] = [...STANDARD_GEAR_STATS, ...EXTRA_RARE_GEAR_STATS];
const GEAR_STAT_MAP = new Map<GearStatId, GearStatDef>(ALL_GEAR_STATS.map((s) => [s.id, s]));

export const LURE_SPECIAL_STATS: LureStatDef[] = [
  {
    id: 'lure_snag_guard',
    label: 'Snag Guard',
    shortLabel: 'Snag-',
    minPct: 10,
    maxPct: 25,
    description: 'Reduces chance of snagging in reeds or on bottom.',
  },
  {
    id: 'lure_cast_distance',
    label: 'Aero Flight',
    shortLabel: 'Fly+',
    minPct: 5,
    maxPct: 15,
    description: 'Flies further through wind.',
  },
  {
    id: 'lure_attract_more',
    label: 'Flash Attractor',
    shortLabel: 'Attract+',
    minPct: 5,
    maxPct: 15,
    description: 'Draws more fish bites.',
  },
  {
    id: 'lure_bigger_fish',
    label: 'Trophy Profile',
    shortLabel: 'Big Fish+',
    minPct: 5,
    maxPct: 14,
    description: 'Attracts heavier, bigger specimens.',
  },
  {
    id: 'lure_deep_runner',
    label: 'Deep Diver',
    shortLabel: 'Deep+',
    minPct: 10,
    maxPct: 25,
    description: 'Sinks faster & holds deeper water for Zander and Wels Catfish.',
  },
  {
    id: 'lure_predator_strike',
    label: 'Predator Trigger',
    shortLabel: 'Pred+',
    minPct: 8,
    maxPct: 18,
    description: 'Boosts attraction & strike commitment from Pike, Zander, Catfish, Brown Trout & Asp.',
  },
  {
    id: 'lure_chameleon',
    label: 'Chameleon Coat',
    shortLabel: 'Chameleon',
    isBoolean: true,
    isChase: true,
    minPct: 1,
    maxPct: 1,
    description: 'Auto-adapts to the optimal color for current weather & water.',
  },
  {
    id: 'lure_cannot_lose',
    label: 'Indestructible',
    shortLabel: 'Cannot Lose',
    isBoolean: true,
    isChase: true,
    minPct: 1,
    maxPct: 1,
    description: 'Cannot be lost to pike bite-offs or snags; softbaits never wear out.',
  },
  {
    id: 'lure_perch_2x',
    label: '2× Perch (+100%)',
    shortLabel: '+100% Perch',
    isBoolean: true,
    isChase: true,
    uniqueOnly: true,
    lurePool: 'light',
    minPct: 1,
    maxPct: 1,
    description: '100% more chance to catch Perch (2× multiplier stacking with all gear catch stats).',
  },
  {
    id: 'lure_whitefish_2x',
    label: '2× Whitefish (+100%)',
    shortLabel: '+100% Whitefish',
    isBoolean: true,
    isChase: true,
    uniqueOnly: true,
    lurePool: 'light',
    minPct: 1,
    maxPct: 1,
    description: '100% more chance to catch Whitefish — Carp, Crucian, Grass Carp, Chub, Roach & Tench (2× multiplier stacking with all gear catch stats).',
  },
  {
    id: 'lure_big_zander_2x',
    label: '2× Bigger Zander (+100%)',
    shortLabel: '+100% Big Zander',
    isBoolean: true,
    isChase: true,
    uniqueOnly: true,
    lurePool: 'heavy',
    minPct: 1,
    maxPct: 1,
    description: '100% more chance to catch bigger Zander (2× Zander catch & Big/Trophy size multiplier stacking with all gear stats).',
  },
  {
    id: 'lure_big_pike_2x',
    label: '2× Bigger Pike (+100%)',
    shortLabel: '+100% Big Pike',
    isBoolean: true,
    isChase: true,
    uniqueOnly: true,
    lurePool: 'heavy',
    minPct: 1,
    maxPct: 1,
    description: '100% more chance to catch bigger Pike (2× Big Pike catch & Trophy size multiplier stacking with all gear stats).',
  },
  {
    id: 'lure_big_perch_2x',
    label: '2× Bigger Perch (+100%)',
    shortLabel: '+100% Big Perch',
    isBoolean: true,
    isChase: true,
    uniqueOnly: true,
    lurePool: 'heavy',
    minPct: 1,
    maxPct: 1,
    description: '100% more chance to catch bigger Perch (2× Big Perch catch & Trophy size multiplier stacking with all gear stats).',
  },
  {
    id: 'lure_big_catfish_2x',
    label: '2× Bigger Catfish (+100%)',
    shortLabel: '+100% Big Catfish',
    isBoolean: true,
    isChase: true,
    uniqueOnly: true,
    lurePool: 'heavy',
    minPct: 1,
    maxPct: 1,
    description: '100% more chance to catch bigger Wels Catfish (2× Catfish catch & Big/Trophy size multiplier stacking with all gear stats).',
  },
  {
    id: 'lure_goldfish_caller',
    label: 'Goldfish Caller (+25%)',
    shortLabel: '+25% Goldfish',
    isBoolean: true,
    isChase: true,
    uniqueOnly: true,
    lurePool: 'light',
    minPct: 1,
    maxPct: 1,
    description: 'Finesse collector aura that boosts Mythic Goldfish encounter rate by +25%.',
  },
  {
    id: 'lure_trout_asp_2x',
    label: '2× Trout & Asp (+100%)',
    shortLabel: '+100% Trout/Asp',
    isBoolean: true,
    isChase: true,
    uniqueOnly: true,
    lurePool: 'light',
    minPct: 1,
    maxPct: 1,
    description: '100% more chance to catch Brown Trout & Asp plus higher Big/Trophy odds.',
  },
];

const LURE_STAT_MAP = new Map<LureStatId, LureStatDef>(LURE_SPECIAL_STATS.map((s) => [s.id, s]));

export interface RolledStat {
  id: GearStatId;
  value: number;
}

export interface RolledLureStat {
  id: LureStatId;
  value: number;
}

export interface UpgradePartOption {
  id: string;
  label: string;
  bonusLabel: string;
  visualStyle: 'carbon' | 'gold' | 'titanium' | 'cork' | 'eva' | 'crimson' | 'emerald' | 'cobalt';
  /** Flat small stat delta applied by this Battlefield-style attachment */
  bonus: Partial<{
    castDistPct: number;
    durabilityPct: number;
    lightCastPct: number;
    heavyTolPct: number;
    snagResistPct: number;
    biteSensPct: number;
    hooksetPct: number;
    hookHoldPct: number;
    shockAbsPct: number;
    fatiguePct: number;
    finessePct: number;
    snagFreePct: number;
    dragSmoothPct: number;
    softbaitSavePct: number;
    jigCrispPct: number;
  }>;
}

export type RodUpgradeSlotId = 'reel_seat' | 'blank' | 'o_rings' | 'ring_seats' | 'handle';
export type ReelUpgradeSlotId = 'ball_bearings' | 'handle' | 'knob' | 'gears' | 'spool';
export type GearUpgradeSlotId = RodUpgradeSlotId | ReelUpgradeSlotId;

export interface UpgradeSlotDef<T extends GearUpgradeSlotId = GearUpgradeSlotId> {
  id: T;
  label: string;
  shortLabel: string;
  description: string;
  svgPos: { x: number; y: number };
  options: UpgradePartOption[];
}

export const MAX_ITEM_UPGRADES = 5;
export const MAX_TEMPER_LEVEL = 3;
export const MAX_TEMPER_LEVEL_SOVEREIGN = 5;
export const MASTERWORK_STAT_BONUS_PCT = 15;
export const UPGRADE_RARITY_PROMOTE_CHANCE = 0.2;

export const ROD_UPGRADE_SLOTS: UpgradeSlotDef<RodUpgradeSlotId>[] = [
  {
    id: 'reel_seat',
    label: 'Reel Seat',
    shortLabel: 'Seat',
    description: 'Transfers blank resonance straight into your palm.',
    svgPos: { x: 24, y: 54 },
    options: [
      { id: 'fuji_skss', label: 'Fuji Skeleton Carbon', bonusLabel: '+4% Sens. · +2% Finesse', visualStyle: 'carbon', bonus: { biteSensPct: 4, finessePct: 2 } },
      { id: 'ti_lock_seat', label: 'Titanium Lock Nut', bonusLabel: '+5% Durab. · +2% Hookset', visualStyle: 'titanium', bonus: { durabilityPct: 5, hooksetPct: 2 } },
      { id: 'gold_woven_seat', label: 'Gold Woven Seat', bonusLabel: '+3% Sens. · +3% Jig Crisp', visualStyle: 'gold', bonus: { biteSensPct: 3, jigCrispPct: 3 } },
    ],
  },
  {
    id: 'blank',
    label: 'Blank Wrap',
    shortLabel: 'Blank',
    description: 'Reinforces the carbon backbone & casting snap.',
    svgPos: { x: 52, y: 40 },
    options: [
      { id: 'toray_x_wrap', label: 'Torayca X-Wrap', bonusLabel: '+4% Cast · +3% Jig Crisp', visualStyle: 'cobalt', bonus: { castDistPct: 4, jigCrispPct: 3 } },
      { id: 'nano_flex_wrap', label: 'Nano-Flex Core', bonusLabel: '+5% Shock · +3% Light Cast', visualStyle: 'emerald', bonus: { shockAbsPct: 5, lightCastPct: 3 } },
      { id: 'kevlar_helix', label: 'Kevlar Helix Armor', bonusLabel: '+6% Heavy Tol. · +6% Durab.', visualStyle: 'crimson', bonus: { heavyTolPct: 6, durabilityPct: 6 } },
    ],
  },
  {
    id: 'o_rings',
    label: 'Guide O-Rings',
    shortLabel: 'O-Rings',
    description: 'Low-friction ceramic inserts protect thin PE braid.',
    svgPos: { x: 74, y: 29 },
    options: [
      { id: 'sic_s_rings', label: 'Fuji SiC-S Inserts', bonusLabel: '+4% Cast · +3% Light Cast', visualStyle: 'titanium', bonus: { castDistPct: 4, lightCastPct: 3 } },
      { id: 'torzite_rings', label: 'Torzite Micro-Rings', bonusLabel: '+5% Light Cast · +3% Sens.', visualStyle: 'gold', bonus: { lightCastPct: 5, biteSensPct: 3 } },
      { id: 'zirconia_rings', label: 'Zirconia Armored', bonusLabel: '+5% Bait Save · +4% Snag Res.', visualStyle: 'carbon', bonus: { softbaitSavePct: 5, snagResistPct: 4 } },
    ],
  },
  {
    id: 'ring_seats',
    label: 'Ring Seats / Frames',
    shortLabel: 'Frames',
    description: 'Guide frames tune tip recovery & tangle resistance.',
    svgPos: { x: 88, y: 21 },
    options: [
      { id: 'kr_titanium', label: 'KR Titanium K-Frame', bonusLabel: '+4% Snag Res. · +3% Jig Crisp', visualStyle: 'titanium', bonus: { snagResistPct: 4, jigCrispPct: 3 } },
      { id: 'ags_carbon_frame', label: 'AGS Carbon Frame', bonusLabel: '+4% Sens. · +2% Hookset', visualStyle: 'carbon', bonus: { biteSensPct: 4, hooksetPct: 2 } },
      { id: 'steel_double_foot', label: 'Double-Foot Power', bonusLabel: '+5% Un-Snag · +4% Hook Hold', visualStyle: 'crimson', bonus: { snagFreePct: 5, hookHoldPct: 4 } },
    ],
  },
  {
    id: 'handle',
    label: 'Handle Grip',
    shortLabel: 'Handle',
    description: 'Ergonomic grip shape for balance, leverage & comfort.',
    svgPos: { x: 10, y: 63 },
    options: [
      { id: 'aaa_cork', label: 'AAA Portuguese Cork', bonusLabel: '+4% Finesse · +3% Shock', visualStyle: 'cork', bonus: { finessePct: 4, shockAbsPct: 3 } },
      { id: 'split_eva_pro', label: 'Split Pro EVA', bonusLabel: '+4% Fatigue · +3% Hookset', visualStyle: 'eva', bonus: { fatiguePct: 4, hooksetPct: 3 } },
      { id: 'monocoque_carbon', label: 'Carbon Monocoque', bonusLabel: '+5% Sens. · +3% Cast', visualStyle: 'cobalt', bonus: { biteSensPct: 5, castDistPct: 3 } },
    ],
  },
];

export const REEL_UPGRADE_SLOTS: UpgradeSlotDef<ReelUpgradeSlotId>[] = [
  {
    id: 'ball_bearings',
    label: 'Ball Bearings',
    shortLabel: 'Bearings',
    description: 'High-grade shielded bearings elevate smoothness & feel.',
    svgPos: { x: 48, y: 42 },
    options: [
      { id: 'crbb_ceramic', label: 'Hybrid Ceramic ABEC-9', bonusLabel: '+4% Sens. · +4% Finesse', visualStyle: 'titanium', bonus: { biteSensPct: 4, finessePct: 4 } },
      { id: 'sarb_sealed', label: 'S-ARB Salt Shielded', bonusLabel: '+6% Durab. · +3% Drag Smooth', visualStyle: 'cobalt', bonus: { durabilityPct: 6, dragSmoothPct: 3 } },
      { id: 'gold_micro_bb', label: 'Precision Gold Race', bonusLabel: '+4% Cast · +3% Light Cast', visualStyle: 'gold', bonus: { castDistPct: 4, lightCastPct: 3 } },
    ],
  },
  {
    id: 'handle',
    label: 'Crank Handle',
    shortLabel: 'Handle',
    description: 'Balanced machined arm changes torque vs finesse.',
    svgPos: { x: 24, y: 58 },
    options: [
      { id: 'cnc_alu_arm', label: 'CNC Machined Arm', bonusLabel: '+5% Fatigue · +3% Hookset', visualStyle: 'titanium', bonus: { fatiguePct: 5, hooksetPct: 3 } },
      { id: 'carbon_light_arm', label: 'Feather Carbon Arm', bonusLabel: '+4% Finesse · +3% Jig Crisp', visualStyle: 'carbon', bonus: { finessePct: 4, jigCrispPct: 3 } },
      { id: 'power_extended', label: 'Extended Power Arm', bonusLabel: '+6% Un-Snag · +4% Heavy Tol.', visualStyle: 'crimson', bonus: { snagFreePct: 6, heavyTolPct: 4 } },
    ],
  },
  {
    id: 'knob',
    label: 'Handle Knob',
    shortLabel: 'Knob',
    description: 'Grip texture enhances control during fast fights.',
    svgPos: { x: 11, y: 40 },
    options: [
      { id: 'cork_finesse_knob', label: 'I-Shape Cork Knob', bonusLabel: '+4% Finesse · +3% Shock', visualStyle: 'cork', bonus: { finessePct: 4, shockAbsPct: 3 } },
      { id: 'eva_round_knob', label: 'Round EVA Power', bonusLabel: '+5% Hook Hold · +3% Fatigue', visualStyle: 'eva', bonus: { hookHoldPct: 5, fatiguePct: 3 } },
      { id: 'ti_skeleton_knob', label: 'Titanium Skeleton', bonusLabel: '+4% Sens. · +3% Hookset', visualStyle: 'gold', bonus: { biteSensPct: 4, hooksetPct: 3 } },
    ],
  },
  {
    id: 'gears',
    label: 'Main & Pinion Gears',
    shortLabel: 'Gears',
    description: 'Hardened teeth boost drag smoothness & load life.',
    svgPos: { x: 64, y: 56 },
    options: [
      { id: 'micromodule_brass', label: 'Micro-Module Brass', bonusLabel: '+5% Drag Smooth · +4% Sens.', visualStyle: 'gold', bonus: { dragSmoothPct: 5, biteSensPct: 4 } },
      { id: 'cold_forged_digigear', label: 'Cold-Forged Tough', bonusLabel: '+7% Durab. · +5% Heavy Tol.', visualStyle: 'crimson', bonus: { durabilityPct: 7, heavyTolPct: 5 } },
      { id: 'duralumin_hyper', label: 'Hyper Duralumin', bonusLabel: '+4% Fatigue · +4% Drag Smooth', visualStyle: 'emerald', bonus: { fatiguePct: 4, dragSmoothPct: 4 } },
    ],
  },
  {
    id: 'spool',
    label: 'Aftermarket Spool',
    shortLabel: 'Spool',
    description: 'Shallow or long-cast lip changes flight & micro-line release.',
    svgPos: { x: 78, y: 34 },
    options: [
      { id: 'shallow_bfs_spool', label: 'Shallow Honeycomb', bonusLabel: '+6% Light Cast · +3% Sens.', visualStyle: 'cobalt', bonus: { lightCastPct: 6, biteSensPct: 3 } },
      { id: 'long_cast_lip', label: 'LC-ABS Long Lip', bonusLabel: '+5% Cast · +2% Snag Res.', visualStyle: 'titanium', bonus: { castDistPct: 5, snagResistPct: 2 } },
      { id: 'carbon_drag_spool', label: 'Carbon Washer Spool', bonusLabel: '+6% Drag Smooth · +4% Hook Hold', visualStyle: 'carbon', bonus: { dragSmoothPct: 6, hookHoldPct: 4 } },
    ],
  },
];

export interface OwnedGearInstance {
  instanceId: string;
  baseId: string;
  kind: 'rod' | 'reel';
  rarity: ItemRarity;
  setId?: GearSetId;
  mythicPerkId?: MythicGearPerkId;
  stats: RolledStat[];
  /** Map of slotId -> chosen UpgradePartOption.id (max 5 slots total) */
  upgrades: Record<string, string>;
  /** Total FC invested in upgrades (20% refunded on instant sell) */
  investedUpgradeFc: number;
  /** Duplicate-fusion temper rank (0..3); boosts all rolled stats */
  temperLevel?: number;
  obtainedAt: number;
  source?: 'shop' | 'lootbox' | 'migrated' | 'marketplace';
}

export interface AggregatedRpgBonuses {
  castDistPct: number;
  durabilityPct: number;
  lightCastPct: number;
  heavyTolPct: number;
  snagResistPct: number;
  biteSensPct: number;
  hooksetPct: number;
  hookHoldPct: number;
  shockAbsPct: number;
  fatiguePct: number;
  finessePct: number;
  snagFreePct: number;
  dragSmoothPct: number;
  softbaitSavePct: number;
  jigCrispPct: number;
  // Extra-rare (Unique-only)
  doubleFishPricePct: number;
  biggerFishPct: number;
  fishActivityPct: number;
  keyFinderPct: number;
  treasureMagnetPct: number;
  pikeHunterPct: number;
  bigPerchPct: number;
  stealthRigPct: number;
  razorGuardPct: number;
  luckySalvagePct: number;
  allWeatherEdgePct: number;
  trophyPayoutPct: number;
  secondChanceStrikePct: number;
  // Lure specials
  lureSnagGuardPct: number;
  lureCastDistPct: number;
  lureAttractPct: number;
  lureBiggerFishPct: number;
  lureDeepRunnerPct: number;
  lurePredatorStrikePct: number;
  lureChameleon: boolean;
  lureCannotLose: boolean;
  lurePerch2x: boolean;
  lureWhitefish2x: boolean;
  lureBigZander2x: boolean;
  lureBigPike2x: boolean;
  lureBigPerch2x: boolean;
  lureBigCatfish2x: boolean;
  lureTroutAsp2x: boolean;
  // Braid specials & rarity bonuses
  braidUnbreakable: boolean;
  braidInfiniteSpool: boolean;
  braidCastDistMult: number;
  braidIgnoreRodLimit: boolean;
  braidCastWeightPct: number;
  braidStealthFinesse: boolean;
  braidActivityPct: number;
  braidKnotStrengthPct: number;
  braidAbrasionPct: number;
  braidHooksetPct: number;
  braidSpoolCapacityPct: number;
  braidHydroGlide: boolean;
  braidTrophyMagnet: boolean;
  braidDragOverdrive: boolean;
  // Terminal RPG chase perks
  leaderCannotLose: boolean;
  rigCannotLose: boolean;
  // Mythic perks (independent non-set crimson chase items: Rods, Reels, Braids, Rigs & Leaders)
  mythicDoubleGearStats: boolean;
  mythicDrag50kg: boolean;
  mythicOmniTest: boolean;
  mythicDoubleRewards: boolean;
  mythicCast200m: boolean;
  mythicGoldenRing: boolean;
  mythicRarityAscend: boolean;
  mythicKeySurge: boolean;
  mythicPhantomWire: boolean;
  mythicTitanShock: boolean;
  mythicSnagGhost: boolean;
  // Mythic Rods
  mythicRodApexFilter: boolean;
  mythicRodSovereignCore: boolean;
  mythicRodLiveSonar: boolean;
  mythicRodApexActivity: boolean;
  mythicRodPredatorCall: boolean;
  // Mythic Reels
  mythicReelEchoSpool: boolean;
  mythicReelMomentum: boolean;
  mythicReelChronoWinch: boolean;
  mythicReelSovereignAmp: boolean;
  mythicReelVaultForger: boolean;
  // Mythic Braids
  mythicBraidOvercap: boolean;
  mythicBraidTandem: boolean;
  mythicBraidPheromone: boolean;
  mythicBraidPrismatic: boolean;
  mythicBraidDepthLock: boolean;
  mythicPerkId?: AnyMythicPerkId;
  mythicSourceKind?: 'rod' | 'reel' | 'braid' | 'rig' | 'leader';
  // Set bonuses
  setAllWeatherTopwater: boolean;
  setDeepNocturnalEdge: boolean;
  setCarp25x: boolean;
  setMarshSpecies25x: boolean;
  setBrownTrout25x: boolean;
  setAsp25x: boolean;
  setCandleAnchor: boolean;
  setTopwaterMastery: boolean;
  setAmbushMaster: boolean;
  setAmbushApex: boolean;
  setAmbushDoublePayout: boolean;
  setMythicSeeker2x: boolean;
  setExtraSpecimenDrop: boolean;
  setZeroMissStrike: boolean;
  setStormBreaker: boolean;
  setFishCoinPct: number;
  // Mastery & Collector bonuses
  goldfishEncounterPct: number;
  workshopPromotePct: number;
  activeSets: Array<{ setId: GearSetId; count: number }>;
}

export const ZERO_RPG_BONUSES: AggregatedRpgBonuses = {
  castDistPct: 0,
  durabilityPct: 0,
  lightCastPct: 0,
  heavyTolPct: 0,
  snagResistPct: 0,
  biteSensPct: 0,
  hooksetPct: 0,
  hookHoldPct: 0,
  shockAbsPct: 0,
  fatiguePct: 0,
  finessePct: 0,
  snagFreePct: 0,
  dragSmoothPct: 0,
  softbaitSavePct: 0,
  jigCrispPct: 0,
  doubleFishPricePct: 0,
  biggerFishPct: 0,
  fishActivityPct: 0,
  keyFinderPct: 0,
  treasureMagnetPct: 0,
  pikeHunterPct: 0,
  bigPerchPct: 0,
  stealthRigPct: 0,
  razorGuardPct: 0,
  luckySalvagePct: 0,
  allWeatherEdgePct: 0,
  trophyPayoutPct: 0,
  secondChanceStrikePct: 0,
  lureSnagGuardPct: 0,
  lureCastDistPct: 0,
  lureAttractPct: 0,
  lureBiggerFishPct: 0,
  lureDeepRunnerPct: 0,
  lurePredatorStrikePct: 0,
  lureChameleon: false,
  lureCannotLose: false,
  lurePerch2x: false,
  lureWhitefish2x: false,
  lureBigZander2x: false,
  lureBigPike2x: false,
  lureBigPerch2x: false,
  lureBigCatfish2x: false,
  lureTroutAsp2x: false,
  braidUnbreakable: false,
  braidInfiniteSpool: false,
  braidCastDistMult: 1.0,
  braidIgnoreRodLimit: false,
  braidCastWeightPct: 0,
  braidStealthFinesse: false,
  braidActivityPct: 0,
  braidKnotStrengthPct: 0,
  braidAbrasionPct: 0,
  braidHooksetPct: 0,
  braidSpoolCapacityPct: 0,
  braidHydroGlide: false,
  braidTrophyMagnet: false,
  braidDragOverdrive: false,
  leaderCannotLose: false,
  rigCannotLose: false,
  mythicDoubleGearStats: false,
  mythicDrag50kg: false,
  mythicOmniTest: false,
  mythicDoubleRewards: false,
  mythicCast200m: false,
  mythicGoldenRing: false,
  mythicRarityAscend: false,
  mythicKeySurge: false,
  mythicPhantomWire: false,
  mythicTitanShock: false,
  mythicSnagGhost: false,
  mythicRodApexFilter: false,
  mythicRodSovereignCore: false,
  mythicRodLiveSonar: false,
  mythicRodApexActivity: false,
  mythicRodPredatorCall: false,
  mythicReelEchoSpool: false,
  mythicReelMomentum: false,
  mythicReelChronoWinch: false,
  mythicReelSovereignAmp: false,
  mythicReelVaultForger: false,
  mythicBraidOvercap: false,
  mythicBraidTandem: false,
  mythicBraidPheromone: false,
  mythicBraidPrismatic: false,
  mythicBraidDepthLock: false,
  setAllWeatherTopwater: false,
  setDeepNocturnalEdge: false,
  setCarp25x: false,
  setMarshSpecies25x: false,
  setBrownTrout25x: false,
  setAsp25x: false,
  setCandleAnchor: false,
  setTopwaterMastery: false,
  setAmbushMaster: false,
  setAmbushApex: false,
  setAmbushDoublePayout: false,
  setMythicSeeker2x: false,
  setExtraSpecimenDrop: false,
  setZeroMissStrike: false,
  setStormBreaker: false,
  setFishCoinPct: 0,
  goldfishEncounterPct: 0,
  workshopPromotePct: 0,
  activeSets: [],
};

export type BraidStatId =
  | 'braid_cast_distance'
  | 'braid_cast_weight'
  | 'braid_stealth'
  | 'braid_activity'
  | 'braid_knot_strength'
  | 'braid_spool_capacity'
  | 'braid_abrasion_guard'
  | 'braid_zero_stretch'
  | 'braid_ignore_rod_limit'
  | 'braid_unbreakable'
  | 'braid_infinite_spool'
  | 'braid_hydro_glide'
  | 'braid_trophy_magnet'
  | 'braid_drag_overdrive';

export interface BraidStatDef {
  id: BraidStatId;
  label: string;
  tier: 'standard' | 'rare' | 'chase';
  minVal: number;
  maxVal: number;
  isBoolean?: boolean;
  isMultiplier?: boolean;
}

export const BRAID_STAT_DEFS: BraidStatDef[] = [
  // Standard pool (Uncommon / Rare / Unique)
  { id: 'braid_cast_distance', label: 'Cast Distance', tier: 'standard', minVal: 10, maxVal: 50, isMultiplier: true },
  { id: 'braid_cast_weight', label: 'Cast Weight Cap', tier: 'standard', minVal: 15, maxVal: 45 },
  { id: 'braid_stealth', label: 'Ghost Stealth (No Spook)', tier: 'standard', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'braid_activity', label: 'Fish Activity', tier: 'standard', minVal: 8, maxVal: 22 },
  { id: 'braid_knot_strength', label: 'Knot Break Load', tier: 'standard', minVal: 12, maxVal: 30 },
  { id: 'braid_spool_capacity', label: 'Spool Capacity', tier: 'standard', minVal: 20, maxVal: 50 },
  { id: 'braid_abrasion_guard', label: 'Abrasion & Snag Shield', tier: 'standard', minVal: 20, maxVal: 45 },
  { id: 'braid_zero_stretch', label: 'Zero-Stretch Hookset', tier: 'standard', minVal: 10, maxVal: 24 },
  // Rare+ extra-rare perk
  { id: 'braid_ignore_rod_limit', label: 'Ignores Rod Limit', tier: 'rare', minVal: 1, maxVal: 1, isBoolean: true },
  // Unique chase perks
  { id: 'braid_unbreakable', label: 'Unbreakable Line', tier: 'chase', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'braid_infinite_spool', label: 'Infinite Spool (Never Spools Out)', tier: 'chase', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'braid_hydro_glide', label: 'Hydro-Glide (Zero Water Drag)', tier: 'chase', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'braid_trophy_magnet', label: 'Apex Trophy Resonance (+25% Size)', tier: 'chase', minVal: 25, maxVal: 25, isBoolean: true },
  { id: 'braid_drag_overdrive', label: 'Drag Overdrive (+30% Tire Speed)', tier: 'chase', minVal: 30, maxVal: 30, isBoolean: true },
];

const BRAID_STAT_MAP = new Map<BraidStatId, BraidStatDef>(
  BRAID_STAT_DEFS.map((d) => [d.id, d])
);

export interface RolledBraidStat {
  id: BraidStatId;
  value: number;
}

export interface OwnedBraidInstance {
  instanceId: string;
  baseId: string;
  rarity: ItemRarity;
  setId?: GearSetId;
  mythicPerkId?: MythicBraidPerkId;
  stats: RolledBraidStat[];
  maxLengthM: number;
  remainingLengthM: number;
  obtainedAt: number;
  source: 'shop' | 'lootbox' | 'migrated' | 'marketplace' | 'black_market';
}

// ==================== TERMINAL TACKLE (LEADERS & RIGS) RPG SYSTEM ====================
export type TerminalStatId =
  | 'term_razor_guard'
  | 'term_stealth_rig'
  | 'term_shock_abs'
  | 'term_snag_resist'
  | 'term_hookset'
  | 'term_hook_hold'
  | 'term_bite_sens'
  | 'term_cast_dist'
  | 'term_durability'
  | 'term_finesse'
  | 'term_jig_crisp'
  | 'term_softbait_save'
  | 'term_attract'
  | 'term_lucky_salvage'
  | 'term_bigger_fish'
  | 'term_pike_hunter'
  | 'term_big_perch'
  | 'term_trophy_payout'
  | 'term_second_chance'
  | 'term_double_price'
  | 'term_key_finder'
  | 'term_indestructible'
  | 'mythic_double_gear_stats'
  | 'mythic_drag_50kg'
  | 'mythic_omni_test'
  | 'mythic_double_rewards'
  | 'mythic_cast_200m'
  | 'mythic_golden_ring'
  | 'mythic_rarity_ascend'
  | 'mythic_key_surge'
  | 'mythic_phantom_wire'
  | 'mythic_titan_shock'
  | 'mythic_snag_ghost';

export const MYTHIC_RIG_STAT_IDS: TerminalStatId[] = [
  'mythic_double_gear_stats',
  'mythic_drag_50kg',
  'mythic_omni_test',
  'mythic_double_rewards',
  'mythic_cast_200m',
  'mythic_golden_ring',
  'mythic_rarity_ascend',
  'mythic_key_surge',
];

export const MYTHIC_LEADER_ONLY_STAT_IDS: TerminalStatId[] = [
  'mythic_phantom_wire',
  'mythic_titan_shock',
  'mythic_snag_ghost',
];

export const MYTHIC_LEADER_STAT_IDS: TerminalStatId[] = [
  ...MYTHIC_RIG_STAT_IDS,
  ...MYTHIC_LEADER_ONLY_STAT_IDS,
];

export const ALL_MYTHIC_STAT_IDS: TerminalStatId[] = MYTHIC_LEADER_STAT_IDS;

export type MythicRodPerkId =
  | 'mythic_rod_apex_filter'
  | 'mythic_rod_sovereign_core'
  | 'mythic_rod_live_sonar'
  | 'mythic_rod_apex_activity'
  | 'mythic_rod_predator_call';

export type MythicReelPerkId =
  | 'mythic_reel_echo_spool'
  | 'mythic_reel_momentum'
  | 'mythic_reel_chrono_winch'
  | 'mythic_reel_sovereign_amp'
  | 'mythic_reel_vault_forger';

export type MythicBraidPerkId =
  | 'mythic_braid_overcap'
  | 'mythic_braid_tandem'
  | 'mythic_braid_pheromone'
  | 'mythic_braid_prismatic'
  | 'mythic_braid_depth_lock';

export type MythicGearPerkId = MythicRodPerkId | MythicReelPerkId;
export type AnyMythicPerkId =
  | TerminalStatId
  | MythicRodPerkId
  | MythicReelPerkId
  | MythicBraidPerkId;

export const MYTHIC_ROD_PERK_IDS: MythicRodPerkId[] = [
  'mythic_rod_apex_filter',
  'mythic_rod_sovereign_core',
  'mythic_rod_live_sonar',
  'mythic_rod_apex_activity',
  'mythic_rod_predator_call',
];

export const MYTHIC_REEL_PERK_IDS: MythicReelPerkId[] = [
  'mythic_reel_echo_spool',
  'mythic_reel_momentum',
  'mythic_reel_chrono_winch',
  'mythic_reel_sovereign_amp',
  'mythic_reel_vault_forger',
];

export const MYTHIC_BRAID_PERK_IDS: MythicBraidPerkId[] = [
  'mythic_braid_overcap',
  'mythic_braid_tandem',
  'mythic_braid_pheromone',
  'mythic_braid_prismatic',
  'mythic_braid_depth_lock',
];

export interface MythicGearPerkDef {
  id: MythicRodPerkId | MythicReelPerkId | MythicBraidPerkId;
  forKind: 'rod' | 'reel' | 'braid';
  label: string;
  shortLabel: string;
  desc: string;
}

export const MYTHIC_GEAR_PERK_DEFS: MythicGearPerkDef[] = [
  // Mythic Rods
  {
    id: 'mythic_rod_apex_filter',
    forKind: 'rod',
    label: 'Apex Filter Blank',
    shortLabel: 'No Small Fish',
    desc: 'Deletes the Small bracket — every catch is guaranteed Big or Trophy (≥55% species range) with 2× Trophy weight.',
  },
  {
    id: 'mythic_rod_sovereign_core',
    forKind: 'rod',
    label: 'Sovereign Core',
    shortLabel: '2× Set Piece',
    desc: 'Counts as +2 matching pieces toward your highest equipped Gear Set (lets 2 pieces complete a 4pc Set).',
  },
  {
    id: 'mythic_rod_live_sonar',
    forKind: 'rod',
    label: 'Live Sonar Blank',
    shortLabel: '3D Hotspots',
    desc: 'Reveals live fish hotspots on the 3D water. Casting inside triggers a rapid bite & guaranteed Big/Trophy fish.',
  },
  {
    id: 'mythic_rod_apex_activity',
    forKind: 'rod',
    label: 'Apex Activity Blank',
    shortLabel: 'Peak + Omni',
    desc: 'Forces Peak fish activity (95/100) ignoring time/weather and counts every retrieve as all techniques simultaneously.',
  },
  {
    id: 'mythic_rod_predator_call',
    forKind: 'rod',
    label: 'Predator Call Blank',
    shortLabel: '55% Ambush',
    desc: 'Hooking any fish ≤65cm has a 55% chance to trigger a monster Apex Ambush double-catch (on Pike/Zander/Catfish lakes).',
  },
  // Mythic Reels
  {
    id: 'mythic_reel_echo_spool',
    forKind: 'reel',
    label: 'Echo Spool',
    shortLabel: 'Echo ×3 Chain',
    desc: 'Landing a Big/Trophy drops an Echo buoy (90s). Recasting guarantees the same species +6–12% larger (chains up to 3×).',
  },
  {
    id: 'mythic_reel_momentum',
    forKind: 'reel',
    label: 'Momentum Gearbox',
    shortLabel: '5× Streak',
    desc: 'Consecutive catches build up to 5 stacks: +40% size, +60% bite speed, +50% loot drops & +75% FC. Resets on loss/snag.',
  },
  {
    id: 'mythic_reel_chrono_winch',
    forKind: 'reel',
    label: 'Chrono-Winch',
    shortLabel: '2× Tempo',
    desc: 'Cuts fight duration in half, doubles retrieve/winch speed & eliminates slack-line fish losses.',
  },
  {
    id: 'mythic_reel_sovereign_amp',
    forKind: 'reel',
    label: 'Sovereign Amplifier',
    shortLabel: '+50% Sets · ★5',
    desc: 'Boosts all numeric 2pc/3pc/4pc Gear Set bonuses by +50% and unlocks ★5 Temper cap in the Workshop.',
  },
  {
    id: 'mythic_reel_vault_forger',
    forKind: 'reel',
    label: 'Vault Forger',
    shortLabel: 'Crate & Token',
    desc: 'Every Trophy has 15% chance to drop a free 5-key Playstyle Crate (else +1 Set Pity), plus +1 Free Reroll Token per 10 Trophies.',
  },
  // Mythic Braids (built-in Unbreakable + Infinite Spool + Zero Spook chassis)
  {
    id: 'mythic_braid_overcap',
    forKind: 'braid',
    label: 'Over-Cap Filament',
    shortLabel: '+15% Max Cap',
    desc: 'Unbreakable + Infinite Spool + Stealth chassis, plus breaks every species’ max length cap by +15%!',
  },
  {
    id: 'mythic_braid_tandem',
    forKind: 'braid',
    label: 'Tandem Weave',
    shortLabel: '35% 2× Hook',
    desc: 'Unbreakable + Infinite Spool + Stealth chassis, plus 35% chance on any catch to hook a second fish simultaneously.',
  },
  {
    id: 'mythic_braid_pheromone',
    forKind: 'braid',
    label: 'Pheromone Silk',
    shortLabel: 'Species Lock',
    desc: 'Unbreakable + Infinite Spool + Stealth chassis, plus a HUD lock shifting ~65% of bites to your chosen lake species.',
  },
  {
    id: 'mythic_braid_prismatic',
    forKind: 'braid',
    label: 'Prismatic Thread',
    shortLabel: '+1 All Sets',
    desc: 'Unbreakable + Infinite Spool + Stealth chassis, plus counts as +1 matching piece for EVERY equipped Gear Set.',
  },
  {
    id: 'mythic_braid_depth_lock',
    forKind: 'braid',
    label: 'Depth-Lock Singularity',
    shortLabel: 'Depth Lock',
    desc: 'Unbreakable + Infinite Spool + Stealth chassis, plus a HUD lock holding your lure at any exact depth.',
  },
];

export const MYTHIC_GEAR_PERK_MAP = new Map<string, MythicGearPerkDef>(
  MYTHIC_GEAR_PERK_DEFS.map((d) => [d.id, d])
);

export function getMythicGearPerkDef(id?: string | null): MythicGearPerkDef | undefined {
  return id ? MYTHIC_GEAR_PERK_MAP.get(id) : undefined;
}

export function isMythicGearInstance(inst?: OwnedGearInstance | null): boolean {
  return Boolean(inst && (inst.rarity === 'mythic' || Boolean(inst.mythicPerkId)));
}

export function isMythicBraidInstance(inst?: OwnedBraidInstance | null): boolean {
  return Boolean(inst && (inst.rarity === 'mythic' || Boolean(inst.mythicPerkId)));
}

export function getAnyMythicPerkId(
  item?: { rarity?: ItemRarity; mythicPerkId?: string; stats?: ReadonlyArray<{ id: string }> | null } | null
): AnyMythicPerkId | null {
  if (!item) return null;
  if (item.mythicPerkId && MYTHIC_GEAR_PERK_MAP.has(item.mythicPerkId)) {
    return item.mythicPerkId as AnyMythicPerkId;
  }
  return getMythicStatId(item.stats);
}

export function isMythicRigInstance(inst?: OwnedTerminalInstance | null): boolean {
  return Boolean(inst && inst.kind === 'rig' && inst.rarity === 'mythic');
}

export function isMythicTerminalInstance(inst?: OwnedTerminalInstance | null): boolean {
  return Boolean(
    inst && (inst.kind === 'rig' || inst.kind === 'leader') && inst.rarity === 'mythic'
  );
}

export function getMythicStatId(
  stats?: ReadonlyArray<{ id: string }> | null
): TerminalStatId | null {
  if (!stats || stats.length === 0) return null;
  for (const st of stats) {
    if ((ALL_MYTHIC_STAT_IDS as readonly string[]).includes(st.id)) {
      return st.id as TerminalStatId;
    }
  }
  return null;
}

export interface TerminalStatDef {
  id: TerminalStatId;
  label: string;
  forKind: 'leader' | 'rig' | 'both';
  tier: 'standard' | 'rare' | 'chase' | 'mythic';
  minVal: number;
  maxVal: number;
  isBoolean?: boolean;
}

export interface RolledTerminalStat {
  id: TerminalStatId;
  value: number;
}

export interface OwnedTerminalInstance {
  instanceId: string;
  baseId: string;
  kind: 'leader' | 'rig';
  rarity: ItemRarity;
  stats: RolledTerminalStat[];
  qty: number;
  durability: number;
  weightId?: string;
  weightG?: number;
  obtainedAt: number;
  source: 'shop' | 'lootbox' | 'migrated' | 'marketplace' | 'black_market';
}

export const TERMINAL_STAT_DEFS: TerminalStatDef[] = [
  // Standard pool
  { id: 'term_razor_guard', label: 'Razor Guard', forKind: 'leader', tier: 'standard', minVal: 10, maxVal: 35 },
  { id: 'term_stealth_rig', label: 'Ghost Stealth', forKind: 'leader', tier: 'standard', minVal: 12, maxVal: 34 },
  { id: 'term_shock_abs', label: 'Shock Cushion', forKind: 'leader', tier: 'standard', minVal: 8, maxVal: 24 },
  { id: 'term_snag_resist', label: 'Snag Shield', forKind: 'both', tier: 'standard', minVal: 10, maxVal: 32 },
  { id: 'term_hookset', label: 'Hookset Crisp', forKind: 'both', tier: 'standard', minVal: 6, maxVal: 20 },
  { id: 'term_hook_hold', label: 'Hook Hold', forKind: 'rig', tier: 'standard', minVal: 10, maxVal: 26 },
  { id: 'term_bite_sens', label: 'Bite Feel', forKind: 'both', tier: 'standard', minVal: 6, maxVal: 20 },
  { id: 'term_cast_dist', label: 'Cast Distance', forKind: 'both', tier: 'standard', minVal: 5, maxVal: 16 },
  { id: 'term_durability', label: 'Wear Resist', forKind: 'both', tier: 'standard', minVal: 12, maxVal: 35 },
  { id: 'term_finesse', label: 'Finesse Glide', forKind: 'rig', tier: 'standard', minVal: 8, maxVal: 22 },
  { id: 'term_jig_crisp', label: 'Jig Crispness', forKind: 'rig', tier: 'standard', minVal: 8, maxVal: 24 },
  { id: 'term_softbait_save', label: 'Softbait Save', forKind: 'rig', tier: 'standard', minVal: 15, maxVal: 40 },
  { id: 'term_attract', label: 'Fish Attract', forKind: 'rig', tier: 'standard', minVal: 8, maxVal: 22 },
  // Extra-rare pool
  { id: 'term_lucky_salvage', label: 'Lucky Salvage', forKind: 'both', tier: 'rare', minVal: 12, maxVal: 30 },
  { id: 'term_bigger_fish', label: 'Bigger Fish', forKind: 'both', tier: 'rare', minVal: 8, maxVal: 20 },
  { id: 'term_pike_hunter', label: 'Pike Hunter', forKind: 'leader', tier: 'rare', minVal: 12, maxVal: 28 },
  { id: 'term_big_perch', label: 'Big Perch', forKind: 'leader', tier: 'rare', minVal: 12, maxVal: 28 },
  { id: 'term_trophy_payout', label: 'Trophy Payout', forKind: 'leader', tier: 'rare', minVal: 10, maxVal: 26 },
  { id: 'term_second_chance', label: '2nd Strike', forKind: 'rig', tier: 'rare', minVal: 10, maxVal: 24 },
  { id: 'term_double_price', label: '2× Payout', forKind: 'rig', tier: 'rare', minVal: 8, maxVal: 20 },
  { id: 'term_key_finder', label: 'Key Finder', forKind: 'rig', tier: 'rare', minVal: 10, maxVal: 25 },
  // Chase (Unique-only)
  { id: 'term_indestructible', label: 'Indestructible', forKind: 'both', tier: 'chase', minVal: 1, maxVal: 1, isBoolean: true },
  // Mythic independent perks (1 per Mythic rig or leader, always indestructible)
  { id: 'mythic_double_gear_stats', label: 'Twin Echo', forKind: 'both', tier: 'mythic', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'mythic_drag_50kg', label: '50kg Drag', forKind: 'both', tier: 'mythic', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'mythic_omni_test', label: '0.1–100g Test', forKind: 'both', tier: 'mythic', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'mythic_double_rewards', label: '2× Spoils', forKind: 'both', tier: 'mythic', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'mythic_cast_200m', label: '200m Cast', forKind: 'both', tier: 'mythic', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'mythic_golden_ring', label: 'Golden Ring', forKind: 'both', tier: 'mythic', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'mythic_rarity_ascend', label: 'Ascended Drops', forKind: 'both', tier: 'mythic', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'mythic_key_surge', label: 'Key Surge', forKind: 'both', tier: 'mythic', minVal: 1, maxVal: 1, isBoolean: true },
  // Mythic Leader-exclusive perks
  { id: 'mythic_phantom_wire', label: 'Phantom Wire', forKind: 'leader', tier: 'mythic', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'mythic_titan_shock', label: 'Apex Knot', forKind: 'leader', tier: 'mythic', minVal: 1, maxVal: 1, isBoolean: true },
  { id: 'mythic_snag_ghost', label: 'Phase Leader', forKind: 'leader', tier: 'mythic', minVal: 1, maxVal: 1, isBoolean: true },
];

export const TERMINAL_STAT_MAP = new Map<TerminalStatId, TerminalStatDef>(
  TERMINAL_STAT_DEFS.map((d) => [d.id, d])
);

export function getTerminalStatDef(id: TerminalStatId): TerminalStatDef | undefined {
  return TERMINAL_STAT_MAP.get(id);
}

export type BonusHighlightTier = 'mythic' | 'extra_rare' | null;

export function getBonusHighlightTier(
  kind: 'rod' | 'reel' | 'braid' | 'lure' | 'leader' | 'rig',
  statId: string
): BonusHighlightTier {
  if (kind === 'rod' || kind === 'reel') {
    return getGearStatDef(statId as GearStatId)?.tier === 'extra_rare' ? 'extra_rare' : null;
  }
  if (kind === 'braid') {
    const t = getBraidStatDef(statId as BraidStatId)?.tier;
    return t === 'chase' || t === 'rare' ? 'extra_rare' : null;
  }
  if (kind === 'lure') {
    return getLureStatDef(statId as LureStatId)?.isChase ? 'extra_rare' : null;
  }
  const t = getTerminalStatDef(statId as TerminalStatId)?.tier;
  if (t === 'mythic') return 'mythic';
  if (t === 'chase' || t === 'rare') return 'extra_rare';
  return null;
}

export function hasTerminalStat(
  stats: RolledTerminalStat[] | undefined,
  id: TerminalStatId
): boolean {
  return Boolean(stats?.some((s) => s.id === id));
}

export function getTerminalStatValue(
  stats: RolledTerminalStat[] | undefined,
  id: TerminalStatId
): number {
  return (stats ?? []).reduce((sum, s) => (s.id === id ? sum + s.value : sum), 0);
}

export function rollTerminalStatsForRarity(
  kind: 'leader' | 'rig',
  rarity: ItemRarity,
  opts?: { isWireLeader?: boolean }
): RolledTerminalStat[] {
  const target = RARITY_META[rarity].targetStats;
  if (target <= 0) return [];

  const result: RolledTerminalStat[] = [];
  const used = new Set<TerminalStatId>();

  const matchesKind = (d: TerminalStatDef) =>
    (d.forKind === 'both' || d.forKind === kind) &&
    !(opts?.isWireLeader && d.id === 'term_razor_guard');

  const rollVal = (def: TerminalStatDef, rar: ItemRarity): number => {
    if (def.isBoolean) return 1;
    const loFrac = rar === 'unique' ? 0.55 : rar === 'rare' ? 0.3 : 0.0;
    const lo = Math.round(def.minVal + (def.maxVal - def.minVal) * loFrac);
    return rollInt(Math.min(lo, def.maxVal), def.maxVal);
  };

  if (rarity === 'unique' && Math.random() < 0.28) {
    result.push({ id: 'term_indestructible', value: 1 });
    used.add('term_indestructible');
  }

  const rarePool = TERMINAL_STAT_DEFS.filter((d) => d.tier === 'rare' && matchesKind(d));
  const shouldIncludeRare =
    (rarity === 'unique' && result.length < target) ||
    (rarity === 'rare' && Math.random() < 0.4);
  if (shouldIncludeRare && rarePool.length > 0 && result.length < target) {
    const availRare = rarePool.filter((d) => !used.has(d.id));
    if (availRare.length > 0) {
      const pick = availRare[Math.floor(Math.random() * availRare.length)];
      used.add(pick.id);
      result.push({ id: pick.id, value: rollVal(pick, rarity) });
    }
  }

  const stdPool = TERMINAL_STAT_DEFS.filter((d) => d.tier === 'standard' && matchesKind(d));
  while (result.length < target) {
    const avail = stdPool.filter((d) => !used.has(d.id));
    if (avail.length === 0) break;
    const pick = avail[Math.floor(Math.random() * avail.length)];
    used.add(pick.id);
    result.push({ id: pick.id, value: rollVal(pick, rarity) });
  }

  return result;
}

export function formatTerminalStatLabel(
  stat: RolledTerminalStat,
  lang: AppLang = getCurrentLang()
): string {
  const def = TERMINAL_STAT_MAP.get(stat.id);
  const loc = getLocalizedTerminalStat(stat.id, lang);
  if (!def) return stat.id;
  if (def.isBoolean) return loc.short;
  return `+${stat.value}% ${loc.short}`;
}

export function getTerminalInstanceSellRefundFc(
  inst: OwnedTerminalInstance,
  basePackPriceFc: number,
  packSize: number
): number {
  if (basePackPriceFc <= 0) return 0;
  const perUnit = Math.max(1, Math.floor((basePackPriceFc * 0.2) / Math.max(1, packSize)));
  const mult = RARITY_META[inst.rarity]?.sellMult ?? 1;
  const raw = Math.max(1, Math.round(perUnit * mult));
  return inst.rarity === 'mythic' ? Math.max(120, raw) : raw;
}

export function getBraidStatDef(id: BraidStatId): BraidStatDef | undefined {
  return BRAID_STAT_MAP.get(id);
}

export function formatBraidStatLabel(stat: RolledBraidStat, lang: AppLang = getCurrentLang()): string {
  const def = BRAID_STAT_MAP.get(stat.id);
  if (!def) return `+${stat.value}%`;
  const loc = getLocalizedBraidStat(stat.id, lang);
  if (def.isBoolean) return loc.label;
  if (def.isMultiplier) {
    const mult = (1 + stat.value / 100).toFixed(2).replace(/0$/, '');
    return `${mult}× ${loc.label}`;
  }
  return `+${stat.value}% ${loc.label}`;
}

export function getBraidEffectiveMaxLengthM(
  baseSpoolLengthM: number,
  stats?: RolledBraidStat[] | null
): number {
  let capPct = 0;
  for (const s of stats ?? []) {
    if (s.id === 'braid_spool_capacity') capPct += s.value;
  }
  return Math.round(baseSpoolLengthM * (1 + capPct / 100));
}

export function rollBraidStatsForRarity(rarity: ItemRarity): RolledBraidStat[] {
  const target = RARITY_META[rarity].targetStats;
  if (target <= 0) return [];

  const result: RolledBraidStat[] = [];
  const used = new Set<BraidStatId>();

  const rollVal = (def: BraidStatDef, rar: ItemRarity): number => {
    if (def.isBoolean) return 1;
    // Scale roll range gently with rarity so Unique rolls higher within min..max (e.g. 1.30x-1.50x distance!)
    const loFrac = rar === 'unique' ? 0.55 : rar === 'rare' ? 0.30 : 0.0;
    const hiFrac = rar === 'unique' ? 1.0 : rar === 'rare' ? 0.78 : 0.52;
    const lo = def.minVal + (def.maxVal - def.minVal) * loFrac;
    const hi = def.minVal + (def.maxVal - def.minVal) * hiFrac;
    return Math.round(lo + Math.random() * (hi - lo));
  };

  // Unique: guaranteed 1 Unique chase perk (Unbreakable, Hydro-Glide, Trophy Resonance, or Drag Overdrive),
  // plus a 35% chance for Ignores Rod Limit as a second rare perk!
  if (rarity === 'unique') {
    const chasePool = BRAID_STAT_DEFS.filter((d) => d.tier === 'chase');
    const chasePick = chasePool[Math.floor(Math.random() * chasePool.length)];
    if (chasePick) {
      result.push({ id: chasePick.id, value: chasePick.minVal });
      used.add(chasePick.id);
    }
    if (Math.random() < 0.35) {
      const def = BRAID_STAT_MAP.get('braid_ignore_rod_limit')!;
      result.push({ id: def.id, value: 1 });
      used.add(def.id);
    }
  } else if (rarity === 'rare' && Math.random() < 0.30) {
    const def = BRAID_STAT_MAP.get('braid_ignore_rod_limit')!;
    result.push({ id: def.id, value: 1 });
    used.add(def.id);
  }

  const stdPool = BRAID_STAT_DEFS.filter(
    (d) =>
      d.tier === 'standard' &&
      !(used.has('braid_infinite_spool') && d.id === 'braid_spool_capacity')
  );
  while (result.length < target) {
    const avail = stdPool.filter((d) => !used.has(d.id));
    if (avail.length === 0) break;
    const pick = avail[Math.floor(Math.random() * avail.length)];
    used.add(pick.id);
    result.push({ id: pick.id, value: rollVal(pick, rarity) });
  }

  return result;
}

export type LootboxTierId = 'basic' | 'uncommon' | 'rare' | 'unique' | 'mythic';

export interface LootboxTierSpec {
  id: LootboxTierId;
  name: string;
  keyCost: number;
  subtitle: string;
  accent: string;
  /** Exact probabilities summing to 1.0 */
  rates: Record<ItemRarity, number>;
}

/**
 * Escalating key-only lootbox tiers (balanced from user request).
 * - basic (1 key): 100% Basic (all categories: cheap, mid, expensive, 0 stats)
 * - uncommon (2 keys): 14.9% Basic, 75% Uncommon, 10% Rare, 0.1% Unique
 * - rare (4 keys): 38% Uncommon, 60% Rare, 2% Unique (0% Basic)
 * - unique (8 keys): 85% Rare, 15% Unique (0% Basic, 0% Uncommon)
 */
export const LOOTBOX_TIERS: LootboxTierSpec[] = [
  {
    id: 'basic',
    name: 'Basic Crate',
    keyCost: 1,
    subtitle: 'All tiers (cheap, mid & flagship) · Basic stats only',
    accent: '#94a3b8',
    rates: { basic: 1.0, uncommon: 0, rare: 0, unique: 0, set: 0, mythic: 0 },
  },
  {
    id: 'uncommon',
    name: 'Uncommon Case',
    keyCost: 2,
    subtitle: '1-stat Uncommon gear with a chance at Rare or Unique',
    accent: '#4ade80',
    rates: { basic: 0.149, uncommon: 0.75, rare: 0.10, unique: 0.001, set: 0, mythic: 0 },
  },
  {
    id: 'rare',
    name: 'Rare Tackle Box',
    keyCost: 4,
    subtitle: 'Guaranteed Uncommon+ · 60% Rare & 2% Unique',
    accent: '#38bdf8',
    rates: { basic: 0, uncommon: 0.38, rare: 0.60, unique: 0.02, set: 0, mythic: 0 },
  },
  {
    id: 'unique',
    name: 'Unique Vault',
    keyCost: 8,
    subtitle: 'Mid & Flagship gear only · 9 Flagship Sets · 15% Unique with Extra-Rare & Chase stats!',
    accent: '#f59e0b',
    rates: { basic: 0, uncommon: 0, rare: 0.85, unique: 0.15, set: 0, mythic: 0 },
  },
];

export function makeInstanceId(prefix = 'g'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function getUpgradeCount(instance?: OwnedGearInstance | null): number {
  if (!instance?.upgrades) return 0;
  return Object.keys(instance.upgrades).length;
}

export function getEffectiveGearRarity(
  inst: Pick<OwnedGearInstance, 'rarity' | 'setId'>
): ItemRarity {
  return inst.setId ? 'set' : inst.rarity ?? 'basic';
}

/**
 * Escalating upgrade FC cost based on item base price and current upgrade count (0..4).
 */
export function getUpgradeCostFc(basePriceFc: number, currentUpgradeCount: number): number {
  const clampedCount = Math.max(0, Math.min(MAX_ITEM_UPGRADES - 1, currentUpgradeCount));
  const floorBase = Math.max(85, Math.min(480, Math.round(basePriceFc * 0.12)));
  const mults = [0.6, 0.85, 1.15, 1.5, 1.9];
  return Math.max(60, Math.round(floorBase * (mults[clampedCount] ?? 1)));
}

export function getStatRerollCostFc(rarity: ItemRarity): number {
  if (rarity === 'uncommon') return 210;
  if (rarity === 'rare') return 330;
  if (rarity === 'unique' || rarity === 'set') return 480;
  if (rarity === 'mythic') return 600;
  return 270;
}

export function getDuplicateFuseCostFc(
  rarity: ItemRarity,
  currentTemperLevel: number
): number {
  const idx = Math.max(0, Math.min(MAX_TEMPER_LEVEL_SOVEREIGN - 1, currentTemperLevel));
  if (rarity === 'uncommon') return [180, 330, 525, 780, 1100][idx];
  if (rarity === 'rare') return [300, 540, 825, 1200, 1650][idx];
  if (rarity === 'unique' || rarity === 'set') return [450, 750, 1125, 1600, 2200][idx];
  if (rarity === 'mythic') return [600, 950, 1400, 1950, 2600][idx];
  return [225, 390, 600, 900, 1250][idx];
}

export function getTemperStatStep(
  statId: GearStatId,
  currentValue: number
): { nextValue: number; gain: number; maxCap: number } {
  const def = getGearStatDef(statId);
  const maxCap = Math.round((def?.maxPct ?? 25) * 1.75);
  const avg = def ? (def.minPct + def.maxPct) * 0.5 : currentValue;
  const rawGain = Math.max(2, Math.round(avg * 0.22));
  const nextValue = Math.min(maxCap, currentValue + rawGain);
  return { nextValue, gain: Math.max(0, nextValue - currentValue), maxCap };
}

export function getUpgradeSlotsForKind(kind: 'rod' | 'reel'): UpgradeSlotDef[] {
  return kind === 'rod' ? ROD_UPGRADE_SLOTS : REEL_UPGRADE_SLOTS;
}

export function findUpgradeOption(
  kind: 'rod' | 'reel',
  slotId: string,
  optionId: string
): UpgradePartOption | undefined {
  const slot = getUpgradeSlotsForKind(kind).find((s) => s.id === slotId);
  return slot?.options.find((o) => o.id === optionId);
}

function rollInt(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min + 1));
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Rolls non-duplicate stats for a rod or reel matching its rarity:
 * - basic: 0 stats
 * - uncommon: 1 standard stat
 * - rare: 2 standard stats
 * - unique: 3 stats (GUARANTEED 1 extra-rare stat + 2nd slot 55% extra-rare / 45% standard + 3rd standard!)
 * Strictly enforces: extra-rare stats ONLY roll on `unique` items!
 */
export function rollGearStatsForRarity(rarity: ItemRarity): RolledStat[] {
  const count = RARITY_META[rarity].targetStats;
  if (count <= 0) return [];
  const used = new Set<GearStatId>();
  const out: RolledStat[] = [];

  const rollFromPool = (pool: GearStatDef[]): RolledStat | null => {
    const avail = pool.filter((s) => !used.has(s.id));
    if (avail.length === 0) return null;
    const def = pickRandom(avail);
    used.add(def.id);
    return { id: def.id, value: rollInt(def.minPct, def.maxPct) };
  };

  if (rarity === 'unique') {
    const r1 = rollFromPool(EXTRA_RARE_GEAR_STATS);
    if (r1) out.push(r1);
    const r2 = rollFromPool(Math.random() < 0.55 ? EXTRA_RARE_GEAR_STATS : STANDARD_GEAR_STATS);
    if (r2) out.push(r2);
    const r3 = rollFromPool(STANDARD_GEAR_STATS);
    if (r3) out.push(r3);
    return out;
  }

  // Uncommon & Rare strictly use STANDARD stats only
  for (let i = 0; i < count; i++) {
    const r = rollFromPool(STANDARD_GEAR_STATS);
    if (r) out.push(r);
  }
  return out;
}

/**
 * Rolls one additional non-duplicate STANDARD stat (used when upgrading promotes basic->uncommon->rare).
 */
export function rollAdditionalStandardStat(existingStats: RolledStat[]): RolledStat | null {
  const used = new Set<GearStatId>(existingStats.map((s) => s.id));
  const avail = STANDARD_GEAR_STATS.filter((s) => !used.has(s.id));
  if (avail.length === 0) return null;
  const def = pickRandom(avail);
  return { id: def.id, value: rollInt(def.minPct, def.maxPct) };
}

/**
 * Rolls non-duplicate special lure stats based on rarity:
 * - basic: 0 stats
 * - uncommon: 1 regular lure stat
 * - rare: 2 regular lure stats (12% chance one upgrades to Chameleon or Cannot Lose)
 * - unique: 3 stats (GUARANTEED 1 chase stat: Chameleon or Cannot Lose + 2 regular, small chance for both!)
 */
export function rollLureStatsForRarity(
  rarity: ItemRarity,
  lure?: { category: 'softbait' | 'hardbait' | 'spoon'; lengthMm: number; weightG: number }
): RolledLureStat[] {
  const target = RARITY_META[rarity].targetStats;
  if (target <= 0) return [];
  const regular = LURE_SPECIAL_STATS.filter((s) => !s.isChase);
  const generalChase = LURE_SPECIAL_STATS.filter((s) => s.isChase && !s.uniqueOnly);
  const isLight = lure
    ? lure.category === 'softbait'
      ? lure.lengthMm <= 76
      : lure.weightG <= 15
    : false;
  const isHeavy = lure
    ? lure.category === 'softbait'
      ? lure.lengthMm >= 76
      : lure.weightG >= 15
    : false;
  const speciesChasePool = LURE_SPECIAL_STATS.filter(
    (s) => s.uniqueOnly && ((s.lurePool === 'light' && isLight) || (s.lurePool === 'heavy' && isHeavy))
  );
  const used = new Set<LureStatId>();
  const out: RolledLureStat[] = [];

  const rollFrom = (pool: LureStatDef[]): RolledLureStat | null => {
    const avail = pool.filter((s) => !used.has(s.id));
    if (avail.length === 0) return null;
    const def = pickRandom(avail);
    used.add(def.id);
    return {
      id: def.id,
      value: def.isBoolean ? 1 : rollInt(def.minPct, def.maxPct),
    };
  };

  if (rarity === 'unique') {
    const pickSpeciesFirst = speciesChasePool.length > 0 && Math.random() < 0.55;
    const c1 = rollFrom(pickSpeciesFirst ? speciesChasePool : generalChase);
    if (c1) out.push(c1);
    const secondChase = Math.random() < 0.28;
    const secondChasePool = pickSpeciesFirst
      ? generalChase
      : [...generalChase, ...speciesChasePool];
    const r2 = rollFrom(secondChase ? secondChasePool : regular);
    if (r2) out.push(r2);
    const r3 = rollFrom(regular);
    if (r3) out.push(r3);
    return out;
  }

  if (rarity === 'rare') {
    // Small 14% chance a Rare lure rolls one general chase stat (Chameleon or Cannot Lose) — NEVER uniqueOnly species 2x perks
    if (Math.random() < 0.14) {
      const c = rollFrom(generalChase);
      if (c) out.push(c);
    }
    while (out.length < target) {
      const r = rollFrom(regular);
      if (!r) break;
      out.push(r);
    }
    return out;
  }

  // Uncommon: strictly regular lure stats
  const r = rollFrom(regular);
  if (r) out.push(r);
  return out;
}

export function getGearStatDef(id: GearStatId): GearStatDef | undefined {
  return GEAR_STAT_MAP.get(id);
}

export function getLureStatDef(id: LureStatId): LureStatDef | undefined {
  return LURE_STAT_MAP.get(id);
}

export function formatStatLabel(stat: RolledStat, lang: AppLang = getCurrentLang()): string {
  const def = GEAR_STAT_MAP.get(stat.id);
  if (!def) return `+${stat.value}%`;
  return `+${stat.value}% ${getLocalizedGearStat(stat.id, lang).short}`;
}

export function formatLureStatLabel(stat: RolledLureStat, lang: AppLang = getCurrentLang()): string {
  const def = LURE_STAT_MAP.get(stat.id);
  if (!def) return '';
  const lbl = getLocalizedLureStat(stat.id, lang).short;
  if (def.isBoolean) return lbl;
  return `+${stat.value}% ${lbl}`;
}

export function hasLureStat(stats: RolledLureStat[] | undefined, statId: LureStatId): boolean {
  if (!stats || stats.length === 0) return false;
  return stats.some((s) => s.id === statId);
}

function applyGearStatToBonuses(target: AggregatedRpgBonuses, stat: RolledStat): void {
  switch (stat.id) {
    case 'cast_distance': target.castDistPct += stat.value; break;
    case 'durability': target.durabilityPct += stat.value; break;
    case 'light_lure_cast': target.lightCastPct += stat.value; break;
    case 'heavy_lure_tolerance': target.heavyTolPct += stat.value; break;
    case 'snag_resist': target.snagResistPct += stat.value; break;
    case 'bite_sensitivity': target.biteSensPct += stat.value; break;
    case 'hookset_reliability': target.hooksetPct += stat.value; break;
    case 'hook_hold': target.hookHoldPct += stat.value; break;
    case 'shock_absorption': target.shockAbsPct += stat.value; break;
    case 'fish_fatigue': target.fatiguePct += stat.value; break;
    case 'retrieve_finesse': target.finessePct += stat.value; break;
    case 'snag_free_power': target.snagFreePct += stat.value; break;
    case 'drag_smoothness': target.dragSmoothPct += stat.value; break;
    case 'softbait_preservation': target.softbaitSavePct += stat.value; break;
    case 'jig_crispness': target.jigCrispPct += stat.value; break;
    case 'double_fish_price': target.doubleFishPricePct += stat.value; break;
    case 'bigger_fish': target.biggerFishPct += stat.value; break;
    case 'fish_activity': target.fishActivityPct += stat.value; break;
    case 'key_finder': target.keyFinderPct += stat.value; break;
    case 'treasure_magnet': target.treasureMagnetPct += stat.value; break;
    case 'pike_hunter': target.pikeHunterPct += stat.value; break;
    case 'big_perch_specialist': target.bigPerchPct += stat.value; break;
    case 'stealth_rig': target.stealthRigPct += stat.value; break;
    case 'razor_guard': target.razorGuardPct += stat.value; break;
    case 'lucky_salvage': target.luckySalvagePct += stat.value; break;
    case 'all_weather_edge': target.allWeatherEdgePct += stat.value; break;
    case 'trophy_payout': target.trophyPayoutPct += stat.value; break;
    case 'second_chance_strike': target.secondChanceStrikePct += stat.value; break;
    case 'goldfish_sense': target.goldfishEncounterPct += stat.value; break;
  }
}

export function rollSetItemStatsForGear(): RolledStat[] {
  const pool = [...STANDARD_GEAR_STATS];
  const out: RolledStat[] = [];
  while (out.length < 2 && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    const def = pool.splice(idx, 1)[0];
    out.push({ id: def.id, value: rollInt(def.minPct, def.maxPct) });
  }
  return out;
}

export function rollSetItemStatsForBraid(): RolledBraidStat[] {
  const pool = BRAID_STAT_DEFS.filter((d) => d.tier === 'standard');
  const out: RolledBraidStat[] = [];
  while (out.length < 2 && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    const def = pool.splice(idx, 1)[0];
    out.push({ id: def.id, value: def.isBoolean ? 1 : rollInt(def.minVal, def.maxVal) });
  }
  return out;
}

export function rollSetItemStatsForLure(): RolledLureStat[] {
  const pool = LURE_SPECIAL_STATS.filter((s) => !s.isChase);
  const out: RolledLureStat[] = [];
  while (out.length < 2 && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    const def = pool.splice(idx, 1)[0];
    out.push({ id: def.id, value: def.isBoolean ? 1 : rollInt(def.minPct, def.maxPct) });
  }
  return out;
}

/**
 * Sovereign 50-Key Mythic Vault stat rollers:
 * - Rare items roll 4-5 bonuses (55% chance for an extra-rare bonus)
 * - Set items roll 4-5 bonuses (guaranteed 2+ extra-rare/chase, up to 4!)
 * - Unique items roll 4-5 bonuses (guaranteed 3+ extra-rare/chase, up to 5!)
 */
export function rollMythicVaultGearStats(rarity: ItemRarity): RolledStat[] {
  const used = new Set<GearStatId>();
  const out: RolledStat[] = [];
  const rollFrom = (pool: GearStatDef[]): RolledStat | null => {
    const avail = pool.filter((s) => !used.has(s.id));
    if (avail.length === 0) return null;
    const def = pickRandom(avail);
    used.add(def.id);
    return { id: def.id, value: rollInt(def.minPct, def.maxPct) };
  };

  if (rarity === 'set') {
    const total = Math.random() < 0.42 ? 5 : 4;
    for (let i = 0; i < 2; i++) {
      const u = rollFrom(EXTRA_RARE_GEAR_STATS);
      if (u) out.push(u);
    }
    if (Math.random() < 0.65) {
      const u3 = rollFrom(EXTRA_RARE_GEAR_STATS);
      if (u3) out.push(u3);
    }
    if (Math.random() < 0.30) {
      const u4 = rollFrom(EXTRA_RARE_GEAR_STATS);
      if (u4) out.push(u4);
    }
    while (out.length < total) {
      const r = rollFrom(STANDARD_GEAR_STATS);
      if (!r) break;
      out.push(r);
    }
    return out;
  }

  if (rarity === 'unique') {
    const total = Math.random() < 0.45 ? 5 : 4;
    for (let i = 0; i < 3; i++) {
      const u = rollFrom(EXTRA_RARE_GEAR_STATS);
      if (u) out.push(u);
    }
    if (Math.random() < 0.55) {
      const u4 = rollFrom(EXTRA_RARE_GEAR_STATS);
      if (u4) out.push(u4);
    }
    if (total === 5 && out.length < total && Math.random() < 0.25) {
      const u5 = rollFrom(EXTRA_RARE_GEAR_STATS);
      if (u5) out.push(u5);
    }
    while (out.length < total) {
      const r = rollFrom(STANDARD_GEAR_STATS);
      if (!r) break;
      out.push(r);
    }
    return out;
  }

  // Rare (or fallback): guaranteed 4+ bonuses (4 or 5!) with 55% chance for an extra-rare bonus
  const total = Math.random() < 0.35 ? 5 : 4;
  if (Math.random() < 0.55) {
    const u = rollFrom(EXTRA_RARE_GEAR_STATS);
    if (u) out.push(u);
  }
  while (out.length < total) {
    const r = rollFrom(STANDARD_GEAR_STATS);
    if (!r) break;
    out.push(r);
  }
  return out;
}

export function rollMythicVaultBraidStats(rarity: ItemRarity): RolledBraidStat[] {
  const stdPool = BRAID_STAT_DEFS.filter((d) => d.tier === 'standard');
  const uniqPool = BRAID_STAT_DEFS.filter((d) => d.tier === 'chase' || d.tier === 'rare');
  const used = new Set<BraidStatId>();
  const out: RolledBraidStat[] = [];
  const pick = (pool: BraidStatDef[]): boolean => {
    const avail = pool.filter((d) => !used.has(d.id));
    if (avail.length === 0) return false;
    const def = pickRandom(avail);
    used.add(def.id);
    out.push({ id: def.id, value: def.isBoolean ? 1 : rollInt(def.minVal, def.maxVal) });
    return true;
  };
  if (rarity === 'set') {
    const total = Math.random() < 0.42 ? 5 : 4;
    pick(uniqPool);
    pick(uniqPool);
    if (Math.random() < 0.60) pick(uniqPool);
    if (Math.random() < 0.25) pick(uniqPool);
    while (out.length < total) {
      if (!pick(stdPool) && !pick(uniqPool)) break;
    }
    return out;
  }
  if (rarity === 'unique') {
    const total = Math.random() < 0.45 ? 5 : 4;
    pick(uniqPool);
    pick(uniqPool);
    pick(uniqPool);
    if (Math.random() < 0.50) pick(uniqPool);
    while (out.length < total) {
      if (!pick(stdPool) && !pick(uniqPool)) break;
    }
    return out;
  }
  // Rare: 4 or 5 bonuses with 55% chance of a rare/chase stat
  const total = Math.random() < 0.30 ? 5 : 4;
  if (Math.random() < 0.55) pick(uniqPool);
  while (out.length < total) {
    if (!pick(stdPool) && !pick(uniqPool)) break;
  }
  return out;
}

export function rollMythicVaultLureStats(
  rarity: ItemRarity,
  lure?: { category: 'softbait' | 'hardbait' | 'spoon'; lengthMm: number; weightG: number }
): RolledLureStat[] {
  const regular = LURE_SPECIAL_STATS.filter((s) => !s.isChase);
  const generalChase = LURE_SPECIAL_STATS.filter((s) => s.isChase && !s.uniqueOnly);
  const isLight = lure
    ? lure.category === 'softbait'
      ? lure.lengthMm <= 76
      : lure.weightG <= 15
    : false;
  const isHeavy = lure
    ? lure.category === 'softbait'
      ? lure.lengthMm >= 76
      : lure.weightG >= 15
    : false;
  const speciesChasePool = LURE_SPECIAL_STATS.filter(
    (s) => s.uniqueOnly && ((s.lurePool === 'light' && isLight) || (s.lurePool === 'heavy' && isHeavy))
  );
  const eligibleChase = lure ? [...generalChase, ...speciesChasePool] : generalChase;
  const used = new Set<LureStatId>();
  const out: RolledLureStat[] = [];
  const pick = (pool: typeof LURE_SPECIAL_STATS): boolean => {
    const avail = pool.filter((s) => !used.has(s.id));
    if (avail.length === 0) return false;
    const def = pickRandom(avail);
    used.add(def.id);
    out.push({ id: def.id, value: def.isBoolean ? 1 : rollInt(def.minPct, def.maxPct) });
    return true;
  };
  if (rarity === 'set') {
    const total = Math.random() < 0.42 ? 5 : 4;
    pick(eligibleChase);
    pick(eligibleChase);
    if (Math.random() < 0.60) pick(eligibleChase);
    if (Math.random() < 0.25) pick(eligibleChase);
    while (out.length < total) {
      if (!pick(regular) && !pick(eligibleChase)) break;
    }
    return out;
  }
  if (rarity === 'unique') {
    const total = Math.random() < 0.45 ? 5 : 4;
    pick(eligibleChase);
    pick(eligibleChase);
    pick(eligibleChase);
    if (Math.random() < 0.50) pick(eligibleChase);
    while (out.length < total) {
      if (!pick(regular) && !pick(eligibleChase)) break;
    }
    return out;
  }
  // Rare: 4 or 5 bonuses with 55% chance of a general chase stat
  const total = Math.random() < 0.30 ? 5 : 4;
  if (Math.random() < 0.55) pick(generalChase);
  while (out.length < total) {
    if (!pick(regular) && !pick(generalChase)) break;
  }
  return out;
}

export function rollMythicVaultTerminalStats(
  kind: 'leader' | 'rig',
  rarity: ItemRarity,
  opts?: { isWireLeader?: boolean }
): RolledTerminalStat[] {
  const result: RolledTerminalStat[] = [];
  const used = new Set<TerminalStatId>();
  const matchesKind = (d: TerminalStatDef) =>
    (d.forKind === 'both' || d.forKind === kind) &&
    !(opts?.isWireLeader && d.id === 'term_razor_guard');
  const loFrac = rarity === 'unique' ? 0.55 : 0.35;
  const rollVal = (def: TerminalStatDef): number => {
    if (def.isBoolean) return 1;
    const lo = Math.round(def.minVal + (def.maxVal - def.minVal) * loFrac);
    return rollInt(Math.min(lo, def.maxVal), def.maxVal);
  };
  const pickFrom = (pool: TerminalStatDef[]): boolean => {
    const avail = pool.filter((d) => !used.has(d.id));
    if (avail.length === 0) return false;
    const pick = avail[Math.floor(Math.random() * avail.length)];
    used.add(pick.id);
    result.push({ id: pick.id, value: rollVal(pick) });
    return true;
  };
  const rarePool = TERMINAL_STAT_DEFS.filter((d) => d.tier === 'rare' && matchesKind(d));
  const stdPool = TERMINAL_STAT_DEFS.filter((d) => d.tier === 'standard' && matchesKind(d));

  if (rarity === 'unique') {
    const total = Math.random() < 0.40 ? 5 : 4;
    if (Math.random() < 0.45) {
      result.push({ id: 'term_indestructible', value: 1 });
      used.add('term_indestructible');
    }
    pickFrom(rarePool);
    pickFrom(rarePool);
    if (Math.random() < 0.55) pickFrom(rarePool);
    while (result.length < total) {
      if (!pickFrom(stdPool) && !pickFrom(rarePool)) break;
    }
    return result;
  }

  // Rare: 4 bonuses with guaranteed 1 rare stat + 45% chance for a 2nd
  pickFrom(rarePool);
  if (Math.random() < 0.45) pickFrom(rarePool);
  while (result.length < 4) {
    if (!pickFrom(stdPool) && !pickFrom(rarePool)) break;
  }
  return result;
}

/**
 * Goldfish jackpot stat roller for rods/reels:
 * guarantees `uniqueCount` (1..4) distinct extra-rare traits + standard stats.
 */
export function rollGoldfishGearStats(uniqueCount: number, isSetItem = false): RolledStat[] {
  const targetUniques = Math.max(1, Math.min(4, Math.round(uniqueCount)));
  const used = new Set<GearStatId>();
  const out: RolledStat[] = [];
  const uniquePool = [...EXTRA_RARE_GEAR_STATS];
  while (out.length < targetUniques && uniquePool.length > 0) {
    const idx = Math.floor(Math.random() * uniquePool.length);
    const def = uniquePool.splice(idx, 1)[0];
    used.add(def.id);
    out.push({ id: def.id, value: rollInt(def.minPct, def.maxPct) });
  }
  const desiredStd = isSetItem ? 2 : Math.max(0, 3 - out.length);
  const stdPool = STANDARD_GEAR_STATS.filter((s) => !used.has(s.id));
  for (let i = 0; i < desiredStd && stdPool.length > 0; i++) {
    const idx = Math.floor(Math.random() * stdPool.length);
    const def = stdPool.splice(idx, 1)[0];
    used.add(def.id);
    out.push({ id: def.id, value: rollInt(def.minPct, def.maxPct) });
  }
  return out;
}

/**
 * Goldfish jackpot stat roller for braided lines:
 * prioritizes `tier === 'chase'` unique perks first, then `tier === 'rare'`,
 * plus standard braid stats (omitting spool capacity when Infinite Spool rolls).
 */
export function rollGoldfishBraidStats(uniqueCount: number, isSetItem = false): RolledBraidStat[] {
  const targetUniques = Math.max(1, Math.min(4, Math.round(uniqueCount)));
  const used = new Set<BraidStatId>();
  const out: RolledBraidStat[] = [];
  const chasePool = BRAID_STAT_DEFS.filter((d) => d.tier === 'chase');
  const rarePool = BRAID_STAT_DEFS.filter((d) => d.tier === 'rare');
  const orderedPools = [chasePool, rarePool];
  for (const pool of orderedPools) {
    const copy = [...pool];
    while (out.length < targetUniques && copy.length > 0) {
      const idx = Math.floor(Math.random() * copy.length);
      const def = copy.splice(idx, 1)[0];
      if (used.has(def.id)) continue;
      used.add(def.id);
      out.push({ id: def.id, value: def.isBoolean ? 1 : rollInt(def.minVal, def.maxVal) });
    }
  }
  const desiredStd = isSetItem ? 2 : Math.max(0, 3 - out.length);
  const stdPool = BRAID_STAT_DEFS.filter(
    (d) =>
      d.tier === 'standard' &&
      !used.has(d.id) &&
      !(used.has('braid_infinite_spool') && d.id === 'braid_spool_capacity')
  );
  for (let i = 0; i < desiredStd && stdPool.length > 0; i++) {
    const idx = Math.floor(Math.random() * stdPool.length);
    const def = stdPool.splice(idx, 1)[0];
    used.add(def.id);
    out.push({ id: def.id, value: def.isBoolean ? 1 : rollInt(def.minVal, def.maxVal) });
  }
  return out;
}

/**
 * Goldfish jackpot stat roller for lures:
 * guarantees >= 1 chase unique trait (Chameleon / Cannot Lose / species 2× perk),
 * scaling up to `uniqueCount` (1..4) distinct unique traits + regular bonuses.
 */
export function rollGoldfishLureStats(
  uniqueCount: number,
  lure: { category: 'softbait' | 'hardbait' | 'spoon'; lengthMm: number; weightG: number },
  isSetItem = false
): RolledLureStat[] {
  const targetUniques = Math.max(1, Math.min(4, Math.round(uniqueCount)));
  const regular = LURE_SPECIAL_STATS.filter((s) => !s.isChase);
  const generalChase = LURE_SPECIAL_STATS.filter((s) => s.isChase && !s.uniqueOnly);
  const isLight = lure.category === 'softbait' ? lure.lengthMm <= 76 : lure.weightG <= 15;
  const isHeavy = lure.category === 'softbait' ? lure.lengthMm >= 76 : lure.weightG >= 15;
  const speciesChasePool = LURE_SPECIAL_STATS.filter(
    (s) => s.uniqueOnly && ((s.lurePool === 'light' && isLight) || (s.lurePool === 'heavy' && isHeavy))
  );
  const chasePool = [...generalChase, ...speciesChasePool];
  const used = new Set<LureStatId>();
  const out: RolledLureStat[] = [];

  while (out.length < targetUniques && chasePool.length > 0) {
    const idx = Math.floor(Math.random() * chasePool.length);
    const def = chasePool.splice(idx, 1)[0];
    used.add(def.id);
    out.push({ id: def.id, value: def.isBoolean ? 1 : rollInt(def.minPct, def.maxPct) });
  }

  const desiredStd = isSetItem ? 2 : Math.max(0, 3 - out.length);
  const regPool = regular.filter((s) => !used.has(s.id));
  for (let i = 0; i < desiredStd && regPool.length > 0; i++) {
    const idx = Math.floor(Math.random() * regPool.length);
    const def = regPool.splice(idx, 1)[0];
    used.add(def.id);
    out.push({ id: def.id, value: def.isBoolean ? 1 : rollInt(def.minPct, def.maxPct) });
  }
  return out;
}

/**
 * Built-in Endgame Chassis for Mythic Rods & Reels:
 * 4 non-duplicate stats (2 Extra-Rare + 2 Standard) rolled in upper half.
 */
export function rollMythicChassisGearStats(): RolledStat[] {
  const used = new Set<GearStatId>();
  const out: RolledStat[] = [];
  const pickFrom = (pool: GearStatDef[]) => {
    const avail = pool.filter((s) => !used.has(s.id));
    if (avail.length === 0) return;
    const def = pickRandom(avail);
    used.add(def.id);
    const lo = Math.round(def.minPct + (def.maxPct - def.minPct) * 0.5);
    out.push({ id: def.id, value: rollInt(Math.min(lo, def.maxPct), def.maxPct) });
  };
  pickFrom(EXTRA_RARE_GEAR_STATS);
  pickFrom(EXTRA_RARE_GEAR_STATS);
  pickFrom(STANDARD_GEAR_STATS);
  pickFrom(STANDARD_GEAR_STATS);
  return out;
}

/**
 * Built-in Endgame Chassis for Mythic Braids:
 * Always grants Unbreakable + Infinite Spool + Zero Spook (Ghost Stealth)
 * PLUS 2 bonus non-duplicate chase/standard stats (excluding spool capacity).
 */
export function rollMythicChassisBraidStats(): RolledBraidStat[] {
  const out: RolledBraidStat[] = [
    { id: 'braid_unbreakable', value: 1 },
    { id: 'braid_infinite_spool', value: 1 },
    { id: 'braid_stealth', value: 1 },
  ];
  const used = new Set<BraidStatId>(out.map((s) => s.id));
  const extraPool = BRAID_STAT_DEFS.filter(
    (d) => d.id !== 'braid_spool_capacity' && !used.has(d.id)
  );
  const pickExtra = (pool: BraidStatDef[]) => {
    const avail = pool.filter((d) => !used.has(d.id));
    if (avail.length === 0) return;
    const def = pickRandom(avail);
    used.add(def.id);
    const lo = def.isBoolean ? 1 : Math.round(def.minVal + (def.maxVal - def.minVal) * 0.5);
    out.push({ id: def.id, value: def.isBoolean ? 1 : rollInt(Math.min(lo, def.maxVal), def.maxVal) });
  };
  const chaseExtra = extraPool.filter((d) => d.tier === 'chase' || d.tier === 'rare');
  pickExtra(chaseExtra);
  pickExtra(extraPool);
  return out;
}

export function computeLoadoutRpgBonuses(
  rodInstance?: OwnedGearInstance | null,
  reelInstance?: OwnedGearInstance | null,
  lureStats?: RolledLureStat[] | null,
  braidInstance?: OwnedBraidInstance | null,
  lureSetId?: GearSetId | null,
  leaderInstance?: OwnedTerminalInstance | null,
  rigInstance?: OwnedTerminalInstance | null
): AggregatedRpgBonuses {
  const b: AggregatedRpgBonuses = { ...ZERO_RPG_BONUSES, activeSets: [] };

  const doubleGearStats = Boolean(
    rigInstance?.stats?.some((s) => s.id === 'mythic_double_gear_stats')
  );
  const gearStatMult = doubleGearStats ? 2 : 1;

  const addInstance = (inst?: OwnedGearInstance | null) => {
    if (!inst) return;
    const isMasterwork = getUpgradeCount(inst) >= MAX_ITEM_UPGRADES;
    for (const st of inst.stats ?? []) {
      const effectiveVal = isMasterwork
        ? Math.max(st.value + 1, Math.round(st.value * (1 + MASTERWORK_STAT_BONUS_PCT / 100)))
        : st.value;
      const effectiveStat: RolledStat = { id: st.id, value: effectiveVal };
      for (let i = 0; i < gearStatMult; i++) {
        applyGearStatToBonuses(b, effectiveStat);
      }
    }
    const slots = getUpgradeSlotsForKind(inst.kind);
    for (const [slotId, optId] of Object.entries(inst.upgrades ?? {})) {
      const opt = slots.find((s) => s.id === slotId)?.options.find((o) => o.id === optId);
      if (!opt) continue;
      for (const [k, v] of Object.entries(opt.bonus)) {
        if (typeof v === 'number') {
          (b as unknown as Record<string, number>)[k] =
            ((b as unknown as Record<string, number>)[k] ?? 0) + v;
        }
      }
    }
  };

  addInstance(rodInstance);
  addInstance(reelInstance);

  for (const ls of lureStats ?? []) {
    switch (ls.id) {
      case 'lure_snag_guard': b.lureSnagGuardPct += ls.value; break;
      case 'lure_cast_distance': b.lureCastDistPct += ls.value; break;
      case 'lure_attract_more': b.lureAttractPct += ls.value; break;
      case 'lure_bigger_fish': b.lureBiggerFishPct += ls.value; break;
      case 'lure_deep_runner': b.lureDeepRunnerPct += ls.value; break;
      case 'lure_predator_strike': b.lurePredatorStrikePct += ls.value; break;
      case 'lure_chameleon': b.lureChameleon = true; break;
      case 'lure_cannot_lose': b.lureCannotLose = true; break;
      case 'lure_perch_2x': b.lurePerch2x = true; break;
      case 'lure_whitefish_2x': b.lureWhitefish2x = true; break;
      case 'lure_big_zander_2x': b.lureBigZander2x = true; break;
      case 'lure_big_pike_2x': b.lureBigPike2x = true; break;
      case 'lure_big_perch_2x': b.lureBigPerch2x = true; break;
      case 'lure_big_catfish_2x': b.lureBigCatfish2x = true; break;
      case 'lure_trout_asp_2x': b.lureTroutAsp2x = true; break;
      case 'lure_goldfish_caller': b.goldfishEncounterPct += 25; break;
    }
  }

  for (const bs of braidInstance?.stats ?? []) {
    const val = bs.value * gearStatMult;
    switch (bs.id) {
      case 'braid_unbreakable': b.braidUnbreakable = true; break;
      case 'braid_infinite_spool': b.braidInfiniteSpool = true; break;
      case 'braid_cast_distance': b.braidCastDistMult *= 1 + val / 100; break;
      case 'braid_ignore_rod_limit': b.braidIgnoreRodLimit = true; break;
      case 'braid_cast_weight': b.braidCastWeightPct += val; break;
      case 'braid_stealth': b.braidStealthFinesse = true; break;
      case 'braid_activity':
        b.braidActivityPct += val;
        b.fishActivityPct += val;
        break;
      case 'braid_knot_strength': b.braidKnotStrengthPct += val; break;
      case 'braid_abrasion_guard':
        b.braidAbrasionPct += val;
        b.snagResistPct += Math.round(val * 0.6);
        b.razorGuardPct += Math.round(val * 0.6);
        break;
      case 'braid_zero_stretch':
        b.braidHooksetPct += val;
        b.hooksetPct += val;
        b.biteSensPct += Math.round(val * 0.5);
        break;
      case 'braid_spool_capacity': b.braidSpoolCapacityPct += val; break;
      case 'braid_hydro_glide':
        b.braidHydroGlide = true;
        b.finessePct += 18;
        b.jigCrispPct += 20;
        break;
      case 'braid_trophy_magnet':
        b.braidTrophyMagnet = true;
        b.biggerFishPct += 25;
        b.trophyPayoutPct += 18;
        break;
      case 'braid_drag_overdrive':
        b.braidDragOverdrive = true;
        b.dragSmoothPct += 25;
        b.fatiguePct += 30;
        break;
    }
  }

  let mythicApplied = false;
  const applyMainMythicPerk = (
    sourceKind: 'rod' | 'reel' | 'braid',
    perkId?: string | null
  ) => {
    if (mythicApplied || !perkId) return;
    switch (perkId) {
      case 'mythic_rod_apex_filter': b.mythicRodApexFilter = true; break;
      case 'mythic_rod_sovereign_core': b.mythicRodSovereignCore = true; break;
      case 'mythic_rod_live_sonar': b.mythicRodLiveSonar = true; break;
      case 'mythic_rod_apex_activity': b.mythicRodApexActivity = true; break;
      case 'mythic_rod_predator_call': b.mythicRodPredatorCall = true; break;
      case 'mythic_reel_echo_spool': b.mythicReelEchoSpool = true; break;
      case 'mythic_reel_momentum': b.mythicReelMomentum = true; break;
      case 'mythic_reel_chrono_winch': b.mythicReelChronoWinch = true; break;
      case 'mythic_reel_sovereign_amp': b.mythicReelSovereignAmp = true; break;
      case 'mythic_reel_vault_forger': b.mythicReelVaultForger = true; break;
      case 'mythic_braid_overcap': b.mythicBraidOvercap = true; break;
      case 'mythic_braid_tandem': b.mythicBraidTandem = true; break;
      case 'mythic_braid_pheromone': b.mythicBraidPheromone = true; break;
      case 'mythic_braid_prismatic': b.mythicBraidPrismatic = true; break;
      case 'mythic_braid_depth_lock': b.mythicBraidDepthLock = true; break;
      default: return;
    }
    mythicApplied = true;
    b.mythicPerkId = perkId as AnyMythicPerkId;
    b.mythicSourceKind = sourceKind;
  };
  // Strict 1-Mythic total priority: Rod -> Reel -> Braid -> Rig -> Leader
  applyMainMythicPerk('rod', rodInstance?.mythicPerkId);
  applyMainMythicPerk('reel', reelInstance?.mythicPerkId);
  applyMainMythicPerk('braid', braidInstance?.mythicPerkId);

  const applyTerminalStats = (inst?: OwnedTerminalInstance | null) => {
    if (!inst) return;
    if (inst.kind === 'rig' && inst.rarity === 'mythic') {
      b.rigCannotLose = true;
    } else if (inst.kind === 'leader' && inst.rarity === 'mythic') {
      b.leaderCannotLose = true;
    }
    for (const ts of inst.stats ?? []) {
      switch (ts.id) {
        case 'term_razor_guard': b.razorGuardPct += ts.value; break;
        case 'term_stealth_rig': b.stealthRigPct += ts.value; break;
        case 'term_shock_abs': b.shockAbsPct += ts.value; break;
        case 'term_snag_resist': b.snagResistPct += ts.value; break;
        case 'term_hookset': b.hooksetPct += ts.value; break;
        case 'term_hook_hold': b.hookHoldPct += ts.value; break;
        case 'term_bite_sens': b.biteSensPct += ts.value; break;
        case 'term_cast_dist': b.castDistPct += ts.value; break;
        case 'term_durability': b.durabilityPct += ts.value; break;
        case 'term_finesse': b.finessePct += ts.value; break;
        case 'term_jig_crisp': b.jigCrispPct += ts.value; break;
        case 'term_softbait_save': b.softbaitSavePct += ts.value; break;
        case 'term_attract': b.lureAttractPct += ts.value; break;
        case 'term_lucky_salvage': b.luckySalvagePct += ts.value; break;
        case 'term_bigger_fish': b.biggerFishPct += ts.value; break;
        case 'term_pike_hunter': b.pikeHunterPct += ts.value; break;
        case 'term_big_perch': b.bigPerchPct += ts.value; break;
        case 'term_trophy_payout': b.trophyPayoutPct += ts.value; break;
        case 'term_second_chance': b.secondChanceStrikePct += ts.value; break;
        case 'term_double_price': b.doubleFishPricePct += ts.value; break;
        case 'term_key_finder': b.keyFinderPct += ts.value; break;
        case 'term_indestructible':
          if (inst.kind === 'leader') b.leaderCannotLose = true;
          else b.rigCannotLose = true;
          break;
        case 'mythic_double_gear_stats':
          if (mythicApplied) break;
          mythicApplied = true;
          b.mythicDoubleGearStats = true;
          b.mythicPerkId = ts.id;
          b.mythicSourceKind = inst.kind;
          break;
        case 'mythic_drag_50kg':
          if (mythicApplied) break;
          mythicApplied = true;
          b.mythicDrag50kg = true;
          b.mythicPerkId = ts.id;
          b.mythicSourceKind = inst.kind;
          break;
        case 'mythic_omni_test':
          if (mythicApplied) break;
          mythicApplied = true;
          b.mythicOmniTest = true;
          b.mythicPerkId = ts.id;
          b.mythicSourceKind = inst.kind;
          break;
        case 'mythic_double_rewards':
          if (mythicApplied) break;
          mythicApplied = true;
          b.mythicDoubleRewards = true;
          b.mythicPerkId = ts.id;
          b.mythicSourceKind = inst.kind;
          break;
        case 'mythic_cast_200m':
          if (mythicApplied) break;
          mythicApplied = true;
          b.mythicCast200m = true;
          b.mythicPerkId = ts.id;
          b.mythicSourceKind = inst.kind;
          break;
        case 'mythic_golden_ring':
          if (mythicApplied) break;
          mythicApplied = true;
          b.mythicGoldenRing = true;
          b.mythicPerkId = ts.id;
          b.mythicSourceKind = inst.kind;
          break;
        case 'mythic_rarity_ascend':
          if (mythicApplied) break;
          mythicApplied = true;
          b.mythicRarityAscend = true;
          b.mythicPerkId = ts.id;
          b.mythicSourceKind = inst.kind;
          break;
        case 'mythic_key_surge':
          if (mythicApplied) break;
          mythicApplied = true;
          b.mythicKeySurge = true;
          b.mythicPerkId = ts.id;
          b.mythicSourceKind = inst.kind;
          break;
        case 'mythic_phantom_wire':
          if (mythicApplied) break;
          mythicApplied = true;
          b.mythicPhantomWire = true;
          b.leaderCannotLose = true;
          b.mythicPerkId = ts.id;
          b.mythicSourceKind = inst.kind;
          break;
        case 'mythic_titan_shock':
          if (mythicApplied) break;
          mythicApplied = true;
          b.mythicTitanShock = true;
          b.setZeroMissStrike = true;
          b.hooksetPct += 100;
          b.shockAbsPct += 50;
          b.fatiguePct += 60;
          b.mythicPerkId = ts.id;
          b.mythicSourceKind = inst.kind;
          break;
        case 'mythic_snag_ghost':
          if (mythicApplied) break;
          mythicApplied = true;
          b.mythicSnagGhost = true;
          b.biggerFishPct += 35;
          b.snagResistPct += 100;
          b.mythicPerkId = ts.id;
          b.mythicSourceKind = inst.kind;
          break;
      }
    }
  };
  // Rig takes precedence if both slots somehow hold a Mythic item in legacy state.
  applyTerminalStats(rigInstance);
  applyTerminalStats(leaderInstance);

  // Count equipped set pieces across the 4 distinct slots (max 1 per slot; 2x2 mixed sets safe!)
  const setCounts = new Map<GearSetId, number>();
  const countSlotSet = (sid?: GearSetId | string | null) => {
    const resolved = resolveGearSetId(sid);
    if (!resolved) return;
    setCounts.set(resolved, (setCounts.get(resolved) ?? 0) + 1);
  };
  countSlotSet(rodInstance?.setId);
  countSlotSet(reelInstance?.setId);
  countSlotSet(braidInstance?.setId);
  countSlotSet(lureSetId);

  // Sovereign Core (Mythic Rod): +2 pieces to the highest-count equipped Gear Set (capped at 4)
  if (b.mythicRodSovereignCore && setCounts.size > 0) {
    let bestSetId: GearSetId | null = null;
    let bestCount = 0;
    for (const [sid, cnt] of setCounts.entries()) {
      if (cnt > bestCount) {
        bestSetId = sid;
        bestCount = cnt;
      }
    }
    if (bestSetId) {
      setCounts.set(bestSetId, Math.min(4, bestCount + 2));
    }
  }
  // Prismatic Thread (Mythic Braid): +1 piece to EVERY equipped Gear Set (capped at 4)
  if (b.mythicBraidPrismatic && setCounts.size > 0) {
    for (const [sid, cnt] of Array.from(setCounts.entries())) {
      setCounts.set(sid, Math.min(4, cnt + 1));
    }
  }

  // Snapshot numeric fields before applying Set bonuses so Sovereign Amplifier (+50%) scales every numeric Set stat cleanly
  const setNumericSnapshot: Record<string, number> = {};
  if (b.mythicReelSovereignAmp) {
    for (const [k, v] of Object.entries(b)) {
      if (typeof v === 'number') setNumericSnapshot[k] = v;
    }
  }

  for (const [setId, count] of setCounts.entries()) {
    b.activeSets.push({ setId, count });
    if (count < 2) continue;

    switch (setId) {
      case 'set_tournament_blitz':
        b.fishActivityPct += 45;
        b.hooksetPct += 35;
        if (count >= 3) {
          b.setZeroMissStrike = true;
          b.fatiguePct += 45;
        }
        if (count >= 4) {
          b.setFishCoinPct += 40;
          b.doubleFishPricePct += 30;
          b.softbaitSavePct += 35;
        }
        break;
      case 'set_storm_breaker':
        b.setStormBreaker = true;
        b.allWeatherEdgePct += 50;
        if (count >= 3) {
          b.lureChameleon = true;
          b.snagResistPct += 40;
        }
        if (count >= 4) {
          b.biteSensPct += 35;
          b.castDistPct += 30;
          b.setFishCoinPct += 35;
        }
        break;
      case 'set_marsh_tench':
        b.setMarshSpecies25x = true;
        b.lightCastPct += 30;
        if (count >= 3) {
          b.braidStealthFinesse = true;
          b.snagResistPct += 40;
        }
        if (count >= 4) {
          b.braidHydroGlide = true;
          b.finessePct += 22;
          b.jigCrispPct += 20;
          b.trophyPayoutPct += 35;
          b.goldfishEncounterPct += 25;
        }
        break;
      case 'set_carp_sovereign':
        b.setCarp25x = true;
        b.shockAbsPct += 35;
        if (count >= 3) {
          b.braidDragOverdrive = true;
          b.dragSmoothPct += 25;
          b.fatiguePct += 30;
          b.hookHoldPct += 35;
        }
        if (count >= 4) {
          b.braidUnbreakable = true;
          b.trophyPayoutPct += 40;
          b.biggerFishPct += 25;
        }
        break;
      case 'set_ambush_stalker':
        b.setAmbushMaster = true;
        b.razorGuardPct += 35;
        if (count >= 3) {
          b.setAmbushApex = true;
          b.lureChameleon = true;
        }
        if (count >= 4) {
          b.setAmbushDoublePayout = true;
          b.lureCannotLose = true;
          b.secondChanceStrikePct += 30;
        }
        break;
      case 'set_mythic_seeker':
        b.setMythicSeeker2x = true;
        b.biggerFishPct += 25;
        if (count >= 3) {
          b.setExtraSpecimenDrop = true;
          b.braidIgnoreRodLimit = true;
        }
        if (count >= 4) {
          b.braidTrophyMagnet = true;
          b.biggerFishPct += 30;
          b.trophyPayoutPct += 35;
          b.keyFinderPct += 30;
        }
        break;
      case 'set_evergreen_sovereign':
        b.lureBigPerch2x = true;
        b.lureWhitefish2x = true;
        if (count >= 3) {
          b.braidUnbreakable = true;
        }
        if (count >= 4) {
          b.braidStealthFinesse = true;
          b.braidHydroGlide = true;
          b.biggerFishPct += 30;
          b.trophyPayoutPct += 35;
        }
        break;
      case 'set_apex_leviathan':
        b.lureBigCatfish2x = true;
        if (count >= 3) {
          b.braidInfiniteSpool = true;
        }
        if (count >= 4) {
          b.braidDragOverdrive = true;
          b.fatiguePct += 35;
          b.dragSmoothPct += 30;
          b.lureCannotLose = true;
          b.trophyPayoutPct += 40;
          b.keyFinderPct += 50;
        }
        break;
      case 'set_zephyr_overlord':
        b.lureBigPike2x = true;
        b.lureBigZander2x = true;
        if (count >= 3) {
          b.lureChameleon = true;
          b.lureCannotLose = true;
        }
        if (count >= 4) {
          b.braidTrophyMagnet = true;
          b.biggerFishPct += 25;
          b.secondChanceStrikePct += 25;
          b.doubleFishPricePct += 25;
          b.castDistPct += 35;
        }
        break;
      case 'set_perch_monarch':
        b.lurePerch2x = true;
        b.biteSensPct += 20;
        if (count >= 3) {
          b.braidHydroGlide = true;
          b.finessePct += 22;
          b.jigCrispPct += 24;
        }
        if (count >= 4) {
          b.lureChameleon = true;
          b.setFishCoinPct += 45;
          b.keyFinderPct += 40;
        }
        break;
      case 'set_topwater_phantom':
        b.setTopwaterMastery = true;
        b.razorGuardPct += 55;
        if (count >= 3) {
          b.lureCannotLose = true;
          b.setAllWeatherTopwater = true;
        }
        if (count >= 4) {
          b.secondChanceStrikePct += 45;
          b.lureChameleon = true;
          b.trophyPayoutPct += 30;
        }
        break;
      case 'set_nano_grandmaster':
        b.lureWhitefish2x = true;
        b.finessePct += 25;
        if (count >= 3) {
          b.braidStealthFinesse = true;
          b.biteSensPct += 25;
        }
        if (count >= 4) {
          b.braidUnbreakable = true;
          b.fatiguePct += 45;
          b.doubleFishPricePct += 30;
        }
        break;
      case 'set_abyssal_zander':
        b.lureBigZander2x = true;
        b.biteSensPct += 20;
        if (count >= 3) {
          b.setDeepNocturnalEdge = true;
          b.lureDeepRunnerPct += 30;
          b.hookHoldPct += 25;
        }
        if (count >= 4) {
          b.lureChameleon = true;
          b.braidDragOverdrive = true;
          b.dragSmoothPct += 25;
          b.fatiguePct += 35;
          b.trophyPayoutPct += 45;
          b.biggerFishPct += 20;
        }
        break;
      case 'set_apex_surface':
        b.lureBigPike2x = true;
        b.heavyTolPct += 25;
        if (count >= 3) {
          b.lureCannotLose = true;
          b.castDistPct += 30;
        }
        if (count >= 4) {
          b.braidTrophyMagnet = true;
          b.biggerFishPct += 30;
          b.secondChanceStrikePct += 35;
          b.trophyPayoutPct += 35;
        }
        break;
      case 'set_gilded_fortune':
        b.keyFinderPct += 60;
        b.treasureMagnetPct += 45;
        if (count >= 3) {
          b.braidIgnoreRodLimit = true;
          b.goldfishEncounterPct += 20;
        }
        if (count >= 4) {
          b.doubleFishPricePct += 35;
          b.braidHydroGlide = true;
          b.fishActivityPct += 25;
        }
        break;
      case 'set_stream_trout':
        b.setBrownTrout25x = true;
        b.setCandleAnchor = true;
        if (count >= 3) {
          b.braidStealthFinesse = true;
          b.hookHoldPct += 30;
        }
        if (count >= 4) {
          b.lureChameleon = true;
          b.trophyPayoutPct += 40;
          b.goldfishEncounterPct += 20;
        }
        break;
      case 'set_silver_torpedo':
        b.setAsp25x = true;
        b.castDistPct += 30;
        if (count >= 3) {
          b.braidHydroGlide = true;
          b.finessePct += 22;
          b.jigCrispPct += 22;
          b.hookHoldPct += 25;
        }
        if (count >= 4) {
          b.setAllWeatherTopwater = true;
          b.secondChanceStrikePct += 35;
          b.goldfishEncounterPct += 25;
        }
        break;
    }
  }

  if (b.mythicReelSovereignAmp) {
    const rec = b as unknown as Record<string, unknown>;
    for (const [k, beforeVal] of Object.entries(setNumericSnapshot)) {
      const cur = rec[k];
      if (typeof cur === 'number' && cur > beforeVal) {
        rec[k] = beforeVal + Math.round((cur - beforeVal) * 1.5);
      }
    }
  }

  return b;
}

export function rollRarityFromLootbox(tierId: LootboxTierId): ItemRarity {
  const tier = LOOTBOX_TIERS.find((t) => t.id === tierId) ?? LOOTBOX_TIERS[0];
  const r = Math.random();
  let acc = 0;
  let lastNonZero: ItemRarity = 'basic';
  for (const rar of RARITY_ORDER) {
    const rate = tier.rates[rar] ?? 0;
    if (rate <= 0) continue;
    lastNonZero = rar;
    acc += rate;
    if (r < acc) return rar;
  }
  return lastNonZero;
}

export const LOOTBOX_SET_PITY_THRESHOLD = 10;

export type LootboxCrateId = 'finesse' | 'predator' | 'tackle_master' | 'wildcard' | 'mythic_vault';

export interface PlaystyleLootboxSpec {
  id: LootboxCrateId;
  visualTier: LootboxTierId;
  keyCost: number;
  accent: string;
  /** Non-set rarity roll probabilities summing to 1.0 */
  rates: Record<ItemRarity, number>;
  primarySetChance: number;
  bonusSetChance: number;
  setIds: GearSetId[];
}

export const PLAYSTYLE_LOOTBOXES: PlaystyleLootboxSpec[] = [
  {
    id: 'finesse',
    visualTier: 'rare',
    keyCost: 5,
    accent: '#2dd4bf',
    rates: { basic: 0, uncommon: 0, rare: 0.78, unique: 0.22, set: 0, mythic: 0 },
    primarySetChance: 0.24,
    bonusSetChance: 0.18,
    setIds: [
      'set_evergreen_sovereign',
      'set_perch_monarch',
      'set_nano_grandmaster',
      'set_gilded_fortune',
      'set_stream_trout',
      'set_silver_torpedo',
      'set_marsh_tench',
      'set_tournament_blitz',
      'set_storm_breaker',
      'set_mythic_seeker',
    ],
  },
  {
    id: 'predator',
    visualTier: 'unique',
    keyCost: 5,
    accent: '#f59e0b',
    rates: { basic: 0, uncommon: 0, rare: 0.78, unique: 0.22, set: 0, mythic: 0 },
    primarySetChance: 0.24,
    bonusSetChance: 0.18,
    setIds: [
      'set_apex_leviathan',
      'set_zephyr_overlord',
      'set_topwater_phantom',
      'set_abyssal_zander',
      'set_apex_surface',
      'set_carp_sovereign',
      'set_ambush_stalker',
      'set_mythic_seeker',
    ],
  },
  {
    id: 'tackle_master',
    visualTier: 'uncommon',
    keyCost: 5,
    accent: '#a78bfa',
    rates: { basic: 0, uncommon: 0, rare: 0.74, unique: 0.26, set: 0, mythic: 0 },
    primarySetChance: 0.26,
    bonusSetChance: 0.2,
    setIds: ALL_GEAR_SET_IDS,
  },
  {
    id: 'wildcard',
    visualTier: 'basic',
    keyCost: 3,
    accent: '#38bdf8',
    rates: { basic: 0, uncommon: 0.36, rare: 0.52, unique: 0.12, set: 0, mythic: 0 },
    primarySetChance: 0.16,
    bonusSetChance: 0.12,
    setIds: ALL_GEAR_SET_IDS,
  },
  {
    id: 'mythic_vault',
    visualTier: 'mythic',
    keyCost: 50,
    accent: '#fb7185',
    rates: { basic: 0, uncommon: 0, rare: 0.10, unique: 0.89, set: 0, mythic: 0.01 },
    primarySetChance: 0.60,
    bonusSetChance: 0.40,
    setIds: ALL_GEAR_SET_IDS,
  },
];

export function rollRarityForCrate(crateId: LootboxCrateId): ItemRarity {
  const crate = PLAYSTYLE_LOOTBOXES.find((c) => c.id === crateId) ?? PLAYSTYLE_LOOTBOXES[0];
  const r = Math.random();
  let acc = 0;
  let lastNonZero: ItemRarity = 'rare';
  for (const rar of RARITY_ORDER) {
    const rate = crate.rates[rar] ?? 0;
    if (rate <= 0) continue;
    lastNonZero = rar;
    acc += rate;
    if (r < acc) return rar;
  }
  return lastNonZero;
}
