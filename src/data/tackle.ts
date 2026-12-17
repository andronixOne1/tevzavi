import { LISI_MAX_DEPTH_M, LISI_PRESET_SPOTS, LISI_WORLD_HALF_X } from './lisiMap';

export type GearTier = 'budget' | 'mid' | 'flagship';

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

export interface RodSpec {
  id: string;
  powerClass: RodClassId;
  powerLabel: string;
  brand: string;
  name: string;
  priceJpy: number;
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
  brand: string;
  size: number;
  name: string;
  priceJpy: number;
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
  pe: number;
  label: string;
  priceJpy: number;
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

export type BaseSpeciesId = 'perch' | 'pike' | 'zander';
export type FishSpeciesId =
  | 'small_perch'
  | 'big_perch'
  | 'small_pike'
  | 'large_pike'
  | 'zander';

export interface LureSpec {
  id: string;
  name: string;
  category: LureCategory;
  weightG: number;
  lengthMm: number;
  buoyancy: BuoyancyType;
  /** Vertical velocity in m/s when paused (positive = sinks, negative = floats up, 0 = suspends) */
  baseSinkRateMs: number;
  /** Target diving depth on steady retrieve (m). 0 for topwater, undefined for bottom-following jigs */
  targetRunDepthM?: number;
  /** Aerodynamic coefficient (higher flies farther) */
  aeroFactor: number;
  /** Whether this lure accepts a rig + sinker weight */
  supportsRig: boolean;
  colorHex: string;
  speciesAffinity: Record<BaseSpeciesId, number>;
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
  hardwareWeightG: number;
  sinkRateMultiplier: number;
  castMultiplier: number;
  bottomHoverM: number;
  requiresSoftbait: boolean;
  requiresWeight: boolean;
  speciesBonus: Record<BaseSpeciesId, number>;
  description: string;
}

export interface WeightSpec {
  id: string;
  grams: number;
  label: string;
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

// ==================== MAINSTREAM DIGITAKA.COM SPINNING RODS ====================
export const RODS: RodSpec[] = [
  // BUDGET TIER (cheapest rods: weakest bite haptics, NO bottom-tap haptics)
  {
    id: 'mc_solpara_nano',
    powerClass: 'nano',
    powerLabel: 'Nano',
    brand: 'Major Craft',
    name: 'Solpara Ajing SPX-S642',
    priceJpy: 9800,
    tier: 'budget',
    sensitivity: 0.25,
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
    id: 'sh_lurematic_ul',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Shimano',
    name: 'Lurematic S70UL',
    priceJpy: 8900,
    tier: 'budget',
    sensitivity: 0.22,
    canFeelBottomTap: false,
    minTestG: 0.8,
    maxTestG: 7.0,
    lengthM: 2.13,
    stiffness: 0.34,
    tipAction: 0.76,
    recommendedPE: [0.2, 0.6],
    accentColor: '#34d399',
    description: 'Affordable all-round Shimano UL (0.8–7g). Soft forgiveness, weakest haptics, no bottom-tap feel.',
  },
  {
    id: 'dw_bassx_l',
    powerClass: 'light',
    powerLabel: 'Light',
    brand: 'Daiwa',
    name: 'Bass X 662LS',
    priceJpy: 10400,
    tier: 'budget',
    sensitivity: 0.28,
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
    powerClass: 'medium',
    powerLabel: 'Medium',
    brand: 'Shimano',
    name: 'Lurematic S86M',
    priceJpy: 10800,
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
    description: 'Budget long-cast Medium blank (10–35g) for spoons & pike shads. Very weak tactile feedback.',
  },

  // MID-RANGE TIER (solid sensitivity + crisp bottom tap feel)
  {
    id: 'sh_soare_bb_micro',
    powerClass: 'micro',
    powerLabel: 'Micro',
    brand: 'Shimano',
    name: 'Soare BB S64UL-S',
    priceJpy: 18500,
    tier: 'mid',
    sensitivity: 0.62,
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
    id: 'dw_gekkabijin_ul',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Daiwa',
    name: 'Gekkabijin MX 74UL-S',
    priceJpy: 27800,
    tier: 'mid',
    sensitivity: 0.68,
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
    id: 'sh_zodias_l',
    powerClass: 'light',
    powerLabel: 'Light',
    brand: 'Shimano',
    name: 'Zodias 268L-2',
    priceJpy: 21500,
    tier: 'mid',
    sensitivity: 0.66,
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
    id: 'mc_crostage_ml',
    powerClass: 'medium_light',
    powerLabel: 'Medium-Light',
    brand: 'Major Craft',
    name: 'Crostage CRX-862ML',
    priceJpy: 17900,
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
    description: 'Cross-Force carbon ML blank (5–20g) for long-range Lisi Lake zander & weed-edge jerkbaits.',
  },
  {
    id: 'sh_dialuna_m',
    powerClass: 'medium',
    powerLabel: 'Medium',
    brand: 'Shimano',
    name: 'Dialuna S86M',
    priceJpy: 28400,
    tier: 'mid',
    sensitivity: 0.70,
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
    id: 'dw_lateo_mh',
    powerClass: 'medium_heavy',
    powerLabel: 'Medium-Heavy',
    brand: 'Daiwa',
    name: 'Lateo 90MH',
    priceJpy: 31200,
    tier: 'mid',
    sensitivity: 0.66,
    canFeelBottomTap: true,
    minTestG: 20.0,
    maxTestG: 60.0,
    lengthM: 2.74,
    stiffness: 0.74,
    tipAction: 0.72,
    recommendedPE: [1.2, 2.5],
    accentColor: '#f97316',
    description: 'X45 reinforced MH rod (20–60g) built for heavy spoons, big pike swimbaits & deep jigs.',
  },

  // FLAGSHIP TIER (most expensive JDM rods: BEST haptics & razor-sharp telegraphing!)
  {
    id: 'gl_finezza_nano',
    powerClass: 'nano',
    powerLabel: 'Nano',
    brand: 'Graphiteleader',
    name: 'Finezza Prototype 24GFINPS',
    priceJpy: 64000,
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
    id: 'yb_bluecurrent_micro',
    powerClass: 'micro',
    powerLabel: 'Micro',
    brand: 'Yamaga Blanks',
    name: 'BlueCurrent III 69',
    priceJpy: 34500,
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
    id: 'sh_soare_xr_ul',
    powerClass: 'ultralight',
    powerLabel: 'Ultralight',
    brand: 'Shimano',
    name: 'Soare XR S76UL-T',
    priceJpy: 45800,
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
    id: 'sh_worldshaula_m',
    powerClass: 'medium',
    powerLabel: 'Medium',
    brand: 'Shimano',
    name: 'World Shaula 2752R-2',
    priceJpy: 82500,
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
    powerClass: 'heavy',
    powerLabel: 'Heavy',
    brand: 'Daiwa',
    name: 'Morethan Branzino EX AGS',
    priceJpy: 92000,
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
  {
    id: 'sh_coltsniper_xh',
    powerClass: 'extra_heavy',
    powerLabel: 'Extra-Heavy',
    brand: 'Shimano',
    name: 'Coltsniper XR S100XH',
    priceJpy: 49500,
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
];

// ==================== MAINSTREAM DIGITAKA.COM SPINNING REELS ====================
export const REELS: ReelSpec[] = [
  // BUDGET
  {
    id: 'sh_sedona_1000',
    brand: 'Shimano',
    size: 1000,
    name: 'Sedona 1000',
    priceJpy: 7800,
    tier: 'budget',
    sensitivity: 0.44,
    optimalMaxWeightG: 5,
    maxDragKg: 3.0,
    gearRatio: 5.0,
    retrieveCmPerTurn: 64,
    lightWeightCastFactor: 1.04,
    wearResistance: 0.65,
    description: 'Entry Shimano 1000 reel. Great for light lures, muted gear feel, wears fast if overloaded.',
  },
  {
    id: 'dw_revros_2000',
    brand: 'Daiwa',
    size: 2000,
    name: 'Revros LT 2000S',
    priceJpy: 8200,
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
    brand: 'Shimano',
    size: 2500,
    name: 'Sahara 2500',
    priceJpy: 10500,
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
    brand: 'Daiwa',
    size: 3000,
    name: 'Legalis LT 3000-CXH',
    priceJpy: 11900,
    tier: 'budget',
    sensitivity: 0.52,
    optimalMaxWeightG: 32,
    maxDragKg: 10.0,
    gearRatio: 5.3,
    retrieveCmPerTurn: 78,
    lightWeightCastFactor: 0.92,
    wearResistance: 1.12,
    description: 'Zaion V budget 3000 reel for medium jigs & pike lures.',
  },

  // MID-RANGE
  {
    id: 'sh_ultegra_2500',
    brand: 'Shimano',
    size: 2500,
    name: 'Ultegra 2500',
    priceJpy: 19500,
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
    id: 'dw_caldia_3000',
    brand: 'Daiwa',
    size: 3000,
    name: 'Caldia LT 3000',
    priceJpy: 25800,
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
    brand: 'Shimano',
    size: 4000,
    name: 'Stradic 4000',
    priceJpy: 27400,
    tier: 'mid',
    sensitivity: 0.76,
    optimalMaxWeightG: 55,
    maxDragKg: 11.0,
    gearRatio: 5.3,
    retrieveCmPerTurn: 87,
    lightWeightCastFactor: 0.87,
    wearResistance: 1.75,
    description: 'Hagane Gear 4000 powerhouse for heavy pike & deep zander jigging.',
  },
  {
    id: 'sh_stradic_sw_6000',
    brand: 'Shimano',
    size: 6000,
    name: 'Stradic SW 6000',
    priceJpy: 36500,
    tier: 'mid',
    sensitivity: 0.72,
    optimalMaxWeightG: 100,
    maxDragKg: 13.0,
    gearRatio: 5.7,
    retrieveCmPerTurn: 103,
    lightWeightCastFactor: 0.78,
    wearResistance: 2.8,
    description: 'Heavy-duty 6000 reel built for big swimbaits and trophy predators.',
  },

  // FLAGSHIP
  {
    id: 'sh_vanford_2000',
    brand: 'Shimano',
    size: 2000,
    name: 'Vanford C2000S',
    priceJpy: 33500,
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
    id: 'dw_airity_2500',
    brand: 'Daiwa',
    size: 2500,
    name: 'Airity LT 2500S',
    priceJpy: 58000,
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
    id: 'sh_stella_3000',
    brand: 'Shimano',
    size: 3000,
    name: 'Stella C3000',
    priceJpy: 94000,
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
  {
    id: 'sh_twinpower_4000',
    brand: 'Shimano',
    size: 4000,
    name: 'Twin Power 4000M',
    priceJpy: 56000,
    tier: 'flagship',
    sensitivity: 0.95,
    optimalMaxWeightG: 65,
    maxDragKg: 11.0,
    gearRatio: 5.3,
    retrieveCmPerTurn: 87,
    lightWeightCastFactor: 0.9,
    wearResistance: 2.35,
    description: 'Full-metal rigid Hagane body for zero flex under giant pike & zander.',
  },
  {
    id: 'dw_certate_sw_8000',
    brand: 'Daiwa',
    size: 8000,
    name: 'Certate SW 8000',
    priceJpy: 72000,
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
];

// ==================== MAINSTREAM DIGITAKA.COM PE BRAIDS ====================
export const BRAIDS: BraidSpec[] = [
  // BUDGET 4-STRAND (lower sensitivity, thicker drag)
  {
    id: 'sh_pitbull4_04',
    brand: 'Shimano',
    series: 'Pitbull 4',
    pe: 0.4,
    label: 'Pitbull 4 #0.4',
    priceJpy: 1200,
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
    pe: 0.8,
    label: 'Pitbull 4 #0.8',
    priceJpy: 1250,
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
    pe: 1.5,
    label: 'Pitbull 4 #1.5',
    priceJpy: 1350,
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
    pe: 3.0,
    label: 'Pitbull 4 #3.0',
    priceJpy: 1500,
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
    pe: 0.2,
    label: 'Gekkabijin #0.2',
    priceJpy: 2600,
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
    pe: 0.6,
    label: 'X-Braid X8 #0.6',
    priceJpy: 2900,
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
    pe: 1.0,
    label: 'X-Braid X8 #1.0',
    priceJpy: 2950,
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
    pe: 2.0,
    label: 'X-Braid X8 #2.0',
    priceJpy: 3100,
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
    pe: 4.0,
    label: 'X-Braid X8 #4.0',
    priceJpy: 3600,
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
    pe: 0.1,
    label: 'Avani Finesse #0.1',
    priceJpy: 5800,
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
    pe: 0.3,
    label: 'Avani Finesse #0.3',
    priceJpy: 5400,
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
    pe: 0.5,
    label: 'Bornrush WX8 #0.5',
    priceJpy: 6200,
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
    pe: 0.8,
    label: 'Bornrush WX8 #0.8',
    priceJpy: 6200,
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
    pe: 1.0,
    label: 'Bornrush WX8 #1.0',
    priceJpy: 6200,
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
    pe: 5.0,
    label: 'Avani SMP #5.0',
    priceJpy: 9800,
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
    pe: 8.0,
    label: 'Avani SMP #8.0',
    priceJpy: 11200,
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
    id: 'fluoro_thin',
    name: 'Fluorocarbon 0.16mm',
    category: 'fluorocarbon',
    diameterMm: 0.16,
    breakKg: 2.6,
    stealthFactor: 1.32,
    pikeBiteOffChance: 0.68,
    finessePenalty: 1.0,
    description: 'Nearly invisible + shock-absorbing stretch for perch & zander. High pike bite-off risk.',
  },
  {
    id: 'fluoro_med',
    name: 'Fluorocarbon 0.28mm',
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
    category: 'string_steel',
    diameterMm: 0.2,
    breakKg: 8.0,
    stealthFactor: 0.72,
    pikeBiteOffChance: 0.0,
    finessePenalty: 0.88,
    description: '100% Pike bite-proof wire string. Reduces cautious perch/zander bites.',
  },
  {
    id: 'string_heavy',
    name: 'String (Titanium) 0.40mm',
    category: 'string_steel',
    diameterMm: 0.4,
    breakKg: 24.0,
    stealthFactor: 0.62,
    pikeBiteOffChance: 0.0,
    finessePenalty: 0.74,
    description: 'Heavy bite-proof leader for trophy pike and big swimbaits.',
  },
  {
    id: 'none',
    name: 'No Leader (Direct Braid)',
    category: 'none',
    diameterMm: 0,
    breakKg: 99,
    stealthFactor: 0.82,
    pikeBiteOffChance: 0.88,
    finessePenalty: 1.0,
    description: 'Zero stretch, visible in clear water, almost certain pike bite-off.',
  },
];

export const LURES: LureSpec[] = [
  // SPOONS
  {
    id: 'spoon_micro',
    name: 'Micro Area Spoon',
    category: 'spoon',
    weightG: 1.5,
    lengthMm: 24,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.32,
    aeroFactor: 1.12,
    supportsRig: false,
    colorHex: '#facc15',
    speciesAffinity: { perch: 1.25, zander: 0.25, pike: 0.25 },
    description: 'Tiny fluttering brass spoon built for Nano/Micro rods & schooling perch.',
  },
  {
    id: 'spoon_casting_7',
    name: 'Silver Flutter Spoon',
    category: 'spoon',
    weightG: 7.0,
    lengthMm: 48,
    buoyancy: 'sinking',
    baseSinkRateMs: 0.65,
    aeroFactor: 1.2,
    supportsRig: false,
    colorHex: '#e2e8f0',
    speciesAffinity: { perch: 1.0, zander: 0.6, pike: 0.9 },
    description: 'Long-casting fluttering spoon for mid-water predators.',
  },
  {
    id: 'spoon_pike_18',
    name: 'Pike Wobbler Spoon',
    category: 'spoon',
    weightG: 18.0,
    lengthMm: 78,
    buoyancy: 'sinking',
    baseSinkRateMs: 0.88,
    aeroFactor: 1.18,
    supportsRig: false,
    colorHex: '#fb923c',
    speciesAffinity: { perch: 0.35, zander: 0.5, pike: 1.35 },
    description: 'Wide-thumping metal spoon that draws pike off weedlines.',
  },
  {
    id: 'spoon_heavy_36',
    name: 'Deep Casting Spoon',
    category: 'spoon',
    weightG: 36.0,
    lengthMm: 95,
    buoyancy: 'fast_sinking',
    baseSinkRateMs: 1.3,
    aeroFactor: 1.26,
    supportsRig: false,
    colorHex: '#cbd5e1',
    speciesAffinity: { perch: 0.12, zander: 0.78, pike: 1.3 },
    description: 'Heavy aerodynamic spoon reaching deep drop-offs.',
  },

  // HARDBAITS
  {
    id: 'hb_ul_crank_f',
    name: 'UL Crankbait (F)',
    category: 'hardbait',
    weightG: 3.2,
    lengthMm: 38,
    buoyancy: 'floating',
    baseSinkRateMs: -0.42,
    targetRunDepthM: 1.2,
    aeroFactor: 0.84,
    supportsRig: false,
    colorHex: '#f59e0b',
    speciesAffinity: { perch: 1.3, zander: 0.35, pike: 0.45 },
    description: 'Floating micro crankbait — rises smoothly on pause; great for perch.',
  },
  {
    id: 'hb_jerk_sp',
    name: 'Twitch Minnow 90 (SP)',
    category: 'hardbait',
    weightG: 10.5,
    lengthMm: 90,
    buoyancy: 'suspending',
    baseSinkRateMs: 0.0,
    targetRunDepthM: 1.6,
    aeroFactor: 0.96,
    supportsRig: false,
    colorHex: '#38bdf8',
    speciesAffinity: { perch: 0.88, zander: 0.9, pike: 1.28 },
    description: 'Neutral-buoyancy suspending jerkbait — hangs motionless during slow finesse walking pauses!',
  },
  {
    id: 'hb_minnow_sf',
    name: 'Shallow Minnow 110 (SF)',
    category: 'hardbait',
    weightG: 14.0,
    lengthMm: 110,
    buoyancy: 'slow_floating',
    baseSinkRateMs: -0.14,
    targetRunDepthM: 1.1,
    aeroFactor: 0.98,
    supportsRig: false,
    colorHex: '#a3e635',
    speciesAffinity: { perch: 0.5, zander: 0.65, pike: 1.38 },
    description: 'Slow-floating weed-edge pike jerkbait that drifts upward on slow pauses.',
  },
  {
    id: 'hb_popper_f',
    name: 'Topwater Popper (F)',
    category: 'hardbait',
    weightG: 9.0,
    lengthMm: 68,
    buoyancy: 'floating',
    baseSinkRateMs: -0.9,
    targetRunDepthM: 0.05,
    aeroFactor: 0.95,
    supportsRig: false,
    colorHex: '#fb7185',
    speciesAffinity: { perch: 1.05, zander: 0.08, pike: 1.15 },
    description: 'Surface walker/popper for active feeding windows & slow surface twitches.',
  },
  {
    id: 'hb_deep_crank_f',
    name: 'Deep Diver Crank (F)',
    category: 'hardbait',
    weightG: 16.5,
    lengthMm: 75,
    buoyancy: 'floating',
    baseSinkRateMs: -0.35,
    targetRunDepthM: 4.5,
    aeroFactor: 0.9,
    supportsRig: false,
    colorHex: '#2dd4bf',
    speciesAffinity: { perch: 0.72, zander: 1.22, pike: 1.12 },
    description: 'Long-lipped diver that digs down to 4.5m shelves.',
  },
  {
    id: 'hb_vib_s',
    name: 'Rattlin VIB 75 (S)',
    category: 'hardbait',
    weightG: 19.0,
    lengthMm: 75,
    buoyancy: 'sinking',
    baseSinkRateMs: 0.92,
    aeroFactor: 1.18,
    supportsRig: false,
    colorHex: '#c084fc',
    speciesAffinity: { perch: 0.75, zander: 1.32, pike: 1.05 },
    description: 'Sinking lipless vibe for deep zander & suspended pike.',
  },
  {
    id: 'hb_glide_ss',
    name: 'Big Pike Glidebait (SS)',
    category: 'hardbait',
    weightG: 62.0,
    lengthMm: 175,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.25,
    targetRunDepthM: 1.5,
    aeroFactor: 0.86,
    supportsRig: false,
    colorHex: '#4ade80',
    speciesAffinity: { perch: 0.05, zander: 0.35, pike: 1.65 },
    description: 'Slow-sinking S-curve glidebait tailored for solo trophy pike (60–130cm).',
  },

  // SOFTBAITS
  {
    id: 'sb_nano_worm',
    name: 'Nano Micro Worm 1.2"',
    category: 'softbait',
    weightG: 0.3,
    lengthMm: 30,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.08,
    aeroFactor: 0.78,
    supportsRig: true,
    colorHex: '#f472b6',
    speciesAffinity: { perch: 1.48, zander: 0.38, pike: 0.14 },
    description: 'Deadly finesse nano softbait for lazy & schooling perch on light jigs/dropshot.',
  },
  {
    id: 'sb_finesse_shad',
    name: 'Finesse Paddle Shad 2.5"',
    category: 'softbait',
    weightG: 1.4,
    lengthMm: 62,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.12,
    aeroFactor: 0.84,
    supportsRig: true,
    colorHex: '#a3e635',
    speciesAffinity: { perch: 1.32, zander: 1.08, pike: 0.62 },
    description: 'Versatile finesse shad for big perch, zander, and weed-edge small pike.',
  },
  {
    id: 'sb_zander_shad',
    name: 'Ribbed Zander Shad 4"',
    category: 'softbait',
    weightG: 5.5,
    lengthMm: 102,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.16,
    aeroFactor: 0.88,
    supportsRig: true,
    colorHex: '#38bdf8',
    speciesAffinity: { perch: 0.55, zander: 1.5, pike: 1.15 },
    description: 'Classic soft shad for stepped bottom jigging over zander & big perch.',
  },
  {
    id: 'sb_craw',
    name: 'Creature Craw 3"',
    category: 'softbait',
    weightG: 3.2,
    lengthMm: 75,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.14,
    aeroFactor: 0.8,
    supportsRig: true,
    colorHex: '#b45309',
    speciesAffinity: { perch: 1.24, zander: 1.2, pike: 0.42 },
    description: 'High-drag finesse craw with long pauses on Texas/Carolina/Cheburashka.',
  },
  {
    id: 'sb_big_swimbait',
    name: 'Monster Pike Shad 7.5"',
    category: 'softbait',
    weightG: 42.0,
    lengthMm: 190,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.24,
    aeroFactor: 0.82,
    supportsRig: true,
    colorHex: '#22c55e',
    speciesAffinity: { perch: 0.04, zander: 0.6, pike: 1.65 },
    description: 'Massive soft swimbait built to trigger solo trophy pike (60–130cm).',
  },
];

export const RIGS: RigSpec[] = [
  {
    id: 'direct',
    name: 'Direct Snap',
    hardwareWeightG: 0.1,
    sinkRateMultiplier: 1.0,
    castMultiplier: 1.0,
    bottomHoverM: 0.05,
    requiresSoftbait: false,
    requiresWeight: false,
    speciesBonus: { perch: 1.0, zander: 1.0, pike: 1.0 },
    description: 'Direct snap clip for spoons and hardbaits.',
  },
  {
    id: 'jighead',
    name: 'Classic Jig Head',
    hardwareWeightG: 0.3,
    sinkRateMultiplier: 1.0,
    castMultiplier: 1.0,
    bottomHoverM: 0.06,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.1, zander: 1.25, pike: 1.05 },
    description: 'Fixed hook + lead head for crisp bottom hops and zander thumps.',
  },
  {
    id: 'cheburashka',
    name: 'Cheburashka (Hinged)',
    hardwareWeightG: 0.4,
    sinkRateMultiplier: 0.98,
    castMultiplier: 1.05,
    bottomHoverM: 0.08,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.22, zander: 1.28, pike: 1.1 },
    description: 'Articulated hinge weight gives livelier tail action & extra casting distance.',
  },
  {
    id: 'dropshot',
    name: 'Drop Shot Rig',
    hardwareWeightG: 0.3,
    sinkRateMultiplier: 0.92,
    castMultiplier: 0.88,
    bottomHoverM: 0.45,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.4, zander: 1.25, pike: 0.45 },
    description: 'Suspends softbait 45cm off bottom while weight rests — deadly on lazy passive fish.',
  },
  {
    id: 'texas',
    name: 'Texas Rig (Weedless)',
    hardwareWeightG: 0.4,
    sinkRateMultiplier: 0.95,
    castMultiplier: 0.96,
    bottomHoverM: 0.08,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.15, zander: 1.05, pike: 1.12 },
    description: 'Bullet weight + offset hook for creeping slowly through Lisi weed edges.',
  },
  {
    id: 'carolina',
    name: 'Carolina Rig',
    hardwareWeightG: 0.6,
    sinkRateMultiplier: 0.86,
    castMultiplier: 0.92,
    bottomHoverM: 0.2,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.28, zander: 1.15, pike: 0.85 },
    description: 'Trailing softbait glides slowly behind sinker for ultra-slow finesse pauses.',
  },
  {
    id: 'jig_rig',
    name: 'Jig Rig',
    hardwareWeightG: 0.5,
    sinkRateMultiplier: 1.12,
    castMultiplier: 1.08,
    bottomHoverM: 0.12,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.18, zander: 1.32, pike: 0.92 },
    description: 'Pendulum teardrop sinker for long-cast bottom contact.',
  },
];

export const WEIGHTS: WeightSpec[] = [
  { id: 'w_0', grams: 0, label: '0g (Weightless)' },
  { id: 'w_03', grams: 0.3, label: '0.3g' },
  { id: 'w_05', grams: 0.5, label: '0.5g' },
  { id: 'w_1', grams: 1.0, label: '1g' },
  { id: 'w_2', grams: 2.0, label: '2g' },
  { id: 'w_35', grams: 3.5, label: '3.5g' },
  { id: 'w_5', grams: 5.0, label: '5g' },
  { id: 'w_7', grams: 7.0, label: '7g' },
  { id: 'w_10', grams: 10.0, label: '10g' },
  { id: 'w_14', grams: 14.0, label: '14g' },
  { id: 'w_20', grams: 20.0, label: '20g' },
  { id: 'w_28', grams: 28.0, label: '28g' },
  { id: 'w_40', grams: 40.0, label: '40g' },
  { id: 'w_60', grams: 60.0, label: '60g' },
  { id: 'w_80', grams: 80.0, label: '80g' },
];

// ==================== BALANCED 5-GROUP FISH ECOLOGY ====================
export const FISH_SPECIES: Record<FishSpeciesId, FishSpeciesSpec> = {
  small_perch: {
    id: 'small_perch',
    baseSpecies: 'perch',
    name: 'Small Perch',
    minLengthCm: 12,
    maxLengthCm: 25,
    minWeightKg: 0.03,
    maxWeightKg: 0.28,
    abundanceWeight: 1.0, // Most common, hunts in biggest groups
    rarityExponent: 1.85,
    schoolingLabel: 'Large Schools (Most Common)',
    preferredDepthM: [0.8, 5.5],
    preferredLureMm: [18, 72],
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
    abundanceWeight: 0.23, // Smaller groups, much rarer than small perch
    rarityExponent: 2.45,
    schoolingLabel: 'Small Groups (Rare)',
    preferredDepthM: [1.8, 7.5],
    preferredLureMm: [50, 120],
    hasRazorTeeth: false,
    leaderShyness: 0.95,
    fightPower: 1.24,
    biteStyle: 'nibble',
    colorHex: '#4d7c0f',
  },
  small_pike: {
    id: 'small_pike',
    baseSpecies: 'pike',
    name: 'Small Pike',
    minLengthCm: 20,
    maxLengthCm: 59,
    minWeightKg: 0.09,
    maxWeightKg: 1.65,
    abundanceWeight: 0.36, // Scattered all over, doesn't hunt in packs, low movement
    rarityExponent: 2.05,
    schoolingLabel: 'Scattered Ambush (Uncommon)',
    preferredDepthM: [1.0, 6.5],
    preferredLureMm: [55, 135],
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
    abundanceWeight: 0.085, // Hunts solo, rare trophy!
    rarityExponent: 2.65,
    schoolingLabel: 'Solo Trophy Hunter (Very Rare)',
    preferredDepthM: [2.0, 9.5],
    preferredLureMm: [95, 240],
    hasRazorTeeth: true,
    leaderShyness: 0.34,
    fightPower: 1.68,
    biteStyle: 'strike',
    colorHex: '#166534',
  },
  zander: {
    id: 'zander',
    baseSpecies: 'zander',
    name: 'Zander',
    minLengthCm: 32,
    maxLengthCm: 95,
    minWeightKg: 0.42,
    maxWeightKg: 9.8,
    abundanceWeight: 0.16, // Very small groups, almost doesn't move
    rarityExponent: 2.4,
    schoolingLabel: 'Tiny Bottom Groups (Rare)',
    preferredDepthM: [3.4, 12.0],
    preferredLureMm: [52, 145],
    hasRazorTeeth: false,
    leaderShyness: 1.0,
    fightPower: 1.38,
    biteStyle: 'thump',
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
    summary: 'Stable conditions. Fish feed opportunistically around weed edges and drop-offs.',
    tacticsTip: 'Classic stepped jigging, medium lures, suspending minnows & STD/HG ratios.',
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
    tacticsTip: 'Use HG/XG ratio, 2x–3x retrieve, larger spoons/cranks/shads & brisk twitches.',
  },
};

export interface TackleLoadout {
  rod: RodSpec;
  reel: ReelSpec;
  gearRatio: GearRatioSpec;
  braid: BraidSpec;
  leader: LeaderSpec;
  lure: LureSpec;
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
