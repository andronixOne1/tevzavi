import {
  FISH_ACTIVITY_LEVELS,
  FISH_SIZE_TIERS,
  FISH_SPECIES,
  MAX_LAKE_DEPTH_M,
  getFishSizeCategory,
} from '../data/tackle';
import {
  getHiddenHabitatMultiplierFor,
  getLakeConfig,
  getLakeDepthFor,
  isInsideLakeFor,
  isInsideReedBedFor,
  signedDistanceToLakeShore,
  type LakeId,
} from '../data/lakesRegistry';
import { evaluateLureColorMultiplier } from '../data/lureColors';
import type {
  FishActivityLevel,
  FishSizeCategory,
  FishSpeciesId,
  FishSpeciesSpec,
  LureSpec,
  RigSpec,
  TackleLoadout,
} from '../data/tackle';
import type { LisiScannerSnapshot } from './lisiScanner';
import { computeSolarLightCondition } from './solarLight';
import { ROD_ACTION_PROFILES, getRodActionTechniqueMult } from '../data/rodAction';
import type { AggregatedRpgBonuses } from '../data/rpgItems';
import { getCurrentLang } from '../i18n/I18nContext';
import { translateKey } from '../i18n/translations';

export type RodLoadStatus = 'under' | 'optimal' | 'over';

export interface SetupPhysicsReport {
  totalWeightG: number;
  rodStatus: RodLoadStatus;
  rodStatusMessage: string;
  maxCastDistanceM: number;
  rodBreakChanceOnCast: number;
  braidSnapChanceOnCast: number;
  reelWearPerCast: number;
  effectiveRetrieveCmPerTurn: number;
  jigEfficiency: number;
  /**
   * Rod tip jigging responsiveness based on lure weight vs rod test:
   * > 1.3 = under-test (very sharp, rigid, un-damped flicks)
   * ~ 1.0 = optimal in-range (perfect crisp springy jigging)
   * < 0.65 = over-test (heavily smoothed, sluggish overloaded tip)
   */
  rodTipResponsiveness: number;
  /** Baseline static rod-tip droop from lure weight (0.005 under-test .. 0.48 overloaded) */
  rodTipStaticSag: number;
  /** Positive = sinks (m/s), negative = floats up (m/s), 0 = suspends */
  sinkRateMs: number;
  effectiveBreakKg: number;
  /** Effective max reel drag (kg) — upgraded to at least 50kg by Mythic 50kg Drag regardless of reel/line */
  effectiveMaxDragKg: number;
  /** Shock absorption multiplier from fluorocarbon stretch + soft rod blank flex (1.0..1.58) */
  shockCushionMultiplier: number;
  /** Dynamic fight break threshold (kg) after fluorocarbon & rod softness shock absorption */
  effectiveFightBreakKg: number;
  /** Combined tackle haptic sensitivity (0.25..1.0) from rod + reel + braid quality */
  tackleSensitivity: number;
  /** False on cheapest budget rods — suppresses subtle jig bottom-tap haptics */
  canFeelBottomTap: boolean;
  pikeBiteOffRiskLabel: 'Safe' | 'Low' | 'Medium' | 'High' | 'Extreme';
  biteStealthMultiplier: number;
  /** 0..100 match score against current fish activity conditions */
  activityMatchPct: number;
  activityMatchLabel: 'Poor' | 'Fair' | 'Good' | 'Ideal';
  warnings: string[];
}

export interface HookedPreyFish {
  species: FishSpeciesSpec;
  sizeCategory: FishSizeCategory;
  lengthCm: number;
  weightKg: number;
  /** True when caught simultaneously by Mythic Tandem Weave instead of predator ambush */
  isTandem?: boolean;
}

export interface HookedFish {
  species: FishSpeciesSpec;
  sizeCategory: FishSizeCategory;
  lengthCm: number;
  weightKg: number;
  stamina: number;
  maxStamina: number;
  burstTimer: number;
  isBursting: boolean;
  isFatigued: boolean;
  energyState: 'burst' | 'steady' | 'fatigued';
  pullForceKg: number;
  distanceM: number;
  depthM: number;
  targetDepthM: number;
  lateralAngleRad: number;
  targetLateralAngleRad: number;
  lateralVelRad: number;
  headShakePhase: number;
  fightElapsedS: number;
  /** Pike "candle" jump state: leaps vertically out of water shaking its head to throw the lure */
  isCandling?: boolean;
  candleTimer?: number;
  candleCooldownS?: number;
  biteOffChecksDone: number;
  /** Set when a bigger predator ambushed and clamped onto this smaller hooked fish */
  ambushPrey?: HookedPreyFish;
  /** Prevents checking predator ambush more than once per fight */
  ambushChecked?: boolean;
}

/**
 * Distance attenuation for tactile feedback: the farther the jig/fish, the weaker the haptics.
 */
export function computeDistanceHapticFactor(distanceM: number): number {
  return Math.max(0.26, Math.min(1.0, 1.0 - Math.max(0, distanceM - 3) / 80));
}

/**
 * Real Lisi Lake bathymetry interpolated from scanner sonar points.
 */
export function getLakeDepth(x: number, z: number, lakeId: LakeId = 'lisi_lake'): number {
  return getLakeDepthFor(lakeId, x, z);
}

export function isInsideLake(
  x: number,
  z: number,
  marginM = 1.5,
  lakeId: LakeId = 'lisi_lake'
): boolean {
  return isInsideLakeFor(lakeId, x, z, marginM);
}

/**
 * Computes a linear bite-rate penalty when pairing a small softbait with an
 * oversized sinker on attached rigs (Jig Head, Cheburashka, Texas, Jig Rig).
 * Drop Shot and Carolina rigs are exempt because the lure isn't fixed to the weight.
 */
export function computeOversizedSinkerPenalty(
  lure: LureSpec,
  rig: RigSpec,
  sinkerG: number
): { maxIdealSinkerG: number; biteMultiplier: number; penaltyPct: number } {
  if (
    !lure.supportsRig ||
    lure.category !== 'softbait' ||
    sinkerG <= 0 ||
    rig.exemptOversizedSinker ||
    rig.id === 'dropshot' ||
    rig.id === 'carolina'
  ) {
    return { maxIdealSinkerG: Infinity, biteMultiplier: 1.0, penaltyPct: 0 };
  }
  const maxIdealSinkerG = Number(Math.max(1.8, Math.pow(lure.lengthMm / 21.5, 2.0)).toFixed(1));
  if (sinkerG <= maxIdealSinkerG) {
    return { maxIdealSinkerG, biteMultiplier: 1.0, penaltyPct: 0 };
  }
  const excessRatio = (sinkerG - maxIdealSinkerG) / maxIdealSinkerG;
  const biteMultiplier = Math.max(0.15, Number((1 - excessRatio * 0.28).toFixed(3)));
  const penaltyPct = Math.round((1 - biteMultiplier) * 100);
  return { maxIdealSinkerG, biteMultiplier, penaltyPct };
}

/**
 * Computes full spinning tackle physics including gear sensitivity, ratio, and activity match.
 */
export function evaluateSetup(
  loadout: TackleLoadout,
  activity: FishActivityLevel = 'neutral',
  rpg?: AggregatedRpgBonuses,
  remainingLineM?: number
): SetupPhysicsReport {
  const { rod, reel, gearRatio, braid, leader, lure, rig, weight } = loadout;
  const sinkerG = lure.supportsRig ? weight.grams : 0;
  const effRigHardwareG =
    lure.supportsRig && sinkerG > 0
      ? Math.min(rig.hardwareWeightG, Math.max(0.04, Number((sinkerG * 0.15).toFixed(2))))
      : rig.hardwareWeightG;
  const totalWeightG = Number((lure.weightG + sinkerG + effRigHardwareG).toFixed(2));
  const warnings: string[] = [];

  // RPG stat modifiers (default cleanly to 0 when omitted)
  const effHeavyTolMult = 1 + ((rpg?.heavyTolPct ?? 0) + (rpg?.braidCastWeightPct ?? 0) * 0.5) / 100;
  const effDurabilityMult = Math.max(0.45, 1 - (rpg?.durabilityPct ?? 0) / 100);
  const effLightCastMult = 1 + (rpg?.lightCastPct ?? 0) / 100;
  const effCastDistMult =
    (1 + ((rpg?.castDistPct ?? 0) + (rpg?.lureCastDistPct ?? 0)) / 100) *
    (rpg?.braidCastDistMult ?? 1.0);
  const effJigCrispMult = 1 + (rpg?.jigCrispPct ?? 0) / 100;
  const effShockAbsBonus = (rpg?.shockAbsPct ?? 0) / 100;
  const effBiteSensBonus = (rpg?.biteSensPct ?? 0) / 100;
  const effMinTestG = rpg?.mythicOmniTest ? 0.1 : rod.minTestG;
  const effMaxTestG = rpg?.mythicOmniTest
    ? Math.max(100, rod.maxTestG * effHeavyTolMult)
    : rod.maxTestG * effHeavyTolMult * (rpg?.braidIgnoreRodLimit ? 1.45 : 1.0);
  const effReelMaxWeightG = reel.optimalMaxWeightG * effHeavyTolMult;

  // 1. Rod loading & tip-response physics
  let rodStatus: RodLoadStatus = 'optimal';
  let rodCastEfficiency = 1.0;
  let rodBreakChanceOnCast = 0;
  let jigEfficiency = 1.0;
  let rodTipResponsiveness = 1.0;
  let rodTipStaticSag = 0.05;
  let rodStatusMessage = `Optimal load (${effMinTestG}–${effMaxTestG.toFixed(effMaxTestG >= 100 ? 0 : 1)}g)`;

  if (totalWeightG < effMinTestG) {
    rodStatus = 'under';
    const underRatio = Math.min(1, (effMinTestG - totalWeightG) / effMinTestG);
    rodCastEfficiency = Math.max(0.24, 1 - 0.68 * Math.pow(underRatio, 0.8));
    jigEfficiency = Math.max(0.42, 1 - 0.48 * underRatio);
    // Under-test: blank doesn't load — tip is very sharp, stiff & snappy!
    rodTipResponsiveness = Number((1.35 + underRatio * 0.65).toFixed(2));
    rodTipStaticSag = 0.006;
    rodStatusMessage = `Under-test (${totalWeightG}g < ${effMinTestG}g): sharp/rigid tip, weak blank load.`;
    warnings.push(
      translateKey(getCurrentLang(), 'warn.rodUnder', {
        w: totalWeightG,
        rod: rod.name,
        min: effMinTestG,
      })
    );
  } else if (totalWeightG > effMaxTestG) {
    rodStatus = 'over';
    const overRatio = (totalWeightG - effMaxTestG) / effMaxTestG;
    rodCastEfficiency = 1 / (1 + 0.85 * Math.pow(overRatio, 1.15));
    jigEfficiency = Math.max(0.18, 1 / (1 + 1.05 * overRatio));
    // Over-test: heavy blank smoothing, sluggish lag & visible tip sag!
    rodTipResponsiveness = Number(Math.max(0.18, 1 / (1 + overRatio * 1.85)).toFixed(2));
    rodTipStaticSag = Number(Math.min(0.48, 0.13 + overRatio * 0.24).toFixed(3));
    rodBreakChanceOnCast = Math.min(
      0.95,
      (0.05 * overRatio + 0.11 * Math.pow(overRatio, 1.45)) * effDurabilityMult
    );
    rodStatusMessage = `OVERLOAD (${totalWeightG}g > ${effMaxTestG.toFixed(1)}g): sluggish tip & ${(rodBreakChanceOnCast * 100).toFixed(0)}% snap risk!`;
    warnings.push(
      translateKey(getCurrentLang(), 'warn.rodOver', {
        rod: rod.name,
        w: totalWeightG,
        max: effMaxTestG.toFixed(1),
        pct: (rodBreakChanceOnCast * 100).toFixed(0),
      })
    );
  } else {
    const span = Math.max(0.1, effMaxTestG - rod.minTestG);
    const pos = (totalWeightG - rod.minTestG) / span;
    const sweetSpot = 1 - Math.abs(pos - 0.58) * 0.14;
    rodCastEfficiency = Math.max(0.92, Math.min(1.06, sweetSpot));
    // Perfect in-range jigging!
    jigEfficiency = Number((1.0 + (1 - Math.abs(pos - 0.5) * 2) * 0.12).toFixed(2));
    rodTipResponsiveness = Number((1.12 - pos * 0.24).toFixed(2));
    rodTipStaticSag = Number((0.025 + pos * 0.085).toFixed(3));
  }
  const actProf = ROD_ACTION_PROFILES[rod.action];
  jigEfficiency = Number((jigEfficiency * effJigCrispMult * actProf.jigEfficiencyMult).toFixed(2));
  rodCastEfficiency *= actProf.castDistMult * (totalWeightG < 2.5 ? actProf.ulLightCastMult : 1.0);

  // 2. Reel & gear ratio physics
  const lightWeightBlend = Math.max(0, Math.min(1, (14 - totalWeightG) / 14));
  const lightBonus = totalWeightG < 5.5 ? effLightCastMult : 1 + (effLightCastMult - 1) * 0.4;
  const reelCastFactor =
    (1 * (1 - lightWeightBlend) + reel.lightWeightCastFactor * lightWeightBlend) * lightBonus;
  const effectiveRetrieveCmPerTurn = Math.round(
    reel.retrieveCmPerTurn * gearRatio.retrieveMultiplier
  );

  let reelWearPerCast = (0.06 / (reel.wearResistance * gearRatio.torqueBonus)) * effDurabilityMult;
  if (totalWeightG > effReelMaxWeightG) {
    const reelOver = (totalWeightG - effReelMaxWeightG) / effReelMaxWeightG;
    reelWearPerCast =
      ((2.4 * Math.pow(reelOver, 1.3)) / (reel.wearResistance * gearRatio.torqueBonus)) *
      effDurabilityMult;
    warnings.push(
      translateKey(getCurrentLang(), 'warn.reelOver', {
        reel: reel.name,
        ratio: gearRatio.code,
        w: totalWeightG,
        max: effReelMaxWeightG.toFixed(1),
        wear: reelWearPerCast.toFixed(1),
      })
    );
  }

  // 3. Braid physics
  const weightMomentum = Math.pow(Math.max(0.2, totalWeightG), 0.52);
  const braidDragRatio = braid.castDrag / (0.35 + 0.22 * weightMomentum);
  const rawBraidDistanceFactor = Math.max(0.16, 1 / (1 + 0.72 * braidDragRatio));
  const braidDistanceFactor = rpg?.braidIgnoreRodLimit
    ? Math.max(0.92, rawBraidDistanceFactor)
    : rawBraidDistanceFactor;

  if (braidDistanceFactor < 0.62 && !rpg?.braidIgnoreRodLimit) {
    warnings.push(
      translateKey(getCurrentLang(), 'warn.braidThick', {
        braid: braid.label,
        mm: braid.diameterMm,
        w: totalWeightG,
        pct: Math.round((1 - braidDistanceFactor) * 100),
      })
    );
  }

  const safeCastWeightG = braid.breakKg * 4.2 * (1 + (rpg?.braidCastWeightPct ?? 0) / 100);
  let braidSnapChanceOnCast = 0;
  if (totalWeightG > safeCastWeightG && !rpg?.braidUnbreakable) {
    const excess = (totalWeightG - safeCastWeightG) / safeCastWeightG;
    braidSnapChanceOnCast = Math.min(0.92, 0.08 * excess + 0.18 * Math.pow(excess, 1.35));
    warnings.push(
      translateKey(getCurrentLang(), 'warn.braidSnap', {
        braid: braid.label,
        kg: braid.breakKg,
        w: totalWeightG,
        pct: Math.round(braidSnapChanceOnCast * 100),
      })
    );
  }

  // 4. Max cast distance (capped by remaining line length on the spool!)
  const lengthBonus = 0.72 + (rod.lengthM / 2.4) * 0.34;
  const rawBallisticM = 11.5 + 16.5 * Math.pow(Math.max(0.1, totalWeightG), 0.37);
  const leaderCastMult = 1 + (leader.castBonusPct ?? 0) / 100;
  const rawDistance =
    rawBallisticM *
    lengthBonus *
    lure.aeroFactor *
    rig.castMultiplier *
    rodCastEfficiency *
    reelCastFactor *
    braidDistanceFactor *
    effCastDistMult *
    leaderCastMult;

  const rawScaledDist = rpg?.mythicCast200m
    ? Math.max(rawDistance * 2.1, 145 + Math.pow(Math.max(0.5, totalWeightG), 0.35) * 18)
    : rawDistance;
  const ballisticMaxM = Math.max(2.5, Math.min(rpg?.mythicCast200m ? 200 : 165, rawScaledDist));
  const cappedBySpoolM =
    typeof remainingLineM === 'number' && !rpg?.braidInfiniteSpool
      ? Math.max(0, Math.min(ballisticMaxM, remainingLineM))
      : ballisticMaxM;
  const maxCastDistanceM = Number(cappedBySpoolM.toFixed(1));
  if (typeof remainingLineM === 'number' && remainingLineM < 30 && !rpg?.braidInfiniteSpool) {
    warnings.push(
      translateKey(getCurrentLang(), 'warn.lowLine', { m: Math.round(remainingLineM) })
    );
  }

  // 5. Realistic weight-differentiated sink / float physics:
  //    Light nano sinkers (0.3-1g) hover/glide gently (0.18-0.36 m/s);
  //    Medium jigs (3.5-10g) fall crisply (0.7-1.3 m/s);
  //    Heavy jigs (20-80g) punch down rapidly (1.8-4.0 m/s)!
  let sinkRateMs = lure.baseSinkRateMs;
  if (lure.supportsRig) {
    const weightSink = sinkerG > 0 ? 0.34 * Math.pow(sinkerG, 0.56) : 0;
    // Bulky softbaits create more hydrodynamic drag than slim nano worms
    const softbaitWaterDrag = 1 / (1 + Math.max(0, lure.lengthMm - 28) * 0.0045);
    // Thick PE line slows down ultra-light sinkers much more than heavy sinkers (Hydro-Glide removes drag!)
    const lineWaterDrag = rpg?.braidHydroGlide
      ? 1.0
      : 1 / (1 + braid.castDrag * (0.26 / (1 + sinkerG * 0.14)));
    const rawSink = (lure.baseSinkRateMs * 0.7 + weightSink) * rig.sinkRateMultiplier;
    sinkRateMs = Number((rawSink * softbaitWaterDrag * lineWaterDrag).toFixed(2));
  } else {
    const lineWaterDrag = rpg?.braidHydroGlide ? 1.0 : 1 / (1 + braid.castDrag * 0.12);
    const nonRigScale = lure.baseSinkRateMs > 0 ? 1.18 : 1.0;
    sinkRateMs = Number((lure.baseSinkRateMs * nonRigScale * lineWaterDrag).toFixed(2));
  }
  if (sinkRateMs > 0 && rpg?.lureDeepRunnerPct) {
    sinkRateMs = Number((sinkRateMs * (1 + rpg.lureDeepRunnerPct / 100)).toFixed(2));
  }
  if (sinkRateMs > 0 && rpg?.setDeepNocturnalEdge) {
    sinkRateMs = Number((sinkRateMs * 1.25).toFixed(2));
  }

  const braidBreakBoosted = braid.breakKg * (1 + (rpg?.braidKnotStrengthPct ?? 0) / 100);
  const effectiveBreakKg = Number(Math.min(braidBreakBoosted, leader.breakKg).toFixed(2));
  const fluoroStretchBonus =
    leader.shockCushionBonus ?? (leader.category === 'fluorocarbon' ? 0.14 : 0);
  const rodSoftnessBonus = Math.max(0, 1 - rod.stiffness) * 0.22;
  const shockCushionMultiplier = Number(
    (1 + fluoroStretchBonus + rodSoftnessBonus + actProf.shockCushionBonus + effShockAbsBonus).toFixed(2)
  );
  const effectiveFightBreakKg = Number((effectiveBreakKg * shockCushionMultiplier).toFixed(2));

  // Combined haptic sensitivity: rod blank dominates (62%), reel (18%), braid (20%) + action & terminal feel
  const termSensBonus =
    (leader.sensitivityBonus ?? 0) + (lure.supportsRig ? rig.sensitivityBonus ?? 0 : 0);
  const tackleSensitivity = Number(
    Math.max(
      0.2,
      Math.min(
        1.0,
        (rod.sensitivity * 0.62 + reel.sensitivity * 0.18 + braid.sensitivity * 0.2) *
          (1 + effBiteSensBonus) +
          actProf.sensitivityBonus +
          termSensBonus
      )
    ).toFixed(2)
  );
  const canFeelBottomTap = rod.canFeelBottomTap;

  let pikeBiteOffRiskLabel: SetupPhysicsReport['pikeBiteOffRiskLabel'] = 'Safe';
  if (!rpg?.leaderCannotLose && !rpg?.mythicPhantomWire) {
    if (leader.pikeBiteOffChance >= 0.6) pikeBiteOffRiskLabel = 'Extreme';
    else if (leader.pikeBiteOffChance >= 0.35) pikeBiteOffRiskLabel = 'High';
    else if (leader.pikeBiteOffChance >= 0.15) pikeBiteOffRiskLabel = 'Medium';
    else if (leader.pikeBiteOffChance > 0) pikeBiteOffRiskLabel = 'Low';
  }

  const biteStealthMultiplier = Number(
    (
      rpg?.mythicPhantomWire
        ? Math.max(leader.stealthFactor, 1.45)
        : leader.stealthFactor * (totalWeightG < 3 ? leader.finessePenalty : 1)
    ).toFixed(2)
  );

  // 6. Activity Match Score
  const act = FISH_ACTIVITY_LEVELS[activity];
  const ratioFit = gearRatio.activityBiteFactor[activity];
  const sizeDiff = Math.abs(lure.lengthMm - act.idealLureMm) / Math.max(40, act.idealLureMm);
  const sizeScore = Math.max(0.45, 1.12 - sizeDiff * 0.45);
  const weightDiff = Math.abs(totalWeightG - act.idealWeightG) / Math.max(6, act.idealWeightG * 1.4);
  const weightScore = Math.max(0.5, 1.1 - weightDiff * 0.35);

  const rawMatch = (ratioFit * 0.45 + sizeScore * 0.3 + weightScore * 0.25) / 1.15;
  const activityMatchPct = Math.round(Math.max(25, Math.min(100, rawMatch * 100)));
  const activityMatchLabel: SetupPhysicsReport['activityMatchLabel'] =
    activityMatchPct >= 85
      ? 'Ideal'
      : activityMatchPct >= 68
      ? 'Good'
      : activityMatchPct >= 50
      ? 'Fair'
      : 'Poor';

  if (activity === 'passive' && (gearRatio.id === 'hg' || gearRatio.id === 'xg')) {
    warnings.push(
      translateKey(getCurrentLang(), 'warn.highGearPassive', {
        code: gearRatio.code,
        ratio: gearRatio.ratio,
      })
    );
  }
  if (!canFeelBottomTap) {
    warnings.push(
      translateKey(getCurrentLang(), 'warn.budgetBlank', { rod: rod.name })
    );
  }
  const sinkerPen = computeOversizedSinkerPenalty(lure, rig, sinkerG);
  if (sinkerPen.penaltyPct >= 10) {
    warnings.push(
      translateKey(getCurrentLang(), 'warn.sinkerOversized', {
        w: sinkerG,
        lure: lure.name,
        max: sinkerPen.maxIdealSinkerG,
        pct: sinkerPen.penaltyPct,
      })
    );
  }

  const effectiveMaxDragKg = rpg?.mythicDrag50kg
    ? Math.max(reel.maxDragKg, 50)
    : reel.maxDragKg;

  return {
    totalWeightG,
    rodStatus,
    rodStatusMessage,
    maxCastDistanceM,
    rodBreakChanceOnCast,
    braidSnapChanceOnCast,
    reelWearPerCast,
    effectiveRetrieveCmPerTurn,
    jigEfficiency,
    rodTipResponsiveness,
    rodTipStaticSag,
    sinkRateMs,
    effectiveBreakKg,
    effectiveMaxDragKg,
    shockCushionMultiplier,
    effectiveFightBreakKg,
    tackleSensitivity,
    canFeelBottomTap,
    pikeBiteOffRiskLabel,
    biteStealthMultiplier,
    activityMatchPct,
    activityMatchLabel,
    warnings,
  };
}

export type FishingTechniqueId =
  | 'mormyshing'
  | 'walk_the_dog'
  | 'surface_pause'
  | 'dropshot'
  | 'twitching'
  | 'suspending'
  | 'aggressive_jig'
  | 'finesse_jig'
  | 'jigging'
  | 'finesse_pause'
  | 'slow_fall'
  | 'free_fall'
  | 'slow_walk'
  | 'steady_slow'
  | 'steady_med'
  | 'steady_fast'
  | 'resting';

export type FishingTechniqueTone =
  | 'mormysh'
  | 'topwater'
  | 'finesse'
  | 'active'
  | 'aggressive'
  | 'neutral'
  | 'muted';

export interface FishingTechniqueInfo {
  id: FishingTechniqueId;
  tone: FishingTechniqueTone;
}

const GENTLE_JIG_MAX_STRENGTH = 0.92;
const AGGRESSIVE_JIG_MIN_STRENGTH = 1.08;
const MORMYSH_DEPTH_MIN_FRAC = 0.16;
const MORMYSH_DEPTH_MAX_FRAC = 0.84;
const MORMYSH_MICRO_PAUSE_MAX_S = 2.6;
export const MORMYSH_MAX_SINKER_G = 1.0;
export const MORMYSH_MAX_LURE_MM = 56;

/**
 * Classifies the player's live lure presentation technique using the exact same
 * predicates as `evaluateFishBite` so the HUD depth-meter indicator matches gameplay math.
 */
export function detectFishingTechnique(
  loadout: TackleLoadout,
  physics: SetupPhysicsReport,
  isRetrieving: boolean,
  retrieveSpeed: 1 | 2 | 3,
  pauseDurationS: number,
  lastJigStrength: number,
  recentJigEnergy: number,
  lureDepthM: number,
  bottomDepthM: number,
  onBottom: boolean
): FishingTechniqueInfo {
  const { lure, rig } = loadout;
  const sinkerG = lure.supportsRig ? loadout.weight.grams : 0;
  const distFromBottom = Math.max(0, bottomDepthM - lureDepthM);
  const depthFrac = lureDepthM / Math.max(0.6, bottomDepthM);
  const isMidWater = depthFrac >= MORMYSH_DEPTH_MIN_FRAC && depthFrac <= MORMYSH_DEPTH_MAX_FRAC;
  const isTopwaterHardbait =
    lure.category === 'hardbait' && (lure.targetRunDepthM ?? 1) <= 0.2;
  const isSmallGentleJig = recentJigEnergy > 0.05 && lastJigStrength <= GENTLE_JIG_MAX_STRENGTH;
  const isBigAggressiveJig = recentJigEnergy > 0.25 && lastJigStrength > AGGRESSIVE_JIG_MIN_STRENGTH;
  const isLongFinessePause = !isRetrieving && pauseDurationS >= 1.8 && pauseDurationS <= 7.0;
  const isSlowHardbaitWalk =
    lure.category === 'hardbait' &&
    ((isRetrieving && retrieveSpeed === 1) || (isLongFinessePause && recentJigEnergy > 0.04));
  const isMormyshMicroPause =
    !isRetrieving &&
    distFromBottom > 0.08 &&
    pauseDurationS > 0 &&
    pauseDurationS <= MORMYSH_MICRO_PAUSE_MAX_S &&
    recentJigEnergy > 0.02 &&
    lastJigStrength <= GENTLE_JIG_MAX_STRENGTH;
  const isSlowMormish =
    lure.category === 'softbait' &&
    sinkerG <= MORMYSH_MAX_SINKER_G &&
    lure.lengthMm <= MORMYSH_MAX_LURE_MM &&
    isMidWater &&
    ((isSmallGentleJig && (!isRetrieving || retrieveSpeed === 1)) ||
      (isRetrieving && retrieveSpeed === 1 && recentJigEnergy > 0.04) ||
      isMormyshMicroPause);
  const isTopwaterWalk =
    isTopwaterHardbait &&
    ((isRetrieving && recentJigEnergy >= 0.14) ||
      (!isRetrieving && pauseDurationS >= 0.25 && pauseDurationS <= 2.6 && recentJigEnergy >= 0.04));
  const isTopwaterSurfacePause =
    !isRetrieving &&
    lureDepthM <= 0.2 &&
    (isTopwaterHardbait ||
      lure.buoyancy === 'floating' ||
      lure.buoyancy === 'slow_floating') &&
    (recentJigEnergy > 0.03 || pauseDurationS <= 5.5);
  const isDropShotHover =
    rig.id === 'dropshot' &&
    distFromBottom < 0.9 &&
    (recentJigEnergy > 0.04 || isLongFinessePause);
  const isSuspendingPause =
    !isRetrieving && lure.buoyancy === 'suspending' && recentJigEnergy > 0.05;
  const isFalling =
    !isRetrieving && !onBottom && Math.abs(physics.sinkRateMs) > 0.05 && distFromBottom > 0.08;
  const isSlowFall = isFalling && Math.abs(physics.sinkRateMs) <= 0.48;

  if (isSlowMormish) return { id: 'mormyshing', tone: 'mormysh' };
  if (isTopwaterWalk) return { id: 'walk_the_dog', tone: 'topwater' };
  if (isTopwaterSurfacePause) return { id: 'surface_pause', tone: 'topwater' };
  if (isDropShotHover) return { id: 'dropshot', tone: 'finesse' };
  if (lure.category === 'hardbait' && recentJigEnergy > 0.08) {
    return { id: 'twitching', tone: 'active' };
  }
  if (isSuspendingPause) return { id: 'suspending', tone: 'finesse' };
  if (isBigAggressiveJig) return { id: 'aggressive_jig', tone: 'aggressive' };
  if (isSmallGentleJig) return { id: 'finesse_jig', tone: 'finesse' };
  if (recentJigEnergy > 0.08) return { id: 'jigging', tone: 'active' };
  if (isLongFinessePause) return { id: 'finesse_pause', tone: 'finesse' };
  if (isSlowFall) return { id: 'slow_fall', tone: 'finesse' };
  if (isFalling) return { id: 'free_fall', tone: 'neutral' };
  if (isSlowHardbaitWalk) return { id: 'slow_walk', tone: 'finesse' };
  if (isRetrieving) {
    if (retrieveSpeed === 1) return { id: 'steady_slow', tone: 'neutral' };
    if (retrieveSpeed === 2) return { id: 'steady_med', tone: 'active' };
    return { id: 'steady_fast', tone: 'aggressive' };
  }
  return { id: 'resting', tone: 'muted' };
}

/**
 * Evaluates fish bites across all 5 balanced Lisi Lake species groups
 * (Small Perch, Big Perch, Small Pike, Big Pike, Zander), integrating live scanner activity,
 * school abundance, and finesse rules for lazy/inactive fish.
 */
export function getEffectiveShoreDistanceM(
  lakeId: LakeId,
  lureX: number,
  lureZ: number,
  castDistanceM: number
): number {
  const polyDist = signedDistanceToLakeShore(lakeId, lureX, lureZ);
  return polyDist > 0.2 ? Math.min(castDistanceM, polyDist) : castDistanceM;
}

export interface MythicBiteRuntime {
  lockedSpeciesId?: FishSpeciesId | null;
  inSonarHotspot?: boolean;
  echoSpeciesId?: FishSpeciesId | null;
  momentumStacks?: number;
}

export function evaluateFishBite(
  loadout: TackleLoadout,
  physics: SetupPhysicsReport,
  activity: FishActivityLevel,
  scanner: LisiScannerSnapshot | null,
  retrieveSpeed: 1 | 2 | 3,
  pauseDurationS: number,
  lastJigStrength: number,
  lureDepthM: number,
  bottomDepthM: number,
  isRetrieving: boolean,
  recentJigEnergy: number,
  distanceFromShoreM: number,
  lureX: number,
  lureZ: number,
  dt: number,
  rpg?: AggregatedRpgBonuses,
  lakeId: LakeId = 'lisi_lake',
  eventModifiers?: { goldfishMult?: number; activityMult?: number },
  mythicRuntime?: MythicBiteRuntime
): FishSpeciesSpec | null {
  if (distanceFromShoreM < 2.2) return null;
  const effActivity: FishActivityLevel = rpg?.mythicRodApexActivity ? 'active' : activity;

  // Mythic Goldfish: takes ANY lure at ANY depth/time/weather on every lake (~1 bite per ~1 hr of active fishing ≈ 42 min of lure-in-water time)
  const isActivelyFished = isRetrieving || recentJigEnergy > 0.02 || pauseDurationS <= 15.0;
  if (isActivelyFished && dt > 0) {
    const goldfishMult = eventModifiers?.goldfishMult ?? 1.0;
    const goldfishProb = Math.min(0.025, (dt / 2520) * goldfishMult);
    if (Math.random() < goldfishProb) {
      return FISH_SPECIES.goldfish;
    }
  }

  const { lure, rig, leader, gearRatio } = loadout;
  const act = FISH_ACTIVITY_LEVELS[effActivity];
  const distFromBottom = Math.max(0, bottomDepthM - lureDepthM);

  const ratioFactor = isRetrieving
    ? gearRatio.activityBiteFactor[activity]
    : 0.55 + 0.45 * gearRatio.activityBiteFactor[activity];

  const isSuspendedOrFalling =
    !isRetrieving && Math.abs(physics.sinkRateMs) > 0.05 && distFromBottom > 0.08;
  const isSuspendingPause = !isRetrieving && lure.buoyancy === 'suspending' && recentJigEnergy > 0.05;
  const isTopwaterHardbait =
    lure.category === 'hardbait' && (lure.targetRunDepthM ?? 1) <= 0.2;
  const isSurfaceZone = lureDepthM <= 0.45 || isTopwaterHardbait;
  const isTopwaterSurfacePause =
    !isRetrieving &&
    lureDepthM <= 0.2 &&
    (isTopwaterHardbait ||
      lure.buoyancy === 'floating' ||
      lure.buoyancy === 'slow_floating') &&
    (recentJigEnergy > 0.03 || pauseDurationS <= 5.5);

  // Topwater "Walk the Dog" reward rules:
  // Best in sunny or overcast conditions, in shallow water (<= 2.0 m), with rod flicks + brief surface pauses.
  const weatherCond = scanner?.weatherCondition ?? 'overcast';
  const rawTopwaterWeatherMult = !isTopwaterHardbait
    ? 1.0
    : weatherCond === 'clear' ||
      weatherCond === 'partly_cloudy' ||
      weatherCond === 'overcast'
    ? 1.42
    : 0.48;
  const topwaterWeatherMult =
    isTopwaterHardbait && rpg?.setAllWeatherTopwater
      ? Math.max(rawTopwaterWeatherMult, 1.32)
      : rawTopwaterWeatherMult;
  const topwaterShallowMult = !isTopwaterHardbait
    ? 1.0
    : bottomDepthM <= 2.0
    ? 1.58
    : bottomDepthM <= 3.2
    ? 0.95
    : 0.42;
  const topwaterActionMult = !isTopwaterHardbait
    ? 1.0
    : isRetrieving && recentJigEnergy >= 0.14
    ? 1.75
    : !isRetrieving && pauseDurationS >= 0.25 && pauseDurationS <= 2.6 && recentJigEnergy >= 0.04
    ? 1.68
    : isRetrieving && recentJigEnergy < 0.08
    ? 0.55
    : !isRetrieving && pauseDurationS > 3.2
    ? 0.4
    : 0.92;
  const isSurfaceStriker = (spId: FishSpeciesId) =>
    spId === 'small_pike' ||
    spId === 'large_pike' ||
    spId === 'small_perch' ||
    spId === 'big_perch' ||
    spId === 'european_chub' ||
    spId === 'grass_carp' ||
    spId === 'brown_trout' ||
    spId === 'asp';

  // Finesse detection for lazy/inactive fish:
  // Small gentle jig hops (<= GENTLE_JIG_MAX_STRENGTH) + long pauses (1.8–6.8s) OR slow 1x hardbait walking!
  const isSmallGentleJig = recentJigEnergy > 0.05 && lastJigStrength <= GENTLE_JIG_MAX_STRENGTH;
  const isBigAggressiveJig = recentJigEnergy > 0.25 && lastJigStrength > AGGRESSIVE_JIG_MIN_STRENGTH;
  const isLongFinessePause = !isRetrieving && pauseDurationS >= 1.8 && pauseDurationS <= 7.0;
  const isSlowHardbaitWalk =
    lure.category === 'hardbait' &&
    ((isRetrieving && retrieveSpeed === 1) || (isLongFinessePause && recentJigEnergy > 0.04));

  let presentationScore = 0.08;
  if (isRetrieving) {
    const speedDelta = Math.abs(retrieveSpeed - act.idealRetrieveSpeed);
    const speedFit = Math.max(0.38, 1.18 - speedDelta * 0.36);
    presentationScore = 0.72 * speedFit;
    if (activity === 'passive' && isSlowHardbaitWalk) {
      presentationScore *= 1.65;
    } else if (activity === 'passive' && retrieveSpeed === 3) {
      presentationScore *= 0.38;
    }
  } else if (isTopwaterSurfacePause) {
    presentationScore =
      activity === 'active' ? 1.25 : activity === 'neutral' ? 1.12 : 0.92;
  } else if (isSuspendedOrFalling) {
    const sinkSpeed = Math.abs(physics.sinkRateMs);
    if (activity === 'passive') {
      const slowFallBonus = sinkSpeed <= 0.48 ? 1.48 : sinkSpeed <= 0.75 ? 1.05 : 0.62;
      presentationScore = 1.08 * slowFallBonus;
    } else if (activity === 'active') {
      const reactionFallBonus = sinkSpeed >= 0.5 ? 1.2 : 0.95;
      presentationScore = 1.0 * reactionFallBonus;
    } else {
      presentationScore = 1.08;
    }
    if (rig.id === 'carolina') {
      presentationScore *= 1.2;
    }
  } else if (isSuspendingPause) {
    const pauseBonus = activity === 'passive' ? 1.62 : activity === 'neutral' ? 1.25 : 0.95;
    presentationScore = 1.05 * pauseBonus;
  } else if (isLongFinessePause) {
    // Bottom rest pause after small jig hop — crucial for lazy/inactive fish!
    if (activity === 'passive') {
      presentationScore =
        rig.id === 'dropshot'
          ? 1.55
          : isSmallGentleJig
          ? 1.42
          : 1.05;
    } else {
      presentationScore = rig.id === 'dropshot' ? 1.05 : 0.45;
    }
  }

  // Jigging/twitching energy impact
  if (activity === 'passive') {
    if (isSmallGentleJig) {
      presentationScore += Math.min(0.9, recentJigEnergy * 0.95) * physics.jigEfficiency;
    } else if (isBigAggressiveJig) {
      // Aggressive huge hops spook lazy passive fish!
      presentationScore *= 0.52;
    }
  } else {
    const twitchWeight = activity === 'active' ? 1.05 : 0.85;
    presentationScore += Math.min(0.95, recentJigEnergy * twitchWeight) * physics.jigEfficiency;
  }

  if (rig.id === 'dropshot' && distFromBottom < 0.9 && recentJigEnergy > 0.04) {
    presentationScore *= activity === 'passive' ? 1.55 : 1.3;
  }
  if (rig.id === 'jig_rig' && distFromBottom < 0.7 && recentJigEnergy > 0.04) {
    presentationScore *= bottomDepthM >= 3.0 ? 1.24 : 1.15;
  }

  // Rod Action technique synergy (Slow/Mod-Slow boost mormyshing; XF/F boost jigging; F/MF boost twitch & walk-the-dog)
  const activeTech = detectFishingTechnique(
    loadout,
    physics,
    isRetrieving,
    retrieveSpeed,
    pauseDurationS,
    lastJigStrength,
    recentJigEnergy,
    lureDepthM,
    bottomDepthM,
    !isRetrieving && distFromBottom <= 0.08
  );
  const rodTechMult = getRodActionTechniqueMult(loadout.rod.action, activeTech.id);
  presentationScore *= rpg?.mythicRodApexActivity ? Math.max(1.25, rodTechMult) : rodTechMult;
  if (activeTech.id === 'mormyshing' && rig.id === 'mormyshka_rig') {
    presentationScore *= 1.32;
  }

  // Lure size & scanner category match
  const scannerCatBonus =
    scanner && scanner.recommendedCategories.includes(lure.category) ? 1.22 : 0.92;

  const isDecoupledSinkerRig = Boolean(
    lure.supportsRig &&
      (rig.exemptOversizedSinker || rig.id === 'dropshot' || rig.id === 'carolina')
  );

  let activitySizeWeightFit = 1.0;
  if (activity === 'passive') {
    const smallLureBonus = lure.lengthMm <= 62 ? 1.35 : lure.lengthMm <= 95 ? 1.05 : 0.72;
    const presentationWeightG = isDecoupledSinkerRig ? lure.weightG : physics.totalWeightG;
    const lightWeightBonus =
      presentationWeightG <= 5.0 ? 1.32 : presentationWeightG <= 11 ? 1.0 : 0.72;
    activitySizeWeightFit = smallLureBonus * lightWeightBonus;
  } else if (activity === 'active') {
    const bigLureBonus = lure.lengthMm >= 70 ? 1.24 : lure.lengthMm >= 45 ? 1.0 : 0.82;
    const lureTypeBonus = lure.category === 'spoon' || lure.category === 'hardbait' ? 1.12 : 1.0;
    activitySizeWeightFit = bigLureBonus * lureTypeBonus;
  }

  // Evaluate only species residing in the active lake
  const candidates: Array<{ species: FishSpeciesSpec; score: number }> = [];
  const speciesList: FishSpeciesId[] = getLakeConfig(lakeId).allowedSpecies;
  const lakeCfg = getLakeConfig(lakeId);
  const solar =
    scanner?.solar ??
    computeSolarLightCondition(
      new Date(),
      lakeCfg.coords.lat,
      lakeCfg.coords.lon,
      scanner?.cloudCoverPct ?? 40
    );
  const isSunUp = rpg?.mythicRodApexActivity ? true : solar.isSunUp;
  const isNocturnalActive = rpg?.mythicRodApexActivity ? true : solar.isNocturnalActive;
  const isDawnOrDusk = rpg?.mythicRodApexActivity ? true : solar.isTwilightWindow;
  const isDimDaylight =
    !isNocturnalActive &&
    (scanner?.weatherCondition === 'storm' ||
      scanner?.weatherCondition === 'rain' ||
      (scanner?.cloudCoverPct ?? 0) >= 80);

  const sinkerG = lure.supportsRig ? loadout.weight.grams : 0;
  const oversizedSinker = computeOversizedSinkerPenalty(lure, rig, sinkerG);
  const effectiveShoreDistM = getEffectiveShoreDistanceM(
    lakeId,
    lureX,
    lureZ,
    distanceFromShoreM
  );
  const reedInfo = isInsideReedBedFor(lakeId, lureX, lureZ);

  for (const id of speciesList) {
    if (id === 'goldfish' || id === 'santa_carpussy') continue;
    const sp = FISH_SPECIES[id];
    const isCarpBig = id === 'common_carp' || id === 'grass_carp';
    const isCrucian = id === 'crucian_carp';
    const isChub = id === 'european_chub';
    const isRoach = id === 'common_roach';
    const isTench = id === 'tench';
    const isBrownTrout = id === 'brown_trout';
    const isAsp = id === 'asp';
    const isCyprinid = isCarpBig || isCrucian || isChub || isRoach || isTench;

    // Species-specific sun-up & super-light tackle gates
    const depthFrac = lureDepthM / Math.max(0.6, bottomDepthM);
    const isMidWater = depthFrac >= MORMYSH_DEPTH_MIN_FRAC && depthFrac <= MORMYSH_DEPTH_MAX_FRAC;
    const isMormyshMicroPause =
      !isRetrieving &&
      distFromBottom > 0.08 &&
      pauseDurationS > 0 &&
      pauseDurationS <= MORMYSH_MICRO_PAUSE_MAX_S &&
      recentJigEnergy > 0.02 &&
      lastJigStrength <= GENTLE_JIG_MAX_STRENGTH;
    const isSlowMormish =
      lure.category === 'softbait' &&
      sinkerG <= MORMYSH_MAX_SINKER_G &&
      lure.lengthMm <= MORMYSH_MAX_LURE_MM &&
      isMidWater &&
      ((isSmallGentleJig && (!isRetrieving || retrieveSpeed === 1)) ||
        (isRetrieving && retrieveSpeed === 1 && recentJigEnergy > 0.04) ||
        isMormyshMicroPause);

    const WHITEFISH_MAX_SOFTBAIT_MM = 90;
    let specialTackleMult = 1.0;
    if (id === 'common_carp') {
      if (!isSunUp) continue;
      if (lure.category !== 'softbait' || lure.lengthMm > WHITEFISH_MAX_SOFTBAIT_MM) continue;
      if (!isDecoupledSinkerRig && sinkerG > 5.0) continue;
      specialTackleMult = isDecoupledSinkerRig
        ? 1.0
        : sinkerG <= 1.0
        ? 1.0
        : sinkerG <= 2.0
        ? 0.82
        : sinkerG <= 3.5
        ? 0.62
        : 0.42;
      if (loadout.braid.pe <= 0.4) specialTackleMult *= 1.15;
      if (distFromBottom <= 1.2) specialTackleMult *= 1.25;
      if (isSlowMormish) specialTackleMult *= 3.8;
    } else if (id === 'grass_carp') {
      if (!isSunUp) continue;
      const isSmallSurfaceLure =
        lure.lengthMm <= 50 &&
        isSurfaceZone &&
        (lure.targetRunDepthM === 0.05 ||
          lure.buoyancy === 'floating' ||
          lure.buoyancy === 'slow_floating' ||
          lureDepthM <= 0.28);
      const isSuperLightSoft =
        lure.category === 'softbait' &&
        lure.lengthMm <= WHITEFISH_MAX_SOFTBAIT_MM &&
        (isDecoupledSinkerRig || sinkerG <= 5.0);
      if (!isSmallSurfaceLure && !isSuperLightSoft) continue;

      let surfaceMult = 0;
      if (isSmallSurfaceLure) {
        surfaceMult = lure.lengthMm <= 42 ? 1.35 : 0.95;
        if (lure.targetRunDepthM === 0.05) surfaceMult *= 1.15;
        if (loadout.braid.pe <= 0.4) surfaceMult *= 1.12;
      }

      let softMult = 0;
      if (isSuperLightSoft) {
        softMult = isDecoupledSinkerRig
          ? 1.0
          : sinkerG <= 1.0
          ? 1.0
          : sinkerG <= 2.0
          ? 0.82
          : sinkerG <= 3.5
          ? 0.62
          : 0.42;
        if (loadout.braid.pe <= 0.4) softMult *= 1.15;
        if (isSlowMormish) softMult *= 3.8;
      }

      specialTackleMult = Math.max(surfaceMult, softMult);
    } else if (isCrucian) {
      if (
        lure.category !== 'softbait' ||
        lure.lengthMm > WHITEFISH_MAX_SOFTBAIT_MM ||
        (!isDecoupledSinkerRig && sinkerG > 3.5)
      )
        continue;
      specialTackleMult = isDecoupledSinkerRig
        ? 1.0
        : sinkerG <= 1.0
        ? 1.0
        : sinkerG <= 2.0
        ? 0.78
        : 0.55;
      if (isSlowMormish) specialTackleMult *= 3.8;
    } else if (isChub) {
      const okSoft =
        lure.category === 'softbait' &&
        lure.lengthMm <= WHITEFISH_MAX_SOFTBAIT_MM &&
        (isDecoupledSinkerRig || sinkerG <= 5.0);
      const okHardOrSpoon =
        (lure.category === 'spoon' || lure.category === 'hardbait') && lure.weightG <= 3.5;
      if (!okSoft && !okHardOrSpoon) continue;
      specialTackleMult = okHardOrSpoon
        ? 1.25
        : isDecoupledSinkerRig
        ? 1.0
        : sinkerG <= 2.0
        ? 1.0
        : sinkerG <= 3.5
        ? 0.78
        : 0.58;
      if (isSlowMormish) specialTackleMult *= 2.0;
    } else if (id === 'zander') {
      // Zander takes pike & perch lures, peaking from sunset through 1h after sunrise in deeper water
      specialTackleMult = isNocturnalActive ? 1.22 : isDimDaylight ? 0.36 : 0.26;
      if (lure.category === 'softbait' || (lure.category === 'hardbait' && lure.baseSinkRateMs > 0)) {
        specialTackleMult *= 1.22;
      }
    } else if (id === 'common_roach') {
      // Common Roach takes softbaits up to 3.5" (90mm); morning & evening active
      if (
        lure.category !== 'softbait' ||
        lure.lengthMm > WHITEFISH_MAX_SOFTBAIT_MM ||
        (!isDecoupledSinkerRig && sinkerG > 3.5)
      )
        continue;
      specialTackleMult =
        (isDecoupledSinkerRig
          ? 1.0
          : sinkerG <= 1.0
          ? 1.0
          : sinkerG <= 2.0
          ? 0.78
          : 0.55) * (isDawnOrDusk ? 1.42 : 0.78);
      if (isSlowMormish) specialTackleMult *= 2.6;
    } else if (id === 'wels_catfish') {
      // Wels Catfish: rarest deep nocturnal giant — sinking hardbaits OR bigger softbaits (>= 62mm)
      const isSinkingHard =
        lure.category === 'hardbait' &&
        (lure.buoyancy === 'sinking' ||
          lure.buoyancy === 'fast_sinking' ||
          lure.buoyancy === 'slow_sinking');
      const isBigSoft = lure.category === 'softbait' && lure.lengthMm >= 62;
      if (!isSinkingHard && !isBigSoft) continue;
      specialTackleMult = isNocturnalActive ? 1.32 : isDimDaylight ? 0.4 : 0.3;
      if (isBigSoft && !isSinkingHard) {
        const catfishSoftSizeMult =
          lure.lengthMm < 75
            ? 0.28
            : lure.lengthMm < 120
            ? 0.65 + ((lure.lengthMm - 75) / 45) * 0.4
            : 1.05 + Math.min(1, (lure.lengthMm - 120) / 60) * 0.5;
        specialTackleMult *= catfishSoftSizeMult;
      }
    } else if (isTench) {
      // Tench: dawn reed mormyshing & light bottom softbait specialist
      if (
        lure.category !== 'softbait' ||
        lure.lengthMm > 75 ||
        (!isDecoupledSinkerRig && sinkerG > 3.5)
      )
        continue;
      specialTackleMult = isDecoupledSinkerRig
        ? 1.05
        : sinkerG <= 1.0
        ? 1.05
        : sinkerG <= 2.0
        ? 0.82
        : 0.56;
      if (isSlowMormish) specialTackleMult *= 3.6;
      if (distFromBottom <= 1.1) specialTackleMult *= 1.28;
      specialTackleMult *= isDawnOrDusk ? 1.45 : isNocturnalActive ? 0.25 : 0.95;
    } else if (isBrownTrout) {
      // Brown Trout: leader-shy micro-spoon, small hardbait & light softbait fighter
      const okSpoon = lure.category === 'spoon' && lure.weightG <= 10;
      const okHard = lure.category === 'hardbait' && lure.lengthMm <= 85 && lure.weightG <= 10;
      const okSoft = lure.category === 'softbait' && lure.lengthMm <= 75 && sinkerG <= 5.0;
      if (!okSpoon && !okHard && !okSoft) continue;
      specialTackleMult = okSpoon ? 1.55 : okHard ? 1.35 : 1.05;
      if (loadout.braid.pe <= 0.6) specialTackleMult *= 1.18;
      specialTackleMult *= isDawnOrDusk ? 1.45 : isNocturnalActive ? 0.2 : 1.05;
    } else if (isAsp) {
      // Asp: skittish fast-retrieve upper-water predator
      const okSpoon = lure.category === 'spoon' && lure.weightG <= 22;
      const okHard = lure.category === 'hardbait' && lure.lengthMm <= 115;
      const okSoft = lure.category === 'softbait' && lure.lengthMm <= 105 && sinkerG <= 10;
      if (!okSpoon && !okHard && !okSoft) continue;
      specialTackleMult = okSpoon ? 1.48 : okHard ? 1.42 : 0.82;
      const speedMult =
        isRetrieving && retrieveSpeed === 3
          ? 1.72
          : isRetrieving && retrieveSpeed === 2
          ? 1.38
          : isRetrieving && retrieveSpeed === 1
          ? 0.55
          : 0.72;
      specialTackleMult *= speedMult;
      specialTackleMult *= isNocturnalActive ? 0.15 : isDawnOrDusk ? 1.35 : 1.12;
    }

    const [minD, maxD] = sp.preferredDepthM;
    let depthFit = 1.0;
    if (isChub) {
      // Middle & upper water column preference for European Chub
      if (depthFrac <= 0.38) depthFit = 1.4;
      else if (depthFrac <= 0.65) depthFit = 1.25;
      else if (depthFrac <= 0.85) depthFit = 0.62;
      else depthFit = 0.25;
      if (distFromBottom < 0.35) depthFit = Math.min(depthFit, 0.25);
    } else if (id === 'zander') {
      if (depthFrac >= 0.55 || lureDepthM >= 3.2) depthFit = 1.35;
      else if (depthFrac >= 0.35) depthFit = 0.85;
      else depthFit = 0.22;
      if (distFromBottom <= 1.4) depthFit *= 1.22;
    } else if (id === 'wels_catfish') {
      if (lureDepthM >= 3.0) depthFit = 1.45;
      else if (depthFrac >= 0.65 && lureDepthM >= 2.2) depthFit = 0.65;
      else depthFit = 0.12;
      if (distFromBottom <= 1.8) depthFit *= 1.25;
    } else if (isAsp) {
      if (depthFrac <= 0.45) depthFit = 1.42;
      else if (depthFrac <= 0.75) depthFit = 0.75;
      else depthFit = 0.28;
    } else {
      if (lureDepthM < minD) {
        depthFit = Math.max(0.12, 1 - (minD - lureDepthM) * 0.34);
      } else if (lureDepthM > maxD) {
        depthFit = Math.max(0.12, 1 - (lureDepthM - maxD) * 0.28);
      }
      // Mormishing mid-water technique works great for all carps
      if ((isCarpBig || isCrucian) && isMidWater) {
        depthFit = Math.max(depthFit, 1.15);
      }
    }

    if (lure.targetRunDepthM === 0.05 && !isCarpBig && !isCrucian) {
      depthFit = Math.max(depthFit, activity === 'active' ? 1.15 : 0.72);
    }
    if (id === 'grass_carp' && isSurfaceZone && lure.lengthMm <= 50) {
      depthFit = Math.max(depthFit, lure.targetRunDepthM === 0.05 ? 1.32 : 1.18);
    }
    if (sp.baseSpecies === 'pike' && isSurfaceZone) {
      depthFit = Math.max(
        depthFit,
        lure.targetRunDepthM === 0.05
          ? activity === 'active'
            ? 1.28
            : 1.08
          : 1.05
      );
    }

    const [minMm, maxMm] = sp.preferredLureMm;
    let sizeFit = 1.0;
    if (lure.lengthMm < minMm) sizeFit = Math.max(0.1, Math.pow(lure.lengthMm / minMm, 1.4));
    else if (lure.lengthMm > maxMm) sizeFit = Math.max(0.08, Math.pow(maxMm / lure.lengthMm, 1.5));

    // Smaller bait & lighter sinker make catching Small Perch noticeably easier!
    let smallPerchFinesseMult = 1.0;
    if (id === 'small_perch') {
      const tinyBaitBoost =
        lure.lengthMm <= 38
          ? 1.52
          : lure.lengthMm <= 50
          ? 1.32
          : lure.lengthMm <= 65
          ? 1.08
          : 0.62;
      const effWeight = lure.supportsRig ? sinkerG + lure.weightG : lure.weightG;
      const tinyWeightBoost =
        effWeight <= 1.5
          ? 1.42
          : effWeight <= 3.5
          ? 1.24
          : effWeight <= 6.0
          ? 1.02
          : effWeight <= 10.0
          ? 0.74
          : 0.45;
      smallPerchFinesseMult = tinyBaitBoost * tinyWeightBoost;
      if (isSlowMormish) {
        // Mid-water mormyshing targets cyprinids/whitefish rather than letting Small Perch dominate 90%+ of bites
        smallPerchFinesseMult *= 0.55;
      }
    }

    // Live scanner per-species activity (12..96):
    // Realistic non-linear scaling so 13% activity is genuinely tough & slow (NEVER 0, ~1 bite per several casts),
    // while 70-95% active feeding windows deliver lively action!
    const rawSpScore = Math.max(12, scanner ? scanner.speciesActivity[id] : 55);
    const liveSpScore = rpg?.mythicRodApexActivity
      ? Math.max(95, Math.min(100, rawSpScore * (1 + (rpg?.fishActivityPct ?? 0) / 100)))
      : Math.min(100, rawSpScore * (1 + (rpg?.fishActivityPct ?? 0) / 100));
    const isSmallFish =
      id === 'small_perch' ||
      id === 'small_pike' ||
      isCrucian ||
      isChub ||
      isRoach ||
      isTench ||
      isBrownTrout ||
      isAsp;
    const isBigPredator =
      id === 'big_perch' ||
      id === 'large_pike' ||
      id === 'zander' ||
      id === 'wels_catfish';
    const isPassive = activity === 'passive' || liveSpScore < 38;
    const isVeryPassive =
      liveSpScore < 24 || (activity === 'passive' && liveSpScore < 30);

    // Passive pike prefer softbaits over hardbaits & spoons, and pike LOVE oversized softbaits!
    let pikeLureTypeMult = 1.0;
    if (sp.baseSpecies === 'pike') {
      if (lure.category === 'softbait') {
        const mm = lure.lengthMm;
        if (isPassive) {
          if (mm >= 120) {
            const bigRamp = Math.min(1, (mm - 120) / 60);
            pikeLureTypeMult = (id === 'large_pike' ? 1.68 : 1.42) + bigRamp * 0.42;
          } else if (mm >= 75) {
            const midRamp = (mm - 75) / 45;
            pikeLureTypeMult = 1.24 + midRamp * 0.34;
          } else {
            pikeLureTypeMult = 1.12;
          }
        } else {
          if (mm >= 120) {
            const bigRamp = Math.min(1, (mm - 120) / 60);
            pikeLureTypeMult = (id === 'large_pike' ? 1.52 : 1.32) + bigRamp * 0.38;
          } else if (mm >= 80) {
            const midRamp = (mm - 80) / 40;
            pikeLureTypeMult = 0.58 + midRamp * 0.72;
          } else {
            pikeLureTypeMult = 0.32;
          }
        }
      } else if (lure.category === 'hardbait') {
        pikeLureTypeMult = isPassive ? 0.84 : 1.36;
      } else if (lure.category === 'spoon') {
        pikeLureTypeMult = isPassive ? 0.78 : 1.30;
      }
    }

    // Color scheme match against weather, water clarity, light & activity (supports Chameleon & All-Weather Edge)
    const colorMult = evaluateLureColorMultiplier(
      loadout.lureColorId,
      scanner,
      activity,
      sp.baseSpecies,
      { chameleon: rpg?.lureChameleon, allWeatherEdgePct: rpg?.allWeatherEdgePct }
    );
    const isThickFluoro =
      leader.category === 'fluorocarbon' && leader.diameterMm >= 0.35;

    let leaderImpact: number;
    const stealthSoften = Math.max(0.4, 1 - (rpg?.stealthRigPct ?? 0) / 100);
    if (rpg?.mythicPhantomWire) {
      leaderImpact = 1 + (Math.max(leader.stealthFactor, 1.45) - 1) * act.leaderScrutiny;
    } else if (leader.category === 'string_steel') {
      const wirePenaltyBase = (1 - leader.stealthFactor) * stealthSoften;
      if (isBigPredator) {
        // Thick wire/titanium leaders do NOT scare away bigger predators unless they are very passive.
        if (!isVeryPassive) {
          leaderImpact = 1.0;
        } else {
          const veryPassiveMult =
            sp.baseSpecies === 'perch' || sp.baseSpecies === 'zander' ? 0.85 : 0.55;
          leaderImpact = Math.max(0.45, 1 - wirePenaltyBase * veryPassiveMult);
        }
      } else {
        // Small fish and leader-shy cyprinids remain sensitive to metal wire leaders.
        const smallMult = isSmallFish ? (id === 'small_perch' ? 1.15 : 0.95) : isCyprinid ? 1.1 : 0;
        const passiveMult = isPassive ? (sp.baseSpecies === 'perch' || isCyprinid ? 1.05 : 0.65) : 0;
        leaderImpact = Math.max(0.28, 1 - wirePenaltyBase * (smallMult + passiveMult));
      }
    } else if (isThickFluoro && isBigPredator) {
      // Thick fluorocarbon (e.g. 0.55mm) does not scare away bigger predators unless they are very passive.
      if (!isVeryPassive) {
        const effectiveStealth = Math.max(leader.stealthFactor, 1.24);
        leaderImpact = 1 + (effectiveStealth - 1) * act.leaderScrutiny;
      } else {
        const thickFluoroPenalty =
          0.16 *
          stealthSoften *
          (sp.baseSpecies === 'perch' || sp.baseSpecies === 'zander' ? 1.1 : 0.75);
        leaderImpact = Math.max(0.75, 1.05 - thickFluoroPenalty);
      }
    } else {
      const rawImpact = 1 + (leader.stealthFactor - 1) * act.leaderScrutiny;
      leaderImpact =
        rawImpact < 1 ? 1 - (1 - rawImpact) * stealthSoften : rawImpact;
    }

    // Thick braided line can spook smaller fish unless the braid has Ghost Stealth bonus!
    if (isSmallFish) {
      if (rpg?.braidStealthFinesse) {
        leaderImpact = Math.max(1.12, leaderImpact);
      } else if (loadout.braid.pe >= 1.5) {
        const thickSpook = Math.min(0.38, (loadout.braid.pe - 1.2) * 0.12);
        leaderImpact *= 1 - thickSpook;
      }
    }

    const liveActMultRaw = 0.04 + Math.pow(liveSpScore / 100, 1.55) * 1.18;
    const liveActMult = rpg?.setStormBreaker ? Math.max(liveActMultRaw, 0.55) : liveActMultRaw;

    // Hidden spatial habitat zones (live scanner cloud when available)
    const habitatZoneMult = getHiddenHabitatMultiplierFor(lakeId, lureX, lureZ, id, scanner);

    const lureAff = lure.speciesAffinity[sp.baseSpecies] ?? 1.0;
    const rigAff = rig.speciesBonus[sp.baseSpecies] ?? 1.0;
    const affinity = lureAff * rigAff;

    const isApexPredator =
      sp.baseSpecies === 'pike' ||
      sp.baseSpecies === 'zander' ||
      sp.baseSpecies === 'wels_catfish' ||
      sp.baseSpecies === 'brown_trout' ||
      sp.baseSpecies === 'asp';
    const rawUniqueLureSpeciesMult =
      (sp.baseSpecies === 'perch' && rpg?.lurePerch2x ? 2.0 : 1.0) *
      (isCyprinid && rpg?.lureWhitefish2x ? 2.0 : 1.0) *
      (id === 'zander' && rpg?.lureBigZander2x ? 2.0 : 1.0) *
      (id === 'large_pike' && rpg?.lureBigPike2x ? 2.0 : 1.0) *
      (id === 'big_perch' && rpg?.lureBigPerch2x ? 2.0 : 1.0) *
      (id === 'wels_catfish' && rpg?.lureBigCatfish2x ? 2.0 : 1.0) *
      ((sp.baseSpecies === 'brown_trout' || sp.baseSpecies === 'asp') && rpg?.lureTroutAsp2x
        ? 2.0
        : 1.0) *
      ((id === 'common_carp' || id === 'grass_carp') && rpg?.setCarp25x ? 2.5 : 1.0) *
      ((id === 'tench' || id === 'crucian_carp' || id === 'european_chub') && rpg?.setMarshSpecies25x
        ? 2.5
        : 1.0) *
      (sp.baseSpecies === 'brown_trout' && rpg?.setBrownTrout25x ? 2.5 : 1.0) *
      (sp.baseSpecies === 'asp' && rpg?.setAsp25x ? 2.5 : 1.0);
    // Cap so mixed 2x2 set combos never overflow 3.0x while allowing full 2.5x specialist sets
    const uniqueLureSpeciesMult = Math.min(3.0, rawUniqueLureSpeciesMult);
    const nocturnalSetBoost =
      rpg?.setDeepNocturnalEdge &&
      isNocturnalActive &&
      (id === 'zander' || id === 'wels_catfish')
        ? 1.25
        : 1.0;
    const speciesRpgMult =
      (sp.baseSpecies === 'pike' ? 1 + (rpg?.pikeHunterPct ?? 0) / 100 : 1) *
      (id === 'big_perch' ? 1 + (rpg?.bigPerchPct ?? 0) / 100 : 1) *
      (isApexPredator && rpg?.lurePredatorStrikePct
        ? 1 + rpg.lurePredatorStrikePct / 100
        : 1) *
      (1 + (rpg?.lureAttractPct ?? 0) / 100) *
      (activity === 'passive' ? 1 + (rpg?.finessePct ?? 0) / 100 : 1) *
      uniqueLureSpeciesMult *
      nocturnalSetBoost;

    const topwaterMult =
      isTopwaterHardbait && isSurfaceStriker(id)
        ? topwaterWeatherMult *
          topwaterShallowMult *
          topwaterActionMult *
          (rpg?.setTopwaterMastery ? 1.5 : 1.0)
        : 1.0;

    // Nocturnal predators (Zander & Wels Catfish) ignore daytime passive-perch penalties
    // when they are actively hunting at night! Storm Breaker negates bad weather/passive penalties.
    const isNocturnalHunting =
      (id === 'zander' || id === 'wels_catfish') && isNocturnalActive && liveSpScore >= 58;
    const isBadWeather =
      weatherCond === 'rain' || weatherCond === 'storm' || (scanner?.windSpeedKmh ?? 0) >= 18;
    const rawSpBaseBiteRate = isNocturnalHunting
      ? Math.max(act.baseBiteRate, FISH_ACTIVITY_LEVELS.neutral.baseBiteRate)
      : act.baseBiteRate;
    const spBaseBiteRate = rpg?.setStormBreaker
      ? Math.max(rawSpBaseBiteRate, FISH_ACTIVITY_LEVELS.neutral.baseBiteRate) * (isBadWeather ? 1.18 : 1.0)
      : rawSpBaseBiteRate;
    let spSizeWeightFit =
      isNocturnalHunting && activity === 'passive' ? 0.8 : activitySizeWeightFit;
    if (rpg?.setStormBreaker && activity === 'passive') {
      spSizeWeightFit = Math.max(spSizeWeightFit, 0.85);
    }
    if (sp.baseSpecies === 'pike' && lure.category === 'softbait' && activity === 'passive') {
      spSizeWeightFit = Math.max(spSizeWeightFit, lure.lengthMm >= 120 ? 1.15 : 0.96);
    } else if (
      activity !== 'passive' &&
      lure.lengthMm >= 110 &&
      (id === 'large_pike' || id === 'zander' || id === 'wels_catfish')
    ) {
      spSizeWeightFit = Math.max(spSizeWeightFit, 0.85);
    }

    const rigBiteMult = 1 + (lure.supportsRig ? (rig.biteBonusPct ?? 0) / 100 : 0);
    const bigBaitRigMult =
      lure.supportsRig &&
      rig.id === 'jighead' &&
      lure.lengthMm >= 100 &&
      (id === 'large_pike' || id === 'zander' || id === 'wels_catfish')
        ? 1.12
        : 1.0;

    // Shore-distance distribution: smaller/juvenile fish stay closer to shore,
    // while bigger/wary species favor offshore waters and only cruise close occasionally.
    const d = Math.max(2.2, effectiveShoreDistM);
    let shoreDistanceMult = 1.0;
    if (
      id === 'small_perch' ||
      id === 'small_pike' ||
      id === 'common_roach' ||
      id === 'crucian_carp' ||
      id === 'european_chub'
    ) {
      if (d <= 12) {
        shoreDistanceMult = 1.28 - ((d - 2.2) / 9.8) * 0.16;
      } else if (d <= 28) {
        shoreDistanceMult = 1.12 - ((d - 12) / 16) * 0.34;
      } else {
        shoreDistanceMult = Math.max(0.48, 0.78 - ((d - 28) / 30) * 0.30);
      }
    } else if (id === 'tench') {
      if (d < 5) {
        shoreDistanceMult = 0.72;
      } else if (d <= 25) {
        shoreDistanceMult = reedInfo.inReeds ? 1.24 : 1.14;
      } else {
        shoreDistanceMult = Math.max(0.68, 1.14 - ((d - 25) / 35) * 0.46);
      }
    } else if (id === 'big_perch' || id === 'brown_trout') {
      if (d <= 10) {
        shoreDistanceMult = 0.48 + ((d - 2.2) / 7.8) * 0.24;
        if (reedInfo.inReeds || isNocturnalActive) {
          shoreDistanceMult = Math.min(0.92, shoreDistanceMult + 0.18);
        }
      } else if (d <= 25) {
        shoreDistanceMult = 0.72 + ((d - 10) / 15) * 0.40;
      } else {
        shoreDistanceMult = Math.min(1.30, 1.12 + ((d - 25) / 30) * 0.18);
      }
    } else if (
      id === 'large_pike' ||
      id === 'zander' ||
      id === 'wels_catfish' ||
      id === 'common_carp' ||
      id === 'grass_carp' ||
      id === 'asp'
    ) {
      if (d <= 10) {
        shoreDistanceMult = 0.22 + ((d - 2.2) / 7.8) * 0.23;
        if (
          isNocturnalActive &&
          (id === 'zander' || id === 'wels_catfish' || id === 'common_carp' || id === 'large_pike')
        ) {
          shoreDistanceMult += 0.18;
        }
        if (
          reedInfo.inReeds &&
          (id === 'large_pike' || id === 'grass_carp' || id === 'common_carp')
        ) {
          shoreDistanceMult += 0.20;
        }
        if (rpg?.braidStealthFinesse) {
          shoreDistanceMult = Math.min(0.72, shoreDistanceMult * 1.10);
        } else {
          shoreDistanceMult = Math.min(0.72, shoreDistanceMult);
        }
      } else if (d <= 26) {
        shoreDistanceMult = 0.45 + ((d - 10) / 16) * 0.55;
      } else {
        shoreDistanceMult = Math.min(1.48, 1.00 + ((d - 26) / 40) * 0.48);
      }
    }

    const score =
      sp.abundanceWeight *
      affinity *
      specialTackleMult *
      depthFit *
      sizeFit *
      smallPerchFinesseMult *
      pikeLureTypeMult *
      colorMult *
      leaderImpact *
      presentationScore *
      ratioFactor *
      spSizeWeightFit *
      scannerCatBonus *
      liveActMult *
      habitatZoneMult *
      speciesRpgMult *
      topwaterMult *
      oversizedSinker.biteMultiplier *
      rigBiteMult *
      bigBaitRigMult *
      shoreDistanceMult *
      spBaseBiteRate;

    if (score > 0.002) {
      candidates.push({ species: sp, score });
    }
  }

  // Echo Spool (Mythic Reel): lock onto the active Echo species for an escalating rematch
  if (mythicRuntime?.echoSpeciesId) {
    const echoSp = FISH_SPECIES[mythicRuntime.echoSpeciesId];
    if (echoSp) {
      const echoMult = (eventModifiers?.activityMult ?? 1.0) * 5.0;
      const echoProb = Math.min(0.65, Math.max(0.08, 0.28 * echoMult) * dt);
      return Math.random() < echoProb ? echoSp : null;
    }
  }

  // Pheromone Silk (Mythic Braid): shift ~65% of all bites onto the player's locked lake species
  const lockedId = rpg?.mythicBraidPheromone ? mythicRuntime?.lockedSpeciesId : null;
  if (lockedId && speciesList.includes(lockedId) && lockedId !== 'goldfish' && lockedId !== 'santa_carpussy') {
    const existing = candidates.find((c) => c.species.id === lockedId);
    const otherSum = candidates
      .filter((c) => c.species.id !== lockedId)
      .reduce((acc, c) => acc + c.score, 0);
    const targetScore = otherSum > 0 ? (otherSum * 0.65) / 0.35 : 5.0;
    if (existing) {
      existing.score = Math.max(existing.score, targetScore);
    } else {
      candidates.push({ species: FISH_SPECIES[lockedId], score: targetScore });
    }
  }

  const totalScore = candidates.reduce((acc, c) => acc + c.score, 0);
  if (totalScore <= 0) return null;

  const activityEventMult = eventModifiers?.activityMult ?? 1.0;
  const sonarMult = mythicRuntime?.inSonarHotspot && rpg?.mythicRodLiveSonar ? 6.0 : 1.0;
  const momentumMult =
    rpg?.mythicReelMomentum && (mythicRuntime?.momentumStacks ?? 0) > 0
      ? 1 + (mythicRuntime?.momentumStacks ?? 0) * 0.12
      : 1.0;
  const maxTickProb = mythicRuntime?.inSonarHotspot && rpg?.mythicRodLiveSonar ? 0.72 : 0.32;
  const biteProbThisTick = Math.min(
    maxTickProb,
    totalScore * 0.0185 * activityEventMult * sonarMult * momentumMult * dt
  );
  if (Math.random() > biteProbThisTick) return null;

  let r = Math.random() * totalScore;
  for (const c of candidates) {
    r -= c.score;
    if (r <= 0) return c.species;
  }
  return candidates[candidates.length - 1].species;
}

/**
 * Evaluates whether a strike connects with the hook or results in a short-strike/nibble.
 * - Small baits (< 62mm / < 2.5"): very high hookup rate (~88–96%), rarely missed.
 * - 2.5"+ baits (>= 62mm): smaller fish (Small Perch, or Small Pike on huge lures)
 *   frequently nip the tail without taking the hook, while larger fish hook cleanly.
 */
export function evaluateHooksetSuccess(
  species: FishSpeciesSpec,
  loadout: TackleLoadout,
  activity: FishActivityLevel,
  scanner: LisiScannerSnapshot | null,
  remainingWindowFrac: number,
  rpg?: AggregatedRpgBonuses
): { hooked: boolean; missMessage: string; missReason?: 'short_large' | 'short_basic'; secondChance?: boolean } {
  if (rpg?.setZeroMissStrike || species.id === 'santa_carpussy') {
    return { hooked: true, missMessage: '' };
  }
  const spScore = scanner ? scanner.speciesActivity[species.id] : 50;
  const lureMm = loadout.lure.lengthMm;
  const isTwoHalfOrBigger = lureMm >= 62; // 2.5" = 63.5mm (covers 2.5" 62mm+ baits)

  let hookProb: number;

  if (!isTwoHalfOrBigger) {
    // Small finesse baits (< 2.5"): drastically fewer empty nibbles!
    hookProb = 0.87 + (Math.max(12, spScore) / 100) * 0.09;
    if (activity === 'passive') hookProb -= 0.03;
    else if (activity === 'active') hookProb += 0.02;
  } else if (species.id === 'small_perch') {
    // Small perch attacking 2.5"+ bait often just nip the tail without hooking!
    const oversizeRatio = Math.min(1, (lureMm - 60) / 55);
    hookProb = 0.56 - oversizeRatio * 0.22 + (Math.max(12, spScore) / 100) * 0.14;
    if (activity === 'passive') hookProb -= 0.08;
  } else if (species.id === 'small_pike' && lureMm >= 95) {
    // Small pike slashing at big 4"+ lures can short-strike
    hookProb = 0.68 + (Math.max(12, spScore) / 100) * 0.14;
    if (activity === 'passive') hookProb -= 0.06;
  } else {
    // Big perch & pike taking properly sized 2.5"+ lures hook reliably
    hookProb = 0.82 + (Math.max(12, spScore) / 100) * 0.12;
    if (activity === 'passive') hookProb -= 0.04;
  }

  // Treble hooks, dropshot & heavy jig heads on big shads slightly aid hookups
  if (loadout.rig.id === 'dropshot' || loadout.lure.category === 'hardbait') {
    hookProb += 0.03;
  }
  if (loadout.lure.supportsRig && loadout.rig.id === 'jighead' && loadout.lure.lengthMm >= 100) {
    hookProb += 0.03;
  }
  // Quick reaction during the bite window helps
  hookProb += (Math.max(0, Math.min(1, remainingWindowFrac)) - 0.5) * 0.08;
  hookProb += ROD_ACTION_PROFILES[loadout.rod.action].hooksetBonus;
  hookProb +=
    ((loadout.leader.hooksetBonusPct ?? 0) +
      (loadout.lure.supportsRig ? loadout.rig.hooksetBonusPct ?? 0 : 0)) /
    100;
  hookProb += (rpg?.hooksetPct ?? 0) / 100;
  if (
    (species.baseSpecies === 'pike' ||
      species.baseSpecies === 'zander' ||
      species.baseSpecies === 'wels_catfish') &&
    rpg?.lurePredatorStrikePct
  ) {
    hookProb += (rpg.lurePredatorStrikePct / 100) * 0.25;
  }

  const clamped = Math.max(0.28, Math.min(0.97, hookProb));
  if (Math.random() < clamped) {
    return { hooked: true, missMessage: '' };
  }
  // Extra-rare Second-Chance Strike stat
  if (rpg?.secondChanceStrikePct && Math.random() < rpg.secondChanceStrikePct / 100) {
    return { hooked: true, missMessage: '', secondChance: true };
  }

  const missMessage = isTwoHalfOrBigger
    ? 'Short strike! A fish nipped the tail of your large bait without taking the hook.'
    : 'Short strike! A fish hit the lure without hooking.';

  return {
    hooked: false,
    missMessage,
    missReason: isTwoHalfOrBigger ? 'short_large' : 'short_basic',
  };
}

/**
 * Computes realistic rod bend load (0..1.75) based on tension (kg) vs rod blank test & stiffness.
 */
export function computeRodBendLoad(tensionKg: number, maxTestG: number, stiffness: number): number {
  const fullCurveKg = 0.28 + Math.pow(maxTestG, 0.76) * 0.22 * (0.75 + stiffness * 0.5);
  const rawRatio = tensionKg / Math.max(0.25, fullCurveKg);
  const progressive = rawRatio <= 1 ? rawRatio : 1 + Math.log1p((rawRatio - 1) * 1.4) * 0.58;
  return Math.max(0, Math.min(1.75, progressive));
}

export interface LineFishFightFactors {
  recommendedPe: number;
  effectiveLinePe: number;
  underGunned: number;
  effectiveFightMassKg: number;
  sizePowerMult: number;
  minSizeBasePullKg: number;
  staminaDrainScale: number;
  controlMult: number;
  burstShockMult: number;
  burstDurationMult: number;
  burstFreqMult: number;
  steadyTankMult: number;
  fatigueWindowMult: number;
  fatigueResistanceKg: number;
  peelSpeedMult: number;
  isThinLine: boolean;
}

export function computeLineFishFightFactors(
  fishLengthCm: number,
  fishWeightKg: number,
  braidPe: number,
  leaderBreakKg: number,
  opts?: { braidUnbreakable?: boolean; reelMaxDragKg?: number }
): LineFishFightFactors {
  // Recommended PE to control a fish of this length:
  // 30cm -> 0.25, 55cm -> 1.00, 100cm -> 2.98, 140cm -> 4.02, 200cm -> 5.04, 285cm -> 6.13
  const recommendedPe =
    fishLengthCm <= 30
      ? 0.25
      : fishLengthCm <= 55
      ? 0.25 + ((fishLengthCm - 30) / 25) * 0.75
      : fishLengthCm <= 100
      ? 1.0 + (fishLengthCm - 55) * 0.044
      : 2.98 + Math.pow(fishLengthCm - 100, 0.74) * 0.068;

  // Weakest link governs effective line class — except Unbreakable braid, which transmits the reel's full drag class!
  const effectiveLinePe = opts?.braidUnbreakable
    ? Math.max(braidPe, (opts.reelMaxDragKg ?? 6) / 2.6)
    : Math.min(braidPe, leaderBreakKg / 6.0);
  const underGunned = Math.max(0, recommendedPe / Math.max(0.1, effectiveLinePe) - 1.0);

  // Sub-linear mass scaling above 5 kg so huge fish (20–135 kg) feel heavy and powerful
  // without producing unlandable drag loads on heavy 6000/10000 spinning tackle
  const effectiveFightMassKg =
    fishWeightKg <= 5
      ? fishWeightKg
      : 5 + Math.pow(fishWeightKg - 5, 0.48) * 1.92;

  // Larger fish (especially 70+ cm) pack stronger hydro-thrust & tail power without runaway scaling
  const sizePowerMult =
    fishLengthCm <= 32
      ? 0.78 + ((Math.max(12, fishLengthCm) - 12) / 20) * 0.14
      : fishLengthCm <= 50
      ? 0.92 + ((fishLengthCm - 32) / 18) * 0.12
      : fishLengthCm <= 75
      ? 1.04 + ((fishLengthCm - 50) / 25) * 0.18
      : Math.min(1.48, 1.22 + Math.pow(fishLengthCm - 75, 0.65) * 0.011);

  // Hydro-mass floor so lean 70+ cm fish (pike, zander) always pack real burst muscle
  const minSizeBasePullKg =
    fishLengthCm >= 50
      ? Math.min(18, Math.pow((fishLengthCm - 44) / 28, 1.45) * 3.2)
      : 0;

  // Bigger fish have deeper endurance, while thin lines stay meaningfully punishing on 70+ cm fish
  const sizeEnduranceDiv =
    fishLengthCm < 35
      ? 0.68 + (Math.max(10, fishLengthCm) / 35) * 0.32
      : 1 +
        Math.min(2.05, (fishLengthCm - 35) / 40) +
        Math.pow(Math.max(0, fishLengthCm - 75) / 55, 0.92) * 0.62;
  const thinLineTireDiv = 1 + Math.min(1.65, underGunned * 0.36);
  const staminaDrainScale = 1 / (sizeEnduranceDiv * thinLineTireDiv);

  // Smaller fish burst more often with brief darts; trophy fish burst less often and pull like a tank
  const burstFreqMult =
    fishLengthCm <= 38
      ? 1.45
      : fishLengthCm <= 70
      ? 1.45 - ((fishLengthCm - 38) / 32) * 0.55
      : Math.max(0.52, 0.9 - ((fishLengthCm - 70) / 70) * 0.38);

  const steadyTankMult =
    fishLengthCm <= 40
      ? 0.72
      : fishLengthCm <= 70
      ? 0.72 + ((fishLengthCm - 40) / 30) * 0.33
      : Math.min(1.32, 1.05 + ((fishLengthCm - 70) / 70) * 0.27);

  // Gain speed & rod pump leverage drop when line is too thin for the fish
  const controlMult = 1 / (1 + Math.min(1.25, underGunned * 0.24));

  // Dynamic burst & head-shake shock amplification on thin zero-stretch lines
  const burstShockMult = 1 + Math.min(0.95, underGunned * 0.34);

  // Big fish burst longer and recover from fatigue faster when you cannot turn their head
  const sizeBurstDur =
    fishLengthCm <= 40
      ? 0.45 + (Math.max(0, fishLengthCm - 15) / 25) * 0.25
      : fishLengthCm <= 65
      ? 0.7 + ((fishLengthCm - 40) / 25) * 0.3
      : 1 + Math.min(0.45, (fishLengthCm - 65) * 0.0085);
  const burstDurationMult = sizeBurstDur * (1 + Math.min(0.22, underGunned * 0.085));
  const fatigueWindowMult = Math.max(0.68, 1 - Math.min(0.24, underGunned * 0.085));

  // Even when fatigued, large fish have dead-weight water resistance (prevents instant winching on UL lines)
  const fatigueResistanceKg =
    effectiveFightMassKg * 0.26 + Math.min(7.5, Math.max(0, fishLengthCm - 60) * 0.032);

  // Stronger runs when fish overpowers low drag on thin line; tiny fish barely peel drag
  const sizePeelScale =
    fishWeightKg < 1.2
      ? 0.42 + (Math.max(0.05, fishWeightKg) / 1.2) * 0.48
      : fishLengthCm >= 70
      ? Math.min(1.25, 1.0 + ((fishLengthCm - 70) / 80) * 0.25)
      : 0.9 + ((fishLengthCm - 40) / 30) * 0.1;
  const peelSpeedMult = (1 + Math.min(0.55, underGunned * 0.2)) * sizePeelScale;

  return {
    recommendedPe,
    effectiveLinePe,
    underGunned,
    effectiveFightMassKg,
    sizePowerMult,
    minSizeBasePullKg,
    staminaDrainScale,
    controlMult,
    burstShockMult,
    burstDurationMult,
    burstFreqMult,
    steadyTankMult,
    fatigueWindowMult,
    fatigueResistanceKg,
    peelSpeedMult,
    isThinLine: !opts?.braidUnbreakable && underGunned >= 0.45 && fishLengthCm >= 55,
  };
}

export interface MythicCreateFishOpts {
  forceBigOrTrophy?: boolean;
  echoMinLengthCm?: number;
  momentumStacks?: number;
}

export function createHookedFish(
  species: FishSpeciesSpec,
  lureLengthMm: number,
  distanceM: number,
  depthM: number,
  rpg?: AggregatedRpgBonuses,
  maxDepthCapM: number = MAX_LAKE_DEPTH_M,
  forceTrophy = false,
  shoreDistM?: number,
  mythicOpts?: MythicCreateFishOpts
): HookedFish {
  // 3-tier size category roll (small / big / trophy), scaled strongly by lure size, depth, shore distance & RPG bigger-fish stats
  const tiers = FISH_SIZE_TIERS[species.id];
  const minPrefMm = Math.max(15, species.preferredLureMm[0]);
  const maxPrefMm = Math.max(minPrefMm + 20, species.preferredLureMm[1]);
  const lureSizePos = Math.max(
    0,
    Math.min(1.25, (lureLengthMm - minPrefMm) / (maxPrefMm - minPrefMm))
  );
  const depthRatio = Math.max(0, Math.min(1, depthM / Math.max(4, maxDepthCapM)));
  const effShoreM = Math.max(2, shoreDistM ?? distanceM);
  const refOffshoreM =
    species.id === 'small_perch' ||
    species.id === 'common_roach' ||
    species.id === 'crucian_carp' ||
    species.id === 'tench' ||
    species.id === 'european_chub'
      ? 24
      : species.id === 'big_perch' ||
        species.id === 'small_pike' ||
        species.id === 'brown_trout'
      ? 34
      : 46;
  const shoreDistRatio = Math.max(
    0,
    Math.min(1.25, (effShoreM - 3) / Math.max(12, refOffshoreM - 3))
  );
  const momentumSizeBonus =
    rpg?.mythicReelMomentum && (mythicOpts?.momentumStacks ?? 0) > 0
      ? (mythicOpts?.momentumStacks ?? 0) * 8
      : 0;
  const rpgBigBoost = Math.max(
    0,
    Math.min(
      0.92,
      ((rpg?.biggerFishPct ?? 0) + (rpg?.lureBiggerFishPct ?? 0) + momentumSizeBonus) / 100
    )
  );
  const hasSpeciesBig2x = Boolean(
    (species.id === 'zander' && rpg?.lureBigZander2x) ||
      (species.id === 'large_pike' && rpg?.lureBigPike2x) ||
      (species.id === 'big_perch' && rpg?.lureBigPerch2x) ||
      (species.id === 'wels_catfish' && rpg?.lureBigCatfish2x) ||
      ((species.id === 'brown_trout' || species.id === 'asp') && rpg?.lureTroutAsp2x) ||
      ((species.id === 'common_carp' || species.id === 'grass_carp') && rpg?.setCarp25x) ||
      ((species.id === 'tench' || species.id === 'crucian_carp' || species.id === 'european_chub') &&
        rpg?.setMarshSpecies25x) ||
      (species.id === 'brown_trout' && rpg?.setBrownTrout25x) ||
      (species.id === 'asp' && rpg?.setAsp25x)
  );

  const noSmallFish = Boolean(
    (rpg?.mythicRodApexFilter || mythicOpts?.forceBigOrTrophy) &&
      (tiers.big || tiers.trophy)
  );
  const weightedTiers: Array<{ cat: FishSizeCategory; min: number; max: number; exp: number; w: number }> = [];
  if (tiers.small && !noSmallFish) {
    weightedTiers.push({
      cat: 'small',
      min: tiers.small.minLengthCm,
      max: tiers.small.maxLengthCm,
      exp: tiers.small.rarityExponent,
      w:
        tiers.small.baseShare *
        Math.max(0.24, 1.24 - lureSizePos * 0.84) *
        Math.max(0.55, 1 - rpgBigBoost * 0.35) *
        Math.max(0.50, 1.65 - shoreDistRatio * 1.05),
    });
  }
  if (tiers.big) {
    weightedTiers.push({
      cat: 'big',
      min: tiers.big.minLengthCm,
      max: tiers.big.maxLengthCm,
      exp: tiers.big.rarityExponent,
      w:
        tiers.big.baseShare *
        Math.min(
          2.3,
          (0.72 + lureSizePos * 0.88) * (1 + depthRatio * 0.12 + rpgBigBoost * 0.45)
        ) *
        (0.36 + Math.min(1.15, shoreDistRatio * 0.98)) *
        (hasSpeciesBig2x && tiers.small ? 1.65 : 1.0),
    });
  }
  if (tiers.trophy) {
    const canOvercap = Boolean(
      rpg?.mythicBraidOvercap &&
        species.id !== 'small_perch' &&
        species.id !== 'small_pike'
    );
    weightedTiers.push({
      cat: 'trophy',
      min: tiers.trophy.minLengthCm,
      max: canOvercap
        ? Number((tiers.trophy.maxLengthCm * 1.15).toFixed(1))
        : tiers.trophy.maxLengthCm,
      exp: tiers.trophy.rarityExponent,
      w:
        tiers.trophy.baseShare *
        Math.min(
          3.4,
          (0.62 + Math.pow(lureSizePos, 1.25) * 1.48) *
            (1 + depthRatio * 0.16 + rpgBigBoost * 0.72)
        ) *
        (0.18 + Math.pow(shoreDistRatio, 1.2) * 1.38) *
        (hasSpeciesBig2x ? 2.0 : 1.0) *
        (noSmallFish ? 2.0 : 1.0),
    });
  }

  const totalTierW = weightedTiers.reduce((sum, t) => sum + t.w, 0);
  let tr = Math.random() * totalTierW;
  let chosen = weightedTiers[0];
  const forcedTrophyBand = forceTrophy
    ? weightedTiers.find((t) => t.cat === 'trophy')
    : undefined;
  if (forcedTrophyBand) {
    chosen = forcedTrophyBand;
  } else {
    for (const t of weightedTiers) {
      tr -= t.w;
      if (tr <= 0) {
        chosen = t;
        break;
      }
    }
  }

  const shoreExpAdj =
    shoreDistRatio < 0.35
      ? ((0.35 - shoreDistRatio) / 0.35) * 0.36
      : shoreDistRatio > 0.60
      ? -Math.min(0.24, ((shoreDistRatio - 0.60) / 0.65) * 0.24)
      : 0;
  const tierRoll = Math.pow(
    Math.random(),
    Math.max(
      hasSpeciesBig2x ? 1.02 : 1.1,
      chosen.exp -
        Math.min(0.45, rpgBigBoost * 0.32) -
        Math.min(0.26, lureSizePos * 0.22) -
        (hasSpeciesBig2x ? 0.22 : 0) +
        shoreExpAdj
    )
  );
  let lengthCm =
    species.id === 'santa_carpussy'
      ? Number((102 + Math.random() * 30).toFixed(1))
      : Number((chosen.min + (chosen.max - chosen.min) * tierRoll).toFixed(1));
  if (noSmallFish && species.id !== 'santa_carpussy' && species.id !== 'goldfish') {
    const floorCm = species.minLengthCm + 0.55 * (species.maxLengthCm - species.minLengthCm);
    lengthCm = Number(Math.max(lengthCm, floorCm).toFixed(1));
  }
  if (mythicOpts?.echoMinLengthCm && species.id !== 'santa_carpussy' && species.id !== 'goldfish') {
    const capCm = species.maxLengthCm * (rpg?.mythicBraidOvercap ? 1.15 : 1.0);
    const boosted = Math.min(capCm, mythicOpts.echoMinLengthCm * (1.06 + Math.random() * 0.06));
    lengthCm = Number(Math.max(lengthCm, boosted).toFixed(1));
  }
  const sizeCategory =
    species.id === 'santa_carpussy'
      ? 'trophy'
      : getFishSizeCategory(species.id, lengthCm);

  // Smooth cubic allometric weight curve from lengthCm across full species span
  const lenFrac =
    (lengthCm - species.minLengthCm) / Math.max(1, species.maxLengthCm - species.minLengthCm);
  const weightCurve = Math.pow(lenFrac, 2.35);
  const weightKg = Number(
    (species.minWeightKg + (species.maxWeightKg - species.minWeightKg) * weightCurve).toFixed(2)
  );
  const maxStamina = 1.0;

  return {
    species,
    sizeCategory,
    lengthCm,
    weightKg,
    stamina: maxStamina,
    maxStamina,
    burstTimer: 1.4 + Math.random() * 1.6,
    isBursting: true,
    isFatigued: false,
    energyState: 'burst',
    pullForceKg: weightKg * species.fightPower * 0.85,
    distanceM,
    depthM,
    targetDepthM: Math.min(Math.max(0.5, maxDepthCapM - 0.5), depthM + 0.8),
    lateralAngleRad: 0,
    targetLateralAngleRad: (Math.random() > 0.5 ? 1 : -1) * (0.18 + Math.random() * 0.25),
    lateralVelRad: 0,
    headShakePhase: Math.random() * Math.PI * 2,
    fightElapsedS: 0,
    biteOffChecksDone: 0,
    isCandling: false,
    candleTimer: 0,
    candleCooldownS: 3.0 + Math.random() * 2.5,
  };
}

/**
 * Returns 0 for small/average fish, or 0.35..1.0 for genuinely big/monster fish
 * so haptics and rod impact can deliver a dramatic, unmistakable slam & opening run.
 */
export function computeBigFishIntensity(
  species: Pick<FishSpeciesSpec, 'id' | 'minLengthCm' | 'maxLengthCm'>,
  lengthCm: number,
  weightKg: number
): number {
  const weightScore = weightKg >= 2.8 ? Math.min(1, (weightKg - 2.2) / 5.8) : 0;
  const lengthScore = lengthCm >= 75 ? Math.min(1, (lengthCm - 70) / 50) : 0;
  const isJuvenileBracket = species.id === 'small_perch' || species.id === 'small_pike';
  const lenFrac =
    (lengthCm - species.minLengthCm) / Math.max(1, species.maxLengthCm - species.minLengthCm);
  const trophyScore =
    !isJuvenileBracket && weightKg >= 1.6 && lenFrac >= 0.72
      ? Math.min(1, 0.38 + ((lenFrac - 0.72) / 0.28) * 0.42)
      : 0;

  const raw = Math.max(weightScore, lengthScore * 0.9, trophyScore);
  return raw >= 0.25 ? Math.max(0.35, Math.min(1.0, raw)) : 0;
}

/**
 * Rolls a very small chance for a larger predator (at least 2× the length of the
 * hooked fish) to ambush a small/medium hooked fish (up to 45 cm) during retrieve.
 * Returns the ambushing predator HookedFish with `ambushPrey` attached, or null.
 */
export function rollPredatorAmbush(
  prey: HookedFish,
  lakeId: LakeId,
  scanner: LisiScannerSnapshot | null,
  maxDepthCapM: number = MAX_LAKE_DEPTH_M,
  rpg?: AggregatedRpgBonuses
): HookedFish | null {
  const maxPreyCm = rpg?.mythicRodPredatorCall ? 65 : rpg?.setAmbushMaster ? 55 : 45;
  if (
    prey.ambushPrey ||
    prey.ambushChecked ||
    prey.species.id === 'goldfish' ||
    prey.species.id === 'santa_carpussy' ||
    prey.lengthCm > maxPreyCm ||
    prey.distanceM < 4.5
  ) {
    return null;
  }

  const minPredLen = Number((prey.lengthCm * 2.0).toFixed(1));
  const allowed = new Set<FishSpeciesId>(getLakeConfig(lakeId).allowedSpecies);
  const pool: Array<{ id: FishSpeciesId; baseWeight: number }> = [
    { id: 'large_pike', baseWeight: 1.0 },
    { id: 'zander', baseWeight: 0.78 },
    { id: 'small_pike', baseWeight: 0.42 },
    ...(prey.lengthCm <= 25 ? [{ id: 'big_perch' as FishSpeciesId, baseWeight: 0.24 }] : []),
    { id: 'wels_catfish', baseWeight: prey.lengthCm >= 26 ? 0.34 : 0.22 },
  ];

  const eligible = pool.filter(
    (p) => allowed.has(p.id) && FISH_SPECIES[p.id].maxLengthCm >= minPredLen
  );
  if (eligible.length === 0) return null;

  const avgAct =
    eligible.reduce((sum, e) => sum + (scanner?.speciesActivity[e.id] ?? 45), 0) /
    eligible.length;
  const baseAmbushChance = Math.max(
    0.025,
    Math.min(0.05, 0.036 * (0.75 + (avgAct / 100) * 0.6))
  );
  const ambushChance = rpg?.mythicRodPredatorCall
    ? 0.55
    : rpg?.setAmbushMaster
    ? Math.min(0.18, baseAmbushChance * 3.0)
    : baseAmbushChance;
  if (Math.random() >= ambushChance) return null;

  // Weighted pick favoring higher live scanner activity
  const weighted = eligible.map((e) => ({
    id: e.id,
    w: e.baseWeight * (0.5 + (scanner?.speciesActivity[e.id] ?? 45) / 100),
  }));
  const totalW = weighted.reduce((s, e) => s + e.w, 0);
  let r = Math.random() * totalW;
  let pickedId = weighted[0].id;
  for (const e of weighted) {
    r -= e.w;
    if (r <= 0) {
      pickedId = e.id;
      break;
    }
  }

  const predSp = FISH_SPECIES[pickedId];
  const loLen = Math.max(predSp.minLengthCm, minPredLen);
  const hiLen = Math.max(loLen, predSp.maxLengthCm);
  const roll = rpg?.setAmbushApex || rpg?.mythicRodPredatorCall
    ? Math.min(1, Math.pow(Math.random(), 1.45) * 0.85 + 0.15)
    : Math.pow(Math.random(), 2.45);
  const predLengthCm = Number((loLen + (hiLen - loLen) * roll).toFixed(1));
  const lenFrac =
    (predLengthCm - predSp.minLengthCm) / Math.max(1, predSp.maxLengthCm - predSp.minLengthCm);
  const predWeightKg = Number(
    (predSp.minWeightKg + (predSp.maxWeightKg - predSp.minWeightKg) * Math.pow(lenFrac, 2.35)).toFixed(2)
  );

  return {
    species: predSp,
    sizeCategory: getFishSizeCategory(predSp.id, predLengthCm),
    lengthCm: predLengthCm,
    weightKg: predWeightKg,
    stamina: 1.0,
    maxStamina: 1.0,
    burstTimer: 2.2 + Math.random() * 1.4,
    isBursting: true,
    isFatigued: false,
    energyState: 'burst',
    pullForceKg: (predWeightKg * predSp.fightPower + prey.weightKg * 0.45) * 1.1,
    distanceM: prey.distanceM + 2.5,
    depthM: prey.depthM,
    targetDepthM: Math.min(Math.max(0.6, maxDepthCapM - 0.5), prey.depthM + 1.2),
    lateralAngleRad: prey.lateralAngleRad,
    targetLateralAngleRad: (Math.random() > 0.5 ? 1 : -1) * (0.3 + Math.random() * 0.25),
    lateralVelRad: 0,
    headShakePhase: Math.random() * Math.PI * 2,
    fightElapsedS: 0,
    biteOffChecksDone: 0,
    ambushPrey: {
      species: prey.species,
      sizeCategory: prey.sizeCategory,
      lengthCm: prey.lengthCm,
      weightKg: prey.weightKg,
    },
    ambushChecked: true,
  };
}
