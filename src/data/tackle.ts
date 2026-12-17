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
  id: RodClassId;
  name: string;
  minTestG: number;
  maxTestG: number;
  lengthM: number;
  stiffness: number;
  tipAction: number;
  recommendedPE: [number, number];
  accentColor: string;
  description: string;
}

export interface ReelSpec {
  id: string;
  size: number;
  name: string;
  optimalMaxWeightG: number;
  maxDragKg: number;
  gearRatio: number;
  retrieveCmPerTurn: number;
  lightWeightCastFactor: number;
  wearResistance: number;
  description: string;
}

export interface BraidSpec {
  id: string;
  pe: number;
  label: string;
  diameterMm: number;
  breakKg: number;
  weightPer100mG: number;
  castDrag: number;
}

export type LeaderCategory = 'fluorocarbon' | 'string_steel' | 'none';

export interface LeaderSpec {
  id: string;
  name: string;
  category: LeaderCategory;
  diameterMm: number;
  breakKg: number;
  stealthFactor: number;
  pikeBiteOffChance: number;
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

export interface LureSpec {
  id: string;
  name: string;
  category: LureCategory;
  weightG: number;
  lengthMm: number;
  buoyancy: BuoyancyType;
  baseSinkRateMs: number;
  targetRunDepthM?: number;
  aeroFactor: number;
  supportsRig: boolean;
  colorHex: string;
  speciesAffinity: Record<FishSpeciesId, number>;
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
  speciesBonus: Record<FishSpeciesId, number>;
  description: string;
}

export interface WeightSpec {
  id: string;
  grams: number;
  label: string;
}

export type FishSpeciesId = 'perch' | 'pike' | 'zander';

export interface FishSpeciesSpec {
  id: FishSpeciesId;
  name: string;
  minWeightKg: number;
  maxWeightKg: number;
  preferredDepthM: [number, number];
  preferredLureMm: [number, number];
  hasRazorTeeth: boolean;
  leaderShyness: number;
  fightPower: number;
  biteStyle: 'nibble' | 'thump' | 'strike';
  colorHex: string;
}

export const RODS: RodSpec[] = [
  {
    id: 'nano',
    name: 'Nano',
    minTestG: 0.1,
    maxTestG: 1.0,
    lengthM: 1.65,
    stiffness: 0.14,
    tipAction: 0.9,
    recommendedPE: [0.1, 0.2],
    accentColor: '#38bdf8',
    description: 'Ultra-delicate solid-tip blank for micro-jigs & morphing (0.1–1g).',
  },
  {
    id: 'micro',
    name: 'Micro',
    minTestG: 0.5,
    maxTestG: 4.0,
    lengthM: 1.85,
    stiffness: 0.24,
    tipAction: 0.84,
    recommendedPE: [0.15, 0.4],
    accentColor: '#22d3ee',
    description: 'Finesse micro-jigging blank with crisp tip feedback (0.5–4g).',
  },
  {
    id: 'ultralight',
    name: 'Ultralight',
    minTestG: 0.8,
    maxTestG: 7.0,
    lengthM: 2.02,
    stiffness: 0.34,
    tipAction: 0.8,
    recommendedPE: [0.2, 0.6],
    accentColor: '#34d399',
    description: 'Classic UL spinning rod for perch, area spoons & small cranks (0.8–7g).',
  },
  {
    id: 'light',
    name: 'Light',
    minTestG: 3.0,
    maxTestG: 15.0,
    lengthM: 2.18,
    stiffness: 0.46,
    tipAction: 0.76,
    recommendedPE: [0.4, 0.9],
    accentColor: '#a3e635',
    description: 'Versatile light spinning blank for jigs, minnows & spoons (3–15g).',
  },
  {
    id: 'medium_light',
    name: 'Medium-Light',
    minTestG: 5.0,
    maxTestG: 20.0,
    lengthM: 2.28,
    stiffness: 0.56,
    tipAction: 0.74,
    recommendedPE: [0.6, 1.2],
    accentColor: '#facc15',
    description: 'Balanced river/lake blank for twitching and mid-depth zander (5–20g).',
  },
  {
    id: 'medium',
    name: 'Medium',
    minTestG: 10.0,
    maxTestG: 35.0,
    lengthM: 2.40,
    stiffness: 0.68,
    tipAction: 0.72,
    recommendedPE: [0.8, 1.5],
    accentColor: '#fb923c',
    description: 'All-round predator rod for pike spoons, shads & deep cranks (10–35g).',
  },
  {
    id: 'medium_heavy',
    name: 'Medium-Heavy',
    minTestG: 20.0,
    maxTestG: 60.0,
    lengthM: 2.50,
    stiffness: 0.79,
    tipAction: 0.69,
    recommendedPE: [1.5, 2.5],
    accentColor: '#f87171',
    description: 'Strong backbone for heavy bottom jigging and large pike lures (20–60g).',
  },
  {
    id: 'heavy',
    name: 'Heavy',
    minTestG: 30.0,
    maxTestG: 90.0,
    lengthM: 2.62,
    stiffness: 0.89,
    tipAction: 0.66,
    recommendedPE: [2.0, 4.0],
    accentColor: '#e879f9',
    description: 'High-modulus heavy predator blank for big swimbaits & heavy jigs (30–90g).',
  },
  {
    id: 'extra_heavy',
    name: 'Extra-Heavy',
    minTestG: 50.0,
    maxTestG: 150.0,
    lengthM: 2.75,
    stiffness: 0.98,
    tipAction: 0.62,
    recommendedPE: [3.0, 8.0],
    accentColor: '#c084fc',
    description: 'Trophy-class stiff blank built for massive jerkbaits & big-bait pike (50–150g).',
  },
];

export const REELS: ReelSpec[] = [
  {
    id: 'reel_1000',
    size: 1000,
    name: '1000 Finesse',
    optimalMaxWeightG: 7,
    maxDragKg: 3.0,
    gearRatio: 5.1,
    retrieveCmPerTurn: 63,
    lightWeightCastFactor: 1.09,
    wearResistance: 1.0,
    description: 'Featherweight shallow spool — excels at sub-5g casts, wears quickly on heavy rigs.',
  },
  {
    id: 'reel_2000',
    size: 2000,
    name: '2000 Micro',
    optimalMaxWeightG: 14,
    maxDragKg: 4.5,
    gearRatio: 5.2,
    retrieveCmPerTurn: 69,
    lightWeightCastFactor: 1.05,
    wearResistance: 1.35,
    description: 'Smooth finesse reel for UL and light spinning.',
  },
  {
    id: 'reel_2500',
    size: 2500,
    name: '2500 All-Round',
    optimalMaxWeightG: 24,
    maxDragKg: 6.5,
    gearRatio: 5.3,
    retrieveCmPerTurn: 75,
    lightWeightCastFactor: 1.0,
    wearResistance: 1.85,
    description: 'Classic universal spinning reel for light to medium-light rigs.',
  },
  {
    id: 'reel_3000',
    size: 3000,
    name: '3000 Versatile',
    optimalMaxWeightG: 36,
    maxDragKg: 8.5,
    gearRatio: 5.2,
    retrieveCmPerTurn: 79,
    lightWeightCastFactor: 0.96,
    wearResistance: 2.4,
    description: 'Solid gearbox for medium predator fishing.',
  },
  {
    id: 'reel_4000',
    size: 4000,
    name: '4000 Power',
    optimalMaxWeightG: 58,
    maxDragKg: 11.0,
    gearRatio: 5.0,
    retrieveCmPerTurn: 84,
    lightWeightCastFactor: 0.91,
    wearResistance: 3.4,
    description: 'Reinforced drive gear for medium-heavy jigs and spoons.',
  },
  {
    id: 'reel_5000',
    size: 5000,
    name: '5000 Heavy',
    optimalMaxWeightG: 85,
    maxDragKg: 13.5,
    gearRatio: 4.9,
    retrieveCmPerTurn: 89,
    lightWeightCastFactor: 0.86,
    wearResistance: 4.8,
    description: 'Heavy-duty reel for big baits; slightly reduces finesse casting distance.',
  },
  {
    id: 'reel_6000',
    size: 6000,
    name: '6000 Big-Game',
    optimalMaxWeightG: 120,
    maxDragKg: 16.5,
    gearRatio: 4.8,
    retrieveCmPerTurn: 95,
    lightWeightCastFactor: 0.81,
    wearResistance: 6.5,
    description: 'High-torque metal body built for heavy predator lures.',
  },
  {
    id: 'reel_8000',
    size: 8000,
    name: '8000 Offshore',
    optimalMaxWeightG: 180,
    maxDragKg: 22.0,
    gearRatio: 4.6,
    retrieveCmPerTurn: 103,
    lightWeightCastFactor: 0.75,
    wearResistance: 9.5,
    description: 'Massive winch-like spool. Handles 150g+ effortlessly, noticeably slows tiny lures.',
  },
];

export const BRAIDS: BraidSpec[] = [
  { id: 'pe_01', pe: 0.1, label: 'PE #0.1', diameterMm: 0.053, breakKg: 1.1, weightPer100mG: 0.24, castDrag: 0.04 },
  { id: 'pe_015', pe: 0.15, label: 'PE #0.15', diameterMm: 0.064, breakKg: 1.5, weightPer100mG: 0.34, castDrag: 0.06 },
  { id: 'pe_02', pe: 0.2, label: 'PE #0.2', diameterMm: 0.074, breakKg: 1.9, weightPer100mG: 0.45, castDrag: 0.08 },
  { id: 'pe_03', pe: 0.3, label: 'PE #0.3', diameterMm: 0.090, breakKg: 2.7, weightPer100mG: 0.68, castDrag: 0.11 },
  { id: 'pe_04', pe: 0.4, label: 'PE #0.4', diameterMm: 0.104, breakKg: 3.5, weightPer100mG: 0.90, castDrag: 0.15 },
  { id: 'pe_05', pe: 0.5, label: 'PE #0.5', diameterMm: 0.117, breakKg: 4.3, weightPer100mG: 1.12, castDrag: 0.19 },
  { id: 'pe_06', pe: 0.6, label: 'PE #0.6', diameterMm: 0.128, breakKg: 5.2, weightPer100mG: 1.35, castDrag: 0.23 },
  { id: 'pe_07', pe: 0.7, label: 'PE #0.7', diameterMm: 0.138, breakKg: 6.0, weightPer100mG: 1.58, castDrag: 0.27 },
  { id: 'pe_08', pe: 0.8, label: 'PE #0.8', diameterMm: 0.148, breakKg: 6.8, weightPer100mG: 1.80, castDrag: 0.31 },
  { id: 'pe_09', pe: 0.9, label: 'PE #0.9', diameterMm: 0.157, breakKg: 7.5, weightPer100mG: 2.02, castDrag: 0.35 },
  { id: 'pe_10', pe: 1.0, label: 'PE #1.0', diameterMm: 0.165, breakKg: 8.6, weightPer100mG: 2.25, castDrag: 0.40 },
  { id: 'pe_15', pe: 1.5, label: 'PE #1.5', diameterMm: 0.205, breakKg: 12.2, weightPer100mG: 3.35, castDrag: 0.56 },
  { id: 'pe_20', pe: 2.0, label: 'PE #2.0', diameterMm: 0.235, breakKg: 15.8, weightPer100mG: 4.50, castDrag: 0.72 },
  { id: 'pe_30', pe: 3.0, label: 'PE #3.0', diameterMm: 0.285, breakKg: 22.5, weightPer100mG: 6.75, castDrag: 0.98 },
  { id: 'pe_40', pe: 4.0, label: 'PE #4.0', diameterMm: 0.330, breakKg: 29.0, weightPer100mG: 9.00, castDrag: 1.24 },
  { id: 'pe_50', pe: 5.0, label: 'PE #5.0', diameterMm: 0.370, breakKg: 35.5, weightPer100mG: 11.2, castDrag: 1.48 },
  { id: 'pe_60', pe: 6.0, label: 'PE #6.0', diameterMm: 0.405, breakKg: 42.0, weightPer100mG: 13.5, castDrag: 1.72 },
  { id: 'pe_80', pe: 8.0, label: 'PE #8.0', diameterMm: 0.470, breakKg: 54.0, weightPer100mG: 18.0, castDrag: 2.18 },
];

export const LEADERS: LeaderSpec[] = [
  {
    id: 'fluoro_thin',
    name: 'Fluorocarbon 0.16mm',
    category: 'fluorocarbon',
    diameterMm: 0.16,
    breakKg: 2.6,
    stealthFactor: 1.22,
    pikeBiteOffChance: 0.62,
    finessePenalty: 1.0,
    description: 'Virtually invisible underwater — maximum bites, easily severed by pike teeth.',
  },
  {
    id: 'fluoro_med',
    name: 'Fluorocarbon 0.30mm',
    category: 'fluorocarbon',
    diameterMm: 0.30,
    breakKg: 7.4,
    stealthFactor: 1.14,
    pikeBiteOffChance: 0.36,
    finessePenalty: 0.97,
    description: 'Stealthy all-round fluorocarbon; still vulnerable to sharp pike teeth.',
  },
  {
    id: 'fluoro_thick',
    name: 'Fluorocarbon 0.55mm',
    category: 'fluorocarbon',
    diameterMm: 0.55,
    breakKg: 18.5,
    stealthFactor: 1.04,
    pikeBiteOffChance: 0.16,
    finessePenalty: 0.89,
    description: 'Thick shock fluoro — resists light grazes, but big pike can still shear it.',
  },
  {
    id: 'string_light',
    name: 'String (Steel Wire) 15cm',
    category: 'string_steel',
    diameterMm: 0.28,
    breakKg: 10.0,
    stealthFactor: 0.83,
    pikeBiteOffChance: 0.0,
    finessePenalty: 0.92,
    description: 'Single-strand guitar-string steel leader. 100% pike bite-proof, slightly fewer bites.',
  },
  {
    id: 'string_heavy',
    name: 'String (Titanium) 28cm',
    category: 'string_steel',
    diameterMm: 0.42,
    breakKg: 26.0,
    stealthFactor: 0.74,
    pikeBiteOffChance: 0.0,
    finessePenalty: 0.84,
    description: 'Heavy-duty bite-proof string leader for trophy pike and big jerkbaits.',
  },
  {
    id: 'leader_none',
    name: 'No Leader (Direct Braid)',
    category: 'none',
    diameterMm: 0,
    breakKg: 999,
    stealthFactor: 0.90,
    pikeBiteOffChance: 0.78,
    finessePenalty: 1.0,
    description: 'Tied straight to braid. Visible to cautious fish and instantly cut by pike.',
  },
];

export const LURES: LureSpec[] = [
  {
    id: 'spoon_micro',
    name: 'Micro Area Spoon',
    category: 'spoon',
    weightG: 0.8,
    lengthMm: 22,
    buoyancy: 'sinking',
    baseSinkRateMs: 0.45,
    aeroFactor: 1.05,
    supportsRig: false,
    colorHex: '#fbbf24',
    speciesAffinity: { perch: 1.25, zander: 0.3, pike: 0.35 },
    description: 'Tiny fluttering metal spoon for nano/micro perch fishing.',
  },
  {
    id: 'spoon_ul',
    name: 'Finesse Spoon',
    category: 'spoon',
    weightG: 3.2,
    lengthMm: 34,
    buoyancy: 'sinking',
    baseSinkRateMs: 0.65,
    aeroFactor: 1.12,
    supportsRig: false,
    colorHex: '#e2e8f0',
    speciesAffinity: { perch: 1.2, zander: 0.55, pike: 0.7 },
    description: 'Compact metal spoon with tight shimmer on retrieve and fall.',
  },
  {
    id: 'spoon_cast',
    name: 'Classic Casting Spoon',
    category: 'spoon',
    weightG: 12.0,
    lengthMm: 58,
    buoyancy: 'sinking',
    baseSinkRateMs: 0.92,
    aeroFactor: 1.22,
    supportsRig: false,
    colorHex: '#f59e0b',
    speciesAffinity: { perch: 0.8, zander: 0.75, pike: 1.25 },
    description: 'Long-casting metal spoon with wide rolling flash.',
  },
  {
    id: 'spoon_pike',
    name: 'Heavy Pike Spoon',
    category: 'spoon',
    weightG: 28.0,
    lengthMm: 82,
    buoyancy: 'fast_sinking',
    baseSinkRateMs: 1.35,
    aeroFactor: 1.25,
    supportsRig: false,
    colorHex: '#cbd5e1',
    speciesAffinity: { perch: 0.2, zander: 0.6, pike: 1.4 },
    description: 'Heavy stamped spoon that bombs out far and sinks rapidly.',
  },
  {
    id: 'hb_micro_crank',
    name: 'Micro Crankbait (F)',
    category: 'hardbait',
    weightG: 2.2,
    lengthMm: 32,
    buoyancy: 'floating',
    baseSinkRateMs: -0.45,
    targetRunDepthM: 0.9,
    aeroFactor: 0.86,
    supportsRig: false,
    colorHex: '#84cc16',
    speciesAffinity: { perch: 1.3, zander: 0.45, pike: 0.5 },
    description: 'Buoyant micro crankbait — rises to the surface when paused.',
  },
  {
    id: 'hb_popper',
    name: 'Topwater Popper (F)',
    category: 'hardbait',
    weightG: 9.0,
    lengthMm: 65,
    buoyancy: 'floating',
    baseSinkRateMs: -0.75,
    targetRunDepthM: 0.05,
    aeroFactor: 0.94,
    supportsRig: false,
    colorHex: '#f43f5e',
    speciesAffinity: { perch: 1.05, zander: 0.15, pike: 1.15 },
    description: 'Floating surface lure. Twitch with gyro/rod to splash & pop.',
  },
  {
    id: 'hb_minnow_sp',
    name: 'Twitch Minnow 70 (SP)',
    category: 'hardbait',
    weightG: 6.8,
    lengthMm: 70,
    buoyancy: 'suspending',
    baseSinkRateMs: 0.0,
    targetRunDepthM: 1.4,
    aeroFactor: 0.92,
    supportsRig: false,
    colorHex: '#38bdf8',
    speciesAffinity: { perch: 1.15, zander: 0.9, pike: 1.1 },
    description: 'Suspending jerkbait — hangs motionless in the water column when paused.',
  },
  {
    id: 'hb_deep_crank',
    name: 'Deep Diver Crank (F)',
    category: 'hardbait',
    weightG: 14.5,
    lengthMm: 68,
    buoyancy: 'floating',
    baseSinkRateMs: -0.52,
    targetRunDepthM: 4.2,
    aeroFactor: 0.9,
    supportsRig: false,
    colorHex: '#eab308',
    speciesAffinity: { perch: 0.85, zander: 1.25, pike: 1.05 },
    description: 'Large lipped floating crank that digs down to 4.2m on retrieve and floats up on pause.',
  },
  {
    id: 'hb_minnow_ss',
    name: 'Jerk Minnow 110 (SS)',
    category: 'hardbait',
    weightG: 17.5,
    lengthMm: 110,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.28,
    targetRunDepthM: 2.0,
    aeroFactor: 0.96,
    supportsRig: false,
    colorHex: '#f97316',
    speciesAffinity: { perch: 0.45, zander: 1.05, pike: 1.35 },
    description: 'Slow-sinking predator minnow with erratic darting action on twitches.',
  },
  {
    id: 'hb_vib_fs',
    name: 'Lipless Vib 75 (FS)',
    category: 'hardbait',
    weightG: 21.0,
    lengthMm: 75,
    buoyancy: 'fast_sinking',
    baseSinkRateMs: 1.45,
    targetRunDepthM: 5.5,
    aeroFactor: 1.18,
    supportsRig: false,
    colorHex: '#a855f7',
    speciesAffinity: { perch: 0.75, zander: 1.35, pike: 1.15 },
    description: 'Fast-sinking rattling vib for deep central basins and zander drop-offs.',
  },
  {
    id: 'hb_swimbait_sf',
    name: 'Jointed Swimbait (SF)',
    category: 'hardbait',
    weightG: 46.0,
    lengthMm: 155,
    buoyancy: 'slow_floating',
    baseSinkRateMs: -0.18,
    targetRunDepthM: 2.2,
    aeroFactor: 0.84,
    supportsRig: false,
    colorHex: '#10b981',
    speciesAffinity: { perch: 0.05, zander: 0.65, pike: 1.5 },
    description: 'Slow-floating multi-jointed big bait built for trophy pike.',
  },
  {
    id: 'hb_magnum_jerk',
    name: 'Magnum Jerkbait (S)',
    category: 'hardbait',
    weightG: 82.0,
    lengthMm: 175,
    buoyancy: 'sinking',
    baseSinkRateMs: 0.78,
    targetRunDepthM: 3.0,
    aeroFactor: 0.93,
    supportsRig: false,
    colorHex: '#ef4444',
    speciesAffinity: { perch: 0.0, zander: 0.45, pike: 1.65 },
    description: 'Heavy sinking glider for Heavy / Extra-Heavy rods and monster pike.',
  },
  {
    id: 'sb_nano_worm',
    name: 'Nano Worm 1.2"',
    category: 'softbait',
    weightG: 0.2,
    lengthMm: 30,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.14,
    aeroFactor: 0.82,
    supportsRig: true,
    colorHex: '#ec4899',
    speciesAffinity: { perch: 1.45, zander: 0.4, pike: 0.2 },
    description: 'Micro silicone worm for nano-jigging (0.1–1g).',
  },
  {
    id: 'sb_micro_grub',
    name: 'Micro Twister 2"',
    category: 'softbait',
    weightG: 0.7,
    lengthMm: 50,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.18,
    aeroFactor: 0.85,
    supportsRig: true,
    colorHex: '#a3e635',
    speciesAffinity: { perch: 1.4, zander: 0.8, pike: 0.55 },
    description: 'Curly-tail softbait that vibrates on the lightest fall.',
  },
  {
    id: 'sb_finesse_shad',
    name: 'Finesse Shad 3"',
    category: 'softbait',
    weightG: 2.6,
    lengthMm: 76,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.22,
    aeroFactor: 0.88,
    supportsRig: true,
    colorHex: '#22d3ee',
    speciesAffinity: { perch: 1.25, zander: 1.3, pike: 0.9 },
    description: 'All-round paddle-tail shad for jigheads, cheburashka, and drop-shot.',
  },
  {
    id: 'sb_zander_shad',
    name: 'Zander Paddle-Tail 4.5"',
    category: 'softbait',
    weightG: 7.5,
    lengthMm: 115,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.26,
    aeroFactor: 0.9,
    supportsRig: true,
    colorHex: '#fde047',
    speciesAffinity: { perch: 0.55, zander: 1.5, pike: 1.25 },
    description: 'Classic stepped-jig softbait with heavy tail thump on the sink.',
  },
  {
    id: 'sb_pike_shad',
    name: 'Big Pike Shad 6.5"',
    category: 'softbait',
    weightG: 24.0,
    lengthMm: 165,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.30,
    aeroFactor: 0.87,
    supportsRig: true,
    colorHex: '#fb7185',
    speciesAffinity: { perch: 0.05, zander: 0.95, pike: 1.55 },
    description: 'Bulky soft swimbait for medium-heavy to heavy pike & big zander.',
  },
  {
    id: 'sb_monster_shad',
    name: 'Monster Softbait 9"',
    category: 'softbait',
    weightG: 56.0,
    lengthMm: 230,
    buoyancy: 'slow_sinking',
    baseSinkRateMs: 0.34,
    aeroFactor: 0.83,
    supportsRig: true,
    colorHex: '#c084fc',
    speciesAffinity: { perch: 0.0, zander: 0.5, pike: 1.75 },
    description: 'Giant softbait for Extra-Heavy tackle and trophy-class pike.',
  },
];

export const RIGS: RigSpec[] = [
  {
    id: 'direct',
    name: 'Direct Snap',
    hardwareWeightG: 0.1,
    sinkRateMultiplier: 1.0,
    castMultiplier: 1.0,
    bottomHoverM: 0,
    requiresSoftbait: false,
    requiresWeight: false,
    speciesBonus: { perch: 1.0, zander: 1.0, pike: 1.0 },
    description: 'Standard snap clip for spoons and hardbaits (no sinker).',
  },
  {
    id: 'jighead',
    name: 'Jig Head',
    hardwareWeightG: 0.2,
    sinkRateMultiplier: 1.05,
    castMultiplier: 1.02,
    bottomHoverM: 0.05,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.15, zander: 1.35, pike: 1.1 },
    description: 'Fixed lead head for crisp bottom tapping and stepped jigging.',
  },
  {
    id: 'cheburashka',
    name: 'Cheburashka (Articulated)',
    hardwareWeightG: 0.2,
    sinkRateMultiplier: 1.02,
    castMultiplier: 1.08,
    bottomHoverM: 0.08,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.25, zander: 1.3, pike: 1.12 },
    description: 'Hinged sinker gives softbaits freer action and longer casting distance.',
  },
  {
    id: 'dropshot',
    name: 'Drop Shot',
    hardwareWeightG: 0.3,
    sinkRateMultiplier: 1.12,
    castMultiplier: 0.94,
    bottomHoverM: 0.55,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.4, zander: 1.25, pike: 0.75 },
    description: 'Sinker rests on bottom while softbait hovers 0.55m above — twitch in place.',
  },
  {
    id: 'texas',
    name: 'Texas Rig',
    hardwareWeightG: 0.3,
    sinkRateMultiplier: 0.88,
    castMultiplier: 1.04,
    bottomHoverM: 0.06,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.1, zander: 1.18, pike: 1.08 },
    description: 'Sliding bullet weight for a smoother, weedless gliding fall.',
  },
  {
    id: 'carolina',
    name: 'Carolina Rig',
    hardwareWeightG: 0.5,
    sinkRateMultiplier: 0.72,
    castMultiplier: 1.06,
    bottomHoverM: 0.22,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.28, zander: 1.22, pike: 0.95 },
    description: 'Trailing softbait glides slowly behind the sinker after bottom contact.',
  },
  {
    id: 'jig_rig',
    name: 'Jig Rig (Jika)',
    hardwareWeightG: 0.3,
    sinkRateMultiplier: 1.22,
    castMultiplier: 1.1,
    bottomHoverM: 0.1,
    requiresSoftbait: true,
    requiresWeight: true,
    speciesBonus: { perch: 1.18, zander: 1.28, pike: 1.05 },
    description: 'Compact teardrop sinker on split ring — casts like a bullet and sinks fast.',
  },
];

export const WEIGHTS: WeightSpec[] = [
  { id: 'w_0', grams: 0, label: '0g (Weightless)' },
  { id: 'w_03', grams: 0.3, label: '0.3g' },
  { id: 'w_05', grams: 0.5, label: '0.5g' },
  { id: 'w_1', grams: 1, label: '1g' },
  { id: 'w_2', grams: 2, label: '2g' },
  { id: 'w_35', grams: 3.5, label: '3.5g' },
  { id: 'w_5', grams: 5, label: '5g' },
  { id: 'w_7', grams: 7, label: '7g' },
  { id: 'w_10', grams: 10, label: '10g' },
  { id: 'w_14', grams: 14, label: '14g' },
  { id: 'w_20', grams: 20, label: '20g' },
  { id: 'w_28', grams: 28, label: '28g' },
  { id: 'w_40', grams: 40, label: '40g' },
  { id: 'w_60', grams: 60, label: '60g' },
  { id: 'w_80', grams: 80, label: '80g' },
];

export const FISH_SPECIES: Record<FishSpeciesId, FishSpeciesSpec> = {
  perch: {
    id: 'perch',
    name: 'Perch',
    minWeightKg: 0.08,
    maxWeightKg: 1.9,
    preferredDepthM: [1.0, 6.0],
    preferredLureMm: [20, 85],
    hasRazorTeeth: false,
    leaderShyness: 0.85,
    fightPower: 1.15,
    biteStyle: 'nibble',
    colorHex: '#65a30d',
  },
  zander: {
    id: 'zander',
    name: 'Zander',
    minWeightKg: 0.65,
    maxWeightKg: 8.8,
    preferredDepthM: [4.2, 12.0],
    preferredLureMm: [50, 145],
    hasRazorTeeth: false,
    leaderShyness: 1.0,
    fightPower: 1.35,
    biteStyle: 'thump',
    colorHex: '#94a3b8',
  },
  pike: {
    id: 'pike',
    name: 'Pike',
    minWeightKg: 0.85,
    maxWeightKg: 14.5,
    preferredDepthM: [1.5, 9.5],
    preferredLureMm: [55, 240],
    hasRazorTeeth: true,
    leaderShyness: 0.3,
    fightPower: 1.6,
    biteStyle: 'strike',
    colorHex: '#15803d',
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
    activityBiteFactor: { passive: 1.26, neutral: 1.06, active: 0.88 },
    description:
      'Low gear ratio with high cranking torque. Ideal for ultra-slow rolling and passive, cold-front fish.',
  },
  {
    id: 'std',
    code: 'STD',
    name: 'Standard (5.2:1)',
    ratio: 5.2,
    retrieveMultiplier: 1.0,
    torqueBonus: 1.0,
    activityBiteFactor: { passive: 1.04, neutral: 1.1, active: 1.02 },
    description:
      'Versatile standard ratio balancing steady bottom jigging, cranks, and spoons.',
  },
  {
    id: 'hg',
    code: 'HG',
    name: 'High Gear (5.8:1)',
    ratio: 5.8,
    retrieveMultiplier: 1.15,
    torqueBonus: 0.91,
    activityBiteFactor: { passive: 0.74, neutral: 0.96, active: 1.18 },
    description:
      'Fast slack pickup and brisk lure speed. Great for active fish & twitching; triggers fewer bites from passive fish.',
  },
  {
    id: 'xg',
    code: 'XG',
    name: 'Extra-High (6.3:1)',
    ratio: 6.3,
    retrieveMultiplier: 1.28,
    torqueBonus: 0.83,
    activityBiteFactor: { passive: 0.54, neutral: 0.84, active: 1.32 },
    description:
      'High-speed retrieve for burning spoons, topwater, and aggressive feeding sprees. Too fast for lethargic fish.',
  },
];

export const FISH_ACTIVITY_LEVELS: Record<FishActivityLevel, FishActivitySpec> = {
  passive: {
    id: 'passive',
    label: 'Passive (Cold Front)',
    shortLabel: 'Passive',
    waterTempC: 7.5,
    pressureHpa: 1025,
    idealRetrieveSpeed: 1.0,
    idealLureMm: 42,
    idealWeightG: 2.0,
    baseBiteRate: 0.76,
    leaderScrutiny: 1.35,
    summary: 'High barometric pressure & cold water. Predators are lethargic and inspect lures closely.',
    tacticsTip: 'Use PG/STD ratio, 1x slow retrieve, small softbaits, light weights (long hang-time), drop-shot/suspending pauses & thin fluorocarbon.',
  },
  neutral: {
    id: 'neutral',
    label: 'Neutral (Stable)',
    shortLabel: 'Neutral',
    waterTempC: 13.0,
    pressureHpa: 1013,
    idealRetrieveSpeed: 1.85,
    idealLureMm: 78,
    idealWeightG: 8.0,
    baseBiteRate: 1.0,
    leaderScrutiny: 1.0,
    summary: 'Stable pressure and moderate temperatures. Fish feed opportunistically around drop-offs.',
    tacticsTip: 'Classic stepped jigging (2 turns + bottom fall), medium lures, suspending minnows & STD/HG ratios.',
  },
  active: {
    id: 'active',
    label: 'Active (Feeding Spree)',
    shortLabel: 'Active',
    waterTempC: 16.5,
    pressureHpa: 1001,
    idealRetrieveSpeed: 2.65,
    idealLureMm: 120,
    idealWeightG: 18.0,
    baseBiteRate: 1.32,
    leaderScrutiny: 0.65,
    summary: 'Falling pressure front! Aggressive predators actively chase baitfish across mid-water and drop-offs.',
    tacticsTip: 'Use HG/XG ratio, 2x–3x retrieve, larger flashy spoons/cranks/vibs/shads, aggressive twitches & heavier reaction weights.',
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

export const LAKE_SIZE_M = 160;
export const LAKE_HALF_M = LAKE_SIZE_M / 2;
export const MAX_LAKE_DEPTH_M = 12.0;

export const PRESET_SPOTS: FishingSpot[] = [
  { id: 'south_center', label: 'South Bank', x: 0, z: LAKE_HALF_M, facingYaw: Math.atan2(0, LAKE_HALF_M) },
  { id: 'north_center', label: 'North Bank', x: 0, z: -LAKE_HALF_M, facingYaw: Math.atan2(0, -LAKE_HALF_M) },
  { id: 'west_center', label: 'West Bank', x: -LAKE_HALF_M, z: 0, facingYaw: Math.atan2(-LAKE_HALF_M, 0) },
  { id: 'east_center', label: 'East Bank', x: LAKE_HALF_M, z: 0, facingYaw: Math.atan2(LAKE_HALF_M, 0) },
  { id: 'sw_corner', label: 'SW Corner', x: -LAKE_HALF_M * 0.72, z: LAKE_HALF_M, facingYaw: Math.atan2(-LAKE_HALF_M * 0.72, LAKE_HALF_M) },
  { id: 'se_corner', label: 'SE Corner', x: LAKE_HALF_M * 0.72, z: LAKE_HALF_M, facingYaw: Math.atan2(LAKE_HALF_M * 0.72, LAKE_HALF_M) },
  { id: 'nw_corner', label: 'NW Corner', x: -LAKE_HALF_M * 0.72, z: -LAKE_HALF_M, facingYaw: Math.atan2(-LAKE_HALF_M * 0.72, -LAKE_HALF_M) },
  { id: 'ne_corner', label: 'NE Corner', x: LAKE_HALF_M * 0.72, z: -LAKE_HALF_M, facingYaw: Math.atan2(LAKE_HALF_M * 0.72, -LAKE_HALF_M) },
];
