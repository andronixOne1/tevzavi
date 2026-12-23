import {
  BRAIDS,
  LEADERS,
  LURES,
  REEL_GEAR_RATIOS,
  REELS,
  RIGS,
  RODS,
  WEIGHTS,
  type FishSpeciesId,
  type LureSpec,
  type TackleLoadout,
} from '../data/tackle';
import { getColorsForCategory, getLureColorById } from '../data/lureColors';
import { isInsideReedBed } from '../data/lisiMap';

export const STARTING_FISHCOINS = 2200;
export const SINKER_PACK_SIZE = 5;
export const SINKER_SUPPLY_VERSION = 1;
export const FINESSE_WEIGHT_IDS = ['w_03', 'w_05', 'w_07', 'w_1', 'w_12', 'w_15', 'w_17', 'w_2'] as const;

export interface OwnedLureStack {
  lureId: string;
  colorId: string;
  /** Number of pieces owned (softbaits bought in 10-packs!) */
  qty: number;
  /** Current active piece durability (1..100). Softbaits wear down; hardbaits/spoons stay 100. */
  durability: number;
}

export interface SavedLoadoutIds {
  rodId: string;
  reelId: string;
  gearRatioId: string;
  braidId: string;
  leaderId: string;
  lureId: string;
  lureColorId: string;
  rigId: string;
  weightId: string;
}

export type StarterBundleId = 'nano' | 'micro' | 'light';

export interface StarterBundleSpec {
  id: StarterBundleId;
  title: string;
  subtitle: string;
  accent: string;
  rodId: string;
  reelId: string;
  braidId: string;
  leaderId: string;
  rigId: string;
  weightIds: string[];
  lures: Array<{ lureId: string; colorId: string; qty: number }>;
  totalPriceFc: number;
}

export interface PlayerProfile {
  playerId: string;
  name: string;
  nameLower?: string;
  deviceId?: string;
  coins: number;
  totalEarnedCoins: number;
  totalCatches: number;
  ownedRods: string[];
  ownedReels: string[];
  ownedBraids: string[];
  ownedLeaders: string[];
  ownedRigs: string[];
  ownedWeights: string[];
  weightStock?: Record<string, number>;
  sinkerSupplyVersion?: number;
  ownedLures: Record<string, OwnedLureStack>;
  bestPerchKg: number;
  bestPerchCm: number;
  bestPikeKg: number;
  bestPikeCm: number;
  lastLoadout?: SavedLoadoutIds;
  createdAt: number;
  updatedAt: number;
}

export const STARTER_BUNDLES: StarterBundleSpec[] = [
  {
    id: 'nano',
    title: 'Nano Setup',
    subtitle: '0.1–1.2g · 1000 Reel · PE #0.2 · 1.1" Larva + 0.3–1g',
    accent: '#38bdf8',
    rodId: 'cf_optimus_nano',
    reelId: 'sh_sedona_1000',
    braidId: 'dw_gekka_02',
    leaderId: 'fluoro_thin',
    rigId: 'cheburashka',
    weightIds: ['w_03', 'w_05', 'w_1'],
    lures: [{ lureId: 'sb_mt_larva', colorId: 'violet_lox', qty: 10 }],
    totalPriceFc: 2088,
  },
  {
    id: 'micro',
    title: 'Micro Setup',
    subtitle: '0.5–4.5g · 2000 Reel · PE #0.4 · 1.8" Polaris + 1–3.5g',
    accent: '#22d3ee',
    rodId: 'fav_bluebird_micro',
    reelId: 'sh_sienna_2000',
    braidId: 'sh_pitbull4_04',
    leaderId: 'fluoro_thin',
    rigId: 'cheburashka',
    weightIds: ['w_1', 'w_2', 'w_35'],
    lures: [{ lureId: 'sb_cf_polaris', colorId: 'violet_lox', qty: 10 }],
    totalPriceFc: 1711,
  },
  {
    id: 'light',
    title: 'Light Setup',
    subtitle: '3–14g · 2500 Reel · PE #0.8 · Spoon + 2.5" Shad + 3.5–7g',
    accent: '#a3e635',
    rodId: 'fav_x1_light',
    reelId: 'fav_sapphire_2500s',
    braidId: 'sh_pitbull4_08',
    leaderId: 'fluoro_med',
    rigId: 'jighead',
    weightIds: ['w_35', 'w_7'],
    lures: [
      { lureId: 'spoon_smith_pure', colorId: 'ayu_natural', qty: 1 },
      { lureId: 'sb_finesse_shad', colorId: 'watermelon_gp', qty: 10 },
    ],
    totalPriceFc: 1945,
  },
];

export function getWeightStockQty(profile: PlayerProfile, weightId: string): number {
  if (weightId === 'w_0') return Infinity;
  if (profile.weightStock && typeof profile.weightStock[weightId] === 'number') {
    return Math.max(0, profile.weightStock[weightId]);
  }
  return profile.ownedWeights.includes(weightId) ? SINKER_PACK_SIZE : 0;
}

export function ensureWeightStockMigrated(profile: PlayerProfile): {
  profile: PlayerProfile;
  migrated: boolean;
} {
  if ((profile.sinkerSupplyVersion ?? 0) >= SINKER_SUPPLY_VERSION && profile.weightStock) {
    return { profile, migrated: false };
  }
  const nextStock: Record<string, number> = { ...(profile.weightStock ?? {}) };
  for (const wid of profile.ownedWeights) {
    if (wid === 'w_0') continue;
    nextStock[wid] = Math.max(nextStock[wid] ?? 0, 10);
  }
  for (const wid of FINESSE_WEIGHT_IDS) {
    const alreadyOwned = profile.ownedWeights.includes(wid);
    nextStock[wid] = Math.max(nextStock[wid] ?? 0, alreadyOwned ? 10 : SINKER_PACK_SIZE);
  }
  const positiveIds = Object.entries(nextStock)
    .filter(([, qty]) => qty > 0)
    .map(([id]) => id);
  return {
    profile: {
      ...profile,
      weightStock: nextStock,
      ownedWeights: ['w_0', ...positiveIds],
      sinkerSupplyVersion: SINKER_SUPPLY_VERSION,
      updatedAt: Date.now(),
    },
    migrated: true,
  };
}

export function addWeightToInventory(
  profile: PlayerProfile,
  weightId: string,
  qtyToAdd: number = SINKER_PACK_SIZE
): PlayerProfile {
  if (weightId === 'w_0') return profile;
  const baseStock: Record<string, number> = profile.weightStock
    ? { ...profile.weightStock }
    : Object.fromEntries(
        profile.ownedWeights.filter((w) => w !== 'w_0').map((w) => [w, SINKER_PACK_SIZE])
      );
  baseStock[weightId] = (baseStock[weightId] ?? 0) + Math.max(1, qtyToAdd);
  const ownedWeights = profile.ownedWeights.includes(weightId)
    ? profile.ownedWeights
    : [...profile.ownedWeights, weightId];
  return {
    ...profile,
    ownedWeights,
    weightStock: baseStock,
    sinkerSupplyVersion: SINKER_SUPPLY_VERSION,
    updatedAt: Date.now(),
  };
}

export function consumeOneWeightUnit(
  profile: PlayerProfile,
  weightId: string
): { profile: PlayerProfile; remainingQty: number } {
  if (weightId === 'w_0') return { profile, remainingQty: Infinity };
  const baseStock: Record<string, number> = profile.weightStock
    ? { ...profile.weightStock }
    : Object.fromEntries(
        profile.ownedWeights.filter((w) => w !== 'w_0').map((w) => [w, SINKER_PACK_SIZE])
      );
  const curQty = Math.max(0, baseStock[weightId] ?? 0);
  if (curQty <= 0) {
    return { profile, remainingQty: 0 };
  }
  const remainingQty = Math.max(0, curQty - 1);
  if (remainingQty === 0) {
    delete baseStock[weightId];
  } else {
    baseStock[weightId] = remainingQty;
  }
  const ownedWeights =
    remainingQty === 0
      ? profile.ownedWeights.filter((w) => w !== weightId)
      : profile.ownedWeights.includes(weightId)
      ? profile.ownedWeights
      : [...profile.ownedWeights, weightId];
  return {
    profile: {
      ...profile,
      ownedWeights,
      weightStock: baseStock,
      sinkerSupplyVersion: SINKER_SUPPLY_VERSION,
      updatedAt: Date.now(),
    },
    remainingQty,
  };
}

export function computeBundleRemainingCost(
  profile: PlayerProfile,
  bundle: StarterBundleSpec
): number {
  let cost = 0;
  if (!profile.ownedRods.includes(bundle.rodId)) {
    cost += RODS.find((r) => r.id === bundle.rodId)?.priceFc ?? 0;
  }
  if (!profile.ownedReels.includes(bundle.reelId)) {
    cost += REELS.find((r) => r.id === bundle.reelId)?.priceFc ?? 0;
  }
  if (!profile.ownedBraids.includes(bundle.braidId)) {
    cost += BRAIDS.find((b) => b.id === bundle.braidId)?.priceFc ?? 0;
  }
  if (!profile.ownedLeaders.includes(bundle.leaderId)) {
    cost += LEADERS.find((l) => l.id === bundle.leaderId)?.priceFc ?? 0;
  }
  if (!profile.ownedRigs.includes(bundle.rigId)) {
    cost += RIGS.find((r) => r.id === bundle.rigId)?.priceFc ?? 0;
  }
  for (const wid of bundle.weightIds) {
    if (getWeightStockQty(profile, wid) <= 0) {
      cost += WEIGHTS.find((w) => w.id === wid)?.priceFc ?? 0;
    }
  }
  for (const l of bundle.lures) {
    const key = makeLureStackKey(l.lureId, l.colorId);
    if (!profile.ownedLures[key] || profile.ownedLures[key].qty <= 0) {
      cost += LURES.find((x) => x.id === l.lureId)?.priceFc ?? 0;
    }
  }
  return cost;
}

export function purchaseStarterBundle(
  profile: PlayerProfile,
  bundleId: StarterBundleId
): { profile: PlayerProfile; costFc: number; lastLoadout: SavedLoadoutIds; error?: string } {
  const bundle = STARTER_BUNDLES.find((b) => b.id === bundleId);
  if (!bundle) {
    return {
      profile,
      costFc: 0,
      lastLoadout: profile.lastLoadout ?? {
        rodId: RODS[0].id,
        reelId: REELS[0].id,
        gearRatioId: 'std',
        braidId: BRAIDS[0].id,
        leaderId: LEADERS[0].id,
        lureId: LURES[0].id,
        lureColorId: LURES[0].defaultColorId,
        rigId: RIGS[0].id,
        weightId: WEIGHTS[0].id,
      },
      error: 'Starter bundle not found.',
    };
  }
  const cost = computeBundleRemainingCost(profile, bundle);
  if (profile.coins < cost) {
    return {
      profile,
      costFc: cost,
      lastLoadout: profile.lastLoadout ?? {
        rodId: bundle.rodId,
        reelId: bundle.reelId,
        gearRatioId: 'std',
        braidId: bundle.braidId,
        leaderId: bundle.leaderId,
        lureId: bundle.lures[0].lureId,
        lureColorId: bundle.lures[0].colorId,
        rigId: bundle.rigId,
        weightId: bundle.weightIds[0] ?? 'w_0',
      },
      error: `Need ${cost} FC (you have ${profile.coins} FC).`,
    };
  }

  let next: PlayerProfile = {
    ...profile,
    coins: profile.coins - cost,
    ownedRods: profile.ownedRods.includes(bundle.rodId)
      ? profile.ownedRods
      : [...profile.ownedRods, bundle.rodId],
    ownedReels: profile.ownedReels.includes(bundle.reelId)
      ? profile.ownedReels
      : [...profile.ownedReels, bundle.reelId],
    ownedBraids: profile.ownedBraids.includes(bundle.braidId)
      ? profile.ownedBraids
      : [...profile.ownedBraids, bundle.braidId],
    ownedLeaders: profile.ownedLeaders.includes(bundle.leaderId)
      ? profile.ownedLeaders
      : [...profile.ownedLeaders, bundle.leaderId],
    ownedRigs: profile.ownedRigs.includes(bundle.rigId)
      ? profile.ownedRigs
      : [...profile.ownedRigs, bundle.rigId],
    updatedAt: Date.now(),
  };

  for (const wid of bundle.weightIds) {
    if (getWeightStockQty(next, wid) <= 0) {
      next = addWeightToInventory(next, wid, SINKER_PACK_SIZE);
    }
  }

  for (const l of bundle.lures) {
    const key = makeLureStackKey(l.lureId, l.colorId);
    if (!next.ownedLures[key] || next.ownedLures[key].qty <= 0) {
      next = addLureToInventory(next, l.lureId, l.colorId, l.qty);
    }
  }

  const firstLure = bundle.lures[0];
  const lureSpec = LURES.find((x) => x.id === firstLure.lureId);
  const lastLoadout: SavedLoadoutIds = {
    rodId: bundle.rodId,
    reelId: bundle.reelId,
    gearRatioId: 'std',
    braidId: bundle.braidId,
    leaderId: bundle.leaderId,
    lureId: firstLure.lureId,
    lureColorId: firstLure.colorId,
    rigId: lureSpec?.supportsRig ? bundle.rigId : 'direct',
    weightId: lureSpec?.supportsRig ? (bundle.weightIds[1] ?? bundle.weightIds[0] ?? 'w_1') : 'w_0',
  };
  next = { ...next, lastLoadout };
  return { profile: next, costFc: cost, lastLoadout };
}

export type SellableGearKind = 'rod' | 'reel' | 'braid' | 'leader' | 'rig' | 'weight' | 'lure';

export function getSellRefundFc(kind: SellableGearKind, id: string): number {
  if (kind === 'rod') return Math.floor((RODS.find((x) => x.id === id)?.priceFc ?? 0) * 0.5);
  if (kind === 'reel') return Math.floor((REELS.find((x) => x.id === id)?.priceFc ?? 0) * 0.5);
  if (kind === 'braid') return Math.floor((BRAIDS.find((x) => x.id === id)?.priceFc ?? 0) * 0.5);
  if (kind === 'leader') return Math.floor((LEADERS.find((x) => x.id === id)?.priceFc ?? 0) * 0.5);
  if (kind === 'rig') return Math.floor((RIGS.find((x) => x.id === id)?.priceFc ?? 0) * 0.5);
  if (kind === 'weight') {
    const price = WEIGHTS.find((x) => x.id === id)?.priceFc ?? 0;
    return price > 0 ? Math.max(1, Math.floor((price * 0.5) / SINKER_PACK_SIZE)) : 0;
  }
  const lure = LURES.find((x) => x.id === id);
  // Softbaits are STRICTLY non-sellable!
  if (!lure || lure.category === 'softbait') return 0;
  return Math.floor(lure.priceFc * 0.5);
}

/**
 * Sells owned gear back for 50% of its purchase price.
 * Softbait lures are strictly excluded and cannot be sold.
 */
export function sellOwnedItem(
  profile: PlayerProfile,
  kind: SellableGearKind,
  id: string,
  colorId?: string
): { profile: PlayerProfile; refundFc: number; error?: string } {
  if (kind === 'lure') {
    const lure = LURES.find((l) => l.id === id);
    if (!lure) return { profile, refundFc: 0, error: 'Lure not found.' };
    if (lure.category === 'softbait') {
      return { profile, refundFc: 0, error: 'Softbait lures cannot be sold.' };
    }
    if (lure.priceFc <= 0) return { profile, refundFc: 0, error: 'Free items cannot be sold.' };
    const col = colorId ?? lure.defaultColorId;
    const key = makeLureStackKey(id, col);
    const stack = profile.ownedLures[key];
    if (!stack || stack.qty <= 0) return { profile, refundFc: 0, error: 'Item not owned.' };
    const refundFc = Math.floor(lure.priceFc * 0.5);
    const res = consumeOneLureUnit(profile, id, col);
    return {
      profile: {
        ...res.profile,
        coins: res.profile.coins + refundFc,
        updatedAt: Date.now(),
      },
      refundFc,
    };
  }

  const refundFc = getSellRefundFc(kind, id);
  if (refundFc <= 0) {
    return { profile, refundFc: 0, error: 'Free starter items cannot be sold.' };
  }

  if (kind === 'rod') {
    if (!profile.ownedRods.includes(id)) return { profile, refundFc: 0, error: 'Not owned.' };
    return {
      profile: {
        ...profile,
        coins: profile.coins + refundFc,
        ownedRods: profile.ownedRods.filter((x) => x !== id),
        updatedAt: Date.now(),
      },
      refundFc,
    };
  }
  if (kind === 'reel') {
    if (!profile.ownedReels.includes(id)) return { profile, refundFc: 0, error: 'Not owned.' };
    return {
      profile: {
        ...profile,
        coins: profile.coins + refundFc,
        ownedReels: profile.ownedReels.filter((x) => x !== id),
        updatedAt: Date.now(),
      },
      refundFc,
    };
  }
  if (kind === 'braid') {
    if (!profile.ownedBraids.includes(id)) return { profile, refundFc: 0, error: 'Not owned.' };
    return {
      profile: {
        ...profile,
        coins: profile.coins + refundFc,
        ownedBraids: profile.ownedBraids.filter((x) => x !== id),
        updatedAt: Date.now(),
      },
      refundFc,
    };
  }
  if (kind === 'leader') {
    if (id === 'none' || !profile.ownedLeaders.includes(id)) {
      return { profile, refundFc: 0, error: 'Cannot sell this leader.' };
    }
    return {
      profile: {
        ...profile,
        coins: profile.coins + refundFc,
        ownedLeaders: profile.ownedLeaders.filter((x) => x !== id),
        updatedAt: Date.now(),
      },
      refundFc,
    };
  }
  if (kind === 'rig') {
    if (id === 'direct' || !profile.ownedRigs.includes(id)) {
      return { profile, refundFc: 0, error: 'Cannot sell this rig.' };
    }
    return {
      profile: {
        ...profile,
        coins: profile.coins + refundFc,
        ownedRigs: profile.ownedRigs.filter((x) => x !== id),
        updatedAt: Date.now(),
      },
      refundFc,
    };
  }
  // weight (sell 1 sinker from stock)
  if (id === 'w_0' || getWeightStockQty(profile, id) <= 0) {
    return { profile, refundFc: 0, error: 'No sinkers of this weight to sell.' };
  }
  const res = consumeOneWeightUnit(profile, id);
  return {
    profile: {
      ...res.profile,
      coins: res.profile.coins + refundFc,
      updatedAt: Date.now(),
    },
    refundFc,
  };
}

export function extractLoadoutIds(loadout: TackleLoadout): SavedLoadoutIds {
  return {
    rodId: loadout.rod.id,
    reelId: loadout.reel.id,
    gearRatioId: loadout.gearRatio.id,
    braidId: loadout.braid.id,
    leaderId: loadout.leader.id,
    lureId: loadout.lure.id,
    lureColorId: loadout.lureColorId,
    rigId: loadout.rig.id,
    weightId: loadout.weight.id,
  };
}

export function makeLureStackKey(lureId: string, colorId: string): string {
  return `${lureId}::${colorId}`;
}

export function generatePlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ang_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createStarterProfile(name: string): PlayerProfile {
  const now = Date.now();
  return {
    playerId: generatePlayerId(),
    name: name.trim().slice(0, 32),
    coins: STARTING_FISHCOINS,
    totalEarnedCoins: 0,
    totalCatches: 0,
    ownedRods: [],
    ownedReels: [],
    ownedBraids: [],
    ownedLeaders: ['none'],
    ownedRigs: ['direct'],
    ownedWeights: ['w_0'],
    weightStock: {},
    sinkerSupplyVersion: SINKER_SUPPLY_VERSION,
    ownedLures: {},
    bestPerchKg: 0,
    bestPerchCm: 0,
    bestPikeKg: 0,
    bestPikeCm: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function getOwnedLureStacks(profile: PlayerProfile): OwnedLureStack[] {
  return Object.values(profile.ownedLures).filter((s) => s.qty > 0);
}

export function hasPlayableLoadout(profile: PlayerProfile): {
  ready: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  if (profile.ownedRods.length === 0) missing.push('Rod');
  if (profile.ownedReels.length === 0) missing.push('Reel');
  if (profile.ownedBraids.length === 0) missing.push('PE Braid');
  const stacks = getOwnedLureStacks(profile);
  if (stacks.length === 0) {
    missing.push('Lure');
  } else {
    // If the player only owns softbaits (no hardbaits/spoons), they also need a sinker weight (> 0g)!
    const hasNonSoftLure = stacks.some((st) => {
      const l = LURES.find((x) => x.id === st.lureId);
      return l && !l.supportsRig;
    });
    const hasSinker = WEIGHTS.some(
      (w) => w.grams > 0 && getWeightStockQty(profile, w.id) > 0
    );
    if (!hasNonSoftLure && !hasSinker) {
      missing.push('Sinker Weight');
    }
  }
  return { ready: missing.length === 0, missing };
}

export function isLoadoutRiggedToFish(loadout: TackleLoadout): {
  ok: boolean;
  reason: string | null;
} {
  if (loadout.lure.supportsRig && loadout.weight.grams <= 0) {
    return {
      ok: false,
      reason: 'Select a sinker weight (> 0g) for your softbait jig before fishing.',
    };
  }
  return { ok: true, reason: null };
}

/**
 * Returns the sell-price bonus multiplier for Top 3 leaderboard record holders:
 * 1st: +20% (1.20), 2nd: +10% (1.10), 3rd: +5% (1.05).
 */
export function getRecordSellBonusPct(recordRank?: 1 | 2 | 3 | null): number {
  if (recordRank === 1) return 20;
  if (recordRank === 2) return 10;
  if (recordRank === 3) return 5;
  return 0;
}

/**
 * Balanced FishCoin sell prices so players progress smoothly from starter Meteori/Ebisu gear
 * into mid-tier tackle, while flagship JDM combos (6,000–9,400 FC) remain a rewarding grind!
 * Applies Top-3 record holder bonus multipliers automatically.
 */
export function calculateFishSellPrice(
  speciesId: FishSpeciesId,
  weightKg: number,
  lengthCm: number,
  recordRank?: 1 | 2 | 3 | null
): number {
  let base: number;
  if (speciesId === 'small_perch') {
    // 12–25cm (0.03–0.28kg) -> 14 to 52 FC
    base = Math.max(14, Math.round(12 + weightKg * 125 + Math.max(0, lengthCm - 12) * 0.45));
  } else if (speciesId === 'big_perch') {
    // 26–55cm (0.30–2.55kg) -> 65 to 345 FC
    base = Math.max(62, Math.round(45 + Math.pow(weightKg, 0.92) * 112 + (lengthCm - 26) * 1.1));
  } else if (speciesId === 'small_pike') {
    // 24–59cm (0.12–1.65kg) -> 48 to 235 FC
    base = Math.max(46, Math.round(38 + weightKg * 102 + (lengthCm - 24) * 0.8));
  } else {
    // large_pike: 60–130cm (1.75–16.5kg) -> 270 to 1,480 FC
    base = Math.max(265, Math.round(180 + Math.pow(weightKg, 0.78) * 145 + (lengthCm - 60) * 2.1));
  }
  const bonusPct = getRecordSellBonusPct(recordRank);
  return bonusPct > 0 ? Math.round(base * (1 + bonusPct / 100)) : base;
}

export function addLureToInventory(
  profile: PlayerProfile,
  lureId: string,
  colorId: string,
  qtyToAdd: number
): PlayerProfile {
  const key = makeLureStackKey(lureId, colorId);
  const existing = profile.ownedLures[key];
  const nextStack: OwnedLureStack = existing
    ? {
        ...existing,
        qty: existing.qty + qtyToAdd,
        durability: existing.qty <= 0 ? 100 : existing.durability,
      }
    : {
        lureId,
        colorId,
        qty: qtyToAdd,
        durability: 100,
      };
  return {
    ...profile,
    ownedLures: {
      ...profile.ownedLures,
      [key]: nextStack,
    },
    updatedAt: Date.now(),
  };
}

export function consumeOneLureUnit(
  profile: PlayerProfile,
  lureId: string,
  colorId: string
): { profile: PlayerProfile; remainingQty: number } {
  const key = makeLureStackKey(lureId, colorId);
  const existing = profile.ownedLures[key];
  if (!existing || existing.qty <= 0) {
    return { profile, remainingQty: 0 };
  }
  const nextQty = Math.max(0, existing.qty - 1);
  const nextOwned = { ...profile.ownedLures };
  if (nextQty === 0) {
    delete nextOwned[key];
  } else {
    nextOwned[key] = { ...existing, qty: nextQty, durability: 100 };
  }
  return {
    profile: { ...profile, ownedLures: nextOwned, updatedAt: Date.now() },
    remainingQty: nextQty,
  };
}

/**
 * Applies softbait durability damage on a bite or catch, plus a small chance to rip the softbait off on hit!
 */
export function applySoftbaitHitWear(
  profile: PlayerProfile,
  lure: LureSpec,
  colorId: string,
  event: 'short_strike' | 'catch_perch' | 'catch_pike'
): {
  profile: PlayerProfile;
  rippedOff: boolean;
  wornOut: boolean;
  newDurability: number;
  remainingQty: number;
} {
  if (lure.category !== 'softbait') {
    const stack = profile.ownedLures[makeLureStackKey(lure.id, colorId)];
    return {
      profile,
      rippedOff: false,
      wornOut: false,
      newDurability: 100,
      remainingQty: stack?.qty ?? 1,
    };
  }

  const key = makeLureStackKey(lure.id, colorId);
  const existing = profile.ownedLures[key];
  if (!existing || existing.qty <= 0) {
    return { profile, rippedOff: false, wornOut: false, newDurability: 0, remainingQty: 0 };
  }

  // Really small chance to rip/lose a softbait right on a hit!
  const ripChance = event === 'catch_pike' ? 0.12 : event === 'short_strike' ? 0.065 : 0.045;
  if (Math.random() < ripChance) {
    const res = consumeOneLureUnit(profile, lure.id, colorId);
    return {
      profile: res.profile,
      rippedOff: true,
      wornOut: false,
      newDurability: res.remainingQty > 0 ? 100 : 0,
      remainingQty: res.remainingQty,
    };
  }

  const damage =
    event === 'catch_pike'
      ? 45 + Math.round(Math.random() * 35)
      : event === 'catch_perch'
      ? 24 + Math.round(Math.random() * 22)
      : 12 + Math.round(Math.random() * 14);

  const nextDur = existing.durability - damage;
  if (nextDur <= 0) {
    const res = consumeOneLureUnit(profile, lure.id, colorId);
    return {
      profile: res.profile,
      rippedOff: false,
      wornOut: true,
      newDurability: res.remainingQty > 0 ? 100 : 0,
      remainingQty: res.remainingQty,
    };
  }

  return {
    profile: {
      ...profile,
      ownedLures: {
        ...profile.ownedLures,
        [key]: { ...existing, durability: nextDur },
      },
      updatedAt: Date.now(),
    },
    rippedOff: false,
    wornOut: false,
    newDurability: nextDur,
    remainingQty: existing.qty,
  };
}

/**
 * Evaluates immediate snag chance when a cast lure splashes down directly inside a reed bed.
 */
export function evaluateReedCastSnag(loadout: TackleLoadout, isHeavyMarsh: boolean): boolean {
  let prob = isHeavyMarsh ? 0.78 : 0.42;
  if (loadout.rig.id === 'texas') prob *= 0.28;
  else if (loadout.rig.id === 'dropshot') prob *= 0.72;
  if (loadout.lure.targetRunDepthM === 0.05) {
    prob *= 0.35;
  } else if (loadout.lure.category === 'hardbait' || loadout.lure.category === 'spoon') {
    prob *= 1.32;
  }
  prob = Math.max(0.06, Math.min(0.92, prob));
  return Math.random() < prob;
}

/**
 * Evaluates snag chance while moving a lure through reed beds or near bottom structure.
 */
export function evaluateSnagEvent(
  loadout: TackleLoadout,
  lureX: number,
  lureZ: number,
  lureDepthM: number,
  bottomDepthM: number,
  isMoving: boolean,
  dt: number
): { snagged: boolean; reason: 'reeds' | 'bottom' | null } {
  if (!isMoving) return { snagged: false, reason: null };

  const reedCheck = isInsideReedBed(lureX, lureZ);
  if (reedCheck.inReeds) {
    let reedRate = reedCheck.isHeavyMarsh ? 0.52 : 0.24;
    if (loadout.rig.id === 'texas') reedRate *= 0.3;
    else if (loadout.rig.id === 'dropshot') reedRate *= 0.75;
    if (loadout.lure.targetRunDepthM === 0.05) {
      reedRate *= 0.35;
    } else if (loadout.lure.category === 'hardbait' || loadout.lure.category === 'spoon') {
      reedRate *= 1.3;
    }
    if (Math.random() < reedRate * dt) {
      return { snagged: true, reason: 'reeds' };
    }
    return { snagged: false, reason: null };
  }

  const distFromBottom = Math.max(0, bottomDepthM - lureDepthM);
  const nearBottom = distFromBottom < 0.35;
  if (!nearBottom) return { snagged: false, reason: null };

  // Topwater poppers almost never snag on bottom
  if (loadout.lure.targetRunDepthM === 0.05) return { snagged: false, reason: null };

  let baseRatePerSec = 0.0044;
  if (loadout.rig.id === 'texas') baseRatePerSec *= 0.32;
  else if (loadout.rig.id === 'dropshot') baseRatePerSec *= 0.65;
  else if (loadout.lure.category === 'hardbait' || loadout.lure.category === 'spoon') {
    baseRatePerSec *= 1.25;
  }

  return Math.random() < baseRatePerSec * dt
    ? { snagged: true, reason: 'bottom' }
    : { snagged: false, reason: null };
}

/**
 * Evaluates freeing a snag vs. snapping off and losing the bait.
 */
export function resolveSnagAttempt(loadout: TackleLoadout): {
  freed: boolean;
  foundBonusLure: boolean;
} {
  // Stronger braid & weedless rigs pull free more reliably
  const strengthBonus = Math.min(0.24, loadout.braid.breakKg * 0.018);
  const weedlessBonus = loadout.rig.id === 'texas' ? 0.18 : 0;
  const freeProb = Math.min(0.84, 0.5 + strengthBonus + weedlessBonus);
  const freed = Math.random() < freeProb;
  // Tiny bonus chance: pulling free from a snag drags up someone else's lost lure!
  const foundBonusLure = freed && Math.random() < 0.09;
  return { freed, foundBonusLure };
}

/**
 * Rolls a random lost lure from the game catalog (softbait 1pc, spoon, or hardbait).
 */
export function rollRandomFoundLure(): {
  lure: LureSpec;
  colorId: string;
  colorName: string;
} {
  // Weight slightly toward common softbaits & spoons, with rare hardbait treasures!
  const roll = Math.random();
  let pool: LureSpec[];
  if (roll < 0.52) {
    pool = LURES.filter((l) => l.category === 'softbait');
  } else if (roll < 0.78) {
    pool = LURES.filter((l) => l.category === 'spoon');
  } else {
    pool = LURES.filter((l) => l.category === 'hardbait');
  }
  const lure = pool[Math.floor(Math.random() * pool.length)] ?? LURES[0];
  const colors = getColorsForCategory(lure.category);
  const chosenColor = colors[Math.floor(Math.random() * colors.length)] ?? getLureColorById(lure.defaultColorId);
  return {
    lure,
    colorId: chosenColor.id,
    colorName: chosenColor.name,
  };
}

export function applySavedLoadoutIds(
  profile: PlayerProfile,
  base: TackleLoadout,
  ids?: SavedLoadoutIds | null
): TackleLoadout {
  if (!ids) return resolveOwnedLoadout(profile, base);
  const rod = RODS.find((r) => r.id === ids.rodId) ?? base.rod;
  const reel = REELS.find((r) => r.id === ids.reelId) ?? base.reel;
  const gearRatio = REEL_GEAR_RATIOS.find((g) => g.id === ids.gearRatioId) ?? base.gearRatio;
  const braid = BRAIDS.find((b) => b.id === ids.braidId) ?? base.braid;
  const leader = LEADERS.find((l) => l.id === ids.leaderId) ?? base.leader;
  const lure = LURES.find((l) => l.id === ids.lureId) ?? base.lure;
  const rig = RIGS.find((r) => r.id === ids.rigId) ?? base.rig;
  const weight = WEIGHTS.find((w) => w.id === ids.weightId) ?? base.weight;
  return resolveOwnedLoadout(profile, {
    ...base,
    rod,
    reel,
    gearRatio,
    braid,
    leader,
    lure,
    lureColorId: ids.lureColorId || lure.defaultColorId,
    rig,
    weight,
  });
}

/**
 * Helper to resolve a valid TackleLoadout from a player's owned gear (falling back gracefully).
 */
export function resolveOwnedLoadout(
  profile: PlayerProfile,
  current: TackleLoadout
): TackleLoadout {
  const rod =
    (profile.ownedRods.includes(current.rod.id) && RODS.find((r) => r.id === current.rod.id)) ||
    RODS.find((r) => profile.ownedRods.includes(r.id)) ||
    RODS[0];

  const reel =
    (profile.ownedReels.includes(current.reel.id) && REELS.find((r) => r.id === current.reel.id)) ||
    REELS.find((r) => profile.ownedReels.includes(r.id)) ||
    REELS[0];

  const braid =
    (profile.ownedBraids.includes(current.braid.id) && BRAIDS.find((b) => b.id === current.braid.id)) ||
    BRAIDS.find((b) => profile.ownedBraids.includes(b.id)) ||
    BRAIDS[0];

  const leader =
    (profile.ownedLeaders.includes(current.leader.id) && LEADERS.find((l) => l.id === current.leader.id)) ||
    LEADERS.find((l) => profile.ownedLeaders.includes(l.id)) ||
    LEADERS[0];

  const ownedStacks = getOwnedLureStacks(profile);
  const curStack = profile.ownedLures[makeLureStackKey(current.lure.id, current.lureColorId)];
  const chosenStack = curStack && curStack.qty > 0 ? curStack : ownedStacks[0];

  const lure =
    (chosenStack && LURES.find((l) => l.id === chosenStack.lureId)) || LURES[0];
  const lureColorId = chosenStack ? chosenStack.colorId : lure.defaultColorId;

  let rig =
    (profile.ownedRigs.includes(current.rig.id) && RIGS.find((r) => r.id === current.rig.id)) ||
    RIGS.find((r) => profile.ownedRigs.includes(r.id) && (lure.supportsRig ? r.requiresSoftbait : !r.requiresSoftbait)) ||
    RIGS[0];

  if (!lure.supportsRig) {
    rig = RIGS[0];
  } else if (!rig.requiresSoftbait) {
    const ownedSoftRig = RIGS.find((r) => r.requiresSoftbait && profile.ownedRigs.includes(r.id));
    if (ownedSoftRig) rig = ownedSoftRig;
  }

  const ownedNonZeroWeights = WEIGHTS.filter(
    (w) => w.grams > 0 && getWeightStockQty(profile, w.id) > 0
  );
  const weight = lure.supportsRig
    ? (current.weight.grams > 0 &&
        getWeightStockQty(profile, current.weight.id) > 0 &&
        WEIGHTS.find((w) => w.id === current.weight.id)) ||
      ownedNonZeroWeights[0] ||
      WEIGHTS[0]
    : WEIGHTS[0];

  return {
    ...current,
    rod,
    reel,
    braid,
    leader,
    lure,
    lureColorId,
    rig,
    weight,
  };
}
