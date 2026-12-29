import type { BaseSpeciesId, FishSizeCategory } from './tackle';
import { ALL_LAKE_IDS, type LakeId } from './lakesRegistry';
import { addLootboxKeys, type PlayerProfile } from '../engine/economy';

export type ContractMetric =
  | 'catch_any'
  | 'catch_species'
  | 'catch_lake'
  | 'catch_big_plus'
  | 'catch_trophy'
  | 'catch_topwater'
  | 'catch_night'
  | 'catch_mormysh'
  | 'catch_ul_big_plus'
  | 'earn_fc';

export interface ContractSpec {
  id: string;
  scope: 'daily' | 'weekly';
  difficulty: 'easy' | 'medium' | 'hard' | 'weekly';
  metric: ContractMetric;
  targetSpecies?: BaseSpeciesId;
  targetLakeId?: LakeId;
  goal: number;
  progress: number;
  rewardFc: number;
  rewardKeys: number;
  claimed: boolean;
}

export const GRAND_SLAM_GOAL = 4;
export const GRAND_SLAM_REWARD_FC = 400;
export const GRAND_SLAM_REWARD_KEYS = 1;

export interface ContractsState {
  dayKey: string;
  weekKey: string;
  daily: ContractSpec[];
  weekly: ContractSpec;
  freeRerollUsed: boolean;
  dailyBonusClaimed: boolean;
  dailySpeciesCaught?: BaseSpeciesId[];
  grandSlamClaimed?: boolean;
}

function getDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function getWeekKey(nowMs: number): string {
  const d = new Date(nowMs);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - day + 1);
  return d.toISOString().slice(0, 10);
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededPick<T>(arr: readonly T[], seed: number): T {
  return arr[seed % arr.length];
}

const DAILY_SPECIES: BaseSpeciesId[] = [
  'perch',
  'pike',
  'zander',
  'common_carp',
  'crucian_carp',
  'common_roach',
  'european_chub',
  'tench',
  'brown_trout',
  'asp',
];

function makeDailyPool(difficulty: 'easy' | 'medium' | 'hard', seed: number, suffix: string): ContractSpec {
  const lake = seededPick(ALL_LAKE_IDS, seed + 3);
  const sp = seededPick(DAILY_SPECIES, seed + 7);
  if (difficulty === 'easy') {
    const mode = seed % 2;
    if (mode === 0) {
      return {
        id: `d_easy_${suffix}`,
        scope: 'daily',
        difficulty: 'easy',
        metric: 'catch_any',
        goal: 5,
        progress: 0,
        rewardFc: 300,
        rewardKeys: 0,
        claimed: false,
      };
    }
    return {
      id: `d_easy_${suffix}`,
      scope: 'daily',
      difficulty: 'easy',
      metric: 'earn_fc',
      goal: 600,
      progress: 0,
      rewardFc: 350,
      rewardKeys: 0,
      claimed: false,
    };
  }
  if (difficulty === 'medium') {
    const mode = seed % 4;
    if (mode === 0) {
      return {
        id: `d_med_${suffix}`,
        scope: 'daily',
        difficulty: 'medium',
        metric: 'catch_lake',
        targetLakeId: lake,
        goal: 4,
        progress: 0,
        rewardFc: 550,
        rewardKeys: 1,
        claimed: false,
      };
    }
    if (mode === 1) {
      return {
        id: `d_med_${suffix}`,
        scope: 'daily',
        difficulty: 'medium',
        metric: 'catch_species',
        targetSpecies: sp,
        goal: 3,
        progress: 0,
        rewardFc: 600,
        rewardKeys: 1,
        claimed: false,
      };
    }
    if (mode === 2) {
      return {
        id: `d_med_${suffix}`,
        scope: 'daily',
        difficulty: 'medium',
        metric: 'catch_mormysh',
        goal: 3,
        progress: 0,
        rewardFc: 650,
        rewardKeys: 1,
        claimed: false,
      };
    }
    return {
      id: `d_med_${suffix}`,
      scope: 'daily',
      difficulty: 'medium',
      metric: 'catch_topwater',
      goal: 2,
      progress: 0,
      rewardFc: 650,
      rewardKeys: 1,
      claimed: false,
    };
  }
  const mode = seed % 4;
  if (mode === 0) {
    return {
      id: `d_hard_${suffix}`,
      scope: 'daily',
      difficulty: 'hard',
      metric: 'catch_big_plus',
      goal: 3,
      progress: 0,
      rewardFc: 950,
      rewardKeys: 1,
      claimed: false,
    };
  }
  if (mode === 1) {
    return {
      id: `d_hard_${suffix}`,
      scope: 'daily',
      difficulty: 'hard',
      metric: 'catch_night',
      goal: 4,
      progress: 0,
      rewardFc: 1000,
      rewardKeys: 1,
      claimed: false,
    };
  }
  if (mode === 2) {
    return {
      id: `d_hard_${suffix}`,
      scope: 'daily',
      difficulty: 'hard',
      metric: 'catch_ul_big_plus',
      goal: 2,
      progress: 0,
      rewardFc: 1100,
      rewardKeys: 1,
      claimed: false,
    };
  }
  return {
    id: `d_hard_${suffix}`,
    scope: 'daily',
    difficulty: 'hard',
    metric: 'catch_trophy',
    goal: 1,
    progress: 0,
    rewardFc: 1200,
    rewardKeys: 2,
    claimed: false,
  };
}

function makeWeeklyContract(weekKey: string): ContractSpec {
  const seed = hashSeed(`wk_${weekKey}`);
  const mode = seed % 3;
  if (mode === 0) {
    return {
      id: `w_${weekKey}`,
      scope: 'weekly',
      difficulty: 'weekly',
      metric: 'catch_trophy',
      goal: 3,
      progress: 0,
      rewardFc: 3500,
      rewardKeys: 4,
      claimed: false,
    };
  }
  if (mode === 1) {
    return {
      id: `w_${weekKey}`,
      scope: 'weekly',
      difficulty: 'weekly',
      metric: 'catch_ul_big_plus',
      goal: 6,
      progress: 0,
      rewardFc: 3300,
      rewardKeys: 4,
      claimed: false,
    };
  }
  return {
    id: `w_${weekKey}`,
    scope: 'weekly',
    difficulty: 'weekly',
    metric: 'catch_big_plus',
    goal: 12,
    progress: 0,
    rewardFc: 3200,
    rewardKeys: 3,
    claimed: false,
  };
}

export function ensureFreshContracts(
  prev: ContractsState | undefined,
  nowMs = Date.now()
): ContractsState {
  const dayKey = getDayKey(nowMs);
  const weekKey = getWeekKey(nowMs);
  const seed = hashSeed(`day_${dayKey}`);

  const daily =
    prev && prev.dayKey === dayKey && prev.daily.length === 3
      ? prev.daily
      : [
          makeDailyPool('easy', seed, dayKey),
          makeDailyPool('medium', seed + 17, dayKey),
          makeDailyPool('hard', seed + 31, dayKey),
        ];

  const weekly =
    prev && prev.weekKey === weekKey && prev.weekly
      ? prev.weekly
      : makeWeeklyContract(weekKey);

  return {
    dayKey,
    weekKey,
    daily,
    weekly,
    freeRerollUsed: prev && prev.dayKey === dayKey ? Boolean(prev.freeRerollUsed) : false,
    dailyBonusClaimed: prev && prev.dayKey === dayKey ? Boolean(prev.dailyBonusClaimed) : false,
    dailySpeciesCaught: prev && prev.dayKey === dayKey ? [...(prev.dailySpeciesCaught ?? [])] : [],
    grandSlamClaimed: prev && prev.dayKey === dayKey ? Boolean(prev.grandSlamClaimed) : false,
  };
}

export function advanceContractsOnCatch(
  profile: PlayerProfile,
  ctx: {
    lakeId: LakeId;
    baseSpecies: BaseSpeciesId;
    sizeCategory: FishSizeCategory;
    isTopwater: boolean;
    isNight: boolean;
    isMormyshing?: boolean;
    rodMaxTestG?: number;
    earnedFc: number;
  }
): { profile: PlayerProfile; newlyCompletedCount: number } {
  const cur = ensureFreshContracts(profile.contracts);
  let newlyCompletedCount = 0;

  const isUlGear = typeof ctx.rodMaxTestG === 'number' && ctx.rodMaxTestG <= 7.0;
  const bump = (c: ContractSpec): ContractSpec => {
    if (c.claimed || c.progress >= c.goal) return c;
    let add = 0;
    switch (c.metric) {
      case 'catch_any':
        add = 1;
        break;
      case 'catch_species':
        if (c.targetSpecies === ctx.baseSpecies) add = 1;
        break;
      case 'catch_lake':
        if (c.targetLakeId === ctx.lakeId) add = 1;
        break;
      case 'catch_big_plus':
        if (ctx.sizeCategory === 'big' || ctx.sizeCategory === 'trophy') add = 1;
        break;
      case 'catch_trophy':
        if (ctx.sizeCategory === 'trophy') add = 1;
        break;
      case 'catch_topwater':
        if (ctx.isTopwater) add = 1;
        break;
      case 'catch_night':
        if (ctx.isNight) add = 1;
        break;
      case 'catch_mormysh':
        if (ctx.isMormyshing) add = 1;
        break;
      case 'catch_ul_big_plus':
        if (isUlGear && (ctx.sizeCategory === 'big' || ctx.sizeCategory === 'trophy')) add = 1;
        break;
      case 'earn_fc':
        add = Math.max(0, Math.round(ctx.earnedFc));
        break;
    }
    if (add <= 0) return c;
    const nextProg = Math.min(c.goal, c.progress + add);
    if (nextProg >= c.goal && c.progress < c.goal) newlyCompletedCount++;
    return { ...c, progress: nextProg };
  };

  const prevSpecies = cur.dailySpeciesCaught ?? [];
  const nextSpecies =
    ctx.baseSpecies !== 'goldfish' && !prevSpecies.includes(ctx.baseSpecies)
      ? [...prevSpecies, ctx.baseSpecies]
      : prevSpecies;
  if (
    !cur.grandSlamClaimed &&
    prevSpecies.length < GRAND_SLAM_GOAL &&
    nextSpecies.length >= GRAND_SLAM_GOAL
  ) {
    newlyCompletedCount++;
  }

  const nextState: ContractsState = {
    ...cur,
    daily: cur.daily.map(bump),
    weekly: bump(cur.weekly),
    dailySpeciesCaught: nextSpecies,
  };

  return {
    profile: { ...profile, contracts: nextState },
    newlyCompletedCount,
  };
}

function isSameContractObjective(a: ContractSpec, b: ContractSpec): boolean {
  return (
    a.metric === b.metric &&
    (a.targetSpecies ?? null) === (b.targetSpecies ?? null) &&
    (a.targetLakeId ?? null) === (b.targetLakeId ?? null)
  );
}

export function rerollDailyContract(
  profile: PlayerProfile,
  contractId: string
): { profile: PlayerProfile; error?: string } {
  const cur = ensureFreshContracts(profile.contracts);
  if (cur.freeRerollUsed) {
    return { profile, error: 'Free reroll already used today.' };
  }
  const idx = cur.daily.findIndex((c) => c.id === contractId);
  if (idx < 0) return { profile, error: 'Contract not found.' };
  const target = cur.daily[idx];
  if (target.claimed || target.progress >= target.goal) {
    return { profile, error: 'Completed contracts cannot be rerolled.' };
  }
  const diff = target.difficulty === 'weekly' ? 'hard' : target.difficulty;
  const others = cur.daily.filter((_, i) => i !== idx);
  const baseSeed = hashSeed(`${cur.dayKey}_rr_${contractId}_${Date.now()}`);
  let replacement: ContractSpec | null = null;
  let fallback: ContractSpec | null = null;
  for (let attempt = 0; attempt < 24; attempt++) {
    const candidate = makeDailyPool(diff, baseSeed + attempt, `${cur.dayKey}_r`);
    if (
      candidate.metric !== target.metric &&
      !others.some((o) => isSameContractObjective(o, candidate))
    ) {
      replacement = candidate;
      break;
    }
    if (!fallback && !isSameContractObjective(candidate, target)) {
      fallback = candidate;
    }
  }
  const chosen =
    replacement ??
    fallback ??
    makeDailyPool(diff, baseSeed + 1, `${cur.dayKey}_r`);
  const daily = [...cur.daily];
  daily[idx] = chosen;
  return {
    profile: {
      ...profile,
      contracts: { ...cur, daily, freeRerollUsed: true },
      updatedAt: Date.now(),
    },
  };
}

export function claimContractReward(
  profile: PlayerProfile,
  targetId: string | 'daily_bonus' | 'grand_slam'
): { profile: PlayerProfile; coins: number; keys: number; error?: string } {
  const cur = ensureFreshContracts(profile.contracts);

  if (targetId === 'grand_slam') {
    const caught = cur.dailySpeciesCaught?.length ?? 0;
    if (caught < GRAND_SLAM_GOAL) {
      return { profile, coins: 0, keys: 0, error: `Catch ${GRAND_SLAM_GOAL} different species today first.` };
    }
    if (cur.grandSlamClaimed) {
      return { profile, coins: 0, keys: 0, error: 'Already claimed today.' };
    }
    let working: PlayerProfile = {
      ...profile,
      contracts: { ...cur, grandSlamClaimed: true },
      coins: profile.coins + GRAND_SLAM_REWARD_FC,
      totalEarnedCoins: (profile.totalEarnedCoins ?? 0) + GRAND_SLAM_REWARD_FC,
      updatedAt: Date.now(),
    };
    working = addLootboxKeys(working, GRAND_SLAM_REWARD_KEYS);
    return { profile: working, coins: GRAND_SLAM_REWARD_FC, keys: GRAND_SLAM_REWARD_KEYS };
  }

  if (targetId === 'daily_bonus') {
    const allDone = cur.daily.every((c) => c.progress >= c.goal);
    if (!allDone) return { profile, coins: 0, keys: 0, error: 'Complete all 3 daily contracts first.' };
    if (cur.dailyBonusClaimed) return { profile, coins: 0, keys: 0, error: 'Already claimed.' };
    let working: PlayerProfile = {
      ...profile,
      contracts: { ...cur, dailyBonusClaimed: true },
      updatedAt: Date.now(),
    };
    working = addLootboxKeys(working, 1);
    return { profile: working, coins: 0, keys: 1 };
  }

  let rewardFc = 0;
  let rewardKeys = 0;
  let found = false;
  let nextDaily = cur.daily;
  let nextWeekly = cur.weekly;

  if (cur.weekly.id === targetId) {
    found = true;
    if (cur.weekly.claimed) return { profile, coins: 0, keys: 0, error: 'Already claimed.' };
    if (cur.weekly.progress < cur.weekly.goal) {
      return { profile, coins: 0, keys: 0, error: 'Contract not completed yet.' };
    }
    rewardFc = cur.weekly.rewardFc;
    rewardKeys = cur.weekly.rewardKeys;
    nextWeekly = { ...cur.weekly, claimed: true };
  } else {
    const idx = cur.daily.findIndex((c) => c.id === targetId);
    if (idx >= 0) {
      found = true;
      const c = cur.daily[idx];
      if (c.claimed) return { profile, coins: 0, keys: 0, error: 'Already claimed.' };
      if (c.progress < c.goal) {
        return { profile, coins: 0, keys: 0, error: 'Contract not completed yet.' };
      }
      rewardFc = c.rewardFc;
      rewardKeys = c.rewardKeys;
      nextDaily = [...cur.daily];
      nextDaily[idx] = { ...c, claimed: true };
    }
  }

  if (!found) return { profile, coins: 0, keys: 0, error: 'Contract not found.' };

  let working: PlayerProfile = {
    ...profile,
    contracts: { ...cur, daily: nextDaily, weekly: nextWeekly },
    coins: profile.coins + rewardFc,
    totalEarnedCoins: (profile.totalEarnedCoins ?? 0) + rewardFc,
    updatedAt: Date.now(),
  };
  if (rewardKeys > 0) {
    working = addLootboxKeys(working, rewardKeys);
  }
  return { profile: working, coins: rewardFc, keys: rewardKeys };
}

export function countClaimableContracts(state: ContractsState | undefined): number {
  const cur = ensureFreshContracts(state);
  let count = 0;
  for (const c of cur.daily) {
    if (!c.claimed && c.progress >= c.goal) count++;
  }
  if (!cur.weekly.claimed && cur.weekly.progress >= cur.weekly.goal) count++;
  if (!cur.dailyBonusClaimed && cur.daily.every((c) => c.progress >= c.goal)) count++;
  if (!cur.grandSlamClaimed && (cur.dailySpeciesCaught?.length ?? 0) >= GRAND_SLAM_GOAL) count++;
  return count;
}

export function getDailyResetMs(nowMs = Date.now()): number {
  const d = new Date(nowMs);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0);
  return Math.max(0, next - nowMs);
}

export function getWeeklyResetMs(nowMs = Date.now()): number {
  const d = new Date(nowMs);
  const day = d.getUTCDay() || 7;
  const daysToMon = 8 - day;
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + daysToMon, 0, 0, 0);
  return Math.max(0, next - nowMs);
}
