import {
  getFishSizeCategory,
  type BaseSpeciesId,
  type FishSizeCategory,
  type FishSpeciesId,
} from './tackle';
import { ALL_LAKE_IDS, getLakeConfig, type LakeId } from './lakesRegistry';
import { addLootboxKeys, type PlayerProfile } from '../engine/economy';
import type { LeaderboardEntry } from '../services/firebaseDb';
import type { AggregatedRpgBonuses } from './rpgItems';

export interface FishpediaMasteryPerkDef {
  baseSpecies: BaseSpeciesId;
  bonusKey:
    | 'keyFinderPct'
    | 'razorGuardPct'
    | 'hooksetPct'
    | 'fatiguePct'
    | 'allWeatherEdgePct'
    | 'goldfishEncounterPct'
    | 'softbaitSavePct'
    | 'castDistPct'
    | 'trophyPayoutPct'
    | 'finessePct'
    | 'hookHoldPct'
    | 'lureAttractPct'
    | 'treasureMagnetPct';
  value: number;
  labelKey: string;
}

export const FISHPEDIA_LAKE_PROMOTE_BONUS_PCT = 2;

export const FISHPEDIA_SPECIES_PERKS: Record<BaseSpeciesId, FishpediaMasteryPerkDef> = {
  perch: { baseSpecies: 'perch', bonusKey: 'keyFinderPct', value: 3, labelKey: 'fp.perkPerch' },
  pike: { baseSpecies: 'pike', bonusKey: 'razorGuardPct', value: 4, labelKey: 'fp.perkPike' },
  zander: { baseSpecies: 'zander', bonusKey: 'hooksetPct', value: 4, labelKey: 'fp.perkZander' },
  common_carp: { baseSpecies: 'common_carp', bonusKey: 'fatiguePct', value: 4, labelKey: 'fp.perkCommonCarp' },
  grass_carp: { baseSpecies: 'grass_carp', bonusKey: 'allWeatherEdgePct', value: 3, labelKey: 'fp.perkGrassCarp' },
  crucian_carp: { baseSpecies: 'crucian_carp', bonusKey: 'goldfishEncounterPct', value: 5, labelKey: 'fp.perkCrucian' },
  common_roach: { baseSpecies: 'common_roach', bonusKey: 'softbaitSavePct', value: 5, labelKey: 'fp.perkRoach' },
  european_chub: { baseSpecies: 'european_chub', bonusKey: 'castDistPct', value: 3, labelKey: 'fp.perkChub' },
  wels_catfish: { baseSpecies: 'wels_catfish', bonusKey: 'trophyPayoutPct', value: 4, labelKey: 'fp.perkCatfish' },
  tench: { baseSpecies: 'tench', bonusKey: 'finessePct', value: 5, labelKey: 'fp.perkTench' },
  brown_trout: { baseSpecies: 'brown_trout', bonusKey: 'hookHoldPct', value: 5, labelKey: 'fp.perkBrownTrout' },
  asp: { baseSpecies: 'asp', bonusKey: 'lureAttractPct', value: 4, labelKey: 'fp.perkAsp' },
  goldfish: { baseSpecies: 'goldfish', bonusKey: 'treasureMagnetPct', value: 5, labelKey: 'fp.perkGoldfish' },
  santa_carpussy: { baseSpecies: 'santa_carpussy', bonusKey: 'treasureMagnetPct', value: 5, labelKey: 'fp.perkGoldfish' },
};

export function computeFishpediaMasteryBonuses(state?: FishpediaState): {
  bonuses: Partial<AggregatedRpgBonuses>;
  unlockedSpecies: BaseSpeciesId[];
  completedLakes: LakeId[];
  workshopPromotePct: number;
} {
  const bonuses: Partial<AggregatedRpgBonuses> = {};
  const unlockedSpecies: BaseSpeciesId[] = [];
  const completedLakes: LakeId[] = [];
  if (!state) {
    return { bonuses, unlockedSpecies, completedLakes, workshopPromotePct: 0 };
  }

  for (const sp of getAllFishpediaSpecies()) {
    const e = getMergedSpeciesEntry(state, sp, 'all');
    if (e?.stamps.regular && e?.stamps.big && e?.stamps.trophy) {
      unlockedSpecies.push(sp);
      const perk = FISHPEDIA_SPECIES_PERKS[sp];
      if (perk) {
        bonuses[perk.bonusKey] = (bonuses[perk.bonusKey] ?? 0) + perk.value;
      }
    }
  }

  for (const lid of ALL_LAKE_IDS) {
    const sps = getLakeBaseSpecies(lid).filter((s) => s !== 'goldfish' && s !== 'santa_carpussy');
    if (sps.length > 0 && sps.every((sp) => Boolean(state.byLake[lid]?.[sp]))) {
      completedLakes.push(lid);
    }
  }

  const workshopPromotePct = completedLakes.length * FISHPEDIA_LAKE_PROMOTE_BONUS_PCT;
  if (workshopPromotePct > 0) {
    bonuses.workshopPromotePct = workshopPromotePct;
  }

  return { bonuses, unlockedSpecies, completedLakes, workshopPromotePct };
}

export interface FishpediaEntry {
  bestCm: number;
  bestKg: number;
  catches: number;
  bestLure: string;
  stamps: {
    regular?: boolean;
    big?: boolean;
    trophy?: boolean;
  };
}

export interface FishpediaState {
  byLake: Partial<Record<LakeId, Partial<Record<BaseSpeciesId, FishpediaEntry>>>>;
  claimedMilestones: string[];
  backfilledFromLeaderboardAt?: number;
}

export interface FishpediaMilestone {
  id: string;
  kind: 'lake_all' | 'species_mastery';
  lakeId?: LakeId;
  baseSpecies?: BaseSpeciesId;
  rewardFc: number;
  rewardKeys: number;
  progress: number;
  goal: number;
  ready: boolean;
  claimed: boolean;
}

export function getLakeBaseSpecies(lakeId: LakeId): BaseSpeciesId[] {
  const cfg = getLakeConfig(lakeId);
  const seen = new Set<BaseSpeciesId>();
  for (const sp of cfg.allowedSpecies) {
    if (sp === 'small_perch' || sp === 'big_perch') seen.add('perch');
    else if (sp === 'small_pike' || sp === 'large_pike') seen.add('pike');
    else if (sp === 'zander') seen.add('zander');
    else if (sp === 'common_carp') seen.add('common_carp');
    else if (sp === 'crucian_carp') seen.add('crucian_carp');
    else if (sp === 'grass_carp') seen.add('grass_carp');
    else if (sp === 'european_chub') seen.add('european_chub');
    else if (sp === 'common_roach') seen.add('common_roach');
    else if (sp === 'wels_catfish') seen.add('wels_catfish');
    else if (sp === 'tench') seen.add('tench');
    else if (sp === 'brown_trout') seen.add('brown_trout');
    else if (sp === 'asp') seen.add('asp');
    else if (sp === 'goldfish') seen.add('goldfish');
  }
  return Array.from(seen);
}

export function getAllFishpediaSpecies(): BaseSpeciesId[] {
  const seen = new Set<BaseSpeciesId>();
  for (const lid of ALL_LAKE_IDS) {
    for (const sp of getLakeBaseSpecies(lid)) seen.add(sp);
  }
  return Array.from(seen);
}

export function emptyFishpediaState(): FishpediaState {
  return { byLake: {}, claimedMilestones: [] };
}

export function recordCatchInFishpedia(
  prev: FishpediaState | undefined,
  params: {
    lakeId: LakeId;
    baseSpecies: BaseSpeciesId;
    lengthCm: number;
    weightKg: number;
    sizeCategory: FishSizeCategory;
    lureName: string;
  }
): { nextState: FishpediaState; newStamp: boolean; newPb: boolean } {
  const state: FishpediaState = prev
    ? {
        byLake: { ...prev.byLake },
        claimedMilestones: [...(prev.claimedMilestones ?? [])],
        ...(prev.backfilledFromLeaderboardAt !== undefined
          ? { backfilledFromLeaderboardAt: prev.backfilledFromLeaderboardAt }
          : {}),
      }
    : emptyFishpediaState();

  const lakeMap = { ...(state.byLake[params.lakeId] ?? {}) };
  const old = lakeMap[params.baseSpecies];
  const stamps = { ...(old?.stamps ?? {}) };

  let newStamp = false;
  if (params.sizeCategory === 'trophy') {
    if (!stamps.trophy) newStamp = true;
    stamps.trophy = true;
    stamps.regular = true;
  } else if (params.sizeCategory === 'big') {
    if (!stamps.big) newStamp = true;
    stamps.big = true;
  } else {
    if (!stamps.regular) newStamp = true;
    stamps.regular = true;
  }

  const newPb = !old || params.lengthCm > old.bestCm;
  const entry: FishpediaEntry = {
    bestCm: newPb ? Number(params.lengthCm.toFixed(1)) : old!.bestCm,
    bestKg: newPb ? Number(params.weightKg.toFixed(2)) : old!.bestKg,
    catches: (old?.catches ?? 0) + 1,
    bestLure: newPb ? params.lureName : old!.bestLure,
    stamps,
  };

  lakeMap[params.baseSpecies] = entry;
  state.byLake[params.lakeId] = lakeMap;

  return { nextState: state, newStamp, newPb };
}

export function getMergedSpeciesEntry(
  state: FishpediaState | undefined,
  baseSpecies: BaseSpeciesId,
  lakeFilter: LakeId | 'all'
): FishpediaEntry | null {
  if (!state) return null;
  if (lakeFilter !== 'all') {
    return state.byLake[lakeFilter]?.[baseSpecies] ?? null;
  }
  let merged: FishpediaEntry | null = null;
  for (const lid of ALL_LAKE_IDS) {
    const e = state.byLake[lid]?.[baseSpecies];
    if (!e) continue;
    if (!merged) {
      merged = {
        bestCm: e.bestCm,
        bestKg: e.bestKg,
        catches: e.catches,
        bestLure: e.bestLure,
        stamps: { ...e.stamps },
      };
    } else {
      if (e.bestCm > merged.bestCm) {
        merged.bestCm = e.bestCm;
        merged.bestKg = e.bestKg;
        merged.bestLure = e.bestLure;
      }
      merged.catches += e.catches;
      if (e.stamps.regular) merged.stamps.regular = true;
      if (e.stamps.big) merged.stamps.big = true;
      if (e.stamps.trophy) merged.stamps.trophy = true;
    }
  }
  return merged;
}

export function getFishpediaMilestones(state: FishpediaState | undefined): FishpediaMilestone[] {
  const claimed = new Set(state?.claimedMilestones ?? []);
  const out: FishpediaMilestone[] = [];

  for (const lid of ALL_LAKE_IDS) {
    const speciesList = getLakeBaseSpecies(lid).filter((sp) => sp !== 'goldfish');
    const caughtCount = speciesList.filter((sp) => Boolean(state?.byLake[lid]?.[sp])).length;
    const id = `lake:${lid}:all`;
    const ready = caughtCount >= speciesList.length && !claimed.has(id);
    out.push({
      id,
      kind: 'lake_all',
      lakeId: lid,
      rewardFc: 1500,
      rewardKeys: 1,
      progress: caughtCount,
      goal: speciesList.length,
      ready,
      claimed: claimed.has(id),
    });
  }

  for (const sp of getAllFishpediaSpecies()) {
    const e = getMergedSpeciesEntry(state, sp, 'all');
    const stampCount =
      (e?.stamps.regular ? 1 : 0) + (e?.stamps.big ? 1 : 0) + (e?.stamps.trophy ? 1 : 0);
    const id = `species:${sp}:mastery`;
    const isGoldfish = sp === 'goldfish';
    out.push({
      id,
      kind: 'species_mastery',
      baseSpecies: sp,
      rewardFc: isGoldfish ? 3000 : 600,
      rewardKeys: isGoldfish ? 2 : 1,
      progress: stampCount,
      goal: 3,
      ready: stampCount >= 3 && !claimed.has(id),
      claimed: claimed.has(id),
    });
  }

  return out;
}

export function getFishpediaSummary(state: FishpediaState | undefined): {
  earnedStamps: number;
  totalStamps: number;
  masteryPct: number;
  claimableCount: number;
} {
  let earnedStamps = 0;
  let totalStamps = 0;
  for (const lid of ALL_LAKE_IDS) {
    const sps = getLakeBaseSpecies(lid).filter((s) => s !== 'goldfish');
    totalStamps += sps.length * 3;
    for (const sp of sps) {
      const e = state?.byLake[lid]?.[sp];
      if (!e) continue;
      if (e.stamps.regular) earnedStamps++;
      if (e.stamps.big) earnedStamps++;
      if (e.stamps.trophy) earnedStamps++;
    }
  }
  const masteryPct = totalStamps > 0 ? Math.round((earnedStamps / totalStamps) * 100) : 0;
  const claimableCount = getFishpediaMilestones(state).filter((m) => m.ready).length;
  return { earnedStamps, totalStamps, masteryPct, claimableCount };
}

export function claimFishpediaMilestone(
  profile: PlayerProfile,
  milestoneId: string
): { profile: PlayerProfile; coins: number; keys: number; error?: string } {
  const ms = getFishpediaMilestones(profile.fishpedia).find((m) => m.id === milestoneId);
  if (!ms) return { profile, coins: 0, keys: 0, error: 'Milestone not found.' };
  if (ms.claimed) return { profile, coins: 0, keys: 0, error: 'Already claimed.' };
  if (!ms.ready) return { profile, coins: 0, keys: 0, error: 'Milestone not completed yet.' };

  const curState = profile.fishpedia ?? emptyFishpediaState();
  const nextState: FishpediaState = {
    byLake: curState.byLake,
    claimedMilestones: [...(curState.claimedMilestones ?? []), milestoneId],
    ...(curState.backfilledFromLeaderboardAt !== undefined
      ? { backfilledFromLeaderboardAt: curState.backfilledFromLeaderboardAt }
      : {}),
  };

  let working: PlayerProfile = {
    ...profile,
    fishpedia: nextState,
    coins: profile.coins + ms.rewardFc,
    totalEarnedCoins: (profile.totalEarnedCoins ?? 0) + ms.rewardFc,
    updatedAt: Date.now(),
  };
  if (ms.rewardKeys > 0) {
    working = addLootboxKeys(working, ms.rewardKeys);
  }
  return { profile: working, coins: ms.rewardFc, keys: ms.rewardKeys };
}

export function resolveLeaderboardEntryForFishpedia(row: LeaderboardEntry): {
  lakeId: LakeId;
  baseSpecies: BaseSpeciesId;
  speciesId: FishSpeciesId;
  sizeCategory: FishSizeCategory;
  lengthCm: number;
  weightKg: number;
  lureName: string;
} | null {
  const lengthCm = Number(row.lengthCm);
  const weightKg = Number(row.weightKg);
  if (!Number.isFinite(lengthCm) || lengthCm <= 0 || !Number.isFinite(weightKg) || weightKg <= 0) {
    return null;
  }

  let lakeId: LakeId = 'lisi_lake';
  if (row.lakeId && ALL_LAKE_IDS.includes(row.lakeId as LakeId)) {
    lakeId = row.lakeId as LakeId;
  } else if (typeof row.species === 'string' && row.species.includes('::')) {
    const prefix = row.species.split('::')[0] as LakeId;
    if (ALL_LAKE_IDS.includes(prefix)) {
      lakeId = prefix;
    }
  } else if (typeof row.spotLabel === 'string' && row.spotLabel.length > 0) {
    const spotLower = row.spotLabel.toLowerCase();
    if (spotLower.includes('turtle')) lakeId = 'turtle_lake';
    else if (spotLower.includes('bazaleti')) lakeId = 'bazaleti_lake';
    else if (spotLower.includes('tbilisi')) lakeId = 'tbilisi_sea';
    else if (spotLower.includes('algeti')) lakeId = 'algeti_reservoir';
  }

  const label = (row.speciesLabel ?? '').trim().toLowerCase();
  let baseSpecies: BaseSpeciesId | null = null;
  let speciesId: FishSpeciesId | null = null;

  if (label.includes('goldfish')) {
    baseSpecies = 'goldfish';
    speciesId = 'goldfish';
  } else if (label.includes('wels') || label.includes('catfish')) {
    baseSpecies = 'wels_catfish';
    speciesId = 'wels_catfish';
  } else if (label.includes('zander')) {
    baseSpecies = 'zander';
    speciesId = 'zander';
  } else if (label.includes('grass carp')) {
    baseSpecies = 'grass_carp';
    speciesId = 'grass_carp';
  } else if (label.includes('crucian')) {
    baseSpecies = 'crucian_carp';
    speciesId = 'crucian_carp';
  } else if (label.includes('common carp') || label === 'carp') {
    baseSpecies = 'common_carp';
    speciesId = 'common_carp';
  } else if (label.includes('chub')) {
    baseSpecies = 'european_chub';
    speciesId = 'european_chub';
  } else if (label.includes('roach')) {
    baseSpecies = 'common_roach';
    speciesId = 'common_roach';
  } else if (label.includes('tench')) {
    baseSpecies = 'tench';
    speciesId = 'tench';
  } else if (label.includes('trout')) {
    baseSpecies = 'brown_trout';
    speciesId = 'brown_trout';
  } else if (label.includes('asp')) {
    baseSpecies = 'asp';
    speciesId = 'asp';
  } else if (label.includes('perch')) {
    baseSpecies = 'perch';
    speciesId = lengthCm >= 26 ? 'big_perch' : 'small_perch';
  } else if (label.includes('pike')) {
    baseSpecies = 'pike';
    speciesId = lengthCm >= 60 ? 'large_pike' : 'small_pike';
  }

  if (!baseSpecies || !speciesId) {
    const rawSp = typeof row.species === 'string' ? row.species : '';
    const bucket = (rawSp.includes('::') ? rawSp.split('::')[1] : rawSp).trim().toLowerCase();
    if (bucket === 'perch') {
      baseSpecies = 'perch';
      speciesId = lengthCm >= 26 ? 'big_perch' : 'small_perch';
    } else if (bucket === 'pike') {
      baseSpecies = 'pike';
      speciesId = lengthCm >= 60 ? 'large_pike' : 'small_pike';
    } else if (bucket === 'zander') {
      baseSpecies = 'zander';
      speciesId = 'zander';
    } else if (bucket === 'catfish') {
      baseSpecies = 'wels_catfish';
      speciesId = 'wels_catfish';
    } else {
      return null;
    }
  }

  const sizeCategory = getFishSizeCategory(speciesId, lengthCm);
  return {
    lakeId,
    baseSpecies,
    speciesId,
    sizeCategory,
    lengthCm,
    weightKg,
    lureName: row.lureName || 'Lure',
  };
}

export function mergeLeaderboardCatchesIntoFishpedia(
  prev: FishpediaState | undefined,
  rows: LeaderboardEntry[]
): { nextState: FishpediaState; importedCount: number } {
  let fromLb = emptyFishpediaState();
  let importedCount = 0;

  for (const row of rows) {
    const resolved = resolveLeaderboardEntryForFishpedia(row);
    if (!resolved) continue;
    fromLb = recordCatchInFishpedia(fromLb, {
      lakeId: resolved.lakeId,
      baseSpecies: resolved.baseSpecies,
      lengthCm: resolved.lengthCm,
      weightKg: resolved.weightKg,
      sizeCategory: resolved.sizeCategory,
      lureName: resolved.lureName,
    }).nextState;
    importedCount += 1;
  }

  const mergedByLake: FishpediaState['byLake'] = { ...(prev?.byLake ?? {}) };
  for (const lid of ALL_LAKE_IDS) {
    const lbLakeMap = fromLb.byLake[lid];
    if (!lbLakeMap) continue;
    const prevLakeMap = mergedByLake[lid] ?? {};
    const nextLakeMap: Partial<Record<BaseSpeciesId, FishpediaEntry>> = { ...prevLakeMap };
    for (const [spKey, lbEntry] of Object.entries(lbLakeMap) as Array<
      [BaseSpeciesId, FishpediaEntry | undefined]
    >) {
      if (!lbEntry) continue;
      const old = prevLakeMap[spKey];
      if (!old) {
        nextLakeMap[spKey] = {
          bestCm: lbEntry.bestCm,
          bestKg: lbEntry.bestKg,
          catches: lbEntry.catches,
          bestLure: lbEntry.bestLure,
          stamps: { ...lbEntry.stamps },
        };
      } else {
        const lbWinsPb = lbEntry.bestCm > old.bestCm;
        nextLakeMap[spKey] = {
          bestCm: lbWinsPb ? lbEntry.bestCm : old.bestCm,
          bestKg: lbWinsPb ? lbEntry.bestKg : old.bestKg,
          bestLure: lbWinsPb ? lbEntry.bestLure : old.bestLure,
          catches: Math.max(old.catches, lbEntry.catches),
          stamps: {
            ...(old.stamps.regular || lbEntry.stamps.regular ? { regular: true } : {}),
            ...(old.stamps.big || lbEntry.stamps.big ? { big: true } : {}),
            ...(old.stamps.trophy || lbEntry.stamps.trophy ? { trophy: true } : {}),
          },
        };
      }
    }
    mergedByLake[lid] = nextLakeMap;
  }

  return {
    nextState: {
      byLake: mergedByLake,
      claimedMilestones: [...(prev?.claimedMilestones ?? [])],
      backfilledFromLeaderboardAt: Date.now(),
    },
    importedCount,
  };
}
