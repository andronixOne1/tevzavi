import { LISI_MAX_DEPTH_M, LISI_PRESET_SPOTS, LISI_WORLD_HALF_X } from './lisiMap';
import {
  RARITY_META,
  findUpgradeOption,
  type OwnedGearInstance,
} from './rpgItems';

export type GearTier = 'budget' | 'mid' | 'flagship';
export type ShopSource = 'Digitaka' | 'Ebisu.ge' | 'Meteori.ge' | 'Pikemaster.ua';

export type RodClassId =
  | 'nano'
  | 'micro'
  | 'ultralight'
  | 'light'
  | 'medium_light'
  | 'medium'
  | 'medium_heavy'
  | 'heavy'
  | 'extra_heavy';

/** Conversion helpers: 1 GEL ≈ 55 JPY, 1 UAH ≈ 3.7 JPY, 10 JPY = 1 FishCoin (FC) */
export function jpyToFc(jpy: number): number {
  return Math.max(5, Math.round(jpy / 10));
}

export function gelToJpy(gel: number): number {
  return Math.round(gel * 55);
}

export function gelToFc(gel: number): number {
  return jpyToFc(gelToJpy(gel));
}

export function uahToJpy(uah: number): number {
  return Math.round(uah * 3.7);
}

export function uahToFc(uah: number): number {
  return jpyToFc(uahToJpy(uah));
}

export interface RodSpec {
  id: string;
  modelGroup: string;
  variantLabel: string;
  powerClass: RodClassId;
  powerLabel: string;
  brand: string;
  name: string;
  shopSource: ShopSource;
  priceJpy: number;
  priceFc: number;
  tier: GearTier;
  /** 0.22 (budget fiberglass/low-modulus) to 1.0 (JDM flagship high-modulus Torayca carbon) */
  sensitivity: number;
  /** Cheapest budget rods cannot telegraph subtle jig floor taps */
  canFeelBottomTap: boolean;
  minTestG: number;
  maxTestG: number;
  lengthM: number;
  /** 0.14 (ultra-whippy) to 0.98 (broomstick stiff) */
  stiffness: number;
  /** Higher means bend concentrates closer to tip (fast action) */
  tipAction: number;
  recommendedPE: [number, number];
  accentColor: string;
  description: string;
}

export interface ReelSpec {
  id: string;
  modelGroup: string;
  variantLabel: string;
  brand: string;
  size: number;
  name: string;
  shopSource: ShopSource;
  priceJpy: number;
  priceFc: number;
  tier: GearTier;
  /** 0.42 (budget composite) to 1.0 (Mg/Zaion flagship rotor & gearing) */
  sensitivity: number;
  optimalMaxWeightG: number;
  maxDragKg: number;
  gearRatio: number;
  /** Line retrieved per crank turn in cm */
  retrieveCmPerTurn: number;
  /** Multiplier for casting very light weights (<5g) */
  lightWeightCastFactor: number;
  /** Higher resists wear when overloaded */
  wearResistance: number;
  description: string;
}

export interface BraidSpec {
  id: string;
  brand: string;
  series: string;
  shopSource: ShopSource;
  pe: number;
  label: string;
  priceJpy: number;
  priceFc: number;
  tier: GearTier;
  /** 0.48 (budget 4-strand) to 1.0 (flagship high-density 8-strand / WX8) */
  sensitivity: number;
  diameterMm: number;
  breakKg: number;
  /** Grams per 100m of line */
  weightPer100mG: number;
  /** Aerodynamic & guide friction penalty (higher = shorter cast) */
  castDrag: number;
}

export type LeaderCategory = 'fluorocarbon' | 'string_steel' | 'none';

export interface LeaderSpec {
  id: string;
  name: string;
  shopSource: ShopSource;
  priceFc: number;
  category: LeaderCategory;
  diameterMm: number;
  breakKg: number;
  /** Multiplier on fish bite probability */
  stealthFactor: number;
  /** Base probability per fight pulse/hookset that a razor-toothed Pike bites through */
  pikeBiteOffChance: number;
  /** Penalty on ultra-light lure action */
  finessePenalty: number;
  description: string;
}

export type LureCategory = 'spoon' | 'hardbait' | 'softbait';
export type BuoyancyType =
  | 'floating'
  | 'slow_floating'
  | 'suspending'
  | 'slow_sinking'
  | 'sinking'
  | 'fast_sinking';

// Lisi Lake ecology: Perch, Pike, Common Carp, Crucian Carp, Grass Carp & European Chub
export type BaseSpeciesId =
  | 'perch'
  | 'pike'
  | 'common_carp'
  | 'crucian_carp'
  | 'grass_carp'
  | 'european_chub';
export type FishSpeciesId =
  | 'small_perch'
  | 'big_perch'
  | 'small_pike'
  | 'large_pike'
  | 'common_carp'
  | 'crucian_carp'
  | 'grass_carp'
  | 'european_chub';

export interface LureSpec {
  id: string;
  brand: string;
  name: string;
  shopSource: ShopSource;
  priceJpy: number;
  /** For softbaits, this is the price for a 10-pack! For hardbaits/spoons, single lure price. */
  priceFc: number;
  packSize: number;
  category: LureCategory;
  weightG: number;
  lengthMm: number;
  buoyancy: BuoyancyType;
  /** Vertical velocity in m/s when paused (positive = sinks, negative = floats up, 0 = suspends) */
  baseSinkRateMs: number;
  /** Target diving depth on steady retrieve (m). 0.05 for topwater, undefined for bottom-following jigs */
  targetRunDepthM?: number;
  /** Aerodynamic coefficient (higher flies farther) */
  aeroFactor: number;
  /** Whether this lure accepts a rig + sinker weight */
  supportsRig: boolean;
  defaultColorId: string;
  colorHex: string;
  speciesAffinity: { perch: number; pike: number } & Partial<Record<BaseSpeciesId, number>>;
  description: string;
}

export type RigId =
  | 'direct'
  | 'jighead'
  | 'cheburashka'
  | 'dropshot'
  | 'texas'
  | 'carolina'
  | 'jig_rig';

export interface RigSpec {
  id: RigId;
  name: string;
  priceFc: number;
  hardwareWeightG: number;
  sinkRateMultiplier: number;
  castMultiplier: number;
  bottomHoverM: number;
  requiresSoftbait: boolean;
  requiresWeight: boolean;
  speciesBonus: { perch: number; pike: number } & Partial<Record<BaseSpeciesId, number>>;
  description: string;
}

export interface WeightSpec {
  id: string;
  grams: number;
  label: string;
  priceFc: number;
}

export interface FishSpeciesSpec {
  id: FishSpeciesId;
  baseSpecies: BaseSpeciesId;
  name: string;
  minLengthCm: number;
  maxLengthCm: number;
  minWeightKg: number;
  maxWeightKg: number;
  /** Relative population abundance (1.0 = most common) */
  abundanceWeight: number;
  /** Steepness of size rarity curve (higher = big trophies are much rarer) */
  rarityExponent: number;
  schoolingLabel: string;
  preferredDepthM: [number, number];
  preferredLureMm: [number, number];
  hasRazorTeeth: boolean;
  leaderShyness: number;
  fightPower: number;
  biteStyle: 'nibble' | 'thump' | 'strike';
  colorHex: string;
}

// ==================== SPINNING RODS (METEORI.GE · EBISU.GE · DIGITAKA) ====================
const BASE_RODS: RodSpec[] = [
  // BUDGET TIER (cheapest rods: weakest bite haptics, NO bottom-tap haptics)
  {
    id: 'fav_laguna_ul',
    modelGroup: 'Favorite Laguna',
    variantLabel: '2.10m · 0.8–7g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Favorite',
    name: 'Laguna 702UL',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(115),
    priceFc: gelToFc(115),
    tier: 'budget',
    sensitivity: 0.21,
    canFeelBottomTap: false,
    minTestG: 0.8,
    maxTestG: 7.0,
    lengthM: 2.1,
    stiffness: 0.32,
    tipAction: 0.74,
    recommendedPE: [0.2, 0.5],
    accentColor: '#34d399',
    description: 'Popular Meteori.ge starter UL rod (115 GEL). Forgiving blank, muted bite feel, no bottom-tap haptics.',
  },
  {
    id: 'fav_laguna_662l',
    modelGroup: 'Favorite Laguna',
    variantLabel: '1.98m · 3–12g (L)',
    powerClass: 'light',
    powerLabel: 'Light',
    brand: 'Favorite',
    name: 'Laguna 662L',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(119),
    priceFc: gelToFc(119),
    tier: 'budget',
    sensitivity: 0.23,
    canFeelBottomTap: false,
    minTestG: 3.0,
    maxTestG: 12.0,
    lengthM: 1.98,
    stiffness: 0.42,
    tipAction: 0.75,
    recommendedPE: [0.4, 0.8],
    accentColor: '#a3e635',
    description: 'Compact starter Light Laguna rod (119 GEL) for small perch cranks & light pike spoons.',
  },
  {
    id: 'fav_x1_light',
    modelGroup: 'Favorite X1',
    variantLabel: '2.13m · 3–14g (L)',
    powerClass: 'light',
    powerLabel: 'Light',
    brand: 'Favorite',
    name: 'X1 702L',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(142),
    priceFc: gelToFc(142),
    tier: 'budget',
    sensitivity: 0.28,
    canFeelBottomTap: false,
    minTestG: 3.0,
    maxTestG: 14.0,
    lengthM: 2.13,
    stiffness: 0.47,
    tipAction: 0.78,
    recommendedPE: [0.4, 0.8],
    accentColor: '#a3e635',
    description: 'Fast-action Georgian workhorse from Meteori.ge (142 GEL). Tough starter light blank.',
  },
  {
    id: 'fav_x1_762ml',
    modelGroup: 'Favorite X1',
    variantLabel: '2.29m · 5–20g (ML)',
    powerClass: 'medium_light',
    powerLabel: 'Medium-Light',
    brand: 'Favorite',
    name: 'X1 762ML',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(148),
    priceFc: gelToFc(148),
    tier: 'budget',
    sensitivity: 0.3,
    canFeelBottomTap: false,
    minTestG: 5.0,
    maxTestG: 20.0,
    lengthM: 2.29,
    stiffness: 0.54,
    tipAction: 0.76,
    recommendedPE: [0.6, 1.2],
    accentColor: '#facc15',
    description: 'Longer Medium-Light X1 variant (148 GEL) with backbone for pike spoons & jigs.',
  },
  {
    id: 'fav_bluebird_micro',
    modelGroup: 'Favorite Blue Bird',
    variantLabel: '2.04m · 0.5–4.5g (SUL)',
    powerClass: 'micro',
    powerLabel: 'Micro',
    brand: 'Favorite',
    name: 'Blue Bird BB1-682SUL-S',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(155),
    priceFc: gelToFc(155),
    tier: 'budget',
    sensitivity: 0.34,
    canFeelBottomTap: false,
    minTestG: 0.5,
    maxTestG: 4.5,
    lengthM: 2.04,
    stiffness: 0.24,
    tipAction: 0.84,
    recommendedPE: [0.15, 0.4],
    accentColor: '#22d3ee',
    description: 'Iconic Tbilisi micro-jigging starter (155 GEL at Meteori.ge). Soft solid tip for small perch.',
  },
  {
    id: 'fav_bluebird_732ul',
    modelGroup: 'Favorite Blue Bird',
    variantLabel: '2.21m · 1–7g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Favorite',
    name: 'Blue Bird BB1-732UL-S',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(162),
    priceFc: gelToFc(162),
    tier: 'budget',
    sensitivity: 0.37,
    canFeelBottomTap: false,
    minTestG: 1.0,
    maxTestG: 7.0,
    lengthM: 2.21,
    stiffness: 0.3,
    tipAction: 0.83,
    recommendedPE: [0.2, 0.5],
    accentColor: '#34d399',
    description: 'Longer Blue Bird UL solid-tip blank (162 GEL) for casting micro jigs further from shore.',
  },
  {
    id: 'cf_optimus_nano',
    modelGroup: 'Crazy Fish Optimus Nano',
    variantLabel: '1.83m · 0.1–1.2g (Nano)',
    powerClass: 'nano',
    powerLabel: 'Nano',
    brand: 'Crazy Fish',
    name: 'Optimus Nano 602S',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(160),
    priceFc: gelToFc(160),
    tier: 'budget',
    sensitivity: 0.32,
    canFeelBottomTap: false,
    minTestG: 0.1,
    maxTestG: 1.2,
    lengthM: 1.83,
    stiffness: 0.16,
    tipAction: 0.88,
    recommendedPE: [0.1, 0.2],
    accentColor: '#38bdf8',
    description: 'Ebisu.ge nano-jig entry rod (160 GEL) built for tiny 0.3g–1g perch worms.',
  },
  {
    id: 'sh_lurematic_ul',
    modelGroup: 'Shimano Lurematic',
    variantLabel: '2.13m · 0.8–7g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Shimano',
    name: 'Lurematic S70UL',
    shopSource: 'Digitaka',
    priceJpy: 8900,
    priceFc: jpyToFc(8900),
    tier: 'budget',
    sensitivity: 0.24,
    canFeelBottomTap: false,
    minTestG: 0.8,
    maxTestG: 7.0,
    lengthM: 2.13,
    stiffness: 0.34,
    tipAction: 0.76,
    recommendedPE: [0.2, 0.6],
    accentColor: '#34d399',
    description: 'Affordable all-round Shimano UL (0.8–7g). Soft forgiveness, weak haptics, no bottom-tap feel.',
  },
  {
    id: 'mc_solpara_nano',
    modelGroup: 'Major Craft Solpara',
    variantLabel: '1.93m · 0.1–1g (Nano)',
    powerClass: 'nano',
    powerLabel: 'Nano',
    brand: 'Major Craft',
    name: 'Solpara Ajing SPX-S642',
    shopSource: 'Digitaka',
    priceJpy: 9800,
    priceFc: jpyToFc(9800),
    tier: 'budget',
    sensitivity: 0.26,
    canFeelBottomTap: false,
    minTestG: 0.1,
    maxTestG: 1.0,
    lengthM: 1.93,
    stiffness: 0.16,
    tipAction: 0.88,
    recommendedPE: [0.1, 0.2],
    accentColor: '#38bdf8',
    description: 'Entry JDM nano solid-tip blank (0.1–1g). Muted bite feedback; cannot feel soft bottom taps.',
  },
  {
    id: 'dw_bassx_l',
    modelGroup: 'Daiwa Bass X',
    variantLabel: '1.98m · 3–15g (L)',
    powerClass: 'light',
    powerLabel: 'Light',
    brand: 'Daiwa',
    name: 'Bass X 662LS',
    shopSource: 'Digitaka',
    priceJpy: 10400,
    priceFc: jpyToFc(10400),
    tier: 'budget',
    sensitivity: 0.29,
    canFeelBottomTap: false,
    minTestG: 3.0,
    maxTestG: 15.0,
    lengthM: 1.98,
    stiffness: 0.46,
    tipAction: 0.75,
    recommendedPE: [0.4, 0.9],
    accentColor: '#a3e635',
    description: 'Budget Daiwa Light spinning rod (3–15g). Durable starter blank with low vibration transmission.',
  },
  {
    id: 'sh_lurematic_m',
    modelGroup: 'Shimano Lurematic',
    variantLabel: '2.59m · 10–35g (M)',
    powerClass: 'medium',
    powerLabel: 'Medium',
    brand: 'Shimano',
    name: 'Lurematic S86M',
    shopSource: 'Digitaka',
    priceJpy: 10800,
    priceFc: jpyToFc(10800),
    tier: 'budget',
    sensitivity: 0.26,
    canFeelBottomTap: false,
    minTestG: 10.0,
    maxTestG: 35.0,
    lengthM: 2.59,
    stiffness: 0.62,
    tipAction: 0.72,
    recommendedPE: [0.8, 1.5],
    accentColor: '#fb923c',
    description: 'Budget long-cast Medium blank (10–35g) for pike spoons & jerkbaits. Weak tactile feedback.',
  },

  // MID-RANGE TIER (solid sensitivity + crisp bottom tap feel)
  {
    id: 'dw_caldia_nano_ebisu',
    modelGroup: 'Daiwa Caldia Nanojig',
    variantLabel: '2.13m · 0.6–6g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Daiwa',
    name: 'Caldia Nanojig 702UL',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(270),
    priceFc: gelToFc(270),
    tier: 'mid',
    sensitivity: 0.61,
    canFeelBottomTap: true,
    minTestG: 0.6,
    maxTestG: 6.0,
    lengthM: 2.13,
    stiffness: 0.30,
    tipAction: 0.82,
    recommendedPE: [0.2, 0.5],
    accentColor: '#34d399',
    description: 'Ebisu.ge favorite (270 GEL). Crisp HVF carbon blank that unlocks bottom-tap haptics!',
  },
  {
    id: 'mc_crostage_ml',
    modelGroup: 'Major Craft Crostage',
    variantLabel: '2.59m · 5–20g (ML)',
    powerClass: 'medium_light',
    powerLabel: 'Medium-Light',
    brand: 'Major Craft',
    name: 'Crostage CRX-862ML',
    shopSource: 'Digitaka',
    priceJpy: 17900,
    priceFc: jpyToFc(17900),
    tier: 'mid',
    sensitivity: 0.60,
    canFeelBottomTap: true,
    minTestG: 5.0,
    maxTestG: 20.0,
    lengthM: 2.59,
    stiffness: 0.56,
    tipAction: 0.75,
    recommendedPE: [0.6, 1.2],
    accentColor: '#facc15',
    description: 'Cross-Force carbon ML blank (5–20g) for long-range Lisi Lake weed-edge pike & big perch.',
  },
  {
    id: 'sh_soare_bb_micro',
    modelGroup: 'Shimano Soare BB',
    variantLabel: '1.93m · 0.5–4g (Micro)',
    powerClass: 'micro',
    powerLabel: 'Micro',
    brand: 'Shimano',
    name: 'Soare BB S64UL-S',
    shopSource: 'Digitaka',
    priceJpy: 18500,
    priceFc: jpyToFc(18500),
    tier: 'mid',
    sensitivity: 0.63,
    canFeelBottomTap: true,
    minTestG: 0.5,
    maxTestG: 4.0,
    lengthM: 1.93,
    stiffness: 0.24,
    tipAction: 0.84,
    recommendedPE: [0.15, 0.4],
    accentColor: '#22d3ee',
    description: 'Popular JDM micro-jigging rod (0.5–4g) with TAFTEC solid tip for clear perch nibbles & floor taps.',
  },
  {
    id: 'sh_soare_bb_76ul',
    modelGroup: 'Shimano Soare BB',
    variantLabel: '2.29m · 0.8–8g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Shimano',
    name: 'Soare BB S76UL-T',
    shopSource: 'Digitaka',
    priceJpy: 19200,
    priceFc: jpyToFc(19200),
    tier: 'mid',
    sensitivity: 0.65,
    canFeelBottomTap: true,
    minTestG: 0.8,
    maxTestG: 8.0,
    lengthM: 2.29,
    stiffness: 0.31,
    tipAction: 0.82,
    recommendedPE: [0.2, 0.5],
    accentColor: '#34d399',
    description: 'Tubular-tip long-range Soare BB UL (0.8–8g) for crisp perch strikes at distance.',
  },
  {
    id: 'sh_zodias_l',
    modelGroup: 'Shimano Zodias',
    variantLabel: '2.03m · 3–15g (L)',
    powerClass: 'light',
    powerLabel: 'Light',
    brand: 'Shimano',
    name: 'Zodias 268L-2',
    shopSource: 'Digitaka',
    priceJpy: 21500,
    priceFc: jpyToFc(21500),
    tier: 'mid',
    sensitivity: 0.68,
    canFeelBottomTap: true,
    minTestG: 3.0,
    maxTestG: 15.0,
    lengthM: 2.03,
    stiffness: 0.48,
    tipAction: 0.78,
    recommendedPE: [0.4, 0.8],
    accentColor: '#a3e635',
    description: 'Carbon Monocoque grip Light rod (3–15g) — famous Digitaka bestseller for crisp twitching & jigs.',
  },
  {
    id: 'sh_zodias_270ml',
    modelGroup: 'Shimano Zodias',
    variantLabel: '2.13m · 5–18g (ML)',
    powerClass: 'medium_light',
    powerLabel: 'Medium-Light',
    brand: 'Shimano',
    name: 'Zodias 270ML-2',
    shopSource: 'Digitaka',
    priceJpy: 22200,
    priceFc: jpyToFc(22200),
    tier: 'mid',
    sensitivity: 0.70,
    canFeelBottomTap: true,
    minTestG: 5.0,
    maxTestG: 18.0,
    lengthM: 2.13,
    stiffness: 0.56,
    tipAction: 0.79,
    recommendedPE: [0.5, 1.0],
    accentColor: '#facc15',
    description: 'Fast Carbon Monocoque ML rod (5–18g) ideal for twitching hardbaits & big perch.',
  },
  {
    id: 'cf_arion_ul',
    modelGroup: 'Crazy Fish Arion',
    variantLabel: '2.24m · 0.8–5g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Crazy Fish',
    name: 'Arion ASR742SULS',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(410),
    priceFc: gelToFc(410),
    tier: 'mid',
    sensitivity: 0.76,
    canFeelBottomTap: true,
    minTestG: 0.8,
    maxTestG: 5.0,
    lengthM: 2.24,
    stiffness: 0.29,
    tipAction: 0.86,
    recommendedPE: [0.15, 0.4],
    accentColor: '#34d399',
    description: 'Toray Nanometer 40T Ebisu.ge cult classic (410 GEL). Featherlight & hyper-resonant!',
  },
  {
    id: 'fav_blackswan_nano',
    modelGroup: 'Favorite Black Swan',
    variantLabel: '2.08m · 0.2–2g (Nano)',
    powerClass: 'nano',
    powerLabel: 'Nano',
    brand: 'Favorite',
    name: 'Black Swan BSW1-6102SUL-S',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(430),
    priceFc: gelToFc(430),
    tier: 'mid',
    sensitivity: 0.78,
    canFeelBottomTap: true,
    minTestG: 0.2,
    maxTestG: 2.0,
    lengthM: 2.08,
    stiffness: 0.18,
    tipAction: 0.88,
    recommendedPE: [0.1, 0.25],
    accentColor: '#38bdf8',
    description: 'T1100G high-modulus Nano-jig sniper stocked at Meteori.ge (430 GEL). Electric micro feel.',
  },
  {
    id: 'dw_gekkabijin_ul',
    modelGroup: 'Daiwa Gekkabijin MX',
    variantLabel: '2.24m · 0.8–7g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Daiwa',
    name: 'Gekkabijin MX 74UL-S',
    shopSource: 'Digitaka',
    priceJpy: 27800,
    priceFc: jpyToFc(27800),
    tier: 'mid',
    sensitivity: 0.70,
    canFeelBottomTap: true,
    minTestG: 0.8,
    maxTestG: 7.0,
    lengthM: 2.24,
    stiffness: 0.32,
    tipAction: 0.82,
    recommendedPE: [0.2, 0.5],
    accentColor: '#34d399',
    description: 'HVF Nanoplus Daiwa UL finesse rod (0.8–7g). Crisp bottom contact & silky parabolic bend.',
  },
  {
    id: 'sh_dialuna_m',
    modelGroup: 'Shimano Dialuna',
    variantLabel: '2.59m · 10–35g (M)',
    powerClass: 'medium',
    powerLabel: 'Medium',
    brand: 'Shimano',
    name: 'Dialuna S86M',
    shopSource: 'Digitaka',
    priceJpy: 28400,
    priceFc: jpyToFc(28400),
    tier: 'mid',
    sensitivity: 0.72,
    canFeelBottomTap: true,
    minTestG: 10.0,
    maxTestG: 35.0,
    lengthM: 2.59,
    stiffness: 0.64,
    tipAction: 0.74,
    recommendedPE: [0.8, 1.5],
    accentColor: '#fb923c',
    description: 'Spiral X + Carbon Monocoque Medium blank (10–35g) with strong distance and clear bottom read.',
  },
  {
    id: 'sh_dialuna_90ml',
    modelGroup: 'Shimano Dialuna',
    variantLabel: '2.74m · 6–28g (ML)',
    powerClass: 'medium_light',
    powerLabel: 'Medium-Light',
    brand: 'Shimano',
    name: 'Dialuna S90ML',
    shopSource: 'Digitaka',
    priceJpy: 29100,
    priceFc: jpyToFc(29100),
    tier: 'mid',
    sensitivity: 0.74,
    canFeelBottomTap: true,
    minTestG: 6.0,
    maxTestG: 28.0,
    lengthM: 2.74,
    stiffness: 0.58,
    tipAction: 0.76,
    recommendedPE: [0.6, 1.2],
    accentColor: '#facc15',
    description: 'Long-cast Spiral X Dialuna ML (6–28g) for covering wide open basins on Lisi Lake.',
  },
  {
    id: 'dw_lateo_mh',
    modelGroup: 'Daiwa Lateo',
    variantLabel: '2.74m · 20–60g (MH)',
    powerClass: 'medium_heavy',
    powerLabel: 'Medium-Heavy',
    brand: 'Daiwa',
    name: 'Lateo 90MH',
    shopSource: 'Digitaka',
    priceJpy: 31200,
    priceFc: jpyToFc(31200),
    tier: 'mid',
    sensitivity: 0.68,
    canFeelBottomTap: true,
    minTestG: 20.0,
    maxTestG: 60.0,
    lengthM: 2.74,
    stiffness: 0.74,
    tipAction: 0.72,
    recommendedPE: [1.2, 2.5],
    accentColor: '#f97316',
    description: 'X45 reinforced MH rod (20–60g) built for heavy pike spoons, swimbaits & big jerkbaits.',
  },

  // FLAGSHIP TIER (most expensive rods: BEST haptics & razor-sharp telegraphing!)
  {
    id: 'yb_bluecurrent_micro',
    modelGroup: 'Yamaga BlueCurrent III',
    variantLabel: '2.07m · 0.5–4g (Micro)',
    powerClass: 'micro',
    powerLabel: 'Micro',
    brand: 'Yamaga Blanks',
    name: 'BlueCurrent III 69',
    shopSource: 'Digitaka',
    priceJpy: 34500,
    priceFc: jpyToFc(34500),
    tier: 'flagship',
    sensitivity: 0.93,
    canFeelBottomTap: true,
    minTestG: 0.5,
    maxTestG: 4.0,
    lengthM: 2.07,
    stiffness: 0.25,
    tipAction: 0.84,
    recommendedPE: [0.15, 0.4],
    accentColor: '#22d3ee',
    description: 'Made-in-Japan Yamaga Blanks micro masterpiece (0.5–4g). Extraordinary resonance & shock-absorbing flex.',
  },
  {
    id: 'mc_ajido5g_micro',
    modelGroup: 'Major Craft AJI-DO 5G',
    variantLabel: '2.03m · 0.6–5g (Micro)',
    powerClass: 'micro',
    powerLabel: 'Micro',
    brand: 'Major Craft',
    name: 'AJI-DO 5G AD5-S682M',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(700),
    priceFc: gelToFc(700),
    tier: 'flagship',
    sensitivity: 0.95,
    canFeelBottomTap: true,
    minTestG: 0.6,
    maxTestG: 5.0,
    lengthM: 2.03,
    stiffness: 0.26,
    tipAction: 0.87,
    recommendedPE: [0.15, 0.4],
    accentColor: '#22d3ee',
    description: 'R360 T1100G flagship stocked at Ebisu.ge (700 GEL). Razor-sharp haptic telegraphing.',
  },
  {
    id: 'sh_soare_xr_ul',
    modelGroup: 'Shimano Soare XR',
    variantLabel: '2.29m · 0.8–7g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Shimano',
    name: 'Soare XR S76UL-T',
    shopSource: 'Digitaka',
    priceJpy: 45800,
    priceFc: jpyToFc(45800),
    tier: 'flagship',
    sensitivity: 0.96,
    canFeelBottomTap: true,
    minTestG: 0.8,
    maxTestG: 7.0,
    lengthM: 2.29,
    stiffness: 0.31,
    tipAction: 0.85,
    recommendedPE: [0.2, 0.5],
    accentColor: '#34d399',
    description: 'Spiral X Core + Carbon Monocoque flagship UL (0.8–7g). Electric CoreHaptics bite & bottom fidelity.',
  },
  {
    id: 'sh_coltsniper_xh',
    modelGroup: 'Shimano Coltsniper XR',
    variantLabel: '3.05m · 50–150g (XH)',
    powerClass: 'extra_heavy',
    powerLabel: 'Extra-Heavy',
    brand: 'Shimano',
    name: 'Coltsniper XR S100XH',
    shopSource: 'Digitaka',
    priceJpy: 49500,
    priceFc: jpyToFc(49500),
    tier: 'flagship',
    sensitivity: 0.90,
    canFeelBottomTap: true,
    minTestG: 50.0,
    maxTestG: 150.0,
    lengthM: 3.05,
    stiffness: 0.94,
    tipAction: 0.70,
    recommendedPE: [3.0, 8.0],
    accentColor: '#991b1b',
    description: 'Heavy-duty Spiral X Core trophy blank (50–150g) for giant pike swimbaits & extreme distance.',
  },
  {
    id: 'gl_finezza_nano',
    modelGroup: 'Graphiteleader Finezza Prototype',
    variantLabel: '1.95m · 0.1–1g (Nano)',
    powerClass: 'nano',
    powerLabel: 'Nano',
    brand: 'Graphiteleader',
    name: 'Finezza Prototype 24GFINPS',
    shopSource: 'Digitaka',
    priceJpy: 64000,
    priceFc: jpyToFc(64000),
    tier: 'flagship',
    sensitivity: 1.0,
    canFeelBottomTap: true,
    minTestG: 0.1,
    maxTestG: 1.0,
    lengthM: 1.95,
    stiffness: 0.15,
    tipAction: 0.9,
    recommendedPE: [0.1, 0.2],
    accentColor: '#38bdf8',
    description: 'Super Quattro Graphite T1100G flagship Nano (0.1–1g). Telegraphs even 0.3g floor ticks & shy perch breaths.',
  },
  {
    id: 'sh_worldshaula_m',
    modelGroup: 'Shimano World Shaula',
    variantLabel: '2.29m · 10–35g (M)',
    powerClass: 'medium',
    powerLabel: 'Medium',
    brand: 'Shimano',
    name: 'World Shaula 2752R-2',
    shopSource: 'Digitaka',
    priceJpy: 82500,
    priceFc: jpyToFc(82500),
    tier: 'flagship',
    sensitivity: 1.0,
    canFeelBottomTap: true,
    minTestG: 10.0,
    maxTestG: 35.0,
    lengthM: 2.29,
    stiffness: 0.60,
    tipAction: 0.78,
    recommendedPE: [0.8, 2.0],
    accentColor: '#ef4444',
    description: 'Iconic red Shimano flagship (10–35g). Maximum blank sensitivity + progressive parabolic power.',
  },
  {
    id: 'dw_branzino_h',
    modelGroup: 'Daiwa Morethan Branzino EX',
    variantLabel: '2.84m · 30–90g (H)',
    powerClass: 'heavy',
    powerLabel: 'Heavy',
    brand: 'Daiwa',
    name: 'Morethan Branzino EX AGS',
    shopSource: 'Digitaka',
    priceJpy: 92000,
    priceFc: jpyToFc(92000),
    tier: 'flagship',
    sensitivity: 0.98,
    canFeelBottomTap: true,
    minTestG: 30.0,
    maxTestG: 90.0,
    lengthM: 2.84,
    stiffness: 0.84,
    tipAction: 0.74,
    recommendedPE: [1.5, 4.0],
    accentColor: '#dc2626',
    description: 'SVF Compile-X Nanoplus + AGS carbon guides (30–90g). Unmatched long-range heavy sensitivity.',
  },
  // ==================== EXPANDED RODS (PIKEMASTER.UA · EBISU.GE · METEORI.GE) ====================
  {
    id: 'fav_whitebird_ul',
    modelGroup: 'Favorite White Bird',
    variantLabel: '2.04m · 1–7g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Favorite',
    name: 'White Bird WBR-682UL-S',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(1450),
    priceFc: uahToFc(1450),
    tier: 'budget',
    sensitivity: 0.36,
    canFeelBottomTap: false,
    minTestG: 1.0,
    maxTestG: 7.0,
    lengthM: 2.04,
    stiffness: 0.32,
    tipAction: 0.80,
    recommendedPE: [0.2, 0.5],
    accentColor: '#f8fafc',
    description: 'Favorite White Bird solid-tip UL from Pikemaster.ua. Crisp micro-jig feel on a starter budget.',
  },
  {
    id: 'fav_whitebird_l',
    modelGroup: 'Favorite White Bird',
    variantLabel: '2.19m · 3–12g (L)',
    powerClass: 'light',
    powerLabel: 'Light',
    brand: 'Favorite',
    name: 'White Bird WBR-732L-S',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(1590),
    priceFc: uahToFc(1590),
    tier: 'budget',
    sensitivity: 0.39,
    canFeelBottomTap: true,
    minTestG: 3.0,
    maxTestG: 12.0,
    lengthM: 2.19,
    stiffness: 0.42,
    tipAction: 0.78,
    recommendedPE: [0.4, 0.8],
    accentColor: '#f1f5f9',
    description: 'White Bird Light 3–12g for Lisi perch & light pike softbaits.',
  },
  {
    id: 'fav_bb_nano_602',
    modelGroup: 'Favorite Blue Bird Nano',
    variantLabel: '1.83m · 0.2–1.5g (XUL)',
    powerClass: 'nano',
    powerLabel: 'Nano',
    brand: 'Favorite',
    name: 'Blue Bird Nano BB-602N-S',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(185),
    priceFc: gelToFc(185),
    tier: 'mid',
    sensitivity: 0.63,
    canFeelBottomTap: true,
    minTestG: 0.2,
    maxTestG: 1.5,
    lengthM: 1.83,
    stiffness: 0.18,
    tipAction: 0.72,
    recommendedPE: [0.1, 0.3],
    accentColor: '#0284c7',
    description: 'Georgian favorite XUL nano-jig wand (0.2–1.5g) for pressured Lisi perch.',
  },
  {
    id: 'fav_bb_nano_632',
    modelGroup: 'Favorite Blue Bird Nano',
    variantLabel: '1.90m · 0.5–3g (SUL)',
    powerClass: 'nano',
    powerLabel: 'Nano',
    brand: 'Favorite',
    name: 'Blue Bird Nano BB-632N-S',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(2780),
    priceFc: uahToFc(2780),
    tier: 'mid',
    sensitivity: 0.66,
    canFeelBottomTap: true,
    minTestG: 0.5,
    maxTestG: 3.0,
    lengthM: 1.90,
    stiffness: 0.24,
    tipAction: 0.76,
    recommendedPE: [0.15, 0.3],
    accentColor: '#0ea5e9',
    description: 'Upgraded Blue Bird Nano blank for micro cheburashkas and tiny worms.',
  },
  {
    id: 'fav_balance_ul',
    modelGroup: 'Favorite Balance NEW',
    variantLabel: '1.98m · 2–7g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Favorite',
    name: 'Balance NEW BLC-662UL',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(2150),
    priceFc: uahToFc(2150),
    tier: 'budget',
    sensitivity: 0.44,
    canFeelBottomTap: true,
    minTestG: 2.0,
    maxTestG: 7.0,
    lengthM: 1.98,
    stiffness: 0.36,
    tipAction: 0.70,
    recommendedPE: [0.3, 0.6],
    accentColor: '#a855f7',
    description: 'Versatile crank & micro-spoon rod from Pikemaster.ua with clean parabolic bend.',
  },
  {
    id: 'fav_balance_l',
    modelGroup: 'Favorite Balance NEW',
    variantLabel: '2.13m · 3–10g (L)',
    powerClass: 'light',
    powerLabel: 'Light',
    brand: 'Favorite',
    name: 'Balance NEW BLC-702L',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(2290),
    priceFc: uahToFc(2290),
    tier: 'budget',
    sensitivity: 0.46,
    canFeelBottomTap: true,
    minTestG: 3.0,
    maxTestG: 10.0,
    lengthM: 2.13,
    stiffness: 0.44,
    tipAction: 0.72,
    recommendedPE: [0.4, 0.8],
    accentColor: '#9333ea',
    description: 'Balanced light rod for spoons, small minnows & 3–7g jigs.',
  },
  {
    id: 'fav_creed_ml',
    modelGroup: 'Favorite Creed',
    variantLabel: '2.29m · 5–21g (ML)',
    powerClass: 'medium_light',
    powerLabel: 'Medium Light',
    brand: 'Favorite',
    name: 'Creed CRD-762ML',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(3650),
    priceFc: uahToFc(3650),
    tier: 'mid',
    sensitivity: 0.70,
    canFeelBottomTap: true,
    minTestG: 5.0,
    maxTestG: 21.0,
    lengthM: 2.29,
    stiffness: 0.56,
    tipAction: 0.82,
    recommendedPE: [0.6, 1.2],
    accentColor: '#22c55e',
    description: 'Fast jigging Creed ML blank engineered for sharp hooksets on pike & big perch.',
  },
  {
    id: 'fav_creed_mh',
    modelGroup: 'Favorite Creed',
    variantLabel: '2.54m · 10–35g (MH)',
    powerClass: 'medium_heavy',
    powerLabel: 'Medium Heavy',
    brand: 'Favorite',
    name: 'Creed CRD-842MH',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(3980),
    priceFc: uahToFc(3980),
    tier: 'mid',
    sensitivity: 0.72,
    canFeelBottomTap: true,
    minTestG: 10.0,
    maxTestG: 35.0,
    lengthM: 2.54,
    stiffness: 0.72,
    tipAction: 0.82,
    recommendedPE: [0.8, 1.5],
    accentColor: '#16a34a',
    description: 'Long-cast jig & pike rod with crisp Toray carbon feedback.',
  },
  {
    id: 'fav_impulse_tz_ul',
    modelGroup: 'Favorite Impulse TZ',
    variantLabel: '2.29m · 0.6–7g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Favorite',
    name: 'Impulse TZ IMP-762UL-T',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(11400),
    priceFc: uahToFc(11400),
    tier: 'flagship',
    sensitivity: 0.94,
    canFeelBottomTap: true,
    minTestG: 0.6,
    maxTestG: 7.0,
    lengthM: 2.29,
    stiffness: 0.36,
    tipAction: 0.88,
    recommendedPE: [0.2, 0.4],
    accentColor: '#38bdf8',
    description: 'Fuji Torzite flagship micro-jig lance from Pikemaster.ua. Telegraphs every reed tick.',
  },
  {
    id: 'fav_skyline_tz_m',
    modelGroup: 'Favorite Skyline TZ',
    variantLabel: '2.54m · 8–24g (M)',
    powerClass: 'medium',
    powerLabel: 'Medium',
    brand: 'Favorite',
    name: 'Skyline TZ SKYA-842M',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(13800),
    priceFc: uahToFc(13800),
    tier: 'flagship',
    sensitivity: 0.96,
    canFeelBottomTap: true,
    minTestG: 8.0,
    maxTestG: 24.0,
    lengthM: 2.54,
    stiffness: 0.66,
    tipAction: 0.86,
    recommendedPE: [0.6, 1.2],
    accentColor: '#6366f1',
    description: 'Torayca 46T + Torzite Skyline TZ built for sniper distance across open Lisi flats.',
  },
  {
    id: 'fav_rapid_l',
    modelGroup: 'Favorite Rapid',
    variantLabel: '2.13m · 2–10g (L)',
    powerClass: 'light',
    powerLabel: 'Light',
    brand: 'Favorite',
    name: 'Rapid RPD-702L',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(8950),
    priceFc: uahToFc(8950),
    tier: 'flagship',
    sensitivity: 0.91,
    canFeelBottomTap: true,
    minTestG: 2.0,
    maxTestG: 10.0,
    lengthM: 2.13,
    stiffness: 0.48,
    tipAction: 0.84,
    recommendedPE: [0.3, 0.8],
    accentColor: '#f59e0b',
    description: 'Featherweight competition twitching & jig rod with blazing tip recovery.',
  },
  {
    id: 'dw_presso_xul',
    modelGroup: 'Daiwa Presso Trout Spin',
    variantLabel: '1.80m · 0.5–4g (XUL)',
    powerClass: 'nano',
    powerLabel: 'Nano',
    brand: 'Daiwa',
    name: 'Presso Trout Spin 602XUL',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(290),
    priceFc: gelToFc(290),
    tier: 'mid',
    sensitivity: 0.72,
    canFeelBottomTap: true,
    minTestG: 0.5,
    maxTestG: 4.0,
    lengthM: 1.80,
    stiffness: 0.22,
    tipAction: 0.62,
    recommendedPE: [0.15, 0.3],
    accentColor: '#f97316',
    description: 'Area-style parabolic whip from Ebisu.ge — insane shock cushioning for light lines!',
  },
  {
    id: 'dw_crossfire_ul',
    modelGroup: 'Daiwa Crossfire UL',
    variantLabel: '2.10m · 1–7g (UL)',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Daiwa',
    name: 'Crossfire Spin 702UL',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(125),
    priceFc: gelToFc(125),
    tier: 'budget',
    sensitivity: 0.29,
    canFeelBottomTap: false,
    minTestG: 1.0,
    maxTestG: 7.0,
    lengthM: 2.10,
    stiffness: 0.34,
    tipAction: 0.68,
    recommendedPE: [0.3, 0.6],
    accentColor: '#64748b',
    description: 'Durable starter Daiwa UL from Ebisu.ge with easy casting recovery.',
  },
  {
    id: 'dw_ninja_x_ml',
    modelGroup: 'Daiwa Ninja X Spin',
    variantLabel: '2.40m · 5–20g (ML)',
    powerClass: 'medium_light',
    powerLabel: 'Medium Light',
    brand: 'Daiwa',
    name: 'Ninja X Spin 802ML',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(195),
    priceFc: gelToFc(195),
    tier: 'mid',
    sensitivity: 0.61,
    canFeelBottomTap: true,
    minTestG: 5.0,
    maxTestG: 20.0,
    lengthM: 2.40,
    stiffness: 0.52,
    tipAction: 0.74,
    recommendedPE: [0.6, 1.2],
    accentColor: '#ef4444',
    description: 'Popular Georgian all-round pike & big perch spinner from Ebisu.ge.',
  },
  {
    id: 'dw_tatula_xt_m',
    modelGroup: 'Daiwa Tatula XT',
    variantLabel: '2.18m · 7–21g (M)',
    powerClass: 'medium',
    powerLabel: 'Medium',
    brand: 'Daiwa',
    name: 'Tatula XT 722M',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(360),
    priceFc: gelToFc(360),
    tier: 'mid',
    sensitivity: 0.78,
    canFeelBottomTap: true,
    minTestG: 7.0,
    maxTestG: 21.0,
    lengthM: 2.18,
    stiffness: 0.68,
    tipAction: 0.80,
    recommendedPE: [0.8, 1.5],
    accentColor: '#0f172a',
    description: 'Crisp Daiwa HVF jerkbait & jig blank with serious hookset backbone.',
  },
  {
    id: 'tict_icecube_69f',
    modelGroup: 'Tict Ice Cube',
    variantLabel: '2.06m · 0.1–3.5g (UL)',
    powerClass: 'nano',
    powerLabel: 'Nano',
    brand: 'Tict',
    name: 'Ice Cube IC-69F-Sis',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(14600),
    priceFc: uahToFc(14600),
    tier: 'flagship',
    sensitivity: 0.99,
    canFeelBottomTap: true,
    minTestG: 0.1,
    maxTestG: 3.5,
    lengthM: 2.06,
    stiffness: 0.25,
    tipAction: 0.90,
    recommendedPE: [0.1, 0.3],
    accentColor: '#e0f2fe',
    description: 'Legendary Japanese rockfish/nano lance from Pikemaster.ua. Almost psychic bite feel.',
  },
  {
    id: 'sh_poison_adrena_m',
    modelGroup: 'Shimano Poison Adrena',
    variantLabel: '2.08m · 5–15g (ML/M)',
    powerClass: 'medium_light',
    powerLabel: 'Medium Light',
    brand: 'Shimano',
    name: 'Poison Adrena 2610ML',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(16800),
    priceFc: uahToFc(16800),
    tier: 'flagship',
    sensitivity: 0.97,
    canFeelBottomTap: true,
    minTestG: 5.0,
    maxTestG: 15.0,
    lengthM: 2.08,
    stiffness: 0.62,
    tipAction: 0.85,
    recommendedPE: [0.4, 1.0],
    accentColor: '#b91c1c',
    description: 'Full carbon monocoque Shimano × Jackall collaboration. Electrifying vibration transfer.',
  },
  {
    id: 'fav_shard_mh',
    modelGroup: 'Favorite Shard',
    variantLabel: '2.13m · 10–32g (MH)',
    powerClass: 'medium_heavy',
    powerLabel: 'Medium Heavy',
    brand: 'Favorite',
    name: 'Shard SRD-702MH',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(4450),
    priceFc: uahToFc(4450),
    tier: 'mid',
    sensitivity: 0.74,
    canFeelBottomTap: true,
    minTestG: 10.0,
    maxTestG: 32.0,
    lengthM: 2.13,
    stiffness: 0.76,
    tipAction: 0.83,
    recommendedPE: [1.0, 2.0],
    accentColor: '#dc2626',
    description: 'Purpose-built twitching rod for 110–130mm suspending pike minnows.',
  },
];

interface ExtraRodSpec {
  baseId: string;
  id: string;
  suffix: string;
  lengthM: number;
  minTestG: number;
  maxTestG: number;
  powerClass: RodClassId;
  powerLabel: string;
  stiffness: number;
  tipAction: number;
  recommendedPE: [number, number];
  priceMult: number;
}

const POWER_SHORT: Record<RodClassId, string> = {
  nano: 'XUL',
  micro: 'SUL',
  ultralight: 'UL',
  light: 'L',
  medium_light: 'ML',
  medium: 'M',
  medium_heavy: 'MH',
  heavy: 'H',
  extra_heavy: 'XH',
};

function fmtTest(minG: number, maxG: number): string {
  const f = (n: number) => (Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2))));
  return `${f(minG)}–${f(maxG)}g`;
}

function buildExtraRodVariants(baseRods: RodSpec[]): RodSpec[] {
  const map = new Map(baseRods.map((r) => [r.id, r]));
  const extras: ExtraRodSpec[] = [
    // Favorite Laguna (budget, Meteori.ge) — already has UL (2.10m 0.8-7), L (1.98m 3-12)
    { baseId: 'fav_laguna_ul', id: 'fav_laguna_702ml', suffix: '702ML', lengthM: 2.13, minTestG: 4, maxTestG: 18, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.50, tipAction: 0.72, recommendedPE: [0.6, 1.2], priceMult: 1.08 },
    { baseId: 'fav_laguna_ul', id: 'fav_laguna_802m', suffix: '802M', lengthM: 2.44, minTestG: 7, maxTestG: 28, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.62, tipAction: 0.74, recommendedPE: [0.8, 1.5], priceMult: 1.16 },
    { baseId: 'fav_laguna_ul', id: 'fav_laguna_802mh', suffix: '802MH', lengthM: 2.44, minTestG: 10, maxTestG: 35, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.72, tipAction: 0.76, recommendedPE: [1.0, 2.0], priceMult: 1.22 },
    // Favorite X1 (budget, Meteori.ge) — already has L (2.13m 3-14), ML (2.29m 5-20)
    { baseId: 'fav_x1_light', id: 'fav_x1_602ul', suffix: '602UL', lengthM: 1.83, minTestG: 0.8, maxTestG: 6, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.30, tipAction: 0.78, recommendedPE: [0.2, 0.5], priceMult: 0.94 },
    { baseId: 'fav_x1_light', id: 'fav_x1_702m', suffix: '702M', lengthM: 2.13, minTestG: 7, maxTestG: 24, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.64, tipAction: 0.80, recommendedPE: [0.8, 1.5], priceMult: 1.08 },
    { baseId: 'fav_x1_light', id: 'fav_x1_762mh', suffix: '762MH', lengthM: 2.29, minTestG: 10, maxTestG: 32, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.74, tipAction: 0.82, recommendedPE: [1.0, 2.0], priceMult: 1.16 },
    { baseId: 'fav_x1_light', id: 'fav_x1_802h', suffix: '802H', lengthM: 2.44, minTestG: 15, maxTestG: 50, powerClass: 'heavy', powerLabel: 'Heavy', stiffness: 0.84, tipAction: 0.82, recommendedPE: [1.5, 2.5], priceMult: 1.24 },
    // Favorite Blue Bird (budget, Meteori.ge) — already has SUL (2.04m 0.5-4.5), UL (2.21m 1-7)
    { baseId: 'fav_bluebird_micro', id: 'fav_bluebird_682uls', suffix: '682UL-S', lengthM: 2.04, minTestG: 1, maxTestG: 6, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.30, tipAction: 0.84, recommendedPE: [0.2, 0.5], priceMult: 1.03 },
    { baseId: 'fav_bluebird_micro', id: 'fav_bluebird_762lt', suffix: '762L-T', lengthM: 2.29, minTestG: 3, maxTestG: 12, powerClass: 'light', powerLabel: 'Light', stiffness: 0.44, tipAction: 0.84, recommendedPE: [0.4, 0.8], priceMult: 1.10 },
    { baseId: 'fav_bluebird_micro', id: 'fav_bluebird_802mlt', suffix: '802ML-T', lengthM: 2.44, minTestG: 4, maxTestG: 16, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.52, tipAction: 0.82, recommendedPE: [0.5, 1.0], priceMult: 1.16 },
    // Crazy Fish Optimus Nano (budget, Ebisu.ge) — already has 1.83m 0.1-1.2
    { baseId: 'cf_optimus_nano', id: 'cf_optimus_562', suffix: '562XUL', lengthM: 1.68, minTestG: 0.1, maxTestG: 0.8, powerClass: 'nano', powerLabel: 'Nano', stiffness: 0.14, tipAction: 0.72, recommendedPE: [0.1, 0.25], priceMult: 0.96 },
    { baseId: 'cf_optimus_nano', id: 'cf_optimus_642', suffix: '642SUL', lengthM: 1.93, minTestG: 0.2, maxTestG: 2.0, powerClass: 'nano', powerLabel: 'Nano', stiffness: 0.19, tipAction: 0.76, recommendedPE: [0.15, 0.3], priceMult: 1.05 },
    { baseId: 'cf_optimus_nano', id: 'cf_optimus_682', suffix: '682SUL', lengthM: 2.03, minTestG: 0.4, maxTestG: 3.0, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.22, tipAction: 0.78, recommendedPE: [0.2, 0.35], priceMult: 1.11 },
    // Shimano Lurematic (budget, Digitaka) — already has UL (2.13m 0.8-7), M (2.59m 10-35)
    { baseId: 'sh_lurematic_ul', id: 'sh_lurematic_s70ul', suffix: 'S70UL', lengthM: 2.13, minTestG: 0.6, maxTestG: 5, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.28, tipAction: 0.78, recommendedPE: [0.2, 0.5], priceMult: 0.96 },
    { baseId: 'sh_lurematic_ul', id: 'sh_lurematic_s76l', suffix: 'S76L', lengthM: 2.29, minTestG: 3, maxTestG: 14, powerClass: 'light', powerLabel: 'Light', stiffness: 0.42, tipAction: 0.76, recommendedPE: [0.4, 0.8], priceMult: 1.04 },
    { baseId: 'sh_lurematic_ul', id: 'sh_lurematic_s80ml', suffix: 'S80ML', lengthM: 2.44, minTestG: 5, maxTestG: 24, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.54, tipAction: 0.76, recommendedPE: [0.6, 1.2], priceMult: 1.12 },
    { baseId: 'sh_lurematic_ul', id: 'sh_lurematic_s90mh', suffix: 'S90MH', lengthM: 2.74, minTestG: 12, maxTestG: 45, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.74, tipAction: 0.78, recommendedPE: [1.0, 2.0], priceMult: 1.24 },
    // Major Craft Solpara (budget, Digitaka) — already has 1.93m 0.1-1
    { baseId: 'mc_solpara_nano', id: 'mc_solpara_s682', suffix: 'SPX-S682AJI', lengthM: 2.03, minTestG: 0.6, maxTestG: 5, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.26, tipAction: 0.82, recommendedPE: [0.2, 0.4], priceMult: 1.04 },
    { baseId: 'mc_solpara_nano', id: 'mc_solpara_t732', suffix: 'SPX-T732M', lengthM: 2.21, minTestG: 0.8, maxTestG: 7, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.34, tipAction: 0.80, recommendedPE: [0.3, 0.6], priceMult: 1.08 },
    { baseId: 'mc_solpara_nano', id: 'mc_solpara_762l', suffix: 'SPX-762L', lengthM: 2.29, minTestG: 3, maxTestG: 14, powerClass: 'light', powerLabel: 'Light', stiffness: 0.44, tipAction: 0.78, recommendedPE: [0.4, 0.8], priceMult: 1.14 },
    { baseId: 'mc_solpara_nano', id: 'mc_solpara_862ml', suffix: 'SPX-862ML', lengthM: 2.59, minTestG: 7, maxTestG: 23, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.56, tipAction: 0.78, recommendedPE: [0.6, 1.2], priceMult: 1.22 },
    // Daiwa Bass X (budget, Digitaka) — already has 1.98m 3-15
    { baseId: 'dw_bassx_l', id: 'dw_bassx_602ul', suffix: '602ULS', lengthM: 1.83, minTestG: 0.8, maxTestG: 7, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.34, tipAction: 0.78, recommendedPE: [0.3, 0.6], priceMult: 0.96 },
    { baseId: 'dw_bassx_l', id: 'dw_bassx_662ml', suffix: '662MLS', lengthM: 1.98, minTestG: 4, maxTestG: 18, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.54, tipAction: 0.78, recommendedPE: [0.6, 1.2], priceMult: 1.05 },
    { baseId: 'dw_bassx_l', id: 'dw_bassx_6102m', suffix: '6102MS', lengthM: 2.08, minTestG: 7, maxTestG: 25, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.66, tipAction: 0.80, recommendedPE: [0.8, 1.5], priceMult: 1.11 },
    { baseId: 'dw_bassx_l', id: 'dw_bassx_722mh', suffix: '722MHS', lengthM: 2.18, minTestG: 10, maxTestG: 35, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.76, tipAction: 0.80, recommendedPE: [1.0, 2.0], priceMult: 1.18 },
    // Daiwa Caldia Nanojig (mid, Ebisu.ge) — already has 2.13m 0.6-6
    { baseId: 'dw_caldia_nano_ebisu', id: 'dw_caldia_642xul', suffix: '642XUL', lengthM: 1.93, minTestG: 0.2, maxTestG: 2.5, powerClass: 'nano', powerLabel: 'Nano', stiffness: 0.20, tipAction: 0.78, recommendedPE: [0.1, 0.3], priceMult: 0.96 },
    { baseId: 'dw_caldia_nano_ebisu', id: 'dw_caldia_682sul', suffix: '682SUL', lengthM: 2.03, minTestG: 0.5, maxTestG: 4, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.26, tipAction: 0.80, recommendedPE: [0.2, 0.4], priceMult: 0.99 },
    { baseId: 'dw_caldia_nano_ebisu', id: 'dw_caldia_742ul', suffix: '742UL', lengthM: 2.24, minTestG: 1.5, maxTestG: 9, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.36, tipAction: 0.82, recommendedPE: [0.3, 0.6], priceMult: 1.07 },
    { baseId: 'dw_caldia_nano_ebisu', id: 'dw_caldia_782l', suffix: '782L', lengthM: 2.34, minTestG: 3, maxTestG: 12, powerClass: 'light', powerLabel: 'Light', stiffness: 0.44, tipAction: 0.82, recommendedPE: [0.4, 0.8], priceMult: 1.12 },
    // Major Craft Crostage (mid, Digitaka) — already has 2.59m 5-20
    { baseId: 'mc_crostage_ml', id: 'mc_crostage_762l', suffix: 'CRX-762L', lengthM: 2.29, minTestG: 3, maxTestG: 14, powerClass: 'light', powerLabel: 'Light', stiffness: 0.44, tipAction: 0.78, recommendedPE: [0.4, 0.8], priceMult: 0.94 },
    { baseId: 'mc_crostage_ml', id: 'mc_crostage_862m', suffix: 'CRX-862M', lengthM: 2.59, minTestG: 10, maxTestG: 32, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.66, tipAction: 0.80, recommendedPE: [0.8, 1.5], priceMult: 1.08 },
    { baseId: 'mc_crostage_ml', id: 'mc_crostage_902mh', suffix: 'CRX-902MH', lengthM: 2.74, minTestG: 15, maxTestG: 48, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.76, tipAction: 0.80, recommendedPE: [1.0, 2.0], priceMult: 1.16 },
    { baseId: 'mc_crostage_ml', id: 'mc_crostage_962h', suffix: 'CRX-962H', lengthM: 2.90, minTestG: 25, maxTestG: 75, powerClass: 'heavy', powerLabel: 'Heavy', stiffness: 0.85, tipAction: 0.78, recommendedPE: [1.5, 3.0], priceMult: 1.26 },
    // Shimano Soare BB (mid, Digitaka) — already has 1.93m 0.5-4, 2.29m 0.8-8
    { baseId: 'sh_soare_bb_micro', id: 'sh_soare_bb_s60sul', suffix: 'S60SUL-S', lengthM: 1.83, minTestG: 0.3, maxTestG: 3, powerClass: 'nano', powerLabel: 'Nano', stiffness: 0.20, tipAction: 0.80, recommendedPE: [0.1, 0.3], priceMult: 0.96 },
    { baseId: 'sh_soare_bb_micro', id: 'sh_soare_bb_s70ult', suffix: 'S70UL-T', lengthM: 2.13, minTestG: 0.6, maxTestG: 6, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.32, tipAction: 0.84, recommendedPE: [0.2, 0.5], priceMult: 1.04 },
    { baseId: 'sh_soare_bb_micro', id: 'sh_soare_bb_s80lt', suffix: 'S80L-T', lengthM: 2.44, minTestG: 1.5, maxTestG: 12, powerClass: 'light', powerLabel: 'Light', stiffness: 0.44, tipAction: 0.84, recommendedPE: [0.3, 0.8], priceMult: 1.12 },
    // Shimano Zodias (mid, Digitaka) — already has 2.03m 3-15, 2.13m 5-18
    { baseId: 'sh_zodias_l', id: 'sh_zodias_264ul', suffix: '264UL-S', lengthM: 1.93, minTestG: 0.8, maxTestG: 6, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.34, tipAction: 0.84, recommendedPE: [0.2, 0.5], priceMult: 0.96 },
    { baseId: 'sh_zodias_l', id: 'sh_zodias_272m', suffix: '272M-2', lengthM: 2.18, minTestG: 7, maxTestG: 26, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.66, tipAction: 0.82, recommendedPE: [0.8, 1.5], priceMult: 1.08 },
    { baseId: 'sh_zodias_l', id: 'sh_zodias_172mh', suffix: '172MH-2', lengthM: 2.18, minTestG: 10, maxTestG: 35, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.76, tipAction: 0.82, recommendedPE: [1.0, 2.0], priceMult: 1.15 },
    { baseId: 'sh_zodias_l', id: 'sh_zodias_176h', suffix: '176H-2', lengthM: 2.29, minTestG: 14, maxTestG: 48, powerClass: 'heavy', powerLabel: 'Heavy', stiffness: 0.84, tipAction: 0.80, recommendedPE: [1.5, 2.5], priceMult: 1.22 },
    // Crazy Fish Arion (mid, Ebisu.ge) — already has 2.24m 0.8-5
    { baseId: 'cf_arion_ul', id: 'cf_arion_692sul', suffix: 'ASR692SUL', lengthM: 2.06, minTestG: 0.4, maxTestG: 3.5, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.28, tipAction: 0.86, recommendedPE: [0.15, 0.35], priceMult: 0.95 },
    { baseId: 'cf_arion_ul', id: 'cf_arion_762ult', suffix: 'ASR762UL-T', lengthM: 2.29, minTestG: 1, maxTestG: 7, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.36, tipAction: 0.88, recommendedPE: [0.25, 0.5], priceMult: 1.06 },
    { baseId: 'cf_arion_ul', id: 'cf_arion_762lt', suffix: 'ASR762L-T', lengthM: 2.29, minTestG: 3, maxTestG: 12, powerClass: 'light', powerLabel: 'Light', stiffness: 0.46, tipAction: 0.86, recommendedPE: [0.4, 0.8], priceMult: 1.12 },
    { baseId: 'cf_arion_ul', id: 'cf_arion_832mlt', suffix: 'ASR832ML-T', lengthM: 2.51, minTestG: 4, maxTestG: 18, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.56, tipAction: 0.86, recommendedPE: [0.5, 1.0], priceMult: 1.18 },
    // Favorite Black Swan (mid, Meteori.ge) — already has 2.08m 0.2-2
    { baseId: 'fav_blackswan_nano', id: 'fav_blackswan_602xul', suffix: 'BSW-602XUL', lengthM: 1.83, minTestG: 0.1, maxTestG: 1.2, powerClass: 'nano', powerLabel: 'Nano', stiffness: 0.16, tipAction: 0.80, recommendedPE: [0.1, 0.25], priceMult: 0.95 },
    { baseId: 'fav_blackswan_nano', id: 'fav_blackswan_732ul', suffix: 'BSW-732UL-S', lengthM: 2.21, minTestG: 0.8, maxTestG: 6, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.32, tipAction: 0.86, recommendedPE: [0.2, 0.4], priceMult: 1.08 },
    { baseId: 'fav_blackswan_nano', id: 'fav_blackswan_762lt', suffix: 'BSW-762L-T', lengthM: 2.29, minTestG: 2, maxTestG: 10, powerClass: 'light', powerLabel: 'Light', stiffness: 0.42, tipAction: 0.84, recommendedPE: [0.3, 0.6], priceMult: 1.14 },
    // Daiwa Gekkabijin MX (mid, Digitaka) — already has 2.24m 0.8-7
    { baseId: 'dw_gekkabijin_ul', id: 'dw_gekkabijin_mx_510', suffix: '510UL-S', lengthM: 1.78, minTestG: 0.3, maxTestG: 3.5, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.24, tipAction: 0.84, recommendedPE: [0.1, 0.3], priceMult: 0.94 },
    { baseId: 'dw_gekkabijin_ul', id: 'dw_gekkabijin_mx_68', suffix: '68L-S', lengthM: 2.03, minTestG: 0.5, maxTestG: 5, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.30, tipAction: 0.84, recommendedPE: [0.2, 0.4], priceMult: 0.98 },
    { baseId: 'dw_gekkabijin_ul', id: 'dw_gekkabijin_mx_78', suffix: '78ML-T', lengthM: 2.34, minTestG: 2, maxTestG: 12, powerClass: 'light', powerLabel: 'Light', stiffness: 0.44, tipAction: 0.84, recommendedPE: [0.3, 0.8], priceMult: 1.10 },
    { baseId: 'dw_gekkabijin_ul', id: 'dw_gekkabijin_mx_83', suffix: '83MH-T', lengthM: 2.51, minTestG: 4, maxTestG: 18, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.56, tipAction: 0.82, recommendedPE: [0.5, 1.0], priceMult: 1.16 },
    // Shimano Dialuna (mid, Digitaka) — already has 2.59m 10-35, 2.74m 6-28
    { baseId: 'sh_dialuna_m', id: 'sh_dialuna_s80l', suffix: 'S80L', lengthM: 2.44, minTestG: 4, maxTestG: 18, powerClass: 'light', powerLabel: 'Light', stiffness: 0.48, tipAction: 0.78, recommendedPE: [0.5, 1.0], priceMult: 0.94 },
    { baseId: 'sh_dialuna_m', id: 'sh_dialuna_s96mh', suffix: 'S96MH', lengthM: 2.90, minTestG: 15, maxTestG: 52, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.76, tipAction: 0.78, recommendedPE: [1.0, 2.2], priceMult: 1.12 },
    { baseId: 'sh_dialuna_m', id: 'sh_dialuna_s100h', suffix: 'S100H', lengthM: 3.05, minTestG: 25, maxTestG: 75, powerClass: 'heavy', powerLabel: 'Heavy', stiffness: 0.85, tipAction: 0.76, recommendedPE: [1.5, 3.0], priceMult: 1.22 },
    // Daiwa Lateo (mid, Digitaka) — already has 2.74m 20-60
    { baseId: 'dw_lateo_mh', id: 'dw_lateo_86ml', suffix: '86ML', lengthM: 2.59, minTestG: 7, maxTestG: 30, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.58, tipAction: 0.78, recommendedPE: [0.6, 1.5], priceMult: 0.92 },
    { baseId: 'dw_lateo_mh', id: 'dw_lateo_90m', suffix: '90M', lengthM: 2.74, minTestG: 10, maxTestG: 42, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.68, tipAction: 0.78, recommendedPE: [0.8, 1.8], priceMult: 0.97 },
    { baseId: 'dw_lateo_mh', id: 'dw_lateo_96h', suffix: '96H', lengthM: 2.90, minTestG: 28, maxTestG: 80, powerClass: 'heavy', powerLabel: 'Heavy', stiffness: 0.84, tipAction: 0.78, recommendedPE: [1.5, 3.0], priceMult: 1.12 },
    // Yamaga BlueCurrent III (flagship, Digitaka) — already has 2.07m 0.5-4
    { baseId: 'yb_bluecurrent_micro', id: 'yb_bc3_510', suffix: '510', lengthM: 1.78, minTestG: 0.3, maxTestG: 3, powerClass: 'nano', powerLabel: 'Nano', stiffness: 0.22, tipAction: 0.82, recommendedPE: [0.1, 0.3], priceMult: 0.95 },
    { baseId: 'yb_bluecurrent_micro', id: 'yb_bc3_74', suffix: '74', lengthM: 2.24, minTestG: 1, maxTestG: 8, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.36, tipAction: 0.82, recommendedPE: [0.25, 0.5], priceMult: 1.07 },
    { baseId: 'yb_bluecurrent_micro', id: 'yb_bc3_711', suffix: '711', lengthM: 2.41, minTestG: 2, maxTestG: 12, powerClass: 'light', powerLabel: 'Light', stiffness: 0.44, tipAction: 0.82, recommendedPE: [0.3, 0.6], priceMult: 1.14 },
    { baseId: 'yb_bluecurrent_micro', id: 'yb_bc3_82', suffix: '82', lengthM: 2.49, minTestG: 4, maxTestG: 18, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.54, tipAction: 0.80, recommendedPE: [0.4, 0.9], priceMult: 1.20 },
    // Major Craft AJI-DO 5G (flagship, Ebisu.ge) — already has 2.03m 0.6-5
    { baseId: 'mc_ajido5g_micro', id: 'mc_ajido5g_582', suffix: 'AD5-S582L', lengthM: 1.73, minTestG: 0.2, maxTestG: 2.5, powerClass: 'nano', powerLabel: 'Nano', stiffness: 0.20, tipAction: 0.84, recommendedPE: [0.1, 0.3], priceMult: 0.95 },
    { baseId: 'mc_ajido5g_micro', id: 'mc_ajido5g_622', suffix: 'AD5-S622L', lengthM: 1.88, minTestG: 0.3, maxTestG: 3.5, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.25, tipAction: 0.84, recommendedPE: [0.15, 0.35], priceMult: 0.98 },
    { baseId: 'mc_ajido5g_micro', id: 'mc_ajido5g_722', suffix: 'AD5-S722H', lengthM: 2.18, minTestG: 1.5, maxTestG: 10, powerClass: 'light', powerLabel: 'Light', stiffness: 0.40, tipAction: 0.86, recommendedPE: [0.3, 0.6], priceMult: 1.09 },
    // Shimano Soare XR (flagship, Digitaka) — already has 2.29m 0.8-7
    { baseId: 'sh_soare_xr_ul', id: 'sh_soare_xr_54sul', suffix: 'S54SUL-S', lengthM: 1.63, minTestG: 0.3, maxTestG: 3, powerClass: 'nano', powerLabel: 'Nano', stiffness: 0.20, tipAction: 0.84, recommendedPE: [0.1, 0.3], priceMult: 0.93 },
    { baseId: 'sh_soare_xr_ul', id: 'sh_soare_xr_64ul', suffix: 'S64UL+-S', lengthM: 1.93, minTestG: 0.5, maxTestG: 5, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.28, tipAction: 0.86, recommendedPE: [0.2, 0.4], priceMult: 0.97 },
    { baseId: 'sh_soare_xr_ul', id: 'sh_soare_xr_80l', suffix: 'S80UL+-S', lengthM: 2.44, minTestG: 1.5, maxTestG: 12, powerClass: 'light', powerLabel: 'Light', stiffness: 0.42, tipAction: 0.86, recommendedPE: [0.3, 0.8], priceMult: 1.09 },
    // Shimano Coltsniper XR (flagship, Digitaka) — already has 3.05m 50-150
    { baseId: 'sh_coltsniper_xh', id: 'sh_coltsniper_s96m', suffix: 'S96M', lengthM: 2.90, minTestG: 15, maxTestG: 55, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.72, tipAction: 0.78, recommendedPE: [1.5, 2.5], priceMult: 0.90 },
    { baseId: 'sh_coltsniper_xh', id: 'sh_coltsniper_s100mh', suffix: 'S100MH', lengthM: 3.05, minTestG: 25, maxTestG: 80, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.82, tipAction: 0.78, recommendedPE: [2.0, 3.0], priceMult: 0.95 },
    { baseId: 'sh_coltsniper_xh', id: 'sh_coltsniper_s100h', suffix: 'S100H', lengthM: 3.05, minTestG: 35, maxTestG: 110, powerClass: 'heavy', powerLabel: 'Heavy', stiffness: 0.90, tipAction: 0.78, recommendedPE: [2.5, 4.0], priceMult: 0.98 },
    // Graphiteleader Finezza Prototype (flagship, Digitaka) — already has 1.95m 0.1-1
    { baseId: 'gl_finezza_nano', id: 'gl_finezza_722l', suffix: 'GFPS-722L-S', lengthM: 2.18, minTestG: 0.6, maxTestG: 5, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.28, tipAction: 0.88, recommendedPE: [0.15, 0.4], priceMult: 1.04 },
    { baseId: 'gl_finezza_nano', id: 'gl_finezza_782ul', suffix: 'GFPS-782LML-HS', lengthM: 2.34, minTestG: 1, maxTestG: 8, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.36, tipAction: 0.88, recommendedPE: [0.25, 0.5], priceMult: 1.09 },
    { baseId: 'gl_finezza_nano', id: 'gl_finezza_842ml', suffix: 'GFPS-842ML-T', lengthM: 2.54, minTestG: 3, maxTestG: 14, powerClass: 'light', powerLabel: 'Light', stiffness: 0.46, tipAction: 0.86, recommendedPE: [0.4, 0.8], priceMult: 1.15 },
    // Shimano World Shaula (flagship, Digitaka) — already has 2.29m 10-35
    { baseId: 'sh_worldshaula_m', id: 'sh_ws_2651f', suffix: '2651F-3', lengthM: 1.96, minTestG: 3, maxTestG: 14, powerClass: 'light', powerLabel: 'Light', stiffness: 0.42, tipAction: 0.78, recommendedPE: [0.4, 1.0], priceMult: 0.94 },
    { baseId: 'sh_worldshaula_m', id: 'sh_ws_2701ff', suffix: '2701FF-2', lengthM: 2.13, minTestG: 4, maxTestG: 18, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.50, tipAction: 0.82, recommendedPE: [0.6, 1.2], priceMult: 0.97 },
    { baseId: 'sh_worldshaula_m', id: 'sh_ws_2752r', suffix: '2752R-2', lengthM: 2.29, minTestG: 7, maxTestG: 28, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.62, tipAction: 0.76, recommendedPE: [0.8, 1.8], priceMult: 1.02 },
    { baseId: 'sh_worldshaula_m', id: 'sh_ws_2832rs', suffix: '2832RS-2', lengthM: 2.51, minTestG: 14, maxTestG: 50, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.76, tipAction: 0.78, recommendedPE: [1.2, 2.5], priceMult: 1.08 },
    // Daiwa Morethan Branzino EX (flagship, Digitaka) — already has 2.84m 30-90
    { baseId: 'dw_branzino_h', id: 'dw_branzino_87ml', suffix: '87ML', lengthM: 2.62, minTestG: 7, maxTestG: 32, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.58, tipAction: 0.78, recommendedPE: [0.8, 1.5], priceMult: 0.92 },
    { baseId: 'dw_branzino_h', id: 'dw_branzino_94m', suffix: '94M', lengthM: 2.84, minTestG: 12, maxTestG: 48, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.70, tipAction: 0.76, recommendedPE: [1.0, 2.0], priceMult: 0.96 },
    { baseId: 'dw_branzino_h', id: 'dw_branzino_98mh', suffix: '98MH', lengthM: 2.95, minTestG: 18, maxTestG: 65, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.80, tipAction: 0.76, recommendedPE: [1.2, 2.5], priceMult: 0.99 },
    // Favorite White Bird (budget, Pikemaster.ua) — already has 2.04m 1-7, 2.19m 3-12
    { baseId: 'fav_whitebird_ul', id: 'fav_whitebird_602xul', suffix: 'WBR-602XUL', lengthM: 1.83, minTestG: 0.5, maxTestG: 4, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.24, tipAction: 0.78, recommendedPE: [0.15, 0.4], priceMult: 0.94 },
    { baseId: 'fav_whitebird_ul', id: 'fav_whitebird_762ml', suffix: 'WBR-762ML', lengthM: 2.29, minTestG: 4, maxTestG: 18, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.50, tipAction: 0.80, recommendedPE: [0.5, 1.0], priceMult: 1.15 },
    { baseId: 'fav_whitebird_ul', id: 'fav_whitebird_802m', suffix: 'WBR-802M', lengthM: 2.44, minTestG: 7, maxTestG: 26, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.62, tipAction: 0.80, recommendedPE: [0.8, 1.5], priceMult: 1.22 },
    // Favorite Blue Bird Nano (mid, Meteori.ge) — already has 1.83m 0.2-1.5, 1.90m 0.5-3
    { baseId: 'fav_bb_nano_602', id: 'fav_bb_nano_582xul', suffix: 'BB-582N-S', lengthM: 1.73, minTestG: 0.1, maxTestG: 1.0, powerClass: 'nano', powerLabel: 'Nano', stiffness: 0.14, tipAction: 0.70, recommendedPE: [0.1, 0.25], priceMult: 0.96 },
    { baseId: 'fav_bb_nano_602', id: 'fav_bb_nano_662ul', suffix: 'BB-662N-S', lengthM: 1.98, minTestG: 0.8, maxTestG: 5, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.28, tipAction: 0.78, recommendedPE: [0.2, 0.4], priceMult: 1.10 },
    // Favorite Balance NEW (budget, Pikemaster.ua) — already has 1.98m 2-7, 2.13m 3-10
    { baseId: 'fav_balance_ul', id: 'fav_balance_602xul', suffix: 'BLC-602XUL', lengthM: 1.83, minTestG: 0.8, maxTestG: 5, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.28, tipAction: 0.70, recommendedPE: [0.2, 0.4], priceMult: 0.94 },
    { baseId: 'fav_balance_ul', id: 'fav_balance_732ml', suffix: 'BLC-732ML', lengthM: 2.21, minTestG: 4, maxTestG: 16, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.52, tipAction: 0.74, recommendedPE: [0.5, 1.0], priceMult: 1.12 },
    { baseId: 'fav_balance_ul', id: 'fav_balance_762m', suffix: 'BLC-762M', lengthM: 2.29, minTestG: 7, maxTestG: 25, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.64, tipAction: 0.76, recommendedPE: [0.8, 1.5], priceMult: 1.18 },
    // Favorite Creed (mid, Pikemaster.ua) — already has 2.29m 5-21, 2.54m 10-35
    { baseId: 'fav_creed_ml', id: 'fav_creed_702l', suffix: 'CRD-702L', lengthM: 2.13, minTestG: 3, maxTestG: 14, powerClass: 'light', powerLabel: 'Light', stiffness: 0.46, tipAction: 0.82, recommendedPE: [0.4, 0.8], priceMult: 0.94 },
    { baseId: 'fav_creed_ml', id: 'fav_creed_802m', suffix: 'CRD-802M', lengthM: 2.44, minTestG: 7, maxTestG: 28, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.64, tipAction: 0.82, recommendedPE: [0.8, 1.5], priceMult: 1.04 },
    { baseId: 'fav_creed_ml', id: 'fav_creed_842h', suffix: 'CRD-842H', lengthM: 2.54, minTestG: 15, maxTestG: 50, powerClass: 'heavy', powerLabel: 'Heavy', stiffness: 0.82, tipAction: 0.82, recommendedPE: [1.2, 2.5], priceMult: 1.16 },
    // Favorite Impulse TZ (flagship, Pikemaster.ua) — already has 2.29m 0.6-7
    { baseId: 'fav_impulse_tz_ul', id: 'fav_impulse_tz_682sul', suffix: 'IMP-682SUL', lengthM: 2.03, minTestG: 0.3, maxTestG: 3.5, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.24, tipAction: 0.86, recommendedPE: [0.15, 0.3], priceMult: 0.94 },
    { baseId: 'fav_impulse_tz_ul', id: 'fav_impulse_tz_792l', suffix: 'IMP-792L-T', lengthM: 2.36, minTestG: 2, maxTestG: 10, powerClass: 'light', powerLabel: 'Light', stiffness: 0.44, tipAction: 0.88, recommendedPE: [0.3, 0.6], priceMult: 1.05 },
    { baseId: 'fav_impulse_tz_ul', id: 'fav_impulse_tz_832ml', suffix: 'IMP-832ML-T', lengthM: 2.51, minTestG: 3, maxTestG: 14, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.52, tipAction: 0.86, recommendedPE: [0.4, 0.8], priceMult: 1.10 },
    // Favorite Skyline TZ (flagship, Pikemaster.ua) — already has 2.54m 8-24
    { baseId: 'fav_skyline_tz_m', id: 'fav_skyline_tz_762ml', suffix: 'SKYA-762ML', lengthM: 2.29, minTestG: 4, maxTestG: 18, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.54, tipAction: 0.86, recommendedPE: [0.5, 1.0], priceMult: 0.95 },
    { baseId: 'fav_skyline_tz_m', id: 'fav_skyline_tz_842mh', suffix: 'SKYA-842MH', lengthM: 2.54, minTestG: 12, maxTestG: 35, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.74, tipAction: 0.86, recommendedPE: [0.8, 1.8], priceMult: 1.06 },
    { baseId: 'fav_skyline_tz_m', id: 'fav_skyline_tz_842h', suffix: 'SKYA-842H', lengthM: 2.54, minTestG: 16, maxTestG: 52, powerClass: 'heavy', powerLabel: 'Heavy', stiffness: 0.84, tipAction: 0.86, recommendedPE: [1.2, 2.2], priceMult: 1.12 },
    // Favorite Rapid (flagship, Pikemaster.ua) — already has 2.13m 2-10
    { baseId: 'fav_rapid_l', id: 'fav_rapid_662ul', suffix: 'RPD-662UL', lengthM: 1.98, minTestG: 0.8, maxTestG: 6, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.36, tipAction: 0.84, recommendedPE: [0.2, 0.5], priceMult: 0.95 },
    { baseId: 'fav_rapid_l', id: 'fav_rapid_762ml', suffix: 'RPD-762ML', lengthM: 2.29, minTestG: 4, maxTestG: 16, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.56, tipAction: 0.84, recommendedPE: [0.5, 1.0], priceMult: 1.08 },
    { baseId: 'fav_rapid_l', id: 'fav_rapid_802m', suffix: 'RPD-802M', lengthM: 2.44, minTestG: 7, maxTestG: 24, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.66, tipAction: 0.84, recommendedPE: [0.8, 1.4], priceMult: 1.15 },
    // Daiwa Presso Trout Spin (mid, Ebisu.ge) — already has 1.80m 0.5-4
    { baseId: 'dw_presso_xul', id: 'dw_presso_562nano', suffix: '562XXUL', lengthM: 1.68, minTestG: 0.2, maxTestG: 2.0, powerClass: 'nano', powerLabel: 'Nano', stiffness: 0.16, tipAction: 0.58, recommendedPE: [0.1, 0.25], priceMult: 0.96 },
    { baseId: 'dw_presso_xul', id: 'dw_presso_622ul', suffix: '622UL', lengthM: 1.88, minTestG: 0.8, maxTestG: 6, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.30, tipAction: 0.66, recommendedPE: [0.2, 0.5], priceMult: 1.05 },
    { baseId: 'dw_presso_xul', id: 'dw_presso_662l', suffix: '662L', lengthM: 1.98, minTestG: 1.5, maxTestG: 9, powerClass: 'light', powerLabel: 'Light', stiffness: 0.38, tipAction: 0.68, recommendedPE: [0.3, 0.6], priceMult: 1.10 },
    // Daiwa Crossfire UL (budget, Ebisu.ge) — already has 2.10m 1-7
    { baseId: 'dw_crossfire_ul', id: 'dw_crossfire_602xul', suffix: '602XUL', lengthM: 1.83, minTestG: 0.5, maxTestG: 4, powerClass: 'micro', powerLabel: 'Micro', stiffness: 0.24, tipAction: 0.66, recommendedPE: [0.2, 0.4], priceMult: 0.94 },
    { baseId: 'dw_crossfire_ul', id: 'dw_crossfire_762l', suffix: '762L', lengthM: 2.29, minTestG: 3, maxTestG: 14, powerClass: 'light', powerLabel: 'Light', stiffness: 0.44, tipAction: 0.70, recommendedPE: [0.4, 0.8], priceMult: 1.08 },
    { baseId: 'dw_crossfire_ul', id: 'dw_crossfire_802ml', suffix: '802ML', lengthM: 2.44, minTestG: 5, maxTestG: 21, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.54, tipAction: 0.72, recommendedPE: [0.6, 1.2], priceMult: 1.16 },
    { baseId: 'dw_crossfire_ul', id: 'dw_crossfire_802m', suffix: '802M', lengthM: 2.44, minTestG: 7, maxTestG: 28, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.64, tipAction: 0.74, recommendedPE: [0.8, 1.5], priceMult: 1.22 },
    // Daiwa Ninja X Spin (mid, Ebisu.ge) — already has 2.40m 5-20
    { baseId: 'dw_ninja_x_ml', id: 'dw_ninja_x_702ul', suffix: '702UL', lengthM: 2.10, minTestG: 1, maxTestG: 8, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.34, tipAction: 0.74, recommendedPE: [0.3, 0.6], priceMult: 0.92 },
    { baseId: 'dw_ninja_x_ml', id: 'dw_ninja_x_742l', suffix: '742L', lengthM: 2.24, minTestG: 3, maxTestG: 15, powerClass: 'light', powerLabel: 'Light', stiffness: 0.44, tipAction: 0.74, recommendedPE: [0.4, 0.8], priceMult: 0.96 },
    { baseId: 'dw_ninja_x_ml', id: 'dw_ninja_x_802m', suffix: '802M', lengthM: 2.44, minTestG: 8, maxTestG: 32, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.64, tipAction: 0.76, recommendedPE: [0.8, 1.5], priceMult: 1.07 },
    { baseId: 'dw_ninja_x_ml', id: 'dw_ninja_x_902mh', suffix: '902MH', lengthM: 2.74, minTestG: 15, maxTestG: 48, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.76, tipAction: 0.76, recommendedPE: [1.0, 2.0], priceMult: 1.16 },
    // Daiwa Tatula XT (mid, Ebisu.ge) — already has 2.18m 7-21
    { baseId: 'dw_tatula_xt_m', id: 'dw_tatula_xt_662l', suffix: '662L', lengthM: 1.98, minTestG: 3, maxTestG: 12, powerClass: 'light', powerLabel: 'Light', stiffness: 0.46, tipAction: 0.78, recommendedPE: [0.4, 0.8], priceMult: 0.94 },
    { baseId: 'dw_tatula_xt_m', id: 'dw_tatula_xt_6102ml', suffix: '6102ML', lengthM: 2.08, minTestG: 4, maxTestG: 16, powerClass: 'medium_light', powerLabel: 'Medium Light', stiffness: 0.56, tipAction: 0.80, recommendedPE: [0.6, 1.2], priceMult: 0.97 },
    { baseId: 'dw_tatula_xt_m', id: 'dw_tatula_xt_722mh', suffix: '722MH', lengthM: 2.18, minTestG: 10, maxTestG: 35, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.78, tipAction: 0.80, recommendedPE: [1.0, 2.0], priceMult: 1.08 },
    { baseId: 'dw_tatula_xt_m', id: 'dw_tatula_xt_742h', suffix: '742H', lengthM: 2.24, minTestG: 14, maxTestG: 48, powerClass: 'heavy', powerLabel: 'Heavy', stiffness: 0.86, tipAction: 0.80, recommendedPE: [1.5, 2.5], priceMult: 1.14 },
    // Tict Ice Cube (flagship, Pikemaster.ua) — already has 2.06m 0.1-3.5
    { baseId: 'tict_icecube_69f', id: 'tict_icecube_69p', suffix: 'IC-69P-Sis', lengthM: 2.06, minTestG: 0.1, maxTestG: 7, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.34, tipAction: 0.90, recommendedPE: [0.15, 0.4], priceMult: 1.04 },
    { baseId: 'tict_icecube_69f', id: 'tict_icecube_74pt', suffix: 'IC-74PT-Sis', lengthM: 2.24, minTestG: 0.8, maxTestG: 9, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.40, tipAction: 0.88, recommendedPE: [0.2, 0.5], priceMult: 1.08 },
    { baseId: 'tict_icecube_69f', id: 'tict_icecube_79t', suffix: 'IC-79T-Sis', lengthM: 2.36, minTestG: 1, maxTestG: 12, powerClass: 'light', powerLabel: 'Light', stiffness: 0.46, tipAction: 0.88, recommendedPE: [0.3, 0.6], priceMult: 1.12 },
    // Shimano Poison Adrena (flagship, Pikemaster.ua) — already has 2.08m 5-15
    { baseId: 'sh_poison_adrena_m', id: 'sh_poison_adrena_264ul', suffix: '264UL-2', lengthM: 1.93, minTestG: 1.5, maxTestG: 8, powerClass: 'ultralight', powerLabel: 'Ultralight', stiffness: 0.40, tipAction: 0.84, recommendedPE: [0.3, 0.6], priceMult: 0.95 },
    { baseId: 'sh_poison_adrena_m', id: 'sh_poison_adrena_270m', suffix: '270M-2', lengthM: 2.13, minTestG: 7, maxTestG: 24, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.68, tipAction: 0.84, recommendedPE: [0.8, 1.5], priceMult: 1.05 },
    { baseId: 'sh_poison_adrena_m', id: 'sh_poison_adrena_172mh', suffix: '172MH-2', lengthM: 2.18, minTestG: 10, maxTestG: 35, powerClass: 'medium_heavy', powerLabel: 'Medium Heavy', stiffness: 0.78, tipAction: 0.84, recommendedPE: [1.0, 2.0], priceMult: 1.10 },
    // Favorite Shard (mid, Pikemaster.ua) — already has 2.13m 10-32
    { baseId: 'fav_shard_mh', id: 'fav_shard_702m', suffix: 'SRD-702M', lengthM: 2.13, minTestG: 7, maxTestG: 24, powerClass: 'medium', powerLabel: 'Medium', stiffness: 0.66, tipAction: 0.83, recommendedPE: [0.8, 1.5], priceMult: 0.95 },
    { baseId: 'fav_shard_mh', id: 'fav_shard_702h', suffix: 'SRD-702H', lengthM: 2.13, minTestG: 14, maxTestG: 42, powerClass: 'heavy', powerLabel: 'Heavy', stiffness: 0.84, tipAction: 0.83, recommendedPE: [1.2, 2.5], priceMult: 1.06 },
    { baseId: 'fav_shard_mh', id: 'fav_shard_742xh', suffix: 'SRD-742XH', lengthM: 2.24, minTestG: 20, maxTestG: 65, powerClass: 'extra_heavy', powerLabel: 'Extra Heavy', stiffness: 0.92, tipAction: 0.82, recommendedPE: [1.5, 3.0], priceMult: 1.14 },
  ];

  return extras.flatMap((e) => {
    const base = map.get(e.baseId);
    if (!base) return [];
    const priceJpy = Math.round(base.priceJpy * e.priceMult);
    const shortP = POWER_SHORT[e.powerClass];
    return [
      {
        ...base,
        id: e.id,
        name: `${base.modelGroup.replace(`${base.brand} `, '')} ${e.suffix}`,
        variantLabel: `${e.lengthM.toFixed(2)}m · ${fmtTest(e.minTestG, e.maxTestG)} (${shortP})`,
        powerClass: e.powerClass,
        powerLabel: e.powerLabel,
        lengthM: e.lengthM,
        minTestG: e.minTestG,
        maxTestG: e.maxTestG,
        stiffness: e.stiffness,
        tipAction: e.tipAction,
        recommendedPE: e.recommendedPE,
        priceJpy,
        priceFc: jpyToFc(priceJpy),
        description: `${base.modelGroup} ${e.suffix} (${e.lengthM.toFixed(2)}m, ${fmtTest(e.minTestG, e.maxTestG)}) from ${base.shopSource}.`,
      },
    ];
  });
}

export const RODS: RodSpec[] = [...BASE_RODS, ...buildExtraRodVariants(BASE_RODS)];

// ==================== SPINNING REELS (METEORI.GE · EBISU.GE · DIGITAKA) ====================
const BASE_REELS: ReelSpec[] = [
  // BUDGET
  {
    id: 'sh_sienna_2000',
    modelGroup: 'Shimano Sienna FG',
    variantLabel: '2000',
    brand: 'Shimano',
    size: 2000,
    name: 'Sienna 2000 FG',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(98),
    priceFc: gelToFc(98),
    tier: 'budget',
    sensitivity: 0.40,
    optimalMaxWeightG: 10,
    maxDragKg: 4.0,
    gearRatio: 5.0,
    retrieveCmPerTurn: 66,
    lightWeightCastFactor: 0.99,
    wearResistance: 0.68,
    description: 'Affordable starter spinning reel from Meteori.ge (98 GEL). Soft feel, great first reel.',
  },
  {
    id: 'sh_sienna_1000',
    modelGroup: 'Shimano Sienna FG',
    variantLabel: '1000',
    brand: 'Shimano',
    size: 1000,
    name: 'Sienna 1000 FG',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(95),
    priceFc: gelToFc(95),
    tier: 'budget',
    sensitivity: 0.39,
    optimalMaxWeightG: 5,
    maxDragKg: 3.0,
    gearRatio: 5.0,
    retrieveCmPerTurn: 61,
    lightWeightCastFactor: 1.03,
    wearResistance: 0.62,
    description: 'Compact starter 1000 Sienna reel (95 GEL) for nano & micro perch rigs.',
  },
  {
    id: 'fav_sapphire_2500s',
    modelGroup: 'Favorite Sapphire',
    variantLabel: '2500S',
    brand: 'Favorite',
    size: 2500,
    name: 'Sapphire 2500S',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(125),
    priceFc: gelToFc(125),
    tier: 'budget',
    sensitivity: 0.48,
    optimalMaxWeightG: 16,
    maxDragKg: 6.0,
    gearRatio: 5.2,
    retrieveCmPerTurn: 72,
    lightWeightCastFactor: 0.97,
    wearResistance: 0.86,
    description: 'Shallow-spool Georgian UL/Light favorite at Meteori.ge (125 GEL). Clean thin-PE lay.',
  },
  {
    id: 'dw_ninja_2500',
    modelGroup: 'Daiwa Ninja LT',
    variantLabel: '2500',
    brand: 'Daiwa',
    size: 2500,
    name: 'Ninja LT 2500',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(138),
    priceFc: gelToFc(138),
    tier: 'budget',
    sensitivity: 0.50,
    optimalMaxWeightG: 20,
    maxDragKg: 10.0,
    gearRatio: 5.3,
    retrieveCmPerTurn: 75,
    lightWeightCastFactor: 0.96,
    wearResistance: 0.95,
    description: 'Tough Digigear LT reel stocked at Ebisu.ge (138 GEL). Smooth ATD drag for perch & pike.',
  },
  {
    id: 'dw_ninja_4000',
    modelGroup: 'Daiwa Ninja LT',
    variantLabel: '4000',
    brand: 'Daiwa',
    size: 4000,
    name: 'Ninja LT 4000',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(152),
    priceFc: gelToFc(152),
    tier: 'budget',
    sensitivity: 0.51,
    optimalMaxWeightG: 45,
    maxDragKg: 12.0,
    gearRatio: 5.2,
    retrieveCmPerTurn: 82,
    lightWeightCastFactor: 0.86,
    wearResistance: 1.45,
    description: 'Budget Daiwa LT 4000 reel (152 GEL) for medium-heavy pike lures.',
  },
  {
    id: 'sh_sedona_1000',
    modelGroup: 'Shimano Sedona',
    variantLabel: '1000',
    brand: 'Shimano',
    size: 1000,
    name: 'Sedona 1000',
    shopSource: 'Digitaka',
    priceJpy: 7800,
    priceFc: jpyToFc(7800),
    tier: 'budget',
    sensitivity: 0.44,
    optimalMaxWeightG: 5,
    maxDragKg: 3.0,
    gearRatio: 5.0,
    retrieveCmPerTurn: 64,
    lightWeightCastFactor: 1.04,
    wearResistance: 0.65,
    description: 'Entry Shimano 1000 reel. Great for nano/micro lures, muted gear feel, wears fast if overloaded.',
  },
  {
    id: 'sh_sedona_2500',
    modelGroup: 'Shimano Sedona',
    variantLabel: '2500',
    brand: 'Shimano',
    size: 2500,
    name: 'Sedona 2500',
    shopSource: 'Digitaka',
    priceJpy: 8600,
    priceFc: jpyToFc(8600),
    tier: 'budget',
    sensitivity: 0.46,
    optimalMaxWeightG: 18,
    maxDragKg: 9.0,
    gearRatio: 5.0,
    retrieveCmPerTurn: 73,
    lightWeightCastFactor: 0.96,
    wearResistance: 0.9,
    description: 'Reliable budget Shimano 2500 reel for light jigs & perch cranks.',
  },
  {
    id: 'dw_revros_2000',
    modelGroup: 'Daiwa Revros LT',
    variantLabel: '2000S',
    brand: 'Daiwa',
    size: 2000,
    name: 'Revros LT 2000S',
    shopSource: 'Digitaka',
    priceJpy: 8200,
    priceFc: jpyToFc(8200),
    tier: 'budget',
    sensitivity: 0.46,
    optimalMaxWeightG: 12,
    maxDragKg: 5.0,
    gearRatio: 5.2,
    retrieveCmPerTurn: 68,
    lightWeightCastFactor: 1.0,
    wearResistance: 0.78,
    description: 'Budget Daiwa LT 2000 shallow-spool reel. Affordable finesse starter with softer feedback.',
  },
  {
    id: 'sh_sahara_2500',
    modelGroup: 'Shimano Sahara',
    variantLabel: '2500',
    brand: 'Shimano',
    size: 2500,
    name: 'Sahara 2500',
    shopSource: 'Digitaka',
    priceJpy: 10500,
    priceFc: jpyToFc(10500),
    tier: 'budget',
    sensitivity: 0.50,
    optimalMaxWeightG: 20,
    maxDragKg: 9.0,
    gearRatio: 5.0,
    retrieveCmPerTurn: 73,
    lightWeightCastFactor: 0.96,
    wearResistance: 0.95,
    description: 'Workhorse budget 2500 reel for light & ML spinning. Modest tactile feedback.',
  },
  {
    id: 'dw_legalis_3000',
    modelGroup: 'Daiwa Legalis LT',
    variantLabel: '3000',
    brand: 'Daiwa',
    size: 3000,
    name: 'Legalis LT 3000-CXH',
    shopSource: 'Digitaka',
    priceJpy: 11900,
    priceFc: jpyToFc(11900),
    tier: 'budget',
    sensitivity: 0.52,
    optimalMaxWeightG: 32,
    maxDragKg: 10.0,
    gearRatio: 5.3,
    retrieveCmPerTurn: 78,
    lightWeightCastFactor: 0.92,
    wearResistance: 1.12,
    description: 'Zaion V budget 3000 reel for medium spoons & pike hardbaits.',
  },

  // MID-RANGE
  {
    id: 'sh_ultegra_2500',
    modelGroup: 'Shimano Ultegra',
    variantLabel: '2500',
    brand: 'Shimano',
    size: 2500,
    name: 'Ultegra 2500',
    shopSource: 'Digitaka',
    priceJpy: 19500,
    priceFc: jpyToFc(19500),
    tier: 'mid',
    sensitivity: 0.74,
    optimalMaxWeightG: 22,
    maxDragKg: 9.0,
    gearRatio: 5.3,
    retrieveCmPerTurn: 78,
    lightWeightCastFactor: 0.98,
    wearResistance: 1.25,
    description: 'MicroModule II gearing in a crisp mid-range 2500 chassis. Clear line feedback.',
  },
  {
    id: 'sh_ultegra_4000',
    modelGroup: 'Shimano Ultegra',
    variantLabel: '4000',
    brand: 'Shimano',
    size: 4000,
    name: 'Ultegra 4000',
    shopSource: 'Digitaka',
    priceJpy: 21500,
    priceFc: jpyToFc(21500),
    tier: 'mid',
    sensitivity: 0.75,
    optimalMaxWeightG: 48,
    maxDragKg: 11.0,
    gearRatio: 5.3,
    retrieveCmPerTurn: 87,
    lightWeightCastFactor: 0.88,
    wearResistance: 1.65,
    description: 'Stronger 4000 Ultegra chassis with MicroModule II torque for pike hardbaits & spoons.',
  },
  {
    id: 'dw_caldia_3000',
    modelGroup: 'Daiwa Caldia LT',
    variantLabel: '3000',
    brand: 'Daiwa',
    size: 3000,
    name: 'Caldia LT 3000',
    shopSource: 'Digitaka',
    priceJpy: 25800,
    priceFc: jpyToFc(25800),
    tier: 'mid',
    sensitivity: 0.78,
    optimalMaxWeightG: 35,
    maxDragKg: 10.0,
    gearRatio: 5.2,
    retrieveCmPerTurn: 77,
    lightWeightCastFactor: 0.94,
    wearResistance: 1.38,
    description: 'Monocoque Zaion V body with smooth ATD drag and sharp vibration transfer.',
  },
  {
    id: 'sh_stradic_4000',
    modelGroup: 'Shimano Stradic',
    variantLabel: '4000',
    brand: 'Shimano',
    size: 4000,
    name: 'Stradic 4000',
    shopSource: 'Digitaka',
    priceJpy: 27400,
    priceFc: jpyToFc(27400),
    tier: 'mid',
    sensitivity: 0.76,
    optimalMaxWeightG: 55,
    maxDragKg: 11.0,
    gearRatio: 5.3,
    retrieveCmPerTurn: 87,
    lightWeightCastFactor: 0.87,
    wearResistance: 1.75,
    description: 'Hagane Gear 4000 powerhouse for heavy pike spoons & jerkbaits.',
  },
  {
    id: 'dw_prorex_mq_3000',
    modelGroup: 'Daiwa Prorex MQ LT',
    variantLabel: '3000',
    brand: 'Daiwa',
    size: 3000,
    name: 'Prorex MQ LT 3000',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(545),
    priceFc: gelToFc(545),
    tier: 'mid',
    sensitivity: 0.82,
    optimalMaxWeightG: 42,
    maxDragKg: 12.0,
    gearRatio: 5.2,
    retrieveCmPerTurn: 77,
    lightWeightCastFactor: 0.93,
    wearResistance: 1.85,
    description: 'Ebisu.ge predator specialist (545 GEL). Monocoque aluminum pike chassis with crisp feel.',
  },
  {
    id: 'sh_stradic_sw_6000',
    modelGroup: 'Shimano Stradic SW',
    variantLabel: '6000',
    brand: 'Shimano',
    size: 6000,
    name: 'Stradic SW 6000',
    shopSource: 'Digitaka',
    priceJpy: 36500,
    priceFc: jpyToFc(36500),
    tier: 'mid',
    sensitivity: 0.72,
    optimalMaxWeightG: 100,
    maxDragKg: 13.0,
    gearRatio: 5.7,
    retrieveCmPerTurn: 103,
    lightWeightCastFactor: 0.78,
    wearResistance: 2.8,
    description: 'Heavy-duty 6000 reel built for big swimbaits and trophy pike.',
  },

  // FLAGSHIP
  {
    id: 'sh_vanford_2000',
    modelGroup: 'Shimano Vanford',
    variantLabel: 'C2000S',
    brand: 'Shimano',
    size: 2000,
    name: 'Vanford C2000S',
    shopSource: 'Digitaka',
    priceJpy: 33500,
    priceFc: jpyToFc(33500),
    tier: 'flagship',
    sensitivity: 0.94,
    optimalMaxWeightG: 12,
    maxDragKg: 3.0,
    gearRatio: 5.1,
    retrieveCmPerTurn: 69,
    lightWeightCastFactor: 1.07,
    wearResistance: 1.15,
    description: 'Featherweight MGL rotor UL/Micro specialist. Ultra-low startup inertia & crisp bite feel.',
  },
  {
    id: 'sh_vanford_2500',
    modelGroup: 'Shimano Vanford',
    variantLabel: '2500S',
    brand: 'Shimano',
    size: 2500,
    name: 'Vanford 2500S',
    shopSource: 'Digitaka',
    priceJpy: 35200,
    priceFc: jpyToFc(35200),
    tier: 'flagship',
    sensitivity: 0.95,
    optimalMaxWeightG: 20,
    maxDragKg: 4.0,
    gearRatio: 5.1,
    retrieveCmPerTurn: 75,
    lightWeightCastFactor: 1.03,
    wearResistance: 1.32,
    description: 'Ultralight MGL 2500 chassis for sharp Light-game jigging and sensitive perch bites.',
  },
  {
    id: 'sh_twinpower_4000',
    modelGroup: 'Shimano Twin Power',
    variantLabel: '4000M',
    brand: 'Shimano',
    size: 4000,
    name: 'Twin Power 4000M',
    shopSource: 'Digitaka',
    priceJpy: 56000,
    priceFc: jpyToFc(56000),
    tier: 'flagship',
    sensitivity: 0.95,
    optimalMaxWeightG: 65,
    maxDragKg: 11.0,
    gearRatio: 5.3,
    retrieveCmPerTurn: 87,
    lightWeightCastFactor: 0.9,
    wearResistance: 2.35,
    description: 'Full-metal rigid Hagane body for zero flex under giant Lisi pike.',
  },
  {
    id: 'dw_airity_2500',
    modelGroup: 'Daiwa Airity LT',
    variantLabel: '2500S',
    brand: 'Daiwa',
    size: 2500,
    name: 'Airity LT 2500S',
    shopSource: 'Digitaka',
    priceJpy: 58000,
    priceFc: jpyToFc(58000),
    tier: 'flagship',
    sensitivity: 0.98,
    optimalMaxWeightG: 20,
    maxDragKg: 5.0,
    gearRatio: 5.1,
    retrieveCmPerTurn: 72,
    lightWeightCastFactor: 1.04,
    wearResistance: 1.45,
    description: 'Magnesium Monocoque flagship finesse reel. Transmits the tiniest perch breath to your hand.',
  },
  {
    id: 'dw_certate_sw_8000',
    modelGroup: 'Daiwa Certate SW',
    variantLabel: '8000',
    brand: 'Daiwa',
    size: 8000,
    name: 'Certate SW 8000',
    shopSource: 'Digitaka',
    priceJpy: 72000,
    priceFc: jpyToFc(72000),
    tier: 'flagship',
    sensitivity: 0.92,
    optimalMaxWeightG: 160,
    maxDragKg: 25.0,
    gearRatio: 4.8,
    retrieveCmPerTurn: 108,
    lightWeightCastFactor: 0.72,
    wearResistance: 4.5,
    description: 'Flagship MQ aluminum 8000 beast for extra-heavy swimbaits and monster predators.',
  },
  {
    id: 'sh_stella_3000',
    modelGroup: 'Shimano Stella',
    variantLabel: 'C3000',
    brand: 'Shimano',
    size: 3000,
    name: 'Stella C3000',
    shopSource: 'Digitaka',
    priceJpy: 94000,
    priceFc: jpyToFc(94000),
    tier: 'flagship',
    sensitivity: 1.0,
    optimalMaxWeightG: 38,
    maxDragKg: 9.0,
    gearRatio: 5.1,
    retrieveCmPerTurn: 75,
    lightWeightCastFactor: 0.98,
    wearResistance: 2.1,
    description: 'Shimano pinnacle flagship with InfinityLoop & zero-play silky gearing. Peak tactile fidelity.',
  },
  // ==================== EXPANDED REELS (PIKEMASTER.UA · EBISU.GE · METEORI.GE) ====================
  {
    id: 'ryobi_ecusima_2000',
    modelGroup: 'Ryobi Ecusima',
    variantLabel: '2000',
    brand: 'Ryobi',
    size: 2000,
    name: 'Ecusima 2000Vi',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(145),
    priceFc: gelToFc(145),
    tier: 'budget',
    sensitivity: 0.48,
    optimalMaxWeightG: 14,
    maxDragKg: 5.0,
    gearRatio: 5.1,
    retrieveCmPerTurn: 68,
    lightWeightCastFactor: 0.96,
    wearResistance: 0.92,
    description: 'Classic bulletproof workhorse from Meteori.ge. Smooth drag for the price.',
  },
  {
    id: 'ryobi_ecusima_3000',
    modelGroup: 'Ryobi Ecusima',
    variantLabel: '3000',
    brand: 'Ryobi',
    size: 3000,
    name: 'Ecusima 3000Vi',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(155),
    priceFc: gelToFc(155),
    tier: 'budget',
    sensitivity: 0.49,
    optimalMaxWeightG: 26,
    maxDragKg: 5.5,
    gearRatio: 5.0,
    retrieveCmPerTurn: 72,
    lightWeightCastFactor: 0.90,
    wearResistance: 1.15,
    description: 'Tough 3000 Ryobi Ecusima ready for Lisi Lake spoons and pike cranks.',
  },
  {
    id: 'ryobi_zauber_2000',
    modelGroup: 'Ryobi Zauber',
    variantLabel: '2000',
    brand: 'Ryobi',
    size: 2000,
    name: 'Zauber 2000',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(275),
    priceFc: gelToFc(275),
    tier: 'mid',
    sensitivity: 0.67,
    optimalMaxWeightG: 20,
    maxDragKg: 5.5,
    gearRatio: 5.1,
    retrieveCmPerTurn: 69,
    lightWeightCastFactor: 0.97,
    wearResistance: 1.65,
    description: 'Full-metal worm-shaft classic from Meteori.ge with exceptional line lay.',
  },
  {
    id: 'ryobi_zauber_4000',
    modelGroup: 'Ryobi Zauber',
    variantLabel: '4000',
    brand: 'Ryobi',
    size: 4000,
    name: 'Zauber 4000',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(295),
    priceFc: gelToFc(295),
    tier: 'mid',
    sensitivity: 0.68,
    optimalMaxWeightG: 45,
    maxDragKg: 7.0,
    gearRatio: 5.0,
    retrieveCmPerTurn: 78,
    lightWeightCastFactor: 0.85,
    wearResistance: 2.1,
    description: 'Heavy-duty alloy Zauber 4000 built to winch stubborn reed-edge pike.',
  },
  {
    id: 'dw_crossfire_lt_2000',
    modelGroup: 'Daiwa Crossfire LT',
    variantLabel: '2000',
    brand: 'Daiwa',
    size: 2000,
    name: 'Crossfire LT 2000',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(148),
    priceFc: gelToFc(148),
    tier: 'budget',
    sensitivity: 0.49,
    optimalMaxWeightG: 12,
    maxDragKg: 5.0,
    gearRatio: 5.2,
    retrieveCmPerTurn: 68,
    lightWeightCastFactor: 1.0,
    wearResistance: 0.84,
    description: 'Lightweight LT composite reel from Ebisu.ge for everyday perch fishing.',
  },
  {
    id: 'dw_crossfire_lt_3000',
    modelGroup: 'Daiwa Crossfire LT',
    variantLabel: '3000-C',
    brand: 'Daiwa',
    size: 3000,
    name: 'Crossfire LT 3000-C',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(162),
    priceFc: gelToFc(162),
    tier: 'budget',
    sensitivity: 0.50,
    optimalMaxWeightG: 24,
    maxDragKg: 10.0,
    gearRatio: 5.3,
    retrieveCmPerTurn: 80,
    lightWeightCastFactor: 0.91,
    wearResistance: 0.98,
    description: 'ATD drag Crossfire 3000-C offering strong drag power on a budget.',
  },
  {
    id: 'dw_fuego_lt_2500',
    modelGroup: 'Daiwa Fuego LT',
    variantLabel: '2500D',
    brand: 'Daiwa',
    size: 2500,
    name: 'Fuego LT 2500D',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(315),
    priceFc: gelToFc(315),
    tier: 'mid',
    sensitivity: 0.76,
    optimalMaxWeightG: 24,
    maxDragKg: 10.0,
    gearRatio: 5.3,
    retrieveCmPerTurn: 75,
    lightWeightCastFactor: 0.99,
    wearResistance: 1.55,
    description: 'Magsealed Zaion V body from Ebisu.ge — silky smooth & weather-sealed.',
  },
  {
    id: 'dw_fuego_lt_4000',
    modelGroup: 'Daiwa Fuego LT',
    variantLabel: '4000-CP',
    brand: 'Daiwa',
    size: 4000,
    name: 'Fuego LT 4000-CP',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(340),
    priceFc: gelToFc(340),
    tier: 'mid',
    sensitivity: 0.77,
    optimalMaxWeightG: 48,
    maxDragKg: 12.0,
    gearRatio: 5.2,
    retrieveCmPerTurn: 82,
    lightWeightCastFactor: 0.87,
    wearResistance: 1.85,
    description: 'High-torque Magsealed 4000 Fuego tailored for heavy spoons & big pike.',
  },
  {
    id: 'sh_miravel_c2000s',
    modelGroup: 'Shimano Miravel',
    variantLabel: 'C2000S',
    brand: 'Shimano',
    size: 2000,
    name: 'Miravel C2000S',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(4850),
    priceFc: uahToFc(4850),
    tier: 'mid',
    sensitivity: 0.79,
    optimalMaxWeightG: 14,
    maxDragKg: 3.0,
    gearRatio: 5.0,
    retrieveCmPerTurn: 66,
    lightWeightCastFactor: 1.04,
    wearResistance: 1.38,
    description: 'CI4+ Magnumlite rotor from Pikemaster.ua. Featherlight micro-jig start-up inertia.',
  },
  {
    id: 'sh_miravel_2500s',
    modelGroup: 'Shimano Miravel',
    variantLabel: '2500S',
    brand: 'Shimano',
    size: 2500,
    name: 'Miravel 2500S',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(5150),
    priceFc: uahToFc(5150),
    tier: 'mid',
    sensitivity: 0.80,
    optimalMaxWeightG: 24,
    maxDragKg: 4.0,
    gearRatio: 5.0,
    retrieveCmPerTurn: 73,
    lightWeightCastFactor: 1.0,
    wearResistance: 1.48,
    description: 'Balanced CI4+ 2500S spinning reel with SilentDrive quietness.',
  },
  {
    id: 'sh_soare_xr_c2000',
    modelGroup: 'Shimano Soare XR',
    variantLabel: 'C2000SSPG',
    brand: 'Shimano',
    size: 2000,
    name: 'Soare XR C2000SSPG',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(9600),
    priceFc: uahToFc(9600),
    tier: 'flagship',
    sensitivity: 0.94,
    optimalMaxWeightG: 9,
    maxDragKg: 3.0,
    gearRatio: 4.6,
    retrieveCmPerTurn: 62,
    lightWeightCastFactor: 1.09,
    wearResistance: 1.45,
    description: 'Ultra-shallow nano-jig specialist from Pikemaster.ua with silky low-gear drag.',
  },
  {
    id: 'dw_gekkabijin_2000',
    modelGroup: 'Daiwa Gekkabijin LT',
    variantLabel: 'LT 2000S',
    brand: 'Daiwa',
    size: 2000,
    name: 'Gekkabijin LT 2000S',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(10400),
    priceFc: uahToFc(10400),
    tier: 'flagship',
    sensitivity: 0.95,
    optimalMaxWeightG: 10,
    maxDragKg: 5.0,
    gearRatio: 5.2,
    retrieveCmPerTurn: 68,
    lightWeightCastFactor: 1.08,
    wearResistance: 1.55,
    description: 'Moonlight-black & crimson finesse jewel from Pikemaster.ua.',
  },
  {
    id: 'sh_vanquish_c2000s',
    modelGroup: 'Shimano Vanquish FC',
    variantLabel: 'C2000S',
    brand: 'Shimano',
    size: 2000,
    name: 'Vanquish C2000S FC',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(21800),
    priceFc: uahToFc(21800),
    tier: 'flagship',
    sensitivity: 0.98,
    optimalMaxWeightG: 14,
    maxDragKg: 3.0,
    gearRatio: 5.1,
    retrieveCmPerTurn: 69,
    lightWeightCastFactor: 1.11,
    wearResistance: 1.65,
    description: 'Ultra-light magnesium MGL flagship — zero start-up resistance for passive perch bites.',
  },
  {
    id: 'sh_twinpower_2500s',
    modelGroup: 'Shimano 24 Twin Power',
    variantLabel: '2500S',
    brand: 'Shimano',
    size: 2500,
    name: '24 Twin Power 2500S',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(17900),
    priceFc: uahToFc(17900),
    tier: 'flagship',
    sensitivity: 0.96,
    optimalMaxWeightG: 30,
    maxDragKg: 4.0,
    gearRatio: 5.1,
    retrieveCmPerTurn: 75,
    lightWeightCastFactor: 1.02,
    wearResistance: 2.6,
    description: 'Hagane metal body 24 Twin Power combining brute longevity & silky sensitivity.',
  },
  {
    id: 'sh_twinpower_4000pg',
    modelGroup: 'Shimano 24 Twin Power',
    variantLabel: '4000PG',
    brand: 'Shimano',
    size: 4000,
    name: '24 Twin Power 4000PG',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(19200),
    priceFc: uahToFc(19200),
    tier: 'flagship',
    sensitivity: 0.95,
    optimalMaxWeightG: 58,
    maxDragKg: 11.0,
    gearRatio: 4.4,
    retrieveCmPerTurn: 72,
    lightWeightCastFactor: 0.88,
    wearResistance: 3.4,
    description: 'Power-gear 4000PG tank built for monster pike hunts & heavy jigs.',
  },
  {
    id: 'sh_vanford_2500s',
    modelGroup: 'Shimano Vanford',
    variantLabel: '2500SHG',
    brand: 'Shimano',
    size: 2500,
    name: 'Vanford 2500SHG',
    shopSource: 'Pikemaster.ua',
    priceJpy: uahToJpy(9750),
    priceFc: uahToFc(9750),
    tier: 'mid',
    sensitivity: 0.88,
    optimalMaxWeightG: 22,
    maxDragKg: 4.0,
    gearRatio: 6.0,
    retrieveCmPerTurn: 89,
    lightWeightCastFactor: 1.03,
    wearResistance: 1.52,
    description: 'High-gear CI4+ finesse legend from Pikemaster.ua with razor-fast rotor response.',
  },
];

interface ExtraReelSpec {
  baseId: string;
  id: string;
  variantLabel: string;
  size: number;
  priceMult: number;
  gearRatio?: number;
}

const REEL_SIZE_DEFAULTS: Record<number, { optG: number; drag: number; retCm: number; lightF: number; wear: number }> = {
  500: { optG: 3.5, drag: 2.0, retCm: 54, lightF: 1.12, wear: 0.65 },
  1000: { optG: 6, drag: 3.0, retCm: 62, lightF: 1.07, wear: 0.78 },
  2000: { optG: 12, drag: 4.0, retCm: 68, lightF: 1.03, wear: 0.96 },
  2500: { optG: 22, drag: 7.0, retCm: 75, lightF: 0.99, wear: 1.25 },
  3000: { optG: 32, drag: 9.0, retCm: 82, lightF: 0.93, wear: 1.55 },
  4000: { optG: 50, drag: 11.0, retCm: 86, lightF: 0.84, wear: 2.1 },
  5000: { optG: 68, drag: 12.0, retCm: 92, lightF: 0.78, wear: 2.65 },
  6000: { optG: 95, drag: 14.0, retCm: 98, lightF: 0.74, wear: 3.2 },
  8000: { optG: 150, drag: 20.0, retCm: 108, lightF: 0.70, wear: 4.2 },
  10000: { optG: 210, drag: 25.0, retCm: 116, lightF: 0.66, wear: 5.0 },
};

function buildExtraReelVariants(baseReels: ReelSpec[]): ReelSpec[] {
  const map = new Map(baseReels.map((r) => [r.id, r]));
  const extras: ExtraReelSpec[] = [
    // Shimano Sienna FG — has 1000, 2000
    { baseId: 'sh_sienna_2000', id: 'sh_sienna_2500', variantLabel: '2500', size: 2500, priceMult: 1.05 },
    { baseId: 'sh_sienna_2000', id: 'sh_sienna_3000', variantLabel: 'C3000', size: 3000, priceMult: 1.11 },
    { baseId: 'sh_sienna_2000', id: 'sh_sienna_4000', variantLabel: '4000', size: 4000, priceMult: 1.18 },
    // Favorite Sapphire — has 2500S
    { baseId: 'fav_sapphire_2500s', id: 'fav_sapphire_1000s', variantLabel: '1000S', size: 1000, priceMult: 0.92 },
    { baseId: 'fav_sapphire_2500s', id: 'fav_sapphire_2000s', variantLabel: '2000S', size: 2000, priceMult: 0.96 },
    { baseId: 'fav_sapphire_2500s', id: 'fav_sapphire_3000s', variantLabel: '3000S', size: 3000, priceMult: 1.06 },
    { baseId: 'fav_sapphire_2500s', id: 'fav_sapphire_4000', variantLabel: '4000', size: 4000, priceMult: 1.14 },
    // Daiwa Ninja LT — has 2500, 4000
    { baseId: 'dw_ninja_2500', id: 'dw_ninja_1000', variantLabel: '1000', size: 1000, priceMult: 0.90 },
    { baseId: 'dw_ninja_2500', id: 'dw_ninja_2000', variantLabel: '2000', size: 2000, priceMult: 0.95 },
    { baseId: 'dw_ninja_2500', id: 'dw_ninja_3000', variantLabel: '3000-C', size: 3000, priceMult: 1.06 },
    { baseId: 'dw_ninja_2500', id: 'dw_ninja_5000', variantLabel: '5000-C', size: 5000, priceMult: 1.22 },
    // Shimano Sedona — has 1000, 2500
    { baseId: 'sh_sedona_2500', id: 'sh_sedona_2000s', variantLabel: 'C2000S', size: 2000, priceMult: 0.96 },
    { baseId: 'sh_sedona_2500', id: 'sh_sedona_c3000', variantLabel: 'C3000', size: 3000, priceMult: 1.06 },
    { baseId: 'sh_sedona_2500', id: 'sh_sedona_4000', variantLabel: '4000', size: 4000, priceMult: 1.14 },
    { baseId: 'sh_sedona_2500', id: 'sh_sedona_c5000', variantLabel: 'C5000XG', size: 5000, priceMult: 1.22, gearRatio: 6.2 },
    // Daiwa Revros LT — has 2000S
    { baseId: 'dw_revros_2000', id: 'dw_revros_1000', variantLabel: '1000', size: 1000, priceMult: 0.94 },
    { baseId: 'dw_revros_2000', id: 'dw_revros_2500', variantLabel: '2500', size: 2500, priceMult: 1.06 },
    { baseId: 'dw_revros_2000', id: 'dw_revros_3000', variantLabel: '3000-C', size: 3000, priceMult: 1.12 },
    { baseId: 'dw_revros_2000', id: 'dw_revros_4000', variantLabel: '4000-C', size: 4000, priceMult: 1.20 },
    // Shimano Sahara — has 2500
    { baseId: 'sh_sahara_2500', id: 'sh_sahara_1000', variantLabel: '1000', size: 1000, priceMult: 0.92 },
    { baseId: 'sh_sahara_2500', id: 'sh_sahara_c2000s', variantLabel: 'C2000S', size: 2000, priceMult: 0.96 },
    { baseId: 'sh_sahara_2500', id: 'sh_sahara_c3000', variantLabel: 'C3000', size: 3000, priceMult: 1.05 },
    { baseId: 'sh_sahara_2500', id: 'sh_sahara_4000', variantLabel: '4000', size: 4000, priceMult: 1.13 },
    { baseId: 'sh_sahara_2500', id: 'sh_sahara_c5000', variantLabel: 'C5000XG', size: 5000, priceMult: 1.21, gearRatio: 6.2 },
    // Daiwa Legalis LT — has 3000
    { baseId: 'dw_legalis_3000', id: 'dw_legalis_1000', variantLabel: '1000', size: 1000, priceMult: 0.88 },
    { baseId: 'dw_legalis_3000', id: 'dw_legalis_2000', variantLabel: '2000', size: 2000, priceMult: 0.92 },
    { baseId: 'dw_legalis_3000', id: 'dw_legalis_2500', variantLabel: '2500', size: 2500, priceMult: 0.96 },
    { baseId: 'dw_legalis_3000', id: 'dw_legalis_4000', variantLabel: '4000-C', size: 4000, priceMult: 1.08 },
    { baseId: 'dw_legalis_3000', id: 'dw_legalis_5000', variantLabel: '5000-C', size: 5000, priceMult: 1.16 },
    // Shimano Ultegra — has 2500, 4000
    { baseId: 'sh_ultegra_2500', id: 'sh_ultegra_1000', variantLabel: '1000', size: 1000, priceMult: 0.92 },
    { baseId: 'sh_ultegra_2500', id: 'sh_ultegra_c2000s', variantLabel: 'C2000S', size: 2000, priceMult: 0.96 },
    { baseId: 'sh_ultegra_2500', id: 'sh_ultegra_c3000', variantLabel: 'C3000', size: 3000, priceMult: 1.05 },
    { baseId: 'sh_ultegra_2500', id: 'sh_ultegra_c5000', variantLabel: 'C5000XG', size: 5000, priceMult: 1.20, gearRatio: 6.2 },
    // Daiwa Caldia LT — has 3000
    { baseId: 'dw_caldia_3000', id: 'dw_caldia_1000s', variantLabel: 'LT 1000S', size: 1000, priceMult: 0.90 },
    { baseId: 'dw_caldia_3000', id: 'dw_caldia_2000s', variantLabel: 'LT 2000S', size: 2000, priceMult: 0.93 },
    { baseId: 'dw_caldia_3000', id: 'dw_caldia_2500s', variantLabel: 'LT 2500S', size: 2500, priceMult: 0.96 },
    { baseId: 'dw_caldia_3000', id: 'dw_caldia_4000c', variantLabel: 'LT 4000-C', size: 4000, priceMult: 1.07 },
    // Shimano Stradic — has 4000
    { baseId: 'sh_stradic_4000', id: 'sh_stradic_c2000s', variantLabel: 'C2000S', size: 2000, priceMult: 0.89 },
    { baseId: 'sh_stradic_4000', id: 'sh_stradic_2500s', variantLabel: '2500S', size: 2500, priceMult: 0.92 },
    { baseId: 'sh_stradic_4000', id: 'sh_stradic_c3000', variantLabel: 'C3000', size: 3000, priceMult: 0.96 },
    { baseId: 'sh_stradic_4000', id: 'sh_stradic_c5000', variantLabel: 'C5000XG', size: 5000, priceMult: 1.07, gearRatio: 6.2 },
    // Daiwa Prorex MQ LT — has 3000
    { baseId: 'dw_prorex_mq_3000', id: 'dw_prorex_mq_2000', variantLabel: '2000D', size: 2000, priceMult: 0.92 },
    { baseId: 'dw_prorex_mq_3000', id: 'dw_prorex_mq_2500', variantLabel: '2500D', size: 2500, priceMult: 0.96 },
    { baseId: 'dw_prorex_mq_3000', id: 'dw_prorex_mq_4000', variantLabel: '4000D-C', size: 4000, priceMult: 1.08 },
    // Shimano Stradic SW — has 6000
    { baseId: 'sh_stradic_sw_6000', id: 'sh_stradic_sw_4000', variantLabel: '4000HG', size: 4000, priceMult: 0.88, gearRatio: 5.8 },
    { baseId: 'sh_stradic_sw_6000', id: 'sh_stradic_sw_5000', variantLabel: '5000PG', size: 5000, priceMult: 0.94, gearRatio: 4.6 },
    { baseId: 'sh_stradic_sw_6000', id: 'sh_stradic_sw_8000', variantLabel: '8000HG', size: 8000, priceMult: 1.12, gearRatio: 5.6 },
    // Shimano Vanford — has C2000S, 2500S, 2500SHG
    { baseId: 'sh_vanford_2500', id: 'sh_vanford_1000', variantLabel: '1000', size: 1000, priceMult: 0.93 },
    { baseId: 'sh_vanford_2500', id: 'sh_vanford_c3000', variantLabel: 'C3000', size: 3000, priceMult: 1.04 },
    { baseId: 'sh_vanford_2500', id: 'sh_vanford_4000', variantLabel: '4000', size: 4000, priceMult: 1.12 },
    // Shimano Twin Power — has 4000M
    { baseId: 'sh_twinpower_4000', id: 'sh_twinpower_c2000s', variantLabel: 'C2000S', size: 2000, priceMult: 0.90 },
    { baseId: 'sh_twinpower_4000', id: 'sh_twinpower_2500', variantLabel: '2500S', size: 2500, priceMult: 0.93 },
    { baseId: 'sh_twinpower_4000', id: 'sh_twinpower_c3000', variantLabel: 'C3000', size: 3000, priceMult: 0.96 },
    { baseId: 'sh_twinpower_4000', id: 'sh_twinpower_c5000', variantLabel: 'C5000XG', size: 5000, priceMult: 1.06, gearRatio: 6.2 },
    // Daiwa Airity LT — has 2500S
    { baseId: 'dw_airity_2500', id: 'dw_airity_1000', variantLabel: 'LT 1000S-P', size: 1000, priceMult: 0.94 },
    { baseId: 'dw_airity_2500', id: 'dw_airity_2000', variantLabel: 'LT 2000S-P', size: 2000, priceMult: 0.97 },
    { baseId: 'dw_airity_2500', id: 'dw_airity_3000', variantLabel: 'LT 3000-H', size: 3000, priceMult: 1.05, gearRatio: 5.7 },
    { baseId: 'dw_airity_2500', id: 'dw_airity_4000', variantLabel: 'LT 4000-XH', size: 4000, priceMult: 1.11, gearRatio: 6.2 },
    // Daiwa Certate SW — has 8000
    { baseId: 'dw_certate_sw_8000', id: 'dw_certate_sw_5000', variantLabel: '5000-H', size: 5000, priceMult: 0.88, gearRatio: 5.7 },
    { baseId: 'dw_certate_sw_8000', id: 'dw_certate_sw_6000', variantLabel: '6000-P', size: 6000, priceMult: 0.94, gearRatio: 4.9 },
    { baseId: 'dw_certate_sw_8000', id: 'dw_certate_sw_10000', variantLabel: '10000-H', size: 10000, priceMult: 1.08, gearRatio: 5.8 },
    // Shimano Stella — has C3000
    { baseId: 'sh_stella_3000', id: 'sh_stella_1000', variantLabel: '1000SSPG', size: 1000, priceMult: 0.93 },
    { baseId: 'sh_stella_3000', id: 'sh_stella_c2000s', variantLabel: 'C2000S', size: 2000, priceMult: 0.95 },
    { baseId: 'sh_stella_3000', id: 'sh_stella_2500s', variantLabel: '2500S', size: 2500, priceMult: 0.98 },
    { baseId: 'sh_stella_3000', id: 'sh_stella_4000', variantLabel: '4000M', size: 4000, priceMult: 1.06 },
    { baseId: 'sh_stella_3000', id: 'sh_stella_c5000', variantLabel: 'C5000XG', size: 5000, priceMult: 1.12, gearRatio: 6.2 },
    // Ryobi Ecusima — has 2000, 3000
    { baseId: 'ryobi_ecusima_2000', id: 'ryobi_ecusima_1000', variantLabel: '1000', size: 1000, priceMult: 0.94 },
    { baseId: 'ryobi_ecusima_2000', id: 'ryobi_ecusima_4000', variantLabel: '4000', size: 4000, priceMult: 1.14 },
    { baseId: 'ryobi_ecusima_2000', id: 'ryobi_ecusima_5000', variantLabel: '5000', size: 5000, priceMult: 1.24 },
    // Ryobi Zauber — has 2000, 4000
    { baseId: 'ryobi_zauber_2000', id: 'ryobi_zauber_1000', variantLabel: '1000', size: 1000, priceMult: 0.94 },
    { baseId: 'ryobi_zauber_2000', id: 'ryobi_zauber_3000', variantLabel: '3000', size: 3000, priceMult: 1.04 },
    // Daiwa Crossfire LT — has 2000, 3000-C
    { baseId: 'dw_crossfire_lt_2000', id: 'dw_crossfire_lt_1000', variantLabel: '1000', size: 1000, priceMult: 0.94 },
    { baseId: 'dw_crossfire_lt_2000', id: 'dw_crossfire_lt_2500', variantLabel: '2500', size: 2500, priceMult: 1.05 },
    { baseId: 'dw_crossfire_lt_2000', id: 'dw_crossfire_lt_4000', variantLabel: '4000-C', size: 4000, priceMult: 1.18 },
    // Daiwa Fuego LT — has 2500D, 4000-CP
    { baseId: 'dw_fuego_lt_2500', id: 'dw_fuego_lt_1000', variantLabel: '1000D', size: 1000, priceMult: 0.92 },
    { baseId: 'dw_fuego_lt_2500', id: 'dw_fuego_lt_2000', variantLabel: '2000D', size: 2000, priceMult: 0.95 },
    { baseId: 'dw_fuego_lt_2500', id: 'dw_fuego_lt_3000', variantLabel: '3000D-C', size: 3000, priceMult: 1.04 },
    // Shimano Miravel — has C2000S, 2500S
    { baseId: 'sh_miravel_2500s', id: 'sh_miravel_1000', variantLabel: '1000', size: 1000, priceMult: 0.90 },
    { baseId: 'sh_miravel_2500s', id: 'sh_miravel_c3000', variantLabel: 'C3000', size: 3000, priceMult: 1.05 },
    { baseId: 'sh_miravel_2500s', id: 'sh_miravel_4000', variantLabel: '4000', size: 4000, priceMult: 1.13 },
    // Shimano Soare XR — has C2000SSPG
    { baseId: 'sh_soare_xr_c2000', id: 'sh_soare_xr_500', variantLabel: '500SPG', size: 500, priceMult: 0.94 },
    { baseId: 'sh_soare_xr_c2000', id: 'sh_soare_xr_1000', variantLabel: '1000SSPG', size: 1000, priceMult: 0.97 },
    { baseId: 'sh_soare_xr_c2000', id: 'sh_soare_xr_c2500s', variantLabel: 'C2500S', size: 2500, priceMult: 1.06, gearRatio: 5.3 },
    // Daiwa Gekkabijin LT — has LT 2000S
    { baseId: 'dw_gekkabijin_2000', id: 'dw_gekkabijin_500', variantLabel: 'LT 500S', size: 500, priceMult: 0.93 },
    { baseId: 'dw_gekkabijin_2000', id: 'dw_gekkabijin_1000', variantLabel: 'LT 1000S', size: 1000, priceMult: 0.96 },
    { baseId: 'dw_gekkabijin_2000', id: 'dw_gekkabijin_2500', variantLabel: 'LT 2500S', size: 2500, priceMult: 1.06 },
    // Shimano Vanquish FC — has C2000S
    { baseId: 'sh_vanquish_c2000s', id: 'sh_vanquish_1000', variantLabel: '1000SSSPG', size: 1000, priceMult: 0.97 },
    { baseId: 'sh_vanquish_c2000s', id: 'sh_vanquish_2500s', variantLabel: '2500S', size: 2500, priceMult: 1.04 },
    { baseId: 'sh_vanquish_c2000s', id: 'sh_vanquish_c3000', variantLabel: 'C3000', size: 3000, priceMult: 1.08 },
    { baseId: 'sh_vanquish_c2000s', id: 'sh_vanquish_4000', variantLabel: '4000MHG', size: 4000, priceMult: 1.14, gearRatio: 5.7 },
    // Shimano 24 Twin Power — has 2500S, 4000PG
    { baseId: 'sh_twinpower_2500s', id: 'sh_24tp_c2000s', variantLabel: 'C2000S', size: 2000, priceMult: 0.96 },
    { baseId: 'sh_twinpower_2500s', id: 'sh_24tp_c3000', variantLabel: 'C3000', size: 3000, priceMult: 1.04 },
    { baseId: 'sh_twinpower_2500s', id: 'sh_24tp_c5000', variantLabel: 'C5000XG', size: 5000, priceMult: 1.14, gearRatio: 6.2 },
  ];

  return extras.flatMap((e) => {
    const base = map.get(e.baseId);
    if (!base) return [];
    const d = REEL_SIZE_DEFAULTS[e.size] ?? REEL_SIZE_DEFAULTS[2500];
    const priceJpy = Math.round(base.priceJpy * e.priceMult);
    const tierWearMult = base.tier === 'flagship' ? 1.45 : base.tier === 'mid' ? 1.18 : 0.85;
    const tierDragMult = base.tier === 'flagship' ? 1.15 : base.tier === 'mid' ? 1.05 : 0.9;
    return [
      {
        ...base,
        id: e.id,
        name: `${base.modelGroup.replace(`${base.brand} `, '')} ${e.variantLabel}`,
        variantLabel: e.variantLabel,
        size: e.size,
        priceJpy,
        priceFc: jpyToFc(priceJpy),
        optimalMaxWeightG: d.optG,
        maxDragKg: Number((d.drag * tierDragMult).toFixed(1)),
        gearRatio: e.gearRatio ?? base.gearRatio,
        retrieveCmPerTurn: d.retCm,
        lightWeightCastFactor: d.lightF,
        wearResistance: Number((d.wear * tierWearMult).toFixed(2)),
        description: `${base.modelGroup} ${e.variantLabel} (size ${e.size}, drag ${(d.drag * tierDragMult).toFixed(1)}kg) from ${base.shopSource}.`,
      },
    ];
  });
}

export const REELS: ReelSpec[] = [...BASE_REELS, ...buildExtraReelVariants(BASE_REELS)];

// ==================== PE BRAIDS ====================
export const BRAIDS: BraidSpec[] = [
  // BUDGET 4-STRAND
  {
    id: 'sh_pitbull4_04',
    brand: 'Shimano',
    series: 'Pitbull 4',
    shopSource: 'Meteori.ge',
    pe: 0.4,
    label: 'Pitbull 4 #0.4',
    priceJpy: 1200,
    priceFc: jpyToFc(1200),
    tier: 'budget',
    sensitivity: 0.48,
    diameterMm: 0.104,
    breakKg: 3.9,
    weightPer100mG: 0.85,
    castDrag: 0.34,
  },
  {
    id: 'sh_pitbull4_08',
    brand: 'Shimano',
    series: 'Pitbull 4',
    shopSource: 'Meteori.ge',
    pe: 0.8,
    label: 'Pitbull 4 #0.8',
    priceJpy: 1250,
    priceFc: jpyToFc(1250),
    tier: 'budget',
    sensitivity: 0.46,
    diameterMm: 0.148,
    breakKg: 7.4,
    weightPer100mG: 1.7,
    castDrag: 0.66,
  },
  {
    id: 'sh_pitbull4_15',
    brand: 'Shimano',
    series: 'Pitbull 4',
    shopSource: 'Digitaka',
    pe: 1.5,
    label: 'Pitbull 4 #1.5',
    priceJpy: 1350,
    priceFc: jpyToFc(1350),
    tier: 'budget',
    sensitivity: 0.44,
    diameterMm: 0.205,
    breakKg: 13.5,
    weightPer100mG: 3.2,
    castDrag: 1.24,
  },
  {
    id: 'sh_pitbull4_30',
    brand: 'Shimano',
    series: 'Pitbull 4',
    shopSource: 'Digitaka',
    pe: 3.0,
    label: 'Pitbull 4 #3.0',
    priceJpy: 1500,
    priceFc: jpyToFc(1500),
    tier: 'budget',
    sensitivity: 0.40,
    diameterMm: 0.285,
    breakKg: 23.0,
    weightPer100mG: 6.4,
    castDrag: 2.45,
  },

  // MID-RANGE 8-STRAND
  {
    id: 'dw_gekka_02',
    brand: 'Daiwa',
    series: 'Gekkabijin Dura Sensor',
    shopSource: 'Ebisu.ge',
    pe: 0.2,
    label: 'Gekkabijin #0.2',
    priceJpy: 2600,
    priceFc: jpyToFc(2600),
    tier: 'mid',
    sensitivity: 0.78,
    diameterMm: 0.074,
    breakKg: 2.1,
    weightPer100mG: 0.42,
    castDrag: 0.18,
  },
  {
    id: 'ygk_upgrade_06',
    brand: 'YGK',
    series: 'X-Braid Upgrade X8',
    shopSource: 'Ebisu.ge',
    pe: 0.6,
    label: 'X-Braid X8 #0.6',
    priceJpy: 2900,
    priceFc: jpyToFc(2900),
    tier: 'mid',
    sensitivity: 0.80,
    diameterMm: 0.128,
    breakKg: 6.3,
    weightPer100mG: 1.25,
    castDrag: 0.46,
  },
  {
    id: 'ygk_upgrade_10',
    brand: 'YGK',
    series: 'X-Braid Upgrade X8',
    shopSource: 'Digitaka',
    pe: 1.0,
    label: 'X-Braid X8 #1.0',
    priceJpy: 2950,
    priceFc: jpyToFc(2950),
    tier: 'mid',
    sensitivity: 0.78,
    diameterMm: 0.165,
    breakKg: 10.0,
    weightPer100mG: 2.1,
    castDrag: 0.78,
  },
  {
    id: 'ygk_upgrade_20',
    brand: 'YGK',
    series: 'X-Braid Upgrade X8',
    shopSource: 'Digitaka',
    pe: 2.0,
    label: 'X-Braid X8 #2.0',
    priceJpy: 3100,
    priceFc: jpyToFc(3100),
    tier: 'mid',
    sensitivity: 0.75,
    diameterMm: 0.235,
    breakKg: 18.0,
    weightPer100mG: 4.2,
    castDrag: 1.55,
  },
  {
    id: 'ygk_upgrade_40',
    brand: 'YGK',
    series: 'X-Braid Upgrade X8',
    shopSource: 'Digitaka',
    pe: 4.0,
    label: 'X-Braid X8 #4.0',
    priceJpy: 3600,
    priceFc: jpyToFc(3600),
    tier: 'mid',
    sensitivity: 0.70,
    diameterMm: 0.33,
    breakKg: 31.0,
    weightPer100mG: 8.5,
    castDrag: 3.1,
  },

  // FLAGSHIP ULTRA-SENSITIVE JDM BRAIDS
  {
    id: 'vr_finesse_01',
    brand: 'Varivas',
    series: 'Avani SW Finesse X8',
    shopSource: 'Digitaka',
    pe: 0.1,
    label: 'Avani Finesse #0.1',
    priceJpy: 5800,
    priceFc: jpyToFc(5800),
    tier: 'flagship',
    sensitivity: 1.0,
    diameterMm: 0.052,
    breakKg: 1.35,
    weightPer100mG: 0.22,
    castDrag: 0.09,
  },
  {
    id: 'vr_finesse_03',
    brand: 'Varivas',
    series: 'Avani SW Finesse X8',
    shopSource: 'Digitaka',
    pe: 0.3,
    label: 'Avani Finesse #0.3',
    priceJpy: 5400,
    priceFc: jpyToFc(5400),
    tier: 'flagship',
    sensitivity: 1.0,
    diameterMm: 0.09,
    breakKg: 3.4,
    weightPer100mG: 0.64,
    castDrag: 0.23,
  },
  {
    id: 'ygk_bornrush_05',
    brand: 'YGK',
    series: 'Bornrush WX8',
    shopSource: 'Digitaka',
    pe: 0.5,
    label: 'Bornrush WX8 #0.5',
    priceJpy: 6200,
    priceFc: jpyToFc(6200),
    tier: 'flagship',
    sensitivity: 0.98,
    diameterMm: 0.117,
    breakKg: 5.4,
    weightPer100mG: 1.05,
    castDrag: 0.36,
  },
  {
    id: 'ygk_bornrush_08',
    brand: 'YGK',
    series: 'Bornrush WX8',
    shopSource: 'Digitaka',
    pe: 0.8,
    label: 'Bornrush WX8 #0.8',
    priceJpy: 6200,
    priceFc: jpyToFc(6200),
    tier: 'flagship',
    sensitivity: 0.96,
    diameterMm: 0.148,
    breakKg: 8.2,
    weightPer100mG: 1.65,
    castDrag: 0.56,
  },
  {
    id: 'ygk_bornrush_10',
    brand: 'YGK',
    series: 'Bornrush WX8',
    shopSource: 'Digitaka',
    pe: 1.0,
    label: 'Bornrush WX8 #1.0',
    priceJpy: 6200,
    priceFc: jpyToFc(6200),
    tier: 'flagship',
    sensitivity: 0.95,
    diameterMm: 0.165,
    breakKg: 10.5,
    weightPer100mG: 2.05,
    castDrag: 0.72,
  },
  {
    id: 'vr_smp_50',
    brand: 'Varivas',
    series: 'Avani Casting SMP',
    shopSource: 'Digitaka',
    pe: 5.0,
    label: 'Avani SMP #5.0',
    priceJpy: 9800,
    priceFc: jpyToFc(9800),
    tier: 'flagship',
    sensitivity: 0.90,
    diameterMm: 0.37,
    breakKg: 38.0,
    weightPer100mG: 10.4,
    castDrag: 3.7,
  },
  {
    id: 'vr_smp_80',
    brand: 'Varivas',
    series: 'Avani Casting SMP',
    shopSource: 'Digitaka',
    pe: 8.0,
    label: 'Avani SMP #8.0',
    priceJpy: 11200,
    priceFc: jpyToFc(11200),
    tier: 'flagship',
    sensitivity: 0.86,
    diameterMm: 0.47,
    breakKg: 56.0,
    weightPer100mG: 16.5,
    castDrag: 5.9,
  },
];

export const LEADERS: LeaderSpec[] = [
  {
    id: 'none',
    name: 'No Leader (Direct Braid)',
    shopSource: 'Meteori.ge',
    priceFc: 0,
    category: 'none',
    diameterMm: 0,
    breakKg: 99,
    stealthFactor: 0.82,
    pikeBiteOffChance: 0.88,
    finessePenalty: 1.0,
    description: 'Zero stretch, visible in clear water, almost certain pike bite-off.',
  },
  {
    id: 'fluoro_thin',
    name: 'Fluorocarbon 0.16mm',
    shopSource: 'Ebisu.ge',
    priceFc: 55,
    category: 'fluorocarbon',
    diameterMm: 0.16,
    breakKg: 2.6,
    stealthFactor: 1.32,
    pikeBiteOffChance: 0.68,
    finessePenalty: 1.0,
    description: 'Nearly invisible + shock-absorbing stretch for perch. High pike bite-off risk.',
  },
  {
    id: 'fluoro_med',
    name: 'Fluorocarbon 0.28mm',
    shopSource: 'Ebisu.ge',
    priceFc: 85,
    category: 'fluorocarbon',
    diameterMm: 0.28,
    breakKg: 6.4,
    stealthFactor: 1.2,
    pikeBiteOffChance: 0.42,
    finessePenalty: 0.96,
    description: 'Balanced fluoro with shock cushion. Still vulnerable to razor-toothed pike.',
  },
  {
    id: 'fluoro_heavy',
    name: 'Fluorocarbon 0.55mm',
    shopSource: 'Digitaka',
    priceFc: 145,
    category: 'fluorocarbon',
    diameterMm: 0.55,
    breakKg: 17.5,
    stealthFactor: 1.05,
    pikeBiteOffChance: 0.14,
    finessePenalty: 0.82,
    description: 'Thick shock-leader fluoro that resists many pike teeth while keeping stretch.',
  },
  {
    id: 'string_light',
    name: 'String (Steel) 0.20mm',
    shopSource: 'Meteori.ge',
    priceFc: 65,
    category: 'string_steel',
    diameterMm: 0.2,
    breakKg: 8.0,
    stealthFactor: 0.72,
    pikeBiteOffChance: 0.0,
    finessePenalty: 0.88,
    description: '100% Pike bite-proof wire string. Only spooks passive & smaller fish.',
  },
  {
    id: 'string_heavy',
    name: 'String (Titanium) 0.40mm',
    shopSource: 'Ebisu.ge',
    priceFc: 160,
    category: 'string_steel',
    diameterMm: 0.4,
    breakKg: 24.0,
    stealthFactor: 0.62,
    pikeBiteOffChance: 0.0,
    finessePenalty: 0.74,
    description: 'Heavy bite-proof titanium leader for trophy pike. Only spooks passive & smaller fish.',
  },
];

// ==================== LURES (SOFTBAITS = 10-PACK · HARDBAITS & SPOONS = 1 PC) ====================
export const LURES: LureSpec[] = [
  // SOFTBAITS (10-PACKS WITH DURABILITY!)
  {
    id: 'sb_mt_larva',
    brand: 'M.T. Baits',
    name: 'Nano Larva 1.1"',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(7),
    priceFc: gelToFc(7),
    packSize: 10,
    category: 'softbait',
    weightG: 0.25,
    lengthMm: 28,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.07,
    aeroFactor: 0.78,
    supportsRig: true,
    defaultColorId: 'violet_lox',
    colorHex: '#6d28d9',
    speciesAffinity: { perch: 1.55, pike: 0.08 },
    description: '10-pack Meteori.ge micro-jig legend (7 GEL). Unbeatable on schooling small perch with 0.3–1g jigs.',
  },
  {
    id: 'sb_cf_angry_spin',
    brand: 'Crazy Fish',
    name: 'Angry Spin 1.5"',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(8),
    priceFc: gelToFc(8),
    packSize: 10,
    category: 'softbait',
    weightG: 0.5,
    lengthMm: 38,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.09,
    aeroFactor: 0.8,
    supportsRig: true,
    defaultColorId: 'motor_oil',
    colorHex: '#5c4d18',
    speciesAffinity: { perch: 1.5, pike: 0.14 },
    description: '10-pack Ebisu.ge curly-tail grub (8 GEL). Fluttering micro-tail wakes up passive perch.',
  },
  {
    id: 'sb_cf_polaris',
    brand: 'Crazy Fish',
    name: 'Polaris 1.8"',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(11),
    priceFc: gelToFc(11),
    packSize: 10,
    category: 'softbait',
    weightG: 0.65,
    lengthMm: 45,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.1,
    aeroFactor: 0.82,
    supportsRig: true,
    defaultColorId: 'violet_lox',
    colorHex: '#6d28d9',
    speciesAffinity: { perch: 1.52, pike: 0.16 },
    description: '10-pack Ebisu.ge bestseller slug (11 GEL). Insane micro-jig & dropshot action on Lisi perch.',
  },
  {
    id: 'sb_fishup_ajiscale',
    brand: 'FishUp',
    name: 'Aji Scale 1.6"',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(12),
    priceFc: gelToFc(12),
    packSize: 10,
    category: 'softbait',
    weightG: 0.55,
    lengthMm: 41,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.09,
    aeroFactor: 0.81,
    supportsRig: true,
    defaultColorId: 'chartreuse_acid',
    colorHex: '#bef264',
    speciesAffinity: { perch: 1.46, pike: 0.15 },
    description: '10-pack ribbed finesse shad from Ebisu.ge (12 GEL). Micro-vibrations for picky perch.',
  },
  {
    id: 'sb_cf_vibrofat',
    brand: 'Crazy Fish',
    name: 'Vibro Fat 2.8"',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(10),
    priceFc: gelToFc(10),
    packSize: 10,
    category: 'softbait',
    weightG: 2.6,
    lengthMm: 71,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.14,
    aeroFactor: 0.86,
    supportsRig: true,
    defaultColorId: 'motor_oil',
    colorHex: '#a3e635',
    speciesAffinity: { perch: 1.32, pike: 0.55 },
    description: '10-pack chunky paddle-tail from Ebisu.ge (10 GEL). Targets big Lisi perch & occasional pike.',
  },
  {
    id: 'sb_nano_worm',
    brand: 'Reins',
    name: 'Aji Ringer Worm 1.2"',
    shopSource: 'Digitaka',
    priceJpy: 780,
    priceFc: jpyToFc(780),
    packSize: 10,
    category: 'softbait',
    weightG: 0.3,
    lengthMm: 30,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.08,
    aeroFactor: 0.78,
    supportsRig: true,
    defaultColorId: 'bubblegum_pink',
    colorHex: '#f472b6',
    speciesAffinity: { perch: 1.52, pike: 0.08 },
    description: '10-pack JDM scent-infused nano worm for tiny jigs & lazy perch.',
  },
  {
    id: 'sb_finesse_shad',
    brand: 'Keitech',
    name: 'Swing Impact 2.5"',
    shopSource: 'Digitaka',
    priceJpy: 920,
    priceFc: jpyToFc(920),
    packSize: 10,
    category: 'softbait',
    weightG: 1.4,
    lengthMm: 62,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.12,
    aeroFactor: 0.84,
    supportsRig: true,
    defaultColorId: 'watermelon_gp',
    colorHex: '#3f6212',
    speciesAffinity: { perch: 1.38, pike: 0.48 },
    description: '10-pack legendary Keitech ribbed swimbait. Killer for big perch on slow stepped jigs.',
  },
  {
    id: 'sb_craw',
    brand: 'Crazy Fish',
    name: 'Nimble Craw 2.5"',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(12),
    priceFc: gelToFc(12),
    packSize: 10,
    category: 'softbait',
    weightG: 3.0,
    lengthMm: 66,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.14,
    aeroFactor: 0.8,
    supportsRig: true,
    defaultColorId: 'cola_pepper',
    colorHex: '#78350f',
    speciesAffinity: { perch: 1.32, pike: 0.32 },
    description: '10-pack flapping creature craw (12 GEL). Deadly on Texas/Carolina/Cheburashka with long pauses.',
  },
  {
    id: 'sb_big_swimbait',
    brand: 'Keitech',
    name: 'Fat Swing Impact 6.8"',
    shopSource: 'Digitaka',
    priceJpy: 1450,
    priceFc: jpyToFc(1450),
    packSize: 10,
    category: 'softbait',
    weightG: 36.0,
    lengthMm: 172,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.24,
    aeroFactor: 0.82,
    supportsRig: true,
    defaultColorId: 'perch_stripe',
    colorHex: '#22c55e',
    speciesAffinity: { perch: 0.05, pike: 1.25 },
    description: '10-pack giant soft swimbait for trophy pike (note: pike still favor hardbaits/spoons over jigs!).',
  },

  // SPOONS (1 PC EACH)
  {
    id: 'spoon_veduta_25',
    brand: 'Veduta',
    name: 'Grace Area Spoon 2.5g',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(9),
    priceFc: gelToFc(9),
    packSize: 1,
    category: 'spoon',
    weightG: 2.5,
    lengthMm: 28,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.35,
    aeroFactor: 1.14,
    supportsRig: false,
    defaultColorId: 'copper_brass',
    colorHex: '#b45309',
    speciesAffinity: { perch: 1.32, pike: 0.35 },
    description: 'Georgian Ebisu.ge Veduta micro-spoon (9 GEL). Smooth wobble for perch & curious small pike.',
  },
  {
    id: 'spoon_micro',
    brand: 'Yarie',
    name: 'Dexter Micro Spoon 1.5g',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(14),
    priceFc: gelToFc(14),
    packSize: 1,
    category: 'spoon',
    weightG: 1.5,
    lengthMm: 24,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.32,
    aeroFactor: 1.12,
    supportsRig: false,
    defaultColorId: 'gold_black',
    colorHex: '#eab308',
    speciesAffinity: { perch: 1.35, pike: 0.25 },
    description: 'Meteori.ge Yarie area spoon (14 GEL). Tiny brass flutter built for Nano/Micro rods.',
  },
  {
    id: 'spoon_smith_pure',
    brand: 'Smith',
    name: 'Pure Spoon 5g',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(21),
    priceFc: gelToFc(21),
    packSize: 1,
    category: 'spoon',
    weightG: 5.0,
    lengthMm: 40,
    buoyancy: 'sinking',
    baseSinkRateMs: 0.56,
    aeroFactor: 1.18,
    supportsRig: false,
    defaultColorId: 'ayu_natural',
    colorHex: '#cbd5e1',
    speciesAffinity: { perch: 1.18, pike: 0.95 },
    description: 'Classic Japanese Smith Pure spoon from Ebisu.ge (21 GEL). Great bridge between perch & pike.',
  },
  {
    id: 'spoon_pike_18',
    brand: 'SV Fishing',
    name: 'Pike Wobbler Spoon 18g',
    shopSource: 'Meteori.ge',
    priceJpy: gelToJpy(24),
    priceFc: gelToFc(24),
    packSize: 1,
    category: 'spoon',
    weightG: 18.0,
    lengthMm: 78,
    buoyancy: 'sinking',
    baseSinkRateMs: 0.88,
    aeroFactor: 1.18,
    supportsRig: false,
    defaultColorId: 'firetiger',
    colorHex: '#f59e0b',
    speciesAffinity: { perch: 0.28, pike: 1.62 },
    description: 'Wide-thumping pike spoon (24 GEL). Draws rare Lisi pike out of weedlines far better than jigs.',
  },
  {
    id: 'spoon_heavy_36',
    brand: 'Daiwa',
    name: 'Chinook Deep Spoon 36g',
    shopSource: 'Digitaka',
    priceJpy: 1850,
    priceFc: jpyToFc(1850),
    packSize: 1,
    category: 'spoon',
    weightG: 36.0,
    lengthMm: 95,
    buoyancy: 'fast_sinking',
    baseSinkRateMs: 1.3,
    aeroFactor: 1.26,
    supportsRig: false,
    defaultColorId: 'red_head',
    colorHex: '#ef4444',
    speciesAffinity: { perch: 0.1, pike: 1.55 },
    description: 'Heavy aerodynamic spoon reaching deep drop-offs for solo trophy pike.',
  },

  // HARDBAITS (1 PC EACH — TOP PIKE PRODUCERS!)
  {
    id: 'hb_smith_towadi_43f',
    brand: 'Smith',
    name: 'Towadi 43F',
    shopSource: 'Digitaka',
    priceJpy: 1750,
    priceFc: jpyToFc(1750),
    packSize: 1,
    category: 'hardbait',
    weightG: 1.8,
    lengthMm: 43,
    buoyancy: 'floating',
    baseSinkRateMs: -0.75,
    targetRunDepthM: 0.05,
    aeroFactor: 0.9,
    supportsRig: false,
    defaultColorId: 'ayu_natural',
    colorHex: '#cbd5e1',
    speciesAffinity: { perch: 1.32, pike: 0.35, grass_carp: 1.35, european_chub: 1.45 },
    description: 'Tiny JDM floating topwater pencil (1.8g). Subtle surface walk irresistible to chub, perch & daytime grass carp.',
  },
  {
    id: 'hb_chubby_popper_42f',
    brand: 'Jackall',
    name: 'Chubby Popper 42F',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(41),
    priceFc: gelToFc(41),
    packSize: 1,
    category: 'hardbait',
    weightG: 3.3,
    lengthMm: 42,
    buoyancy: 'floating',
    baseSinkRateMs: -0.82,
    targetRunDepthM: 0.05,
    aeroFactor: 0.92,
    supportsRig: false,
    defaultColorId: 'wakasagi',
    colorHex: '#93c5fd',
    speciesAffinity: { perch: 1.36, pike: 0.55, grass_carp: 1.35, european_chub: 1.4 },
    description: 'Compact floating micro-popper (41 GEL at Ebisu.ge). Draws topwater strikes from chub, perch & grass carp.',
  },
  {
    id: 'hb_chubby_38f',
    brand: 'Jackall',
    name: 'Chubby 38F',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(40),
    priceFc: gelToFc(40),
    packSize: 1,
    category: 'hardbait',
    weightG: 4.0,
    lengthMm: 38,
    buoyancy: 'floating',
    baseSinkRateMs: -0.42,
    targetRunDepthM: 1.0,
    aeroFactor: 0.86,
    supportsRig: false,
    defaultColorId: 'ayu_natural',
    colorHex: '#cbd5e1',
    speciesAffinity: { perch: 1.38, pike: 0.72 },
    description: 'Legendary Ebisu.ge floating UL crankbait (40 GEL) — rises on pause, crushes perch & small pike.',
  },
  {
    id: 'hb_tricoroll_45s',
    brand: 'Jackall',
    name: 'Tricoroll Mai 45S',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(42),
    priceFc: gelToFc(42),
    packSize: 1,
    category: 'hardbait',
    weightG: 3.4,
    lengthMm: 45,
    buoyancy: 'sinking',
    baseSinkRateMs: 0.42,
    targetRunDepthM: 1.3,
    aeroFactor: 0.9,
    supportsRig: false,
    defaultColorId: 'wakasagi',
    colorHex: '#93c5fd',
    speciesAffinity: { perch: 1.32, pike: 0.85 },
    description: 'Sinking JDM finesse minnow from Ebisu.ge (42 GEL). Tight darting flash on subtle wrist twitches.',
  },
  {
    id: 'hb_dcontact_50s',
    brand: 'Smith',
    name: 'D-Contact 50S',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(49),
    priceFc: gelToFc(49),
    packSize: 1,
    category: 'hardbait',
    weightG: 4.5,
    lengthMm: 50,
    buoyancy: 'fast_sinking',
    baseSinkRateMs: 0.65,
    targetRunDepthM: 1.8,
    aeroFactor: 0.96,
    supportsRig: false,
    defaultColorId: 'gold_black',
    colorHex: '#eab308',
    speciesAffinity: { perch: 1.25, pike: 1.05 },
    description: 'Heavy-sinking tungsten Smith minnow (49 GEL at Ebisu.ge) — long casts & crisp darting.',
  },
  {
    id: 'hb_popper_f',
    brand: 'Duo',
    name: 'Realis Popper 64 (F)',
    shopSource: 'Digitaka',
    priceJpy: 2100,
    priceFc: jpyToFc(2100),
    packSize: 1,
    category: 'hardbait',
    weightG: 9.0,
    lengthMm: 64,
    buoyancy: 'floating',
    baseSinkRateMs: -0.9,
    targetRunDepthM: 0.05,
    aeroFactor: 0.95,
    supportsRig: false,
    defaultColorId: 'red_head',
    colorHex: '#ef4444',
    speciesAffinity: { perch: 1.12, pike: 1.42 },
    description: 'Surface walker/popper for explosive pike & active perch strikes.',
  },
  {
    id: 'hb_tn60',
    brand: 'Jackall',
    name: 'TN60 Full Tungsten (S)',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(55),
    priceFc: gelToFc(55),
    packSize: 1,
    category: 'hardbait',
    weightG: 12.7,
    lengthMm: 60,
    buoyancy: 'sinking',
    baseSinkRateMs: 0.84,
    aeroFactor: 1.18,
    supportsRig: false,
    defaultColorId: 'perch_stripe',
    colorHex: '#65a30d',
    speciesAffinity: { perch: 0.95, pike: 1.48 },
    description: 'Ebisu.ge lipless tungsten rattler (55 GEL). Casts a mile & calls Lisi pike from deep bowls.',
  },
  {
    id: 'hb_magsquad_115sp',
    brand: 'Jackall',
    name: 'Magsquad 115SP',
    shopSource: 'Ebisu.ge',
    priceJpy: gelToJpy(59),
    priceFc: gelToFc(59),
    packSize: 1,
    category: 'hardbait',
    weightG: 16.0,
    lengthMm: 115,
    buoyancy: 'suspending',
    baseSinkRateMs: 0.0,
    targetRunDepthM: 1.5,
    aeroFactor: 1.0,
    supportsRig: false,
    defaultColorId: 'mat_tiger',
    colorHex: '#a3e635',
    speciesAffinity: { perch: 0.42, pike: 1.78 },
    description: 'Legendary Ebisu.ge suspending pike jerkbait (59 GEL)! Hangs motionless on pauses — #1 Lisi pike killer.',
  },
  {
    id: 'hb_glide_ss',
    brand: 'Megabass',
    name: 'I-Slide 185 Glidebait (SS)',
    shopSource: 'Digitaka',
    priceJpy: 5400,
    priceFc: jpyToFc(5400),
    packSize: 1,
    category: 'hardbait',
    weightG: 62.0,
    lengthMm: 185,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.25,
    targetRunDepthM: 1.5,
    aeroFactor: 0.86,
    supportsRig: false,
    defaultColorId: 'perch_stripe',
    colorHex: '#4ade80',
    speciesAffinity: { perch: 0.04, pike: 1.95 },
    description: 'Slow-sinking JDM S-curve glidebait tailored exclusively for solo trophy pike (60–130cm).',
  },
];

export const RIGS: RigSpec[] = [
  {
    id: 'direct',
    name: 'Direct Snap',
    priceFc: 0,
    hardwareWeightG: 0.1,
    sinkRateMultiplier: 1.0,
    castMultiplier: 1.0,
    bottomHoverM: 0.05,
    requiresSoftbait: false,
    requiresWeight: false,
    speciesBonus: { perch: 1.0, pike: 1.0 },
    description: 'Direct snap clip for spoons and hardbaits.',
  },
  {
    id: 'jighead',
    name: 'Classic Jig Head',
    priceFc: 20,
    hardwareWeightG: 0.3,
    sinkRateMultiplier: 1.0,
    castMultiplier: 1.0,
    bottomHoverM: 0.06,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.15, pike: 0.85 },
    description: 'Fixed hook + lead head for crisp bottom hops and perch jigging.',
  },
  {
    id: 'cheburashka',
    name: 'Cheburashka (Hinged)',
    priceFc: 35,
    hardwareWeightG: 0.4,
    sinkRateMultiplier: 0.98,
    castMultiplier: 1.05,
    bottomHoverM: 0.08,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.28, pike: 0.92 },
    description: 'Articulated hinge weight gives livelier tail action & extra casting distance.',
  },
  {
    id: 'dropshot',
    name: 'Drop Shot Rig',
    priceFc: 45,
    hardwareWeightG: 0.3,
    sinkRateMultiplier: 0.92,
    castMultiplier: 0.88,
    bottomHoverM: 0.45,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.44, pike: 0.35 },
    description: 'Suspends softbait 45cm off bottom while weight rests — deadly on lazy passive perch.',
  },
  {
    id: 'texas',
    name: 'Texas Rig (Weedless)',
    priceFc: 45,
    hardwareWeightG: 0.4,
    sinkRateMultiplier: 0.95,
    castMultiplier: 0.96,
    bottomHoverM: 0.08,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.18, pike: 0.95 },
    description: 'Weedless bullet weight + offset hook — cuts snag risk in half near Lisi reeds!',
  },
  {
    id: 'carolina',
    name: 'Carolina Rig',
    priceFc: 50,
    hardwareWeightG: 0.6,
    sinkRateMultiplier: 0.86,
    castMultiplier: 0.92,
    bottomHoverM: 0.2,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.32, pike: 0.72 },
    description: 'Trailing softbait glides slowly behind sinker for ultra-slow finesse pauses.',
  },
  {
    id: 'jig_rig',
    name: 'Jig Rig',
    priceFc: 40,
    hardwareWeightG: 0.5,
    sinkRateMultiplier: 1.12,
    castMultiplier: 1.08,
    bottomHoverM: 0.12,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.22, pike: 0.78 },
    description: 'Pendulum teardrop sinker for long-cast bottom contact.',
  },
];

export const WEIGHTS: WeightSpec[] = [
  { id: 'w_0', grams: 0, label: '0g (Weightless)', priceFc: 0 },
  { id: 'w_03', grams: 0.3, label: '0.3 g', priceFc: 12 },
  { id: 'w_05', grams: 0.5, label: '0.5 g', priceFc: 12 },
  { id: 'w_07', grams: 0.7, label: '0.7 g', priceFc: 13 },
  { id: 'w_1', grams: 1.0, label: '1.0 g', priceFc: 15 },
  { id: 'w_12', grams: 1.2, label: '1.2 g', priceFc: 15 },
  { id: 'w_15', grams: 1.5, label: '1.5 g', priceFc: 16 },
  { id: 'w_17', grams: 1.7, label: '1.7 g', priceFc: 16 },
  { id: 'w_2', grams: 2.0, label: '2.0 g', priceFc: 17 },
  { id: 'w_35', grams: 3.5, label: '3.5 g', priceFc: 18 },
  { id: 'w_5', grams: 5.0, label: '5 g', priceFc: 18 },
  { id: 'w_7', grams: 7.0, label: '7 g', priceFc: 20 },
  { id: 'w_10', grams: 10.0, label: '10 g', priceFc: 22 },
  { id: 'w_14', grams: 14.0, label: '14 g', priceFc: 25 },
  { id: 'w_20', grams: 20.0, label: '20 g', priceFc: 28 },
  { id: 'w_28', grams: 28.0, label: '28 g', priceFc: 32 },
  { id: 'w_40', grams: 40.0, label: '40 g', priceFc: 38 },
  { id: 'w_60', grams: 60.0, label: '60 g', priceFc: 45 },
  { id: 'w_80', grams: 80.0, label: '80 g', priceFc: 55 },
];

// ==================== LISI LAKE FISH ECOLOGY (PERCH & RARE PIKE ONLY!) ====================
export const FISH_SPECIES: Record<FishSpeciesId, FishSpeciesSpec> = {
  small_perch: {
    id: 'small_perch',
    baseSpecies: 'perch',
    name: 'Small Perch',
    minLengthCm: 12,
    maxLengthCm: 25,
    minWeightKg: 0.03,
    maxWeightKg: 0.28,
    abundanceWeight: 1.0, // Most common, hunts in large schools
    rarityExponent: 1.85,
    schoolingLabel: 'Large Schools (Most Common)',
    preferredDepthM: [0.8, 5.2],
    preferredLureMm: [18, 68],
    hasRazorTeeth: false,
    leaderShyness: 0.78,
    fightPower: 1.08,
    biteStyle: 'nibble',
    colorHex: '#65a30d',
  },
  big_perch: {
    id: 'big_perch',
    baseSpecies: 'perch',
    name: 'Big Perch',
    minLengthCm: 26,
    maxLengthCm: 55,
    minWeightKg: 0.30,
    maxWeightKg: 2.55,
    abundanceWeight: 0.24, // Smaller groups, much rarer than small perch
    rarityExponent: 2.45,
    schoolingLabel: 'Small Groups (Uncommon)',
    preferredDepthM: [1.8, 5.2],
    preferredLureMm: [45, 115],
    hasRazorTeeth: false,
    leaderShyness: 0.95,
    fightPower: 1.26,
    biteStyle: 'nibble',
    colorHex: '#4d7c0f',
  },
  small_pike: {
    id: 'small_pike',
    baseSpecies: 'pike',
    name: 'Small Pike',
    minLengthCm: 24,
    maxLengthCm: 59,
    minWeightKg: 0.12,
    maxWeightKg: 1.65,
    abundanceWeight: 0.17, // Rare scattered ambush predator on Lisi Lake!
    rarityExponent: 2.1,
    schoolingLabel: 'Scattered Ambush (Rare)',
    preferredDepthM: [0.0, 5.2],
    preferredLureMm: [50, 140],
    hasRazorTeeth: true,
    leaderShyness: 0.28,
    fightPower: 1.48,
    biteStyle: 'strike',
    colorHex: '#15803d',
  },
  large_pike: {
    id: 'large_pike',
    baseSpecies: 'pike',
    name: 'Big Pike',
    minLengthCm: 60,
    maxLengthCm: 130,
    minWeightKg: 1.75,
    maxWeightKg: 16.5,
    abundanceWeight: 0.042, // Very rare solo trophy hunter!
    rarityExponent: 2.7,
    schoolingLabel: 'Solo Trophy Hunter (Very Rare)',
    preferredDepthM: [0.0, 5.2],
    preferredLureMm: [85, 220],
    hasRazorTeeth: true,
    leaderShyness: 0.34,
    fightPower: 1.7,
    biteStyle: 'strike',
    colorHex: '#166534',
  },
  common_carp: {
    id: 'common_carp',
    baseSpecies: 'common_carp',
    name: 'Common Carp',
    minLengthCm: 35,
    maxLengthCm: 105,
    minWeightKg: 0.9,
    maxWeightKg: 18.5,
    abundanceWeight: 0.011,
    rarityExponent: 2.15,
    schoolingLabel: 'Daytime Bottom Cruiser (Very Rare)',
    preferredDepthM: [1.0, 5.2],
    preferredLureMm: [18, 39],
    hasRazorTeeth: false,
    leaderShyness: 0.95,
    fightPower: 1.95,
    biteStyle: 'thump',
    colorHex: '#b4832c',
  },
  grass_carp: {
    id: 'grass_carp',
    baseSpecies: 'grass_carp',
    name: 'Grass Carp',
    minLengthCm: 42,
    maxLengthCm: 115,
    minWeightKg: 1.1,
    maxWeightKg: 21.0,
    abundanceWeight: 0.009,
    rarityExponent: 2.2,
    schoolingLabel: 'Daytime Weed & Surface Cruiser (Very Rare)',
    preferredDepthM: [0.0, 4.2],
    preferredLureMm: [18, 50],
    hasRazorTeeth: false,
    leaderShyness: 0.95,
    fightPower: 2.05,
    biteStyle: 'strike',
    colorHex: '#6b8e5e',
  },
  crucian_carp: {
    id: 'crucian_carp',
    baseSpecies: 'crucian_carp',
    name: 'Crucian Carp',
    minLengthCm: 15,
    maxLengthCm: 42,
    minWeightKg: 0.08,
    maxWeightKg: 1.95,
    abundanceWeight: 0.014,
    rarityExponent: 2.25,
    schoolingLabel: 'All-Day Reed Grazer (Very Rare)',
    preferredDepthM: [0.5, 3.6],
    preferredLureMm: [18, 39],
    hasRazorTeeth: false,
    leaderShyness: 0.92,
    fightPower: 1.42,
    biteStyle: 'nibble',
    colorHex: '#c8a33a',
  },
  european_chub: {
    id: 'european_chub',
    baseSpecies: 'european_chub',
    name: 'European Chub',
    minLengthCm: 20,
    maxLengthCm: 58,
    minWeightKg: 0.12,
    maxWeightKg: 3.1,
    abundanceWeight: 0.16,
    rarityExponent: 2.3,
    schoolingLabel: 'Mid/Upper Water Cruiser (Uncommon)',
    preferredDepthM: [0.1, 2.8],
    preferredLureMm: [18, 52],
    hasRazorTeeth: false,
    leaderShyness: 0.92,
    fightPower: 1.38,
    biteStyle: 'strike',
    colorHex: '#94a3b8',
  },
};

export type GearRatioId = 'pg' | 'std' | 'hg' | 'xg';

export interface GearRatioSpec {
  id: GearRatioId;
  code: string;
  name: string;
  ratio: number;
  retrieveMultiplier: number;
  torqueBonus: number;
  activityBiteFactor: Record<FishActivityLevel, number>;
  description: string;
}

export type FishActivityLevel = 'passive' | 'neutral' | 'active';

export interface FishActivitySpec {
  id: FishActivityLevel;
  label: string;
  shortLabel: string;
  waterTempC: number;
  pressureHpa: number;
  idealRetrieveSpeed: number;
  idealLureMm: number;
  idealWeightG: number;
  baseBiteRate: number;
  leaderScrutiny: number;
  summary: string;
  tacticsTip: string;
}

export const REEL_GEAR_RATIOS: GearRatioSpec[] = [
  {
    id: 'pg',
    code: 'PG',
    name: 'Power Gear (4.6:1)',
    ratio: 4.6,
    retrieveMultiplier: 0.85,
    torqueBonus: 1.16,
    activityBiteFactor: { passive: 1.28, neutral: 1.06, active: 0.88 },
    description: 'Low gear ratio with high cranking torque. Ideal for ultra-slow finesse and passive fish.',
  },
  {
    id: 'std',
    code: 'STD',
    name: 'Standard (5.2:1)',
    ratio: 5.2,
    retrieveMultiplier: 1.0,
    torqueBonus: 1.0,
    activityBiteFactor: { passive: 1.04, neutral: 1.1, active: 1.02 },
    description: 'Versatile standard ratio balancing steady bottom jigging, cranks, and spoons.',
  },
  {
    id: 'hg',
    code: 'HG',
    name: 'High Gear (5.8:1)',
    ratio: 5.8,
    retrieveMultiplier: 1.15,
    torqueBonus: 0.91,
    activityBiteFactor: { passive: 0.72, neutral: 0.96, active: 1.18 },
    description: 'Fast slack pickup and brisk lure speed. Great for active fish; fewer bites from passive fish.',
  },
  {
    id: 'xg',
    code: 'XG',
    name: 'Extra-High (6.3:1)',
    ratio: 6.3,
    retrieveMultiplier: 1.28,
    torqueBonus: 0.83,
    activityBiteFactor: { passive: 0.52, neutral: 0.84, active: 1.32 },
    description: 'High-speed retrieve for burning spoons, topwater & active sprees. Too fast for lazy fish.',
  },
];

export const FISH_ACTIVITY_LEVELS: Record<FishActivityLevel, FishActivitySpec> = {
  passive: {
    id: 'passive',
    label: 'Passive (Finesse)',
    shortLabel: 'Passive',
    waterTempC: 7.5,
    pressureHpa: 1025,
    idealRetrieveSpeed: 1.0,
    idealLureMm: 42,
    idealWeightG: 2.0,
    baseBiteRate: 0.74,
    leaderScrutiny: 1.35,
    summary: 'Cold-front / high-pressure passivity. Predators are lethargic and demand finesse.',
    tacticsTip: 'Slow jigging with small gentle hops & long 3–5s pauses, or dead-slow hardbait walking with thin fluorocarbon.',
  },
  neutral: {
    id: 'neutral',
    label: 'Neutral (Moderate)',
    shortLabel: 'Neutral',
    waterTempC: 13.0,
    pressureHpa: 1013,
    idealRetrieveSpeed: 1.85,
    idealLureMm: 78,
    idealWeightG: 8.0,
    baseBiteRate: 1.0,
    leaderScrutiny: 1.0,
    summary: 'Stable conditions. Perch school along drops and rare pike ambush reed edges.',
    tacticsTip: 'Classic stepped jigging for perch, suspending minnows & spoons for pike.',
  },
  active: {
    id: 'active',
    label: 'Active (Feeding)',
    shortLabel: 'Active',
    waterTempC: 16.5,
    pressureHpa: 1001,
    idealRetrieveSpeed: 2.65,
    idealLureMm: 120,
    idealWeightG: 18.0,
    baseBiteRate: 1.32,
    leaderScrutiny: 0.65,
    summary: 'Falling pressure front! Aggressive predators chase baitfish across mid-water.',
    tacticsTip: 'Use HG/XG ratio, 2x–3x retrieve, bright spoons/cranks/jerkbaits & brisk twitches.',
  },
};

export interface TackleLoadout {
  rod: RodSpec;
  reel: ReelSpec;
  gearRatio: GearRatioSpec;
  braid: BraidSpec;
  leader: LeaderSpec;
  lure: LureSpec;
  lureColorId: string;
  rig: RigSpec;
  weight: WeightSpec;
}

export interface FishingSpot {
  id: string;
  label: string;
  x: number;
  z: number;
  facingYaw: number;
}

export const LAKE_SIZE_M = LISI_WORLD_HALF_X * 2;
export const LAKE_HALF_M = LISI_WORLD_HALF_X;
export const MAX_LAKE_DEPTH_M = LISI_MAX_DEPTH_M;

// Lisi Lake Perimeter Spots (Tbilisi, Georgia · 41.744°N 44.735°E)
export const PRESET_SPOTS: FishingSpot[] = LISI_PRESET_SPOTS;

// ==================== DISTINCT 3D VISUAL PROFILES (PER MODEL + RARITY + UPGRADES) ====================
export interface RodVisualProfile {
  blankHex: string;
  accentHex: string;
  gripHex: string;
  seatHex: string;
  guideHex: string;
  blankRoughness: number;
  blankMetalness: number;
  rarityRingHex: string | null;
}

export interface ReelVisualProfile {
  bodyHex: string;
  spoolHex: string;
  accentHex: string;
  knobHex: string;
  braidHex: string;
  bodyMetalness: number;
  bodyRoughness: number;
  rarityRingHex: string | null;
}

const VISUAL_STYLE_HEX: Record<string, string> = {
  carbon: '#1f2937',
  gold: '#eab308',
  titanium: '#94a3b8',
  cork: '#b07d48',
  eva: '#18181b',
  crimson: '#dc2626',
  emerald: '#10b981',
  cobalt: '#2563eb',
};

function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

const BRAND_BLANK_PALETTE: Record<string, string[]> = {
  Favorite: ['#18181b', '#0f172a', '#1e293b'],
  Shimano: ['#111827', '#1f1014', '#0f172a'],
  Daiwa: ['#0c192c', '#18181b', '#172554'],
  CrazyFish: ['#1a2e22', '#0f172a', '#1e1b2e'],
  Tict: ['#0f172a', '#1e293b', '#172554'],
  Graphiteleader: ['#1c1917', '#171717', '#1f2937'],
  MajorCraft: ['#0f172a', '#1e293b', '#1c1917'],
};

const BRAND_REEL_PALETTE: Record<string, { body: string; spool: string; accent: string }> = {
  Shimano: { body: '#2c3545', spool: '#e2e8f0', accent: '#cbd5e1' },
  Daiwa: { body: '#1f2937', spool: '#f8fafc', accent: '#3b82f6' },
  Favorite: { body: '#1e293b', spool: '#94a3b8', accent: '#0ea5e9' },
  Ryobi: { body: '#334155', spool: '#d4af37', accent: '#eab308' },
};

export function getRodVisualProfile(
  rod: RodSpec,
  instance?: OwnedGearInstance | null
): RodVisualProfile {
  const h = hashCode(rod.modelGroup || rod.id);
  const blanks = BRAND_BLANK_PALETTE[rod.brand] ?? ['#18181b', '#0f172a', '#1f2937'];
  let blankHex = blanks[h % blanks.length];
  let accentHex = rod.accentColor || '#cbd5e1';
  let gripHex = rod.tier === 'budget' ? '#27272a' : h % 2 === 0 ? '#a87643' : '#18181b';
  let seatHex = rod.tier === 'flagship' ? '#475569' : '#1f2937';
  let guideHex = rod.tier === 'flagship' ? '#eab308' : '#cbd5e1';

  if (instance?.upgrades) {
    const handleOpt = instance.upgrades.handle
      ? findUpgradeOption('rod', 'handle', instance.upgrades.handle)
      : undefined;
    const seatOpt = instance.upgrades.reel_seat
      ? findUpgradeOption('rod', 'reel_seat', instance.upgrades.reel_seat)
      : undefined;
    const blankOpt = instance.upgrades.blank
      ? findUpgradeOption('rod', 'blank', instance.upgrades.blank)
      : undefined;
    const ringOpt = instance.upgrades.ring_seats
      ? findUpgradeOption('rod', 'ring_seats', instance.upgrades.ring_seats)
      : undefined;
    const oRingOpt = instance.upgrades.o_rings
      ? findUpgradeOption('rod', 'o_rings', instance.upgrades.o_rings)
      : undefined;

    if (handleOpt) gripHex = VISUAL_STYLE_HEX[handleOpt.visualStyle] ?? gripHex;
    if (seatOpt) seatHex = VISUAL_STYLE_HEX[seatOpt.visualStyle] ?? seatHex;
    if (blankOpt) blankHex = VISUAL_STYLE_HEX[blankOpt.visualStyle] ?? blankHex;
    if (ringOpt) guideHex = VISUAL_STYLE_HEX[ringOpt.visualStyle] ?? guideHex;
    else if (oRingOpt) guideHex = VISUAL_STYLE_HEX[oRingOpt.visualStyle] ?? guideHex;
  }

  const rarityRingHex =
    instance && instance.rarity !== 'basic' ? RARITY_META[instance.rarity].color : null;

  return {
    blankHex,
    accentHex,
    gripHex,
    seatHex,
    guideHex,
    blankRoughness: rod.tier === 'flagship' ? 0.24 : 0.42,
    blankMetalness: rod.tier === 'flagship' ? 0.65 : 0.35,
    rarityRingHex,
  };
}

export function getReelVisualProfile(
  reel: ReelSpec,
  ratioId: string,
  instance?: OwnedGearInstance | null
): ReelVisualProfile {
  const base = BRAND_REEL_PALETTE[reel.brand] ?? {
    body: '#334155',
    spool: '#e2e8f0',
    accent: '#cbd5e1',
  };
  const ratioAccents: Record<string, string> = {
    pg: '#eab308',
    std: base.accent,
    hg: '#ef4444',
    xg: '#38bdf8',
  };

  let bodyHex = base.body;
  let spoolHex = reel.tier === 'flagship' ? '#f59e0b' : base.spool;
  let accentHex = ratioAccents[ratioId] ?? base.accent;
  let knobHex = reel.tier === 'flagship' ? '#b07d48' : '#1e293b';
  let braidHex = '#38bdf8';

  // Unique model subtle variations
  if (reel.id.includes('gekkabijin')) {
    bodyHex = '#111827';
    spoolHex = '#dc2626';
    accentHex = '#ef4444';
  } else if (reel.id.includes('vanquish')) {
    bodyHex = '#0f172a';
    spoolHex = '#cbd5e1';
    accentHex = '#60a5fa';
  } else if (reel.id.includes('stella')) {
    bodyHex = '#1e293b';
    spoolHex = '#f1f5f9';
    accentHex = '#f59e0b';
  } else if (reel.id.includes('soare')) {
    bodyHex = '#271a0c';
    spoolHex = '#f59e0b';
    accentHex = '#fbbf24';
  } else if (reel.id.includes('fuego')) {
    bodyHex = '#1c1917';
    spoolHex = '#ef4444';
    accentHex = '#dc2626';
  } else if (reel.id.includes('zauber')) {
    bodyHex = '#64748b';
    spoolHex = '#e2e8f0';
    accentHex = '#eab308';
  }

  if (instance?.upgrades) {
    const spoolOpt = instance.upgrades.spool
      ? findUpgradeOption('reel', 'spool', instance.upgrades.spool)
      : undefined;
    const knobOpt = instance.upgrades.knob
      ? findUpgradeOption('reel', 'knob', instance.upgrades.knob)
      : undefined;
    const gearOpt = instance.upgrades.gears
      ? findUpgradeOption('reel', 'gears', instance.upgrades.gears)
      : undefined;
    const handleOpt = instance.upgrades.handle
      ? findUpgradeOption('reel', 'handle', instance.upgrades.handle)
      : undefined;

    if (spoolOpt) spoolHex = VISUAL_STYLE_HEX[spoolOpt.visualStyle] ?? spoolHex;
    if (knobOpt) knobHex = VISUAL_STYLE_HEX[knobOpt.visualStyle] ?? knobHex;
    if (gearOpt) accentHex = VISUAL_STYLE_HEX[gearOpt.visualStyle] ?? accentHex;
    if (handleOpt && handleOpt.visualStyle === 'crimson') bodyHex = '#2a1215';
  }

  const rarityRingHex =
    instance && instance.rarity !== 'basic' ? RARITY_META[instance.rarity].color : null;

  return {
    bodyHex,
    spoolHex,
    accentHex,
    knobHex,
    braidHex,
    bodyMetalness: reel.tier === 'flagship' ? 0.82 : reel.tier === 'mid' ? 0.68 : 0.45,
    bodyRoughness: reel.tier === 'flagship' ? 0.2 : 0.34,
    rarityRingHex,
  };
}
