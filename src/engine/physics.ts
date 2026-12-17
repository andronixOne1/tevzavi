import {
  FISH_SPECIES,
  LAKE_HALF_M,
  MAX_LAKE_DEPTH_M,
} from '../data/tackle';
import type {
  FishSpeciesId,
  FishSpeciesSpec,
  TackleLoadout,
} from '../data/tackle';

export type RodLoadStatus = 'under' | 'optimal' | 'over';

export interface SetupPhysicsReport {
  totalWeightG: number;
  rodStatus: RodLoadStatus;
  rodStatusMessage: string;
  maxCastDistanceM: number;
  rodBreakChanceOnCast: number;
  braidSnapChanceOnCast: number;
  reelWearPerCast: number;
  jigEfficiency: number;
  sinkRateMs: number;
  effectiveBreakKg: number;
  pikeBiteOffRiskLabel: 'Safe' | 'Low' | 'Medium' | 'High' | 'Extreme';
  biteStealthMultiplier: number;
  warnings: string[];
}

export interface HookedFish {
  species: FishSpeciesSpec;
  weightKg: number;
  stamina: number;
  maxStamina: number;
  burstTimer: number;
  isBursting: boolean;
  pullForceKg: number;
  distanceM: number;
  depthM: number;
  lateralAngleRad: number;
  fightElapsedS: number;
  biteOffChecksDone: number;
}

export function getLakeDepth(x: number, z: number): number {
  const nx = Math.min(1, Math.abs(x) / LAKE_HALF_M);
  const nz = Math.min(1, Math.abs(z) / LAKE_HALF_M);
  const squareDist = Math.max(nx, nz);
  const radialDist = Math.min(1, Math.hypot(nx, nz) / Math.SQRT2);
  const distFromCenter = 0.65 * squareDist + 0.35 * radialDist;

  const centerFactor = Math.max(0, 1 - distFromCenter);
  const curved = Math.pow(centerFactor, 1.35);
  const shelf = 0.55 + (MAX_LAKE_DEPTH_M - 0.55) * curved;
  return Math.max(0.45, Math.min(MAX_LAKE_DEPTH_M, shelf));
}

export function isInsideLake(x: number, z: number, marginM = 1.5): boolean {
  const limit = LAKE_HALF_M - marginM;
  return Math.abs(x) <= limit && Math.abs(z) <= limit;
}

export function evaluateSetup(loadout: TackleLoadout): SetupPhysicsReport {
  const { rod, reel, braid, leader, lure, rig, weight } = loadout;
  const sinkerG = lure.supportsRig ? weight.grams : 0;
  const totalWeightG = Number((lure.weightG + sinkerG + rig.hardwareWeightG).toFixed(2));
  const warnings: string[] = [];

  let rodStatus: RodLoadStatus = 'optimal';
  let rodCastEfficiency = 1.0;
  let rodBreakChanceOnCast = 0;
  let jigEfficiency = 1.0;
  let rodStatusMessage = `Optimal load (${rod.minTestG}–${rod.maxTestG}g)`;

  if (totalWeightG < rod.minTestG) {
    rodStatus = 'under';
    const underRatio = Math.min(1, (rod.minTestG - totalWeightG) / rod.minTestG);
    rodCastEfficiency = Math.max(0.24, 1 - 0.68 * Math.pow(underRatio, 0.8));
    jigEfficiency = Math.max(0.45, 1 - 0.45 * underRatio);
    rodStatusMessage = `Under-test (${totalWeightG}g < ${rod.minTestG}g): weak blank load, shorter casts.`;
    warnings.push(`Rig (${totalWeightG}g) is below ${rod.name} rod minimum (${rod.minTestG}g) — reduced casting distance.`);
  } else if (totalWeightG > rod.maxTestG) {
    rodStatus = 'over';
    const overRatio = (totalWeightG - rod.maxTestG) / rod.maxTestG;
    rodCastEfficiency = 1 / (1 + 0.85 * Math.pow(overRatio, 1.15));
    jigEfficiency = Math.max(0.18, 1 / (1 + 0.95 * overRatio));
    rodBreakChanceOnCast = Math.min(0.95, 0.05 * overRatio + 0.11 * Math.pow(overRatio, 1.45));
    rodStatusMessage = `OVERLOAD (${totalWeightG}g > ${rod.maxTestG}g): ${(rodBreakChanceOnCast * 100).toFixed(0)}% snap risk!`;
    warnings.push(
      `Overloading ${rod.name} rod (${totalWeightG}g vs ${rod.maxTestG}g max): distance reduced & ${(rodBreakChanceOnCast * 100).toFixed(0)}% cast break risk!`
    );
  } else {
    const span = Math.max(0.1, rod.maxTestG - rod.minTestG);
    const pos = (totalWeightG - rod.minTestG) / span;
    const sweetSpot = 1 - Math.abs(pos - 0.65) * 0.14;
    rodCastEfficiency = Math.max(0.92, Math.min(1.06, sweetSpot));
  }

  const lightWeightBlend = Math.max(0, Math.min(1, (14 - totalWeightG) / 14));
  const reelCastFactor = 1 * (1 - lightWeightBlend) + reel.lightWeightCastFactor * lightWeightBlend;

  let reelWearPerCast = 0.06 / reel.wearResistance;
  if (totalWeightG > reel.optimalMaxWeightG) {
    const reelOver = (totalWeightG - reel.optimalMaxWeightG) / reel.optimalMaxWeightG;
    reelWearPerCast = (2.4 * Math.pow(reelOver, 1.3)) / reel.wearResistance;
    warnings.push(
      `Reel ${reel.size} overloaded (${totalWeightG}g > ${reel.optimalMaxWeightG}g rating): accelerated gearbox wear (${reelWearPerCast.toFixed(1)}%/cast).`
    );
  }

  const weightMomentum = Math.pow(Math.max(0.2, totalWeightG), 0.52);
  const braidDragRatio = braid.castDrag / (0.35 + 0.22 * weightMomentum);
  const braidDistanceFactor = Math.max(0.16, 1 / (1 + 0.72 * braidDragRatio));

  if (braidDistanceFactor < 0.62) {
    warnings.push(
      `${braid.label} (${braid.diameterMm}mm) is thick for ${totalWeightG}g — heavy distance penalty (${Math.round((1 - braidDistanceFactor) * 100)}% lost).`
    );
  }

  const safeCastWeightG = braid.breakKg * 4.2;
  let braidSnapChanceOnCast = 0;
  if (totalWeightG > safeCastWeightG) {
    const excess = (totalWeightG - safeCastWeightG) / safeCastWeightG;
    braidSnapChanceOnCast = Math.min(0.92, 0.08 * excess + 0.18 * Math.pow(excess, 1.35));
    warnings.push(
      `${braid.label} (${braid.breakKg}kg test) risks snapping on cast with ${totalWeightG}g (${Math.round(braidSnapChanceOnCast * 100)}% risk).`
    );
  }

  const lengthBonus = 0.72 + (rod.lengthM / 2.4) * 0.34;
  const rawBallisticM = 11.5 + 16.5 * Math.pow(Math.max(0.1, totalWeightG), 0.37);
  const rawDistance =
    rawBallisticM *
    lengthBonus *
    lure.aeroFactor *
    rig.castMultiplier *
    rodCastEfficiency *
    reelCastFactor *
    braidDistanceFactor;

  const maxCastDistanceM = Number(Math.max(2.5, Math.min(115, rawDistance)).toFixed(1));

  let sinkRateMs = lure.baseSinkRateMs;
  if (lure.supportsRig) {
    const weightSink = sinkerG > 0 ? 0.32 * Math.sqrt(sinkerG) : 0;
    const rawSink = (lure.baseSinkRateMs + weightSink) * rig.sinkRateMultiplier;
    const lineWaterDrag = 1 / (1 + braid.castDrag * 0.18);
    sinkRateMs = Number((rawSink * lineWaterDrag).toFixed(2));
  } else {
    const lineWaterDrag = 1 / (1 + braid.castDrag * 0.12);
    sinkRateMs = Number((lure.baseSinkRateMs * lineWaterDrag).toFixed(2));
  }

  const effectiveBreakKg = Number(Math.min(braid.breakKg, leader.breakKg).toFixed(2));

  let pikeBiteOffRiskLabel: SetupPhysicsReport['pikeBiteOffRiskLabel'] = 'Safe';
  if (leader.pikeBiteOffChance >= 0.6) pikeBiteOffRiskLabel = 'Extreme';
  else if (leader.pikeBiteOffChance >= 0.35) pikeBiteOffRiskLabel = 'High';
  else if (leader.pikeBiteOffChance >= 0.15) pikeBiteOffRiskLabel = 'Medium';
  else if (leader.pikeBiteOffChance > 0) pikeBiteOffRiskLabel = 'Low';

  const biteStealthMultiplier = Number(
    (leader.stealthFactor * (totalWeightG < 3 ? leader.finessePenalty : 1)).toFixed(2)
  );

  return {
    totalWeightG,
    rodStatus,
    rodStatusMessage,
    maxCastDistanceM,
    rodBreakChanceOnCast,
    braidSnapChanceOnCast,
    reelWearPerCast,
    jigEfficiency,
    sinkRateMs,
    effectiveBreakKg,
    pikeBiteOffRiskLabel,
    biteStealthMultiplier,
    warnings,
  };
}

export function evaluateFishBite(
  loadout: TackleLoadout,
  physics: SetupPhysicsReport,
  lureDepthM: number,
  bottomDepthM: number,
  isRetrieving: boolean,
  recentJigEnergy: number,
  distanceFromShoreM: number,
  dt: number
): FishSpeciesSpec | null {
  if (distanceFromShoreM < 2.2) return null;

  const { lure, rig, leader } = loadout;
  const distFromBottom = Math.max(0, bottomDepthM - lureDepthM);

  const isSuspendedOrFalling =
    !isRetrieving && Math.abs(physics.sinkRateMs) > 0.05 && distFromBottom > 0.08;
  const isFloatingPause = !isRetrieving && lure.buoyancy === 'suspending' && recentJigEnergy > 0.1;
  let presentationScore = 0.08;

  if (isRetrieving) {
    presentationScore = 0.72;
  } else if (isSuspendedOrFalling) {
    presentationScore = 1.05;
  } else if (isFloatingPause) {
    presentationScore = 1.15;
  }

  presentationScore += Math.min(0.9, recentJigEnergy * 0.85) * physics.jigEfficiency;

  if (rig.id === 'dropshot' && distFromBottom < 0.9 && recentJigEnergy > 0.05) {
    presentationScore *= 1.35;
  }

  const candidates: Array<{ species: FishSpeciesSpec; score: number }> = [];
  const speciesList: FishSpeciesId[] = ['perch', 'zander', 'pike'];

  for (const id of speciesList) {
    const sp = FISH_SPECIES[id];
    const [minD, maxD] = sp.preferredDepthM;
    let depthFit = 1.0;
    if (lureDepthM < minD) {
      depthFit = Math.max(0.1, 1 - (minD - lureDepthM) * 0.35);
    } else if (lureDepthM > maxD) {
      depthFit = Math.max(0.1, 1 - (lureDepthM - maxD) * 0.3);
    }

    if (id === 'zander') {
      if (distFromBottom <= 1.8) depthFit *= 1.35;
      else depthFit *= 0.45;
    }

    if (lure.targetRunDepthM === 0.05 && id !== 'zander') {
      depthFit = Math.max(depthFit, 0.95);
    }

    const [minMm, maxMm] = sp.preferredLureMm;
    let sizeFit = 1.0;
    if (lure.lengthMm < minMm) sizeFit = Math.max(0.15, lure.lengthMm / minMm);
    else if (lure.lengthMm > maxMm) sizeFit = Math.max(0.12, maxMm / lure.lengthMm);

    const leaderImpact =
      leader.category === 'string_steel'
        ? 1 - (1 - leader.stealthFactor) * sp.leaderShyness
        : leader.stealthFactor;

    const affinity = lure.speciesAffinity[id] * rig.speciesBonus[id];
    const score = affinity * depthFit * sizeFit * leaderImpact * presentationScore;
    if (score > 0.05) {
      candidates.push({ species: sp, score });
    }
  }

  const totalScore = candidates.reduce((acc, c) => acc + c.score, 0);
  if (totalScore <= 0) return null;

  const biteProbThisTick = Math.min(0.45, totalScore * 0.048 * dt);
  if (Math.random() > biteProbThisTick) return null;

  let r = Math.random() * totalScore;
  for (const c of candidates) {
    r -= c.score;
    if (r <= 0) return c.species;
  }
  return candidates[candidates.length - 1].species;
}

export function createHookedFish(
  species: FishSpeciesSpec,
  lureLengthMm: number,
  distanceM: number,
  depthM: number
): HookedFish {
  const sizeBias = Math.min(0.35, (lureLengthMm / 220) * 0.28 + (depthM / MAX_LAKE_DEPTH_M) * 0.14);
  const roll = Math.pow(Math.random(), 1.75 - sizeBias);
  const weightKg = Number(
    (species.minWeightKg + (species.maxWeightKg - species.minWeightKg) * roll).toFixed(2)
  );
  const maxStamina = 1.0;

  return {
    species,
    weightKg,
    stamina: maxStamina,
    maxStamina,
    burstTimer: 0.9 + Math.random() * 1.4,
    isBursting: true,
    pullForceKg: weightKg * species.fightPower * 0.85,
    distanceM,
    depthM,
    lateralAngleRad: (Math.random() - 0.5) * 0.35,
    fightElapsedS: 0,
    biteOffChecksDone: 0,
  };
}
