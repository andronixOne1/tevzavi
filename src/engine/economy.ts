import {
  BRAIDS,
  FISH_SIZE_TIERS,
  FISH_SPECIES,
  LEADERS,
  LURES,
  REEL_GEAR_RATIOS,
  REELS,
  RIGS,
  RODS,
  WEIGHTS,
  getFishSizeCategory,
  type FishSizeCategory,
  type FishSpeciesId,
  type LureSpec,
  type RigId,
  type TackleLoadout,
  type WeightSpec,
} from '../data/tackle';
import { getColorsForCategory, getLureColorById } from '../data/lureColors';
import {
  MAX_TACKLE_PRESETS,
  type TacklePreset,
} from '../data/presets';
import { isInsideReedBedFor, type LakeId } from '../data/lakesRegistry';
import type { FishpediaState } from '../data/fishpedia';
import type { ContractsState } from '../data/contracts';
import {
  ALL_GEAR_SET_IDS,
  BRAID_STAT_DEFS,
  EXTRA_RARE_GEAR_STATS,
  GEAR_SETS,
  LEGACY_GEAR_SET_MIGRATION,
  LOOTBOX_SET_PITY_THRESHOLD,
  LURE_SPECIAL_STATS,
  MAX_ITEM_UPGRADES,
  MAX_TEMPER_LEVEL,
  MAX_TEMPER_LEVEL_SOVEREIGN,
  MYTHIC_BRAID_PERK_IDS,
  MYTHIC_LEADER_STAT_IDS,
  MYTHIC_REEL_PERK_IDS,
  MYTHIC_RIG_STAT_IDS,
  MYTHIC_ROD_PERK_IDS,
  PLAYSTYLE_LOOTBOXES,
  RARITY_META,
  STANDARD_GEAR_STATS,
  TERMINAL_STAT_DEFS,
  UPGRADE_RARITY_PROMOTE_CHANCE,
  doesReelMatchSet,
  doesRodMatchSet,
  findUpgradeOption,
  getBonusHighlightTier,
  getBraidEffectiveMaxLengthM,
  getDuplicateFuseCostFc,
  getEffectiveGearRarity,
  getGearSetDef,
  getGearStatDef,
  getSetsForTier,
  getStatRerollCostFc,
  getTemperStatStep,
  getTerminalInstanceSellRefundFc,
  getTerminalStatValue,
  getUpgradeCostFc,
  getUpgradeCount,
  hasLureStat,
  hasTerminalStat,
  isMythicBraidInstance,
  isMythicGearInstance,
  isMythicTerminalInstance,
  makeInstanceId,
  resolveGearSetId,
  rollAdditionalStandardStat,
  rollBraidStatsForRarity,
  rollGearStatsForRarity,
  rollGoldfishBraidStats,
  rollGoldfishGearStats,
  rollGoldfishLureStats,
  rollLureStatsForRarity,
  rollMythicChassisBraidStats,
  rollMythicChassisGearStats,
  rollRarityForCrate,
  rollSetItemStatsForBraid,
  rollMythicVaultBraidStats,
  rollMythicVaultGearStats,
  rollMythicVaultLureStats,
  rollMythicVaultTerminalStats,
  rollSetItemStatsForGear,
  rollSetItemStatsForLure,
  rollTerminalStatsForRarity,
  type AggregatedRpgBonuses,
  type AnyMythicPerkId,
  type GearSetDef,
  type GearSetId,
  type ItemRarity,
  type LootboxCrateId,
  type LootboxTierId,
  type MythicBraidPerkId,
  type MythicGearPerkId,
  type OwnedBraidInstance,
  type OwnedGearInstance,
  type OwnedTerminalInstance,
  type RolledBraidStat,
  type RolledLureStat,
  type RolledStat,
  type RolledTerminalStat,
} from '../data/rpgItems';

export const STARTING_FISHCOINS = 2200;
export const SINKER_PACK_SIZE = 5;
export const SINKER_SUPPLY_VERSION = 1;
export const LEADER_PACK_SIZE = 5;
export const RIG_PACK_SIZE = 5;
export const RIG_DROP_PACK_SIZE = 10;
export const TERMINAL_SUPPLY_VERSION = 1;
export const TERMINAL_RPG_VERSION = 4;
export const SET_REWORK_VERSION = 2;
export const INDESTRUCTIBLE_REFUND_VERSION = 1;
export const GOLDEN_RING_REFUND_VERSION = 1;
export const MYTHIC_GOLDEN_RING_TARGET_CATCHES = 35;
export const REMOVED_RIG_REMAP: Record<string, RigId> = {
  ned_rig: 'dropshot',
  free_rig: 'carolina',
  tokyo_rig: 'jig_rig',
  stinger_rig: 'jighead',
};
export const RPG_PROFILE_VERSION = 1;
export const FINESSE_WEIGHT_IDS = ['w_03', 'w_05', 'w_07', 'w_1', 'w_12', 'w_15', 'w_17', 'w_2'] as const;

export interface OwnedLureStack {
  lureId: string;
  colorId: string;
  /** Number of pieces owned (softbaits bought in 10-packs!) */
  qty: number;
  /** Current active piece durability (1..100). Softbaits wear down; hardbaits/spoons & Indestructible stay 100. */
  durability: number;
  /** Unique map key inside ownedLures (for basic: `${lureId}::${colorId}`; for special: `...::sp_xxx`) */
  stackKey?: string;
  rarity?: ItemRarity;
  setId?: GearSetId;
  stats?: RolledLureStat[];
}

export interface SavedLoadoutIds {
  rodId: string;
  rodInstanceId?: string;
  reelId: string;
  reelInstanceId?: string;
  gearRatioId: string;
  braidId: string;
  braidInstanceId?: string;
  leaderId: string;
  leaderInstanceId?: string;
  lureId: string;
  lureColorId: string;
  lureStackKey?: string;
  rigId: string;
  rigInstanceId?: string;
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
  ownerUid?: string;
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
  leaderStock?: Record<string, number>;
  leaderDurability?: Record<string, number>;
  rigStock?: Record<string, number>;
  rigDurability?: Record<string, number>;
  terminalSupplyVersion?: number;
  leaderInstances?: OwnedTerminalInstance[];
  rigInstances?: OwnedTerminalInstance[];
  terminalRpgVersion?: number;
  ownedLures: Record<string, OwnedLureStack>;
  /** RPG itemization fields */
  lootboxKeys?: number;
  /** Legacy shared pity counter (kept for migration compatibility) */
  lootboxSetPity?: number;
  /** Independent per-crate Set item pity counters (0..threshold-1) */
  lootboxSetPityByCrate?: Partial<Record<LootboxCrateId, number>>;
  /** Monotonically incremented on every atomic marketplace or instant-sell mutation */
  marketplaceRevision?: number;
  /** Locked item keys protected against sell, list, and trade */
  lockedItemKeys?: string[];
  /** Newly acquired item keys (kind:idOrStackKey) displaying a NEW badge until viewed/equipped */
  newItemKeys?: string[];
  /** Active catch counter (0..35) charging the Mythic Golden Ring skill-shot */
  mythicGoldenRingCatches?: number;
  /** One-time 2027 New Year event catch flag */
  santaCarpussy2027Caught?: boolean;
  /** Free Workshop stat reroll tokens earned from Mythic Vault Forger */
  freeRerollTokens?: number;
  /** Trophy catch counter toward next Vault Forger free reroll token (0..9) */
  vaultForgerTrophyCounter?: number;
  fishpedia?: FishpediaState;
  contracts?: ContractsState;
  rodInstances?: OwnedGearInstance[];
  reelInstances?: OwnedGearInstance[];
  braidInstances?: OwnedBraidInstance[];
  rpgProfileVersion?: number;
  setReworkVersion?: number;
  indestructibleRefundVersion?: number;
  goldenRingRefundVersion?: number;
  presets?: TacklePreset[];
  bestPerchKg: number;
  bestPerchCm: number;
  bestPikeKg: number;
  bestPikeCm: number;
  lastLakeId?: LakeId;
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

export function getLeaderStockQty(profile: PlayerProfile, leaderId: string): number {
  if (leaderId === 'none') return Infinity;
  if (profile.leaderStock && typeof profile.leaderStock[leaderId] === 'number') {
    return Math.max(0, profile.leaderStock[leaderId]);
  }
  if (!profile.ownedLeaders.includes(leaderId)) return 0;
  const spec = LEADERS.find((l) => l.id === leaderId);
  return spec?.packSize ?? LEADER_PACK_SIZE;
}

export function getLeaderDurability(profile: PlayerProfile, leaderId: string): number {
  if (leaderId === 'none') return 100;
  const raw = profile.leaderDurability?.[leaderId];
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 100;
}

export function getRigStockQty(profile: PlayerProfile, rigId: string): number {
  if (rigId === 'direct') return Infinity;
  if (profile.rigStock && typeof profile.rigStock[rigId] === 'number') {
    return Math.max(0, profile.rigStock[rigId]);
  }
  if (!profile.ownedRigs.includes(rigId)) return 0;
  const spec = RIGS.find((r) => r.id === rigId);
  return spec?.packSize ?? RIG_PACK_SIZE;
}

export function getRigDurability(profile: PlayerProfile, rigId: string): number {
  if (rigId === 'direct') return 100;
  const raw = profile.rigDurability?.[rigId];
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 100;
}

export function ensureRpgProfileMigrated(profile: PlayerProfile): {
  profile: PlayerProfile;
  migrated: boolean;
} {
  const needsInit =
    (profile.rpgProfileVersion ?? 0) < RPG_PROFILE_VERSION ||
    !Array.isArray(profile.rodInstances) ||
    !Array.isArray(profile.reelInstances) ||
    !Array.isArray(profile.braidInstances) ||
    typeof profile.lootboxKeys !== 'number';

  let rodInstances = Array.isArray(profile.rodInstances) ? [...profile.rodInstances] : [];
  let reelInstances = Array.isArray(profile.reelInstances) ? [...profile.reelInstances] : [];
  let braidInstances = Array.isArray(profile.braidInstances) ? [...profile.braidInstances] : [];
  let changed = needsInit;

  // Ensure every ownedRod baseId has at least one OwnedGearInstance
  for (const rodId of profile.ownedRods) {
    if (!rodInstances.some((inst) => inst.baseId === rodId)) {
      rodInstances.push({
        instanceId: makeInstanceId('rod'),
        baseId: rodId,
        kind: 'rod',
        rarity: 'basic',
        stats: [],
        upgrades: {},
        investedUpgradeFc: 0,
        obtainedAt: profile.createdAt || Date.now(),
        source: 'migrated',
      });
      changed = true;
    }
  }
  // Ensure every ownedReel baseId has at least one OwnedGearInstance
  for (const reelId of profile.ownedReels) {
    if (!reelInstances.some((inst) => inst.baseId === reelId)) {
      reelInstances.push({
        instanceId: makeInstanceId('reel'),
        baseId: reelId,
        kind: 'reel',
        rarity: 'basic',
        stats: [],
        upgrades: {},
        investedUpgradeFc: 0,
        obtainedAt: profile.createdAt || Date.now(),
        source: 'migrated',
      });
      changed = true;
    }
  }

  // Ensure every ownedBraid baseId has at least one OwnedBraidInstance with full spoolLengthM
  for (const braidId of profile.ownedBraids ?? []) {
    if (!braidInstances.some((inst) => inst.baseId === braidId)) {
      const spec = BRAIDS.find((b) => b.id === braidId);
      const maxM = spec?.spoolLengthM ?? 150;
      braidInstances.push({
        instanceId: makeInstanceId('braid'),
        baseId: braidId,
        rarity: 'basic',
        stats: [],
        maxLengthM: maxM,
        remainingLengthM: maxM,
        obtainedAt: profile.createdAt || Date.now(),
        source: 'migrated',
      });
      changed = true;
    }
  }

  // Ensure every ownedLure stack has its stackKey populated
  const nextLures: Record<string, OwnedLureStack> = {};
  for (const [k, st] of Object.entries(profile.ownedLures ?? {})) {
    if (!st.stackKey) {
      nextLures[k] = { ...st, stackKey: k, rarity: st.rarity ?? 'basic' };
      changed = true;
    } else {
      nextLures[k] = st;
    }
  }

  if (!changed) {
    return { profile, migrated: false };
  }

  const syncedRods = Array.from(new Set(rodInstances.map((i) => i.baseId)));
  const syncedReels = Array.from(new Set(reelInstances.map((i) => i.baseId)));
  const syncedBraids = Array.from(new Set(braidInstances.map((i) => i.baseId)));
  const lootboxKeys =
    typeof profile.lootboxKeys === 'number'
      ? Math.max(0, profile.lootboxKeys)
      : 1; // 1 welcome Basic Crate key for migrated players

  return {
    profile: {
      ...profile,
      ownedRods: syncedRods,
      ownedReels: syncedReels,
      ownedBraids: syncedBraids,
      rodInstances,
      reelInstances,
      braidInstances,
      ownedLures: nextLures,
      lootboxKeys,
      rpgProfileVersion: RPG_PROFILE_VERSION,
      updatedAt: Date.now(),
    },
    migrated: true,
  };
}

export function ensureWeightStockMigrated(profile: PlayerProfile): {
  profile: PlayerProfile;
  migrated: boolean;
} {
  let working = profile;
  let anyMigrated = false;

  if (!((working.sinkerSupplyVersion ?? 0) >= SINKER_SUPPLY_VERSION && working.weightStock)) {
    const nextStock: Record<string, number> = { ...(working.weightStock ?? {}) };
    for (const wid of working.ownedWeights) {
      if (wid === 'w_0') continue;
      nextStock[wid] = Math.max(nextStock[wid] ?? 0, 10);
    }
    for (const wid of FINESSE_WEIGHT_IDS) {
      const alreadyOwned = working.ownedWeights.includes(wid);
      nextStock[wid] = Math.max(nextStock[wid] ?? 0, alreadyOwned ? 10 : SINKER_PACK_SIZE);
    }
    const positiveIds = Object.entries(nextStock)
      .filter(([, qty]) => qty > 0)
      .map(([id]) => id);
    working = {
      ...working,
      weightStock: nextStock,
      ownedWeights: ['w_0', ...positiveIds],
      sinkerSupplyVersion: SINKER_SUPPLY_VERSION,
      updatedAt: Date.now(),
    };
    anyMigrated = true;
  }

  if (
    (working.terminalSupplyVersion ?? 0) < TERMINAL_SUPPLY_VERSION ||
    !working.leaderStock ||
    !working.rigStock
  ) {
    const nextLeaderStock: Record<string, number> = { ...(working.leaderStock ?? {}) };
    const nextLeaderDur: Record<string, number> = { ...(working.leaderDurability ?? {}) };
    for (const lid of working.ownedLeaders ?? []) {
      if (lid === 'none') continue;
      const spec = LEADERS.find((l) => l.id === lid);
      const pack = spec?.packSize ?? LEADER_PACK_SIZE;
      if (typeof nextLeaderStock[lid] !== 'number') {
        nextLeaderStock[lid] = pack;
      } else {
        nextLeaderStock[lid] = Math.max(0, nextLeaderStock[lid]);
      }
      if (typeof nextLeaderDur[lid] !== 'number') {
        nextLeaderDur[lid] = 100;
      }
    }
    const nextRigStock: Record<string, number> = { ...(working.rigStock ?? {}) };
    const nextRigDur: Record<string, number> = { ...(working.rigDurability ?? {}) };
    for (const rid of working.ownedRigs ?? []) {
      if (rid === 'direct') continue;
      const spec = RIGS.find((r) => r.id === rid);
      const pack = spec?.packSize ?? RIG_PACK_SIZE;
      if (typeof nextRigStock[rid] !== 'number') {
        nextRigStock[rid] = pack;
      } else {
        nextRigStock[rid] = Math.max(0, nextRigStock[rid]);
      }
      if (typeof nextRigDur[rid] !== 'number') {
        nextRigDur[rid] = 100;
      }
    }
    const posLeaders = Object.entries(nextLeaderStock)
      .filter(([, q]) => q > 0)
      .map(([id]) => id);
    const posRigs = Object.entries(nextRigStock)
      .filter(([, q]) => q > 0)
      .map(([id]) => id);
    working = {
      ...working,
      leaderStock: nextLeaderStock,
      leaderDurability: nextLeaderDur,
      ownedLeaders: ['none', ...posLeaders],
      rigStock: nextRigStock,
      rigDurability: nextRigDur,
      ownedRigs: ['direct', ...posRigs],
      terminalSupplyVersion: TERMINAL_SUPPLY_VERSION,
      updatedAt: Date.now(),
    };
    anyMigrated = true;
  }

  const rpgRes = ensureRpgProfileMigrated(working);
  working = rpgRes.profile;
  let termRpgMigrated = false;

  const hasRemovedRig =
    Boolean(working.rigInstances?.some((i) => Boolean(REMOVED_RIG_REMAP[i.baseId]))) ||
    Boolean(working.lastLoadout?.rigId && REMOVED_RIG_REMAP[working.lastLoadout.rigId]) ||
    Boolean(working.presets?.some((p) => Boolean(p.rigId && REMOVED_RIG_REMAP[p.rigId])));

  if (
    (working.terminalRpgVersion ?? 0) < TERMINAL_RPG_VERSION ||
    !working.leaderInstances ||
    !working.rigInstances ||
    hasRemovedRig
  ) {
    const nextLeaderInsts: OwnedTerminalInstance[] = [...(working.leaderInstances ?? [])];
    const nextRigInsts: OwnedTerminalInstance[] = [...(working.rigInstances ?? [])];
    const freshNewKeys: string[] = [];
    const now = Date.now();

    if (!working.leaderInstances || working.leaderInstances.length === 0) {
      for (const [lid, rawQty] of Object.entries(working.leaderStock ?? {})) {
        if (lid === 'none') continue;
        const qty = Math.max(0, Math.floor(rawQty ?? 0));
        if (qty <= 0) continue;
        const spec = LEADERS.find((l) => l.id === lid);
        const pack = spec?.packSize ?? LEADER_PACK_SIZE;
        const extraPacks = Math.floor(Math.max(0, qty - 1) / pack);
        const baseQty = qty - extraPacks * pack;
        nextLeaderInsts.push({
          instanceId: generateTerminalInstanceId('leader'),
          baseId: lid,
          kind: 'leader',
          rarity: 'basic',
          stats: [],
          qty: baseQty,
          durability: Math.max(1, Math.min(100, working.leaderDurability?.[lid] ?? 100)),
          obtainedAt: now,
          source: 'migrated',
        });
        for (let i = 0; i < extraPacks; i++) {
          const rar: ItemRarity = Math.random() < 0.24 ? 'unique' : 'rare';
          const rolled = rollTerminalStatsForRarity('leader', rar, {
            isWireLeader: spec?.category === 'string_steel',
          });
          const instId = generateTerminalInstanceId('leader');
          nextLeaderInsts.push({
            instanceId: instId,
            baseId: lid,
            kind: 'leader',
            rarity: rar,
            stats: rolled,
            qty: pack,
            durability: 100,
            obtainedAt: now + i + 1,
            source: 'lootbox',
          });
          freshNewKeys.push(`leader:${instId}`);
        }
      }
    }

    if (!working.rigInstances || working.rigInstances.length === 0) {
      for (const [rawRid, rawQty] of Object.entries(working.rigStock ?? {})) {
        if (rawRid === 'direct') continue;
        const rid = REMOVED_RIG_REMAP[rawRid] ?? rawRid;
        const qty = Math.max(0, Math.floor(rawQty ?? 0));
        if (qty <= 0) continue;
        const spec = RIGS.find((r) => r.id === rid);
        const pack = spec?.packSize ?? RIG_PACK_SIZE;
        const extraPacks = Math.floor(Math.max(0, qty - 1) / pack);
        const baseQty = qty - extraPacks * pack;
        const lastW =
          rawRid === working.lastLoadout?.rigId && working.lastLoadout?.weightId
            ? WEIGHTS.find((w) => w.id === working.lastLoadout?.weightId && w.grams > 0)
            : undefined;
        const baseW = lastW ?? getDefaultWeightForRig(rid);
        nextRigInsts.push({
          instanceId: generateTerminalInstanceId('rig'),
          baseId: rid,
          kind: 'rig',
          rarity: 'basic',
          stats: [],
          qty: baseQty,
          durability: Math.max(1, Math.min(100, working.rigDurability?.[rawRid] ?? working.rigDurability?.[rid] ?? 100)),
          weightId: baseW.id,
          weightG: baseW.grams,
          obtainedAt: now,
          source: 'migrated',
        });
        for (let i = 0; i < extraPacks; i++) {
          const rar: ItemRarity = Math.random() < 0.24 ? 'unique' : 'rare';
          const rolled = rollTerminalStatsForRarity('rig', rar);
          const wSpec = rollWeightForRig(rid);
          const instId = generateTerminalInstanceId('rig');
          nextRigInsts.push({
            instanceId: instId,
            baseId: rid,
            kind: 'rig',
            rarity: rar,
            stats: rolled,
            qty: RIG_DROP_PACK_SIZE,
            durability: 100,
            weightId: wSpec.id,
            weightG: wSpec.grams,
            obtainedAt: now + i + 1,
            source: 'lootbox',
          });
          freshNewKeys.push(`rig:${instId}`);
        }
      }
    } else if ((working.terminalRpgVersion ?? 0) < 3) {
      // v1 -> v2: assign realistic built-in weights & 10x drop qty to existing dropped RPG rigs
      if ((working.terminalRpgVersion ?? 0) < 2) {
        for (let idx = 0; idx < nextRigInsts.length; idx++) {
          const inst = nextRigInsts[idx];
          if (inst.source === 'lootbox' && !inst.weightId) {
            const wSpec = rollWeightForRig(inst.baseId);
            nextRigInsts[idx] = {
              ...inst,
              qty: Math.max(inst.qty, RIG_DROP_PACK_SIZE),
              weightId: wSpec.id,
              weightG: wSpec.grams,
            };
          }
        }
      }
      // v2 -> v3: ensure EVERY rig instance (including Basic/shop/migrated) has a built-in weight
      for (let idx = 0; idx < nextRigInsts.length; idx++) {
        const inst = nextRigInsts[idx];
        if (!inst.weightId || !(inst.weightG && inst.weightG > 0)) {
          const lastW =
            inst.baseId === working.lastLoadout?.rigId && working.lastLoadout?.weightId
              ? WEIGHTS.find((w) => w.id === working.lastLoadout?.weightId && w.grams > 0)
              : undefined;
          let pickedW = lastW;
          if (!pickedW) {
            const pool = getWeightPoolForRig(inst.baseId);
            const ownedInPool = pool.filter((w) => getWeightStockQty(working, w.id) > 0);
            if (ownedInPool.length > 0) {
              pickedW = ownedInPool[Math.floor((ownedInPool.length - 1) / 2)];
            }
          }
          const finalW = pickedW ?? getDefaultWeightForRig(inst.baseId);
          nextRigInsts[idx] = {
            ...inst,
            weightId: finalW.id,
            weightG: finalW.grams,
          };
        }
      }
    }

    // v2 -> v3: losslessly convert any owned loose sinker weights not yet represented by a rig into Basic weighted rig packs
    if ((working.terminalRpgVersion ?? 0) < 3) {
      const coveredWeightIds = new Set(
        nextRigInsts.filter((i) => i.qty > 0 && i.weightId).map((i) => i.weightId!)
      );
      const ownedRigBaseIds = Array.from(
        new Set(nextRigInsts.filter((i) => i.qty > 0).map((i) => i.baseId))
      );
      for (const w of WEIGHTS) {
        if (w.grams <= 0) continue;
        const looseQty = getWeightStockQty(working, w.id);
        if (looseQty <= 0 || coveredWeightIds.has(w.id)) continue;
        const matchingOwnedRig = ownedRigBaseIds.find((rid) =>
          getWeightPoolForRig(rid).some((pw) => pw.id === w.id)
        );
        const targetRigId =
          matchingOwnedRig ??
          (w.grams <= 1.5 ? 'mormyshka_rig' : w.grams <= 40 ? 'cheburashka' : 'jighead');
        const spec = RIGS.find((r) => r.id === targetRigId);
        nextRigInsts.push({
          instanceId: generateTerminalInstanceId('rig'),
          baseId: targetRigId,
          kind: 'rig',
          rarity: 'basic',
          stats: [],
          qty: Math.max(spec?.packSize ?? RIG_PACK_SIZE, looseQty),
          durability: 100,
          weightId: w.id,
          weightG: w.grams,
          obtainedAt: now,
          source: 'migrated',
        });
        coveredWeightIds.add(w.id);
      }

      if (working.lastLoadout && working.lastLoadout.rigId !== 'direct' && nextRigInsts.length > 0) {
        const prevRigId = working.lastLoadout.rigId;
        const prevWeightId = working.lastLoadout.weightId;
        const matchedRig =
          (working.lastLoadout.rigInstanceId
            ? nextRigInsts.find(
                (i) => i.instanceId === working.lastLoadout?.rigInstanceId && i.qty > 0
              )
            : undefined) ??
          nextRigInsts.find((i) => i.baseId === prevRigId && i.weightId === prevWeightId && i.qty > 0) ??
          nextRigInsts.find((i) => i.baseId === prevRigId && i.qty > 0) ??
          nextRigInsts[0];
        if (matchedRig) {
          working = {
            ...working,
            lastLoadout: {
              ...working.lastLoadout,
              rigId: matchedRig.baseId,
              rigInstanceId: matchedRig.instanceId,
              ...(matchedRig.weightId ? { weightId: matchedRig.weightId } : {}),
            },
          };
        }
      }
    }

    // v3 -> v4: losslessly reallocate removed rigs (ned->dropshot, free->carolina, tokyo->jig_rig, stinger->jighead)
    const mergedRigIdMap = new Map<string, string>();
    const reallocatedRigInsts: OwnedTerminalInstance[] = [];
    const basicRigKeyMap = new Map<string, number>();
    for (const inst of nextRigInsts) {
      const remappedBaseId = REMOVED_RIG_REMAP[inst.baseId] ?? inst.baseId;
      const updatedInst: OwnedTerminalInstance =
        remappedBaseId !== inst.baseId ? { ...inst, baseId: remappedBaseId } : inst;
      // Merge ONLY plain basic 0-stat rigs that now share the same (baseId, weightId)
      if (updatedInst.rarity === 'basic' && updatedInst.stats.length === 0) {
        const key = `${updatedInst.baseId}::${updatedInst.weightId ?? 'none'}`;
        const existingIdx = basicRigKeyMap.get(key);
        if (existingIdx !== undefined) {
          const prev = reallocatedRigInsts[existingIdx];
          reallocatedRigInsts[existingIdx] = {
            ...prev,
            qty: prev.qty + updatedInst.qty,
            durability: Math.max(prev.durability, updatedInst.durability),
          };
          mergedRigIdMap.set(updatedInst.instanceId, prev.instanceId);
          continue;
        }
        basicRigKeyMap.set(key, reallocatedRigInsts.length);
      }
      reallocatedRigInsts.push(updatedInst);
    }

    if (working.lastLoadout) {
      const oldRigId = working.lastLoadout.rigId;
      const newRigId = REMOVED_RIG_REMAP[oldRigId] ?? oldRigId;
      const oldRigInstId = working.lastLoadout.rigInstanceId;
      const newRigInstId = oldRigInstId ? mergedRigIdMap.get(oldRigInstId) ?? oldRigInstId : undefined;
      if (newRigId !== oldRigId || newRigInstId !== oldRigInstId) {
        working = {
          ...working,
          lastLoadout: {
            ...working.lastLoadout,
            rigId: newRigId,
            ...(newRigInstId ? { rigInstanceId: newRigInstId } : {}),
          },
        };
      }
    }

    if (working.presets && working.presets.length > 0) {
      let presetsChanged = false;
      const nextPresets = working.presets.map((p) => {
        const newRigId = p.rigId ? REMOVED_RIG_REMAP[p.rigId] ?? p.rigId : p.rigId;
        const newRigInstId = p.rigInstanceId
          ? mergedRigIdMap.get(p.rigInstanceId) ?? p.rigInstanceId
          : p.rigInstanceId;
        if (newRigId !== p.rigId || newRigInstId !== p.rigInstanceId) {
          presetsChanged = true;
          return { ...p, rigId: newRigId, rigInstanceId: newRigInstId };
        }
        return p;
      });
      if (presetsChanged) {
        working = { ...working, presets: nextPresets };
      }
    }

    // Strip obsolete legacy leader:<baseId> / rig:<baseId> / weight:* NEW keys & attach new instance keys
    const knownInstIds = new Set([
      ...nextLeaderInsts.map((i) => `leader:${i.instanceId}`),
      ...reallocatedRigInsts.map((i) => `rig:${i.instanceId}`),
    ]);
    const cleanedKeys = (working.newItemKeys ?? []).filter((k) => {
      if (k.startsWith('weight:')) return false;
      if (k.startsWith('leader:') || k.startsWith('rig:')) {
        return knownInstIds.has(k);
      }
      return true;
    });
    const mergedNewKeys = Array.from(new Set([...cleanedKeys, ...freshNewKeys]));
    working = {
      ...syncTerminalFieldsFromInstances(working, nextLeaderInsts, reallocatedRigInsts),
      weightStock: {},
      ownedWeights: ['w_0'],
      newItemKeys: mergedNewKeys,
      terminalRpgVersion: TERMINAL_RPG_VERSION,
      updatedAt: now,
    };
    termRpgMigrated = true;
  }

  // Lossless Gear Set rework migration (v1.7.2 + v1.9.24):
  // remap legacy set IDs and migrate any mismatched set rod/reel/braid/lure to the closest valid item in the SAME set
  // without touching instanceIds, stats, upgrades, temperLevel, locks, or quantities.
  let setReworkMigrated = false;
  const hasLegacySetId =
    (working.rodInstances ?? []).some((i) => i.setId && i.setId in LEGACY_GEAR_SET_MIGRATION) ||
    (working.reelInstances ?? []).some((i) => i.setId && i.setId in LEGACY_GEAR_SET_MIGRATION) ||
    (working.braidInstances ?? []).some((i) => i.setId && i.setId in LEGACY_GEAR_SET_MIGRATION) ||
    Object.values(working.ownedLures ?? {}).some(
      (st) => st.setId && st.setId in LEGACY_GEAR_SET_MIGRATION
    );
  if ((working.setReworkVersion ?? 0) < SET_REWORK_VERSION || hasLegacySetId) {
    const remapSet = (raw?: string): GearSetId | undefined =>
      raw ? resolveGearSetId(raw) : undefined;
    const ownedRodsSet = new Set(working.ownedRods ?? []);
    const ownedReelsSet = new Set(working.ownedReels ?? []);
    const ownedBraidsSet = new Set(working.ownedBraids ?? []);
    const migratedRodBaseByInstId = new Map<string, string>();
    const migratedReelBaseByInstId = new Map<string, string>();
    const migratedBraidBaseByInstId = new Map<string, string>();
    const lureKeyRemap = new Map<string, { newKey: string; newLureId: string; newColorId: string }>();

    const pickClosest = <T extends { priceFc: number }>(
      pool: T[],
      metric: (item: T) => number,
      targetVal: number,
      targetPriceFc: number
    ): T | undefined => {
      if (pool.length === 0) return undefined;
      let best = pool[0];
      let bestDist = Math.abs(metric(best) - targetVal);
      let bestPriceDiff = Math.abs(best.priceFc - targetPriceFc);
      for (let i = 1; i < pool.length; i++) {
        const cand = pool[i];
        const d = Math.abs(metric(cand) - targetVal);
        const pd = Math.abs(cand.priceFc - targetPriceFc);
        if (d < bestDist - 1e-6 || (Math.abs(d - bestDist) <= 1e-6 && pd < bestPriceDiff)) {
          best = cand;
          bestDist = d;
          bestPriceDiff = pd;
        }
      }
      return best;
    };

    const nextRods = (working.rodInstances ?? []).map((inst) => {
      if (!inst.setId) return inst;
      const mapped = remapSet(inst.setId);
      if (!mapped) {
        const rest = { ...inst };
        delete rest.setId;
        return rest;
      }
      const setDef = GEAR_SETS[mapped];
      const curRod = RODS.find((r) => r.id === inst.baseId);
      let nextBaseId = inst.baseId;
      if (setDef && (!curRod || !doesRodMatchSet(curRod, setDef))) {
        const candidates = RODS.filter((r) => doesRodMatchSet(r, setDef));
        const bestRod = pickClosest(
          candidates,
          (r) => r.maxTestG,
          curRod?.maxTestG ?? 15,
          curRod?.priceFc ?? 0
        );
        if (bestRod) {
          nextBaseId = bestRod.id;
          ownedRodsSet.add(bestRod.id);
          migratedRodBaseByInstId.set(inst.instanceId, bestRod.id);
        }
      }
      if (mapped === inst.setId && nextBaseId === inst.baseId) return inst;
      return { ...inst, setId: mapped, baseId: nextBaseId };
    });

    const nextReels = (working.reelInstances ?? []).map((inst) => {
      if (!inst.setId) return inst;
      const mapped = remapSet(inst.setId);
      if (!mapped) {
        const rest = { ...inst };
        delete rest.setId;
        return rest;
      }
      const setDef = GEAR_SETS[mapped];
      const curReel = REELS.find((r) => r.id === inst.baseId);
      let nextBaseId = inst.baseId;
      if (setDef && (!curReel || !doesReelMatchSet(curReel, setDef))) {
        const candidates = REELS.filter((r) => doesReelMatchSet(r, setDef));
        const bestReel = pickClosest(
          candidates,
          (r) => r.size,
          curReel?.size ?? 2500,
          curReel?.priceFc ?? 0
        );
        if (bestReel) {
          nextBaseId = bestReel.id;
          ownedReelsSet.add(bestReel.id);
          migratedReelBaseByInstId.set(inst.instanceId, bestReel.id);
        }
      }
      if (mapped === inst.setId && nextBaseId === inst.baseId) return inst;
      return { ...inst, setId: mapped, baseId: nextBaseId };
    });

    const nextBraids = (working.braidInstances ?? []).map((inst) => {
      if (!inst.setId) return inst;
      const mapped = remapSet(inst.setId);
      if (!mapped) {
        const rest = { ...inst };
        delete rest.setId;
        return rest;
      }
      const setDef = GEAR_SETS[mapped];
      const curBraid = BRAIDS.find((b) => b.id === inst.baseId);
      let nextBaseId = inst.baseId;
      if (setDef && !setDef.braidIds.includes(inst.baseId)) {
        const candidates = BRAIDS.filter((b) => setDef.braidIds.includes(b.id));
        const bestBraid = pickClosest(
          candidates,
          (b) => b.pe,
          curBraid?.pe ?? 0.8,
          curBraid?.priceFc ?? 0
        );
        if (bestBraid) {
          nextBaseId = bestBraid.id;
          ownedBraidsSet.add(bestBraid.id);
          migratedBraidBaseByInstId.set(inst.instanceId, bestBraid.id);
        }
      }
      if (mapped === inst.setId && nextBaseId === inst.baseId) return inst;
      return { ...inst, setId: mapped, baseId: nextBaseId };
    });

    const nextLures: Record<string, OwnedLureStack> = {};
    for (const [k, st] of Object.entries(working.ownedLures ?? {})) {
      if (!st.setId) {
        nextLures[k] = st;
        continue;
      }
      const mapped = remapSet(st.setId);
      if (!mapped) {
        const rest = { ...st };
        delete rest.setId;
        nextLures[k] = rest;
        continue;
      }
      const setDef = GEAR_SETS[mapped];
      const curLure = LURES.find((l) => l.id === st.lureId);
      if (setDef && (!curLure || !setDef.lureGroups.includes(curLure.modelGroup))) {
        const sameCatPool = curLure
          ? LURES.filter(
              (l) => setDef.lureGroups.includes(l.modelGroup) && l.category === curLure.category
            )
          : [];
        const fallbackPool = LURES.filter((l) => setDef.lureGroups.includes(l.modelGroup));
        const bestLure = pickClosest(
          sameCatPool.length > 0 ? sameCatPool : fallbackPool,
          (l) => l.weightG,
          curLure?.weightG ?? 5,
          curLure?.priceFc ?? 0
        );
        if (bestLure) {
          const validColors = getColorsForCategory(bestLure.category);
          const nextColorId = validColors.some((c) => c.id === st.colorId)
            ? st.colorId
            : bestLure.defaultColorId;
          const oldSuffixIdx = k.indexOf('::', k.indexOf('::') + 2);
          const suffix = oldSuffixIdx >= 0 ? k.slice(oldSuffixIdx) : `::set_mig`;
          let newKey = `${makeLureStackKey(bestLure.id, nextColorId)}${suffix}`;
          let attempt = 1;
          while (nextLures[newKey] || (working.ownedLures && newKey in working.ownedLures && newKey !== k)) {
            newKey = `${makeLureStackKey(bestLure.id, nextColorId)}${suffix}_${attempt++}`;
          }
          nextLures[newKey] = {
            ...st,
            lureId: bestLure.id,
            colorId: nextColorId,
            stackKey: newKey,
            rarity: 'set',
            setId: mapped,
          };
          lureKeyRemap.set(k, {
            newKey,
            newLureId: bestLure.id,
            newColorId: nextColorId,
          });
          continue;
        }
      }
      if (mapped === st.setId) {
        nextLures[k] = st;
      } else {
        nextLures[k] = { ...st, setId: mapped };
      }
    }

    const patchLoadout = (lo: SavedLoadoutIds): SavedLoadoutIds => {
      let next = lo;
      if (lo.rodInstanceId && migratedRodBaseByInstId.has(lo.rodInstanceId)) {
        next = { ...next, rodId: migratedRodBaseByInstId.get(lo.rodInstanceId)! };
      }
      if (lo.reelInstanceId && migratedReelBaseByInstId.has(lo.reelInstanceId)) {
        next = { ...next, reelId: migratedReelBaseByInstId.get(lo.reelInstanceId)! };
      }
      if (lo.braidInstanceId && migratedBraidBaseByInstId.has(lo.braidInstanceId)) {
        next = { ...next, braidId: migratedBraidBaseByInstId.get(lo.braidInstanceId)! };
      }
      if (lo.lureStackKey && lureKeyRemap.has(lo.lureStackKey)) {
        const mappedLure = lureKeyRemap.get(lo.lureStackKey)!;
        next = {
          ...next,
          lureStackKey: mappedLure.newKey,
          lureId: mappedLure.newLureId,
          lureColorId: mappedLure.newColorId,
        };
      }
      return next;
    };

    const nextLastLoadout = working.lastLoadout ? patchLoadout(working.lastLoadout) : working.lastLoadout;
    const nextPresets = working.presets?.map((p) => {
      let np = p;
      if (p.rodInstanceId && migratedRodBaseByInstId.has(p.rodInstanceId)) {
        np = { ...np, rodId: migratedRodBaseByInstId.get(p.rodInstanceId)! };
      }
      if (p.reelInstanceId && migratedReelBaseByInstId.has(p.reelInstanceId)) {
        np = { ...np, reelId: migratedReelBaseByInstId.get(p.reelInstanceId)! };
      }
      if (p.braidInstanceId && migratedBraidBaseByInstId.has(p.braidInstanceId)) {
        np = { ...np, braidId: migratedBraidBaseByInstId.get(p.braidInstanceId)! };
      }
      if (p.lureStackKey && lureKeyRemap.has(p.lureStackKey)) {
        const mappedLure = lureKeyRemap.get(p.lureStackKey)!;
        np = {
          ...np,
          lureStackKey: mappedLure.newKey,
          lureId: mappedLure.newLureId,
          lureColorId: mappedLure.newColorId,
        };
      }
      return np;
    });

    const remapKeyList = (list?: string[]): string[] | undefined => {
      if (!list || lureKeyRemap.size === 0) return list;
      return list.map((entry) => {
        if (entry.startsWith('lure:')) {
          const oldKey = entry.slice(5);
          const m = lureKeyRemap.get(oldKey);
          if (m) return `lure:${m.newKey}`;
        }
        return entry;
      });
    };

    working = {
      ...working,
      ownedRods: Array.from(ownedRodsSet),
      ownedReels: Array.from(ownedReelsSet),
      ownedBraids: Array.from(ownedBraidsSet),
      rodInstances: nextRods,
      reelInstances: nextReels,
      braidInstances: nextBraids,
      ownedLures: nextLures,
      lastLoadout: nextLastLoadout,
      presets: nextPresets,
      lockedItemKeys: remapKeyList(working.lockedItemKeys),
      newItemKeys: remapKeyList(working.newItemKeys),
      setReworkVersion: SET_REWORK_VERSION,
      updatedAt: Date.now(),
    };
    setReworkMigrated = true;
  }

  let refundMigrated = false;
  // Self-healing guard for any ownedLures entry missing numeric qty or durability
  if (working.ownedLures) {
    let repairedAny = false;
    const repairedLures: Record<string, OwnedLureStack> = { ...working.ownedLures };
    for (const [k, st] of Object.entries(working.ownedLures)) {
      if (!st) continue;
      const qtyOk = typeof st.qty === 'number' && Number.isFinite(st.qty);
      const durOk = typeof st.durability === 'number' && Number.isFinite(st.durability);
      if (!qtyOk || !durOk) {
        const lureSpec = LURES.find((l) => l.id === st.lureId);
        const fallbackQty = lureSpec?.category === 'softbait' ? lureSpec.packSize : 1;
        repairedLures[k] = {
          ...st,
          qty: qtyOk ? st.qty : fallbackQty,
          durability: durOk ? st.durability : 100,
        };
        repairedAny = true;
      }
    }
    if (repairedAny) {
      working = {
        ...working,
        ownedLures: repairedLures,
        updatedAt: Date.now(),
      };
      refundMigrated = true;
    }
  }

  // One-time idempotent v1.9.3 refund for set-granted Indestructible lures lost in snags
  if ((working.indestructibleRefundVersion ?? 0) < INDESTRUCTIBLE_REFUND_VERSION) {
    const nextLures: Record<string, OwnedLureStack> = { ...(working.ownedLures ?? {}) };
    const restoredKeys: string[] = [];

    if (working.playerId === '7654ebd2-31b0-4311-82a4-2a1294c9b7a8') {
      const k = 'hb_mb_diamante_120f::mat_tiger::set_l63a6';
      if (!nextLures[k] || nextLures[k].qty <= 0) {
        nextLures[k] = {
          lureId: 'hb_mb_diamante_120f',
          colorId: 'mat_tiger',
          stackKey: k,
          qty: 1,
          durability: 100,
          rarity: 'set',
          setId: 'set_topwater_phantom',
          stats: [
            { id: 'lure_predator_strike', value: 18 },
            { id: 'lure_cast_distance', value: 12 },
          ],
        };
        restoredKeys.push(k);
      }
    } else if (working.playerId === '37a6e801-de0e-418c-b733-0367bdfff0b0') {
      const kRudra = 'hb_osp_rudra_130s::pearl_white::set_vvfhm';
      if (!nextLures[kRudra] || nextLures[kRudra].qty <= 0) {
        nextLures[kRudra] = {
          lureId: 'hb_osp_rudra_130s',
          colorId: 'pearl_white',
          stackKey: kRudra,
          qty: 1,
          durability: 100,
          rarity: 'set',
          setId: 'set_apex_surface',
          stats: [
            { id: 'lure_predator_strike', value: 18 },
            { id: 'lure_attract_more', value: 16 },
          ],
        };
        restoredKeys.push(kRudra);
      }
      const kPig = 'sb_pigshad_7::perch_stripe::set_1qvw1';
      const curPig = nextLures[kPig];
      if (curPig) {
        const curQty = Number(curPig.qty) || 0;
        if (curQty < 10 || curPig.durability !== 100) {
          nextLures[kPig] = {
            ...curPig,
            qty: Math.max(10, curQty),
            durability: 100,
          };
          restoredKeys.push(kPig);
        }
      }
    }

    // Generic safeguard for any other player whose preset lost a set lure while wearing 3pc+ Indestructible set gear
    const INDEST_SET_IDS = new Set<GearSetId>([
      'set_topwater_phantom',
      'set_apex_surface',
      'set_zephyr_overlord',
      'set_apex_leviathan',
      'set_ambush_stalker',
    ]);
    for (const preset of working.presets ?? []) {
      const pKey = preset.lureStackKey;
      if (!pKey || !pKey.includes('::set_')) continue;
      if (nextLures[pKey] && nextLures[pKey].qty > 0) continue;
      const rodSet = working.rodInstances?.find((i) => i.instanceId === preset.rodInstanceId)?.setId;
      const reelSet = working.reelInstances?.find((i) => i.instanceId === preset.reelInstanceId)?.setId;
      const braidSet = working.braidInstances?.find((i) => i.instanceId === preset.braidInstanceId)?.setId;
      const counts = new Map<GearSetId, number>();
      for (const sId of [rodSet, reelSet, braidSet]) {
        if (!sId || !INDEST_SET_IDS.has(sId)) continue;
        counts.set(sId, (counts.get(sId) ?? 0) + 1);
      }
      let matchedSetId: GearSetId | null = null;
      for (const [sId, c] of counts.entries()) {
        if (c >= 3) {
          matchedSetId = sId;
          break;
        }
      }
      if (!matchedSetId) continue;
      const lureSpec = LURES.find((l) => l.id === preset.lureId);
      if (!lureSpec) continue;
      nextLures[pKey] = {
        lureId: lureSpec.id,
        colorId: preset.lureColorId || lureSpec.defaultColorId,
        stackKey: pKey,
        qty: lureSpec.category === 'softbait' ? lureSpec.packSize : 1,
        durability: 100,
        rarity: 'set',
        setId: matchedSetId,
        stats: rollSetItemStatsForLure(),
      };
      restoredKeys.push(pKey);
    }

    working = {
      ...working,
      ownedLures: nextLures,
      indestructibleRefundVersion: INDESTRUCTIBLE_REFUND_VERSION,
      updatedAt: Date.now(),
    };
    for (const rk of restoredKeys) {
      working = markItemNew(working, 'lure', rk);
    }
    refundMigrated = true;
  }

  let goldenRingRefundMigrated = false;
  if ((working.goldenRingRefundVersion ?? 0) < GOLDEN_RING_REFUND_VERSION) {
    const isAffectedRingPlayer =
      working.playerId === 'd3667bb4-3a78-48a1-93ea-361a48988c61';
    working = {
      ...working,
      ...(isAffectedRingPlayer
        ? { mythicGoldenRingCatches: Math.max(working.mythicGoldenRingCatches ?? 0, 33) }
        : {}),
      goldenRingRefundVersion: GOLDEN_RING_REFUND_VERSION,
      ...(isAffectedRingPlayer ? { updatedAt: Date.now() } : {}),
    };
    goldenRingRefundMigrated = true;
  }

  return {
    profile: working,
    migrated:
      anyMigrated ||
      rpgRes.migrated ||
      termRpgMigrated ||
      setReworkMigrated ||
      refundMigrated ||
      goldenRingRefundMigrated,
  };
}

export function addGearInstance(
  profile: PlayerProfile,
  kind: 'rod' | 'reel',
  baseId: string,
  opts?: {
    rarity?: ItemRarity;
    setId?: GearSetId;
    mythicPerkId?: MythicGearPerkId;
    stats?: RolledStat[];
    source?: 'shop' | 'lootbox' | 'migrated' | 'marketplace';
    instanceId?: string;
    upgrades?: Record<string, string>;
    investedUpgradeFc?: number;
    markNew?: boolean;
  }
): { profile: PlayerProfile; instance: OwnedGearInstance } {
  const rarity: ItemRarity = opts?.rarity ?? 'basic';
  const instance: OwnedGearInstance = {
    instanceId: opts?.instanceId || makeInstanceId(kind),
    baseId,
    kind,
    rarity,
    ...(opts?.setId ? { setId: opts.setId } : {}),
    ...(opts?.mythicPerkId ? { mythicPerkId: opts.mythicPerkId } : {}),
    stats: opts?.stats ? [...opts.stats] : [],
    upgrades: opts?.upgrades ? { ...opts.upgrades } : {},
    investedUpgradeFc: opts?.investedUpgradeFc ?? 0,
    obtainedAt: Date.now(),
    source: opts?.source ?? 'shop',
  };

  const shouldMarkNew = opts?.markNew !== false && opts?.source !== 'migrated';
  if (kind === 'rod') {
    const rodInstances = [...(profile.rodInstances ?? []), instance];
    const ownedRods = profile.ownedRods.includes(baseId)
      ? profile.ownedRods
      : [...profile.ownedRods, baseId];
    const nextProf: PlayerProfile = { ...profile, ownedRods, rodInstances, updatedAt: Date.now() };
    return {
      profile: shouldMarkNew ? markItemNew(nextProf, 'rod', instance.instanceId) : nextProf,
      instance,
    };
  }
  const reelInstances = [...(profile.reelInstances ?? []), instance];
  const ownedReels = profile.ownedReels.includes(baseId)
    ? profile.ownedReels
    : [...profile.ownedReels, baseId];
  const nextProf: PlayerProfile = { ...profile, ownedReels, reelInstances, updatedAt: Date.now() };
  return {
    profile: shouldMarkNew ? markItemNew(nextProf, 'reel', instance.instanceId) : nextProf,
    instance,
  };
}

export const INSTANT_SELL_PCT = 0.2;
export const MARKETPLACE_LISTING_FEE_PCT = 0.1;

export type MarketplaceItemKind = 'rod' | 'reel' | 'braid' | 'lure' | 'leader' | 'rig';

export function makeItemLockKey(
  kind: MarketplaceItemKind,
  idOrStackKey: string
): string {
  return `${kind}:${idOrStackKey}`;
}

export type NewItemKind = 'rod' | 'reel' | 'braid' | 'lure' | 'leader' | 'rig' | 'weight';

const MAX_NEW_ITEM_KEYS = 120;

export function makeNewItemKey(kind: NewItemKind, idOrStackKey: string): string {
  return `${kind}:${idOrStackKey}`;
}

export function markItemNew(
  profile: PlayerProfile,
  kind: NewItemKind,
  idOrStackKey: string
): PlayerProfile {
  if (!idOrStackKey) return profile;
  const key = makeNewItemKey(kind, idOrStackKey);
  const prev = profile.newItemKeys ?? [];
  const filtered = prev.filter((k) => k !== key);
  const next = [...filtered, key];
  const trimmed = next.length > MAX_NEW_ITEM_KEYS ? next.slice(next.length - MAX_NEW_ITEM_KEYS) : next;
  return {
    ...profile,
    newItemKeys: trimmed,
  };
}

export function isItemNew(
  profile: PlayerProfile | null | undefined,
  kind: NewItemKind,
  idOrStackKey: string | undefined
): boolean {
  if (!profile || !idOrStackKey || !profile.newItemKeys?.length) return false;
  return profile.newItemKeys.includes(makeNewItemKey(kind, idOrStackKey));
}

export function clearNewItemKeys(
  profile: PlayerProfile,
  keysToClear: string[]
): PlayerProfile {
  if (!profile.newItemKeys?.length || keysToClear.length === 0) return profile;
  const removeSet = new Set(keysToClear);
  const next = profile.newItemKeys.filter((k) => !removeSet.has(k));
  if (next.length === profile.newItemKeys.length) return profile;
  return {
    ...profile,
    newItemKeys: next,
  };
}

export function clearNewItemKey(
  profile: PlayerProfile,
  kind: NewItemKind,
  idOrStackKey: string
): PlayerProfile {
  if (!idOrStackKey) return profile;
  return clearNewItemKeys(profile, [makeNewItemKey(kind, idOrStackKey)]);
}

export function countNewItemsByKind(
  profile: PlayerProfile | null | undefined
): Record<NewItemKind, number> {
  const counts: Record<NewItemKind, number> = {
    rod: 0,
    reel: 0,
    braid: 0,
    lure: 0,
    leader: 0,
    rig: 0,
    weight: 0,
  };
  if (!profile?.newItemKeys?.length) return counts;
  const rodSet = new Set((profile.rodInstances ?? []).map((i) => i.instanceId));
  const reelSet = new Set((profile.reelInstances ?? []).map((i) => i.instanceId));
  const braidSet = new Set((profile.braidInstances ?? []).map((i) => i.instanceId));
  const leaderInstSet = profile.leaderInstances
    ? new Set(profile.leaderInstances.filter((i) => i.qty > 0).map((i) => i.instanceId))
    : null;
  const rigInstSet = profile.rigInstances
    ? new Set(profile.rigInstances.filter((i) => i.qty > 0).map((i) => i.instanceId))
    : null;
  const leaderSet = new Set(profile.ownedLeaders ?? []);
  const rigSet = new Set(profile.ownedRigs ?? []);
  const weightSet = new Set(profile.ownedWeights ?? []);
  const seen = new Set<string>();
  for (const rawKey of profile.newItemKeys) {
    if (seen.has(rawKey)) continue;
    seen.add(rawKey);
    const sep = rawKey.indexOf(':');
    if (sep <= 0) continue;
    const kind = rawKey.slice(0, sep) as NewItemKind;
    const id = rawKey.slice(sep + 1);
    if (!id) continue;
    if (kind === 'rod' && rodSet.has(id)) counts.rod++;
    else if (kind === 'reel' && reelSet.has(id)) counts.reel++;
    else if (kind === 'braid' && braidSet.has(id)) counts.braid++;
    else if (
      kind === 'leader' &&
      (leaderInstSet
        ? leaderInstSet.has(id)
        : leaderSet.has(id) && getLeaderStockQty(profile, id) > 0)
    )
      counts.leader++;
    else if (
      kind === 'rig' &&
      (rigInstSet ? rigInstSet.has(id) : rigSet.has(id) && getRigStockQty(profile, id) > 0)
    )
      counts.rig++;
    else if (kind === 'weight' && weightSet.has(id) && getWeightStockQty(profile, id) > 0) counts.weight++;
    else if (kind === 'lure') {
      const stack = profile.ownedLures?.[id];
      if (stack && stack.qty > 0) counts.lure++;
    }
  }
  return counts;
}

export function isItemLocked(
  profile: PlayerProfile | null | undefined,
  kind: MarketplaceItemKind,
  idOrStackKey: string | undefined
): boolean {
  if (!profile || !idOrStackKey) return false;
  const key = makeItemLockKey(kind, idOrStackKey);
  return Boolean(profile.lockedItemKeys?.includes(key));
}

export function toggleItemLock(
  profile: PlayerProfile,
  kind: MarketplaceItemKind,
  idOrStackKey: string
): PlayerProfile {
  const key = makeItemLockKey(kind, idOrStackKey);
  const cur = new Set(profile.lockedItemKeys ?? []);
  if (cur.has(key)) cur.delete(key);
  else cur.add(key);
  return {
    ...profile,
    lockedItemKeys: Array.from(cur),
    updatedAt: Date.now(),
  };
}

export function getPresetUsedKeys(profile: PlayerProfile | null | undefined): Set<string> {
  const out = new Set<string>();
  for (const p of profile?.presets ?? []) {
    if (p.rodInstanceId) out.add(makeItemLockKey('rod', p.rodInstanceId));
    if (p.reelInstanceId) out.add(makeItemLockKey('reel', p.reelInstanceId));
    if (p.braidInstanceId) out.add(makeItemLockKey('braid', p.braidInstanceId));
    if (p.leaderInstanceId) out.add(makeItemLockKey('leader', p.leaderInstanceId));
    if (p.rigInstanceId) out.add(makeItemLockKey('rig', p.rigInstanceId));
    if (p.lureStackKey) out.add(makeItemLockKey('lure', p.lureStackKey));
  }
  return out;
}

export function getGearInstanceSellRefundFc(
  instance: OwnedGearInstance,
  basePriceFc: number
): number {
  const mult = RARITY_META[instance.rarity ?? 'basic'].sellMult;
  const upgradeRefund = Math.floor((instance.investedUpgradeFc ?? 0) * INSTANT_SELL_PCT);
  return Math.max(0, Math.floor(basePriceFc * INSTANT_SELL_PCT * mult) + upgradeRefund);
}

export function getBraidInstanceSellRefundFc(
  instance: OwnedBraidInstance,
  basePriceFc: number
): number {
  const mult = RARITY_META[instance.rarity ?? 'basic'].sellMult;
  return Math.max(0, Math.floor(basePriceFc * INSTANT_SELL_PCT * mult));
}

export function getLureStackSellRefundFc(stack: OwnedLureStack, lure: LureSpec): number {
  if (lure.category === 'softbait' || lure.priceFc <= 0) return 0;
  const mult = RARITY_META[stack.rarity ?? 'basic'].sellMult;
  return Math.floor(lure.priceFc * INSTANT_SELL_PCT * mult);
}

export function getFallbackMarketPriceFc(
  basePriceFc: number,
  rarity: ItemRarity = 'basic',
  investedUpgradeFc = 0,
  setId?: GearSetId
): number {
  const mult = RARITY_META[rarity]?.sellMult ?? 1.0;
  const setBonus = setId ? 1.15 : 1.0;
  return Math.max(
    15,
    Math.round(basePriceFc * mult * 0.85 * setBonus + investedUpgradeFc * 0.65)
  );
}

export function getMarketplaceListingFeeFc(priceFc: number): number {
  if (!Number.isFinite(priceFc) || priceFc <= 0) return 0;
  return Math.max(1, Math.round(priceFc * MARKETPLACE_LISTING_FEE_PCT));
}

export function getGearInstanceById(
  profile: PlayerProfile,
  kind: 'rod' | 'reel',
  instanceId?: string | null
): OwnedGearInstance | undefined {
  const list = kind === 'rod' ? profile.rodInstances : profile.reelInstances;
  if (!list || list.length === 0) return undefined;
  if (!instanceId) return undefined;
  return list.find((i) => i.instanceId === instanceId);
}

export function addBraidInstance(
  profile: PlayerProfile,
  baseId: string,
  opts?: {
    rarity?: ItemRarity;
    setId?: GearSetId;
    mythicPerkId?: MythicBraidPerkId;
    stats?: RolledBraidStat[];
    source?: 'shop' | 'lootbox' | 'migrated' | 'marketplace' | 'black_market';
    instanceId?: string;
    maxLengthM?: number;
    remainingLengthM?: number;
    markNew?: boolean;
  }
): { profile: PlayerProfile; instance: OwnedBraidInstance } {
  const spec = BRAIDS.find((b) => b.id === baseId);
  const rarity: ItemRarity = opts?.setId ? 'set' : (opts?.rarity ?? 'basic');
  const stats = opts?.stats ? [...opts.stats] : [];
  const maxLengthM = opts?.maxLengthM ?? getBraidEffectiveMaxLengthM(spec?.spoolLengthM ?? 150, stats);
  const remainingLengthM = opts?.remainingLengthM ?? maxLengthM;
  const instance: OwnedBraidInstance = {
    instanceId: opts?.instanceId || makeInstanceId('braid'),
    baseId,
    rarity,
    ...(opts?.setId ? { setId: opts.setId } : {}),
    ...(opts?.mythicPerkId ? { mythicPerkId: opts.mythicPerkId } : {}),
    stats,
    maxLengthM,
    remainingLengthM,
    obtainedAt: Date.now(),
    source: opts?.source ?? 'shop',
  };
  const braidInstances = [...(profile.braidInstances ?? []), instance];
  const ownedBraids = profile.ownedBraids.includes(baseId)
    ? profile.ownedBraids
    : [...profile.ownedBraids, baseId];
  const shouldMarkNew = opts?.markNew !== false && opts?.source !== 'migrated';
  const nextProf: PlayerProfile = { ...profile, ownedBraids, braidInstances, updatedAt: Date.now() };
  return {
    profile: shouldMarkNew ? markItemNew(nextProf, 'braid', instance.instanceId) : nextProf,
    instance,
  };
}

const RARITY_RANK: Record<ItemRarity, number> = {
  basic: 0,
  uncommon: 1,
  rare: 2,
  set: 3,
  unique: 4,
  mythic: 5,
};

export function getBraidInstanceById(
  profile: PlayerProfile,
  instanceId?: string | null,
  fallbackBaseId?: string
): OwnedBraidInstance | undefined {
  const list = profile.braidInstances ?? [];
  if (list.length === 0) return undefined;
  if (instanceId) {
    const exact = list.find((b) => b.instanceId === instanceId);
    if (exact && (!fallbackBaseId || exact.baseId === fallbackBaseId)) {
      return exact;
    }
  }
  if (fallbackBaseId) {
    const matches = list
      .filter((b) => b.baseId === fallbackBaseId)
      .sort((a, b) => (RARITY_RANK[b.rarity ?? 'basic'] ?? 0) - (RARITY_RANK[a.rarity ?? 'basic'] ?? 0));
    if (matches.length > 0) return matches[0];
  }
  return list[0];
}

export const LOW_LINE_THRESHOLD_M = 30;

export function getBraidRefillCostFc(instance: OwnedBraidInstance): number {
  if (instance.stats.some((s) => s.id === 'braid_infinite_spool')) return 0;
  const spec = BRAIDS.find((b) => b.id === instance.baseId);
  const missingM = Math.max(0, instance.maxLengthM - instance.remainingLengthM);
  if (missingM < 1) return 0;
  const basePrice = spec?.priceFc ?? 160;
  const frac = Math.min(1, missingM / Math.max(1, instance.maxLengthM));
  return Math.max(25, Math.round(basePrice * frac * 0.85));
}

export function refillBraidInstance(
  profile: PlayerProfile,
  instanceId: string
): { profile: PlayerProfile; costFc: number; refilledM: number; error?: string } {
  const list = [...(profile.braidInstances ?? [])];
  const idx = list.findIndex((b) => b.instanceId === instanceId);
  if (idx < 0) return { profile, costFc: 0, refilledM: 0, error: 'Braided line not found.' };
  const cur = list[idx];
  const missingM = Math.max(0, Math.round(cur.maxLengthM - cur.remainingLengthM));
  if (missingM < 1) {
    return { profile, costFc: 0, refilledM: 0, error: 'Spool is already full!' };
  }
  const costFc = getBraidRefillCostFc(cur);
  if (profile.coins < costFc) {
    return { profile, costFc, refilledM: 0, error: `Need ${costFc.toLocaleString()} FC to refill line.` };
  }
  list[idx] = { ...cur, remainingLengthM: cur.maxLengthM };
  return {
    profile: { ...profile, coins: profile.coins - costFc, braidInstances: list, updatedAt: Date.now() },
    costFc,
    refilledM: missingM,
  };
}

/**
 * Deducts lost line length (m) when a fish or snag snaps the line.
 * Respects `braid_unbreakable` (loses 0m).
 */
export function consumeBraidLength(
  profile: PlayerProfile,
  instanceId: string | null | undefined,
  baseId: string,
  lostMeters: number
): {
  profile: PlayerProfile;
  lostM: number;
  remainingM: number;
  maxM: number;
  isLowLine: boolean;
  protected: boolean;
} {
  const list = [...(profile.braidInstances ?? [])];
  let idx = instanceId ? list.findIndex((b) => b.instanceId === instanceId) : -1;
  if (idx < 0) idx = list.findIndex((b) => b.baseId === baseId);
  if (idx < 0) {
    const spec = BRAIDS.find((b) => b.id === baseId);
    const maxM = spec?.spoolLengthM ?? 150;
    return { profile, lostM: 0, remainingM: maxM, maxM, isLowLine: false, protected: false };
  }
  const cur = list[idx];
  const isUnbreakable = cur.stats.some((s) => s.id === 'braid_unbreakable');
  const isInfiniteSpool = cur.stats.some((s) => s.id === 'braid_infinite_spool');
  if (isUnbreakable || isInfiniteSpool) {
    return {
      profile,
      lostM: 0,
      remainingM: cur.remainingLengthM,
      maxM: cur.maxLengthM,
      isLowLine: isInfiniteSpool ? false : cur.remainingLengthM < LOW_LINE_THRESHOLD_M,
      protected: true,
    };
  }
  const actualLoss = Math.max(2, Math.round(lostMeters));
  const nextRem = Math.max(0, Number((cur.remainingLengthM - actualLoss).toFixed(1)));
  list[idx] = { ...cur, remainingLengthM: nextRem };
  return {
    profile: { ...profile, braidInstances: list, updatedAt: Date.now() },
    lostM: actualLoss,
    remainingM: nextRem,
    maxM: cur.maxLengthM,
    isLowLine: nextRem < LOW_LINE_THRESHOLD_M,
    protected: false,
  };
}

export interface GearUpgradeResult {
  profile: PlayerProfile;
  updatedInstance?: OwnedGearInstance;
  costFc: number;
  promoted: boolean;
  newRarity?: ItemRarity;
  newStat?: RolledStat;
  error?: string;
}

/**
 * Battlefield-style customization upgrade for a rod or reel instance.
 * - Max 5 upgrades total per item (1 part per slot).
 * - Escalating FC cost per upgrade.
 * - 20% chance per upgrade to promote basic -> uncommon -> rare (rolling a non-duplicate STANDARD stat).
 *   Unique stays lootbox-exclusive!
 */
export function applyGearUpgrade(
  profile: PlayerProfile,
  kind: 'rod' | 'reel',
  instanceId: string,
  slotId: string,
  optionId: string,
  promoteBonusPct = 0
): GearUpgradeResult {
  const list = kind === 'rod' ? [...(profile.rodInstances ?? [])] : [...(profile.reelInstances ?? [])];
  const idx = list.findIndex((i) => i.instanceId === instanceId);
  if (idx < 0) {
    return { profile, costFc: 0, promoted: false, error: 'Item instance not found.' };
  }
  const inst = list[idx];
  const curCount = getUpgradeCount(inst);
  if (curCount >= MAX_ITEM_UPGRADES) {
    return { profile, costFc: 0, promoted: false, error: 'Maximum 5 upgrades reached.' };
  }
  if (inst.upgrades && inst.upgrades[slotId]) {
    return { profile, costFc: 0, promoted: false, error: 'This slot is already upgraded.' };
  }
  const part = findUpgradeOption(kind, slotId, optionId);
  if (!part) {
    return { profile, costFc: 0, promoted: false, error: 'Upgrade part not found.' };
  }

  const basePriceFc =
    kind === 'rod'
      ? RODS.find((r) => r.id === inst.baseId)?.priceFc ?? 200
      : REELS.find((r) => r.id === inst.baseId)?.priceFc ?? 200;
  const costFc = getUpgradeCostFc(basePriceFc, curCount);

  if (profile.coins < costFc) {
    return {
      profile,
      costFc,
      promoted: false,
      error: `Need ${costFc.toLocaleString()} FC (you have ${profile.coins.toLocaleString()} FC).`,
    };
  }

  let nextRarity: ItemRarity = inst.rarity ?? 'basic';
  let nextStats: RolledStat[] = [...(inst.stats ?? [])];
  let promoted = false;
  let newStat: RolledStat | undefined;

  const promoteChance = Math.min(0.65, UPGRADE_RARITY_PROMOTE_CHANCE + Math.max(0, promoteBonusPct) / 100);
  if (
    (nextRarity === 'basic' || nextRarity === 'uncommon') &&
    Math.random() < promoteChance
  ) {
    const rolled = rollAdditionalStandardStat(nextStats);
    if (rolled) {
      nextRarity = nextRarity === 'basic' ? 'uncommon' : 'rare';
      nextStats.push(rolled);
      newStat = rolled;
      promoted = true;
    }
  }

  const updatedInstance: OwnedGearInstance = {
    ...inst,
    rarity: nextRarity,
    stats: nextStats,
    upgrades: { ...(inst.upgrades ?? {}), [slotId]: optionId },
    investedUpgradeFc: (inst.investedUpgradeFc ?? 0) + costFc,
  };
  list[idx] = updatedInstance;

  const nextProfile: PlayerProfile =
    kind === 'rod'
      ? { ...profile, coins: profile.coins - costFc, rodInstances: list, updatedAt: Date.now() }
      : { ...profile, coins: profile.coins - costFc, reelInstances: list, updatedAt: Date.now() };

  return {
    profile: nextProfile,
    updatedInstance,
    costFc,
    promoted,
    newRarity: promoted ? nextRarity : undefined,
    newStat,
  };
}

export function getEffectiveMaxTemperLevel(
  profile?: PlayerProfile | null,
  equippedReelInst?: OwnedGearInstance | null
): number {
  if (equippedReelInst?.mythicPerkId === 'mythic_reel_sovereign_amp') {
    return MAX_TEMPER_LEVEL_SOVEREIGN;
  }
  if (
    profile?.reelInstances?.some((r) => r.mythicPerkId === 'mythic_reel_sovereign_amp')
  ) {
    return MAX_TEMPER_LEVEL_SOVEREIGN;
  }
  return MAX_TEMPER_LEVEL;
}

export function rerollGearInstanceStat(
  profile: PlayerProfile,
  kind: 'rod' | 'reel',
  instanceId: string,
  statIndex: number,
  opts?: { useFreeToken?: boolean }
): { profile: PlayerProfile; costFc: number; newStat?: RolledStat; usedToken?: boolean; error?: string } {
  const list =
    kind === 'rod'
      ? [...(profile.rodInstances ?? [])]
      : [...(profile.reelInstances ?? [])];
  const idx = list.findIndex((i) => i.instanceId === instanceId);
  if (idx < 0) {
    return { profile, costFc: 0, error: 'Item instance not found.' };
  }
  const inst = list[idx];
  const effRarity = getEffectiveGearRarity(inst);
  if (effRarity === 'basic' || !inst.stats || statIndex < 0 || statIndex >= inst.stats.length) {
    return { profile, costFc: 0, error: 'No rerollable stat selected.' };
  }
  const hasToken = (profile.freeRerollTokens ?? 0) > 0;
  const usedToken = Boolean(opts?.useFreeToken && hasToken);
  const costFc = usedToken ? 0 : getStatRerollCostFc(effRarity);
  if (!usedToken && profile.coins < costFc) {
    return {
      profile,
      costFc,
      error: `Need ${costFc.toLocaleString()} FC (you have ${profile.coins.toLocaleString()} FC).`,
    };
  }
  const oldStat = inst.stats[statIndex];
  const oldDef = getGearStatDef(oldStat.id);
  const poolSource =
    oldDef?.tier === 'extra_rare' ? EXTRA_RARE_GEAR_STATS : STANDARD_GEAR_STATS;
  const usedIds = new Set(inst.stats.map((s) => s.id));
  const candidates = poolSource.filter((d) => !usedIds.has(d.id));
  if (candidates.length === 0) {
    return { profile, costFc: 0, error: 'No alternative stats available to roll.' };
  }
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  let rolledVal = Math.floor(
    picked.minPct + Math.random() * (picked.maxPct - picked.minPct + 1)
  );
  const maxTemper = getEffectiveMaxTemperLevel(profile);
  const temperLvl = Math.max(0, Math.min(maxTemper, inst.temperLevel ?? 0));
  for (let t = 0; t < temperLvl; t++) {
    rolledVal = getTemperStatStep(picked.id, rolledVal).nextValue;
  }
  const newStat: RolledStat = { id: picked.id, value: rolledVal };
  const nextStats = [...inst.stats];
  nextStats[statIndex] = newStat;
  list[idx] = { ...inst, stats: nextStats };

  const baseUpdated: PlayerProfile = {
    ...profile,
    coins: profile.coins - costFc,
    ...(usedToken ? { freeRerollTokens: Math.max(0, (profile.freeRerollTokens ?? 0) - 1) } : {}),
    updatedAt: Date.now(),
  };
  const nextProfile: PlayerProfile =
    kind === 'rod'
      ? { ...baseUpdated, rodInstances: list }
      : { ...baseUpdated, reelInstances: list };
  return { profile: nextProfile, costFc, newStat, usedToken };
}

export function getGearFuseGroupKey(
  kind: 'rod' | 'reel',
  inst: OwnedGearInstance
): string | null {
  const effRarity = getEffectiveGearRarity(inst);
  if (effRarity === 'basic') return null;
  const spec =
    kind === 'rod'
      ? RODS.find((r) => r.id === inst.baseId)
      : REELS.find((r) => r.id === inst.baseId);
  if (!spec) return null;
  const setId = resolveGearSetId(inst.setId);
  if (effRarity === 'set' && !setId) return null;
  return `${spec.modelGroup}::${effRarity}::${setId ?? 'none'}`;
}

export function fuseGearDuplicate(
  profile: PlayerProfile,
  kind: 'rod' | 'reel',
  targetInstanceId: string,
  donorInstanceId: string,
  equippedInstanceId?: string
): {
  profile: PlayerProfile;
  costFc: number;
  refundFc: number;
  newTemperLevel?: number;
  error?: string;
} {
  const list =
    kind === 'rod'
      ? [...(profile.rodInstances ?? [])]
      : [...(profile.reelInstances ?? [])];
  const tIdx = list.findIndex((i) => i.instanceId === targetInstanceId);
  const dIdx = list.findIndex((i) => i.instanceId === donorInstanceId);
  if (tIdx < 0 || dIdx < 0 || targetInstanceId === donorInstanceId) {
    return { profile, costFc: 0, refundFc: 0, error: 'Duplicate item not found.' };
  }
  if (donorInstanceId === equippedInstanceId) {
    return { profile, costFc: 0, refundFc: 0, error: 'Cannot consume an equipped item.' };
  }
  if (isItemLocked(profile, kind, donorInstanceId)) {
    return { profile, costFc: 0, refundFc: 0, error: 'Cannot consume a locked item.' };
  }
  const target = list[tIdx];
  const donor = list[dIdx];
  const targetRarity = getEffectiveGearRarity(target);
  const targetGroupKey = getGearFuseGroupKey(kind, target);
  const donorGroupKey = getGearFuseGroupKey(kind, donor);
  if (!targetGroupKey || !donorGroupKey || targetGroupKey !== donorGroupKey) {
    return {
      profile,
      costFc: 0,
      refundFc: 0,
      error:
        targetRarity === 'set'
          ? 'Requires same model, same rarity, and same set.'
          : 'Requires same model and same rarity.',
    };
  }
  if (targetRarity === 'basic' || (target.stats?.length ?? 0) === 0) {
    return { profile, costFc: 0, refundFc: 0, error: 'Item has no stats to fuse.' };
  }
  const curTemper = Math.max(0, target.temperLevel ?? 0);
  const maxTemper = getEffectiveMaxTemperLevel(profile);
  if (curTemper >= maxTemper) {
    return { profile, costFc: 0, refundFc: 0, error: `Already at max temper rank (★${maxTemper}/${maxTemper}).` };
  }
  const costFc = getDuplicateFuseCostFc(targetRarity, curTemper);
  if (profile.coins < costFc) {
    return {
      profile,
      costFc,
      refundFc: 0,
      error: `Need ${costFc.toLocaleString()} FC (you have ${profile.coins.toLocaleString()} FC).`,
    };
  }
  const refundFc = Math.round((donor.investedUpgradeFc ?? 0) * 0.5);
  const nextStats: RolledStat[] = target.stats.map((st) => ({
    id: st.id,
    value: getTemperStatStep(st.id, st.value).nextValue,
  }));
  const newTemperLevel = curTemper + 1;
  list[tIdx] = { ...target, stats: nextStats, temperLevel: newTemperLevel };
  const nextList = list.filter((i) => i.instanceId !== donorInstanceId);

  const donorKey = `${kind}:${donorInstanceId}`;
  const nextNewKeys = profile.newItemKeys?.filter((k) => k !== donorKey);
  const nextLockedKeys = profile.lockedItemKeys?.filter((k) => k !== donorKey);
  const nextPresets = profile.presets?.map((p) => {
    if (kind === 'rod' && p.rodInstanceId === donorInstanceId) {
      return { ...p, rodId: target.baseId, rodInstanceId: targetInstanceId };
    }
    if (kind === 'reel' && p.reelInstanceId === donorInstanceId) {
      return { ...p, reelId: target.baseId, reelInstanceId: targetInstanceId };
    }
    return p;
  });

  const baseUpdated: PlayerProfile = {
    ...profile,
    coins: Math.max(0, profile.coins - costFc + refundFc),
    newItemKeys: nextNewKeys,
    lockedItemKeys: nextLockedKeys,
    presets: nextPresets,
    updatedAt: Date.now(),
  };
  const nextProfile: PlayerProfile =
    kind === 'rod'
      ? { ...baseUpdated, rodInstances: nextList }
      : { ...baseUpdated, reelInstances: nextList };

  return { profile: nextProfile, costFc, refundFc, newTemperLevel };
}

export interface LootboxBonusLure {
  rarity: ItemRarity;
  setId?: GearSetId;
  baseId: string;
  name: string;
  subtitle: string;
  qty: number;
  lureStackKey: string;
  lureColorId: string;
  lureStats: RolledLureStat[];
}

export interface LootboxBonusBraid {
  rarity: ItemRarity;
  setId?: GearSetId;
  baseId: string;
  name: string;
  subtitle: string;
  braidInstance: OwnedBraidInstance;
  braidStats: RolledBraidStat[];
}

export interface LootboxReward {
  kind: 'rod' | 'reel' | 'braid' | 'lure';
  rarity: ItemRarity;
  setId?: GearSetId;
  baseId: string;
  name: string;
  subtitle: string;
  qty: number;
  instance?: OwnedGearInstance;
  braidInstance?: OwnedBraidInstance;
  braidStats?: RolledBraidStat[];
  lureStackKey?: string;
  lureColorId?: string;
  lureStats?: RolledLureStat[];
  bonusLure?: LootboxBonusLure;
  secondBonusLure?: LootboxBonusLure;
  bonusBraid?: LootboxBonusBraid;
  mythicRigDrop?: {
    kind?: 'rig' | 'leader' | 'rod' | 'reel' | 'braid';
    rigId: string;
    name: string;
    weightG: number;
    perkId: AnyMythicPerkId;
    instanceId: string;
  };
  bonusTerminal?: {
    kind: 'leader' | 'rig';
    id: string;
    name: string;
    qty: number;
    rarity: ItemRarity;
    stats: RolledTerminalStat[];
    instanceId: string;
    weightId?: string;
    weightG?: number;
  };
  pityTriggered?: boolean;
  nextPityCount?: number;
}

export interface LootboxKeyPackSpec {
  id: 'key_1' | 'key_5' | 'key_10';
  qty: number;
  priceFc: number;
  label: string;
  badge?: string;
}

export const LOOTBOX_KEY_PACKS: LootboxKeyPackSpec[] = [
  { id: 'key_1', qty: 1, priceFc: 1250, label: '1 Key' },
  { id: 'key_5', qty: 5, priceFc: 5750, label: '5 Keys', badge: '8% OFF' },
  { id: 'key_10', qty: 10, priceFc: 10900, label: '10 Keys', badge: '13% OFF' },
];

export function addLootboxKeys(profile: PlayerProfile, count: number): PlayerProfile {
  return {
    ...profile,
    lootboxKeys: Math.max(0, (profile.lootboxKeys ?? 0) + Math.max(0, count)),
    updatedAt: Date.now(),
  };
}

export function purchaseLootboxKeys(
  profile: PlayerProfile,
  packId: string
): { profile: PlayerProfile; addedKeys: number; costFc: number; error?: string } {
  const pack = LOOTBOX_KEY_PACKS.find((p) => p.id === packId);
  if (!pack) {
    return { profile, addedKeys: 0, costFc: 0, error: 'Key pack not found.' };
  }
  if (profile.coins < pack.priceFc) {
    return {
      profile,
      addedKeys: 0,
      costFc: pack.priceFc,
      error: `Need ${(pack.priceFc - profile.coins).toLocaleString()} more FC!`,
    };
  }
  const next = addLootboxKeys(
    { ...profile, coins: profile.coins - pack.priceFc },
    pack.qty
  );
  return { profile: next, addedKeys: pack.qty, costFc: pack.priceFc };
}

const LOOTBOX_TIER_WEIGHTS: Record<LootboxTierId, { budget: number; mid: number; flagship: number }> = {
  basic: { budget: 0.65, mid: 0.28, flagship: 0.07 },
  uncommon: { budget: 0.45, mid: 0.43, flagship: 0.12 },
  rare: { budget: 0.10, mid: 0.62, flagship: 0.28 },
  unique: { budget: 0.0, mid: 0.35, flagship: 0.65 },
  mythic: { budget: 0.0, mid: 0.12, flagship: 0.88 },
};

function pickSetForLootbox(tierId: LootboxTierId): GearSetDef | null {
  let pool: GearSetDef[];
  if (tierId === 'unique') {
    pool = getSetsForTier('flagship');
  } else if (tierId === 'rare') {
    pool = Math.random() < 0.75 ? getSetsForTier('mid') : getSetsForTier('flagship');
  } else if (tierId === 'uncommon') {
    pool = Math.random() < 0.60 ? getSetsForTier('budget') : getSetsForTier('mid');
  } else {
    pool = getSetsForTier('budget');
  }
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickWeightedGear<T extends { tier: 'budget' | 'mid' | 'flagship' }>(
  pool: T[],
  tierId: LootboxTierId
): T {
  const weights = LOOTBOX_TIER_WEIGHTS[tierId];
  const r = Math.random();
  const targetTier: 'budget' | 'mid' | 'flagship' =
    r < weights.budget ? 'budget' : r < weights.budget + weights.mid ? 'mid' : 'flagship';
  const filtered = pool.filter((item) => item.tier === targetTier);
  const finalPool = filtered.length > 0 ? filtered : pool;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}

function pickWeightedLootLure(tierHint: LootboxTierId): LureSpec {
  const isMidHeavy = (l: LureSpec) =>
    (l.category === 'softbait' && l.lengthMm >= 75) ||
    (l.category === 'hardbait' && l.weightG >= 18);
  const heavyChance =
    tierHint === 'unique'
      ? 0.8
      : tierHint === 'rare'
      ? 0.65
      : tierHint === 'uncommon'
      ? 0.45
      : 0.3;
  const heavyPool = LURES.filter(isMidHeavy);
  const lightPool = LURES.filter((l) => !isMidHeavy(l));
  const pool =
    Math.random() < heavyChance
      ? heavyPool.length > 0
        ? heavyPool
        : LURES
      : lightPool.length > 0
      ? lightPool
      : LURES;
  return pool[Math.floor(Math.random() * pool.length)] ?? LURES[0];
}

function pickCrateSet(crate: (typeof PLAYSTYLE_LOOTBOXES)[number]): GearSetDef | null {
  const all = crate.setIds.map((id) => GEAR_SETS[id]).filter(Boolean);
  if (all.length === 0) return null;
  const high = all.filter((s) => s.tier === 'mid' || s.tier === 'flagship');
  const budget = all.filter((s) => s.tier === 'budget');
  const pool =
    high.length > 0 && (budget.length === 0 || Math.random() < 0.84) ? high : budget.length > 0 ? budget : all;
  return pool[Math.floor(Math.random() * pool.length)] ?? all[0];
}

function pickCratePoolItem<T extends { tier: 'budget' | 'mid' | 'flagship' }>(
  pool: T[],
  weights: { budget: number; mid: number; flagship: number }
): T {
  const r = Math.random();
  const targetTier: 'budget' | 'mid' | 'flagship' =
    r < weights.budget ? 'budget' : r < weights.budget + weights.mid ? 'mid' : 'flagship';
  const exact = pool.filter((item) => item.tier === targetTier);
  const nonBudget = pool.filter((item) => item.tier !== 'budget');
  const finalPool =
    exact.length > 0
      ? exact
      : weights.budget === 0 && nonBudget.length > 0
      ? nonBudget
      : pool;
  return finalPool[Math.floor(Math.random() * finalPool.length)] ?? pool[0];
}

export function getWeightPoolForRig(rigId: string): WeightSpec[] {
  let poolIds: string[];
  if (rigId === 'mormyshka_rig') {
    poolIds = ['w_015', 'w_02', 'w_03', 'w_05', 'w_07', 'w_1', 'w_12', 'w_15', 'w_2'];
  } else if (rigId === 'jighead') {
    poolIds = ['w_05', 'w_1', 'w_15', 'w_2', 'w_35', 'w_5', 'w_7', 'w_10', 'w_14', 'w_20', 'w_28', 'w_40', 'w_60', 'w_80'];
  } else if (rigId === 'cheburashka') {
    poolIds = ['w_02', 'w_03', 'w_05', 'w_07', 'w_1', 'w_12', 'w_15', 'w_17', 'w_2', 'w_35', 'w_5', 'w_7', 'w_10', 'w_14', 'w_20', 'w_28', 'w_40', 'w_60'];
  } else if (rigId === 'jig_rig') {
    poolIds = ['w_2', 'w_35', 'w_5', 'w_7', 'w_10', 'w_14', 'w_20', 'w_28', 'w_40', 'w_60'];
  } else if (rigId === 'dropshot') {
    poolIds = ['w_15', 'w_2', 'w_35', 'w_5', 'w_7', 'w_10', 'w_14', 'w_20'];
  } else if (rigId === 'texas' || rigId === 'carolina') {
    poolIds = ['w_35', 'w_5', 'w_7', 'w_10', 'w_14', 'w_20', 'w_28', 'w_40'];
  } else {
    poolIds = ['w_2', 'w_35', 'w_5', 'w_7', 'w_10', 'w_14'];
  }
  return poolIds
    .map((id) => WEIGHTS.find((w) => w.id === id && w.grams > 0))
    .filter((w): w is WeightSpec => Boolean(w));
}

export function getDefaultWeightForRig(rigId: string): WeightSpec {
  const pool = getWeightPoolForRig(rigId);
  if (pool.length === 0) {
    return WEIGHTS.find((w) => w.id === 'w_5') ?? WEIGHTS[1];
  }
  return pool[Math.floor((pool.length - 1) / 2)];
}

export function getRigStockQtyForWeight(
  profile: PlayerProfile,
  rigId: string,
  weightId: string
): number {
  if (!profile.rigInstances?.length) return 0;
  return profile.rigInstances
    .filter((i) => i.baseId === rigId && i.weightId === weightId && i.qty > 0)
    .reduce((sum, i) => sum + i.qty, 0);
}

export function rollWeightForRig(rigId: string, crateId?: LootboxCrateId): WeightSpec {
  let poolIds: string[];
  if (rigId === 'mormyshka_rig') {
    poolIds = ['w_015', 'w_02', 'w_03', 'w_05', 'w_07', 'w_1', 'w_12', 'w_15', 'w_2'];
  } else if (rigId === 'dropshot') {
    poolIds = ['w_15', 'w_2', 'w_35', 'w_5', 'w_7', 'w_10', 'w_14'];
  } else if (rigId === 'cheburashka' || rigId === 'jighead' || rigId === 'jig_rig') {
    poolIds =
      crateId === 'finesse'
        ? ['w_1', 'w_15', 'w_2', 'w_35', 'w_5', 'w_7']
        : crateId === 'predator'
        ? ['w_7', 'w_10', 'w_14', 'w_20', 'w_28', 'w_40', 'w_60']
        : ['w_1', 'w_2', 'w_35', 'w_5', 'w_7', 'w_10', 'w_14', 'w_20', 'w_28', 'w_40'];
  } else if (rigId === 'texas' || rigId === 'carolina') {
    poolIds = ['w_5', 'w_7', 'w_10', 'w_14', 'w_20', 'w_28'];
  } else {
    poolIds = ['w_35', 'w_5', 'w_7', 'w_10', 'w_14'];
  }
  const pickedId = poolIds[Math.floor(Math.random() * poolIds.length)];
  return WEIGHTS.find((w) => w.id === pickedId) ?? WEIGHTS.find((w) => w.id === 'w_5') ?? WEIGHTS[1];
}

function rollCrateBonusTerminal(
  profile: PlayerProfile,
  crateId: LootboxCrateId
): {
  profile: PlayerProfile;
  bonusTerminal: NonNullable<LootboxReward['bonusTerminal']>;
} {
  const finesseLeaders = ['fluoro_nano', 'fluoro_abrazx', 'fluoro_thin'];
  const finesseRigs = ['mormyshka_rig', 'dropshot', 'cheburashka', 'jighead'];
  const predatorLeaders = ['fluoro_shock_pro', 'fluoro_monster', 'wire_7x7_braid', 'string_heavy'];
  const predatorRigs = ['jig_rig', 'texas', 'carolina', 'jighead', 'cheburashka'];

  const leaderIds =
    crateId === 'finesse'
      ? finesseLeaders
      : crateId === 'predator'
      ? predatorLeaders
      : [...finesseLeaders, ...predatorLeaders, 'wire_ul_ti', 'fluoro_med'];
  const rigIds =
    crateId === 'finesse'
      ? finesseRigs
      : crateId === 'predator'
      ? predatorRigs
      : ['mormyshka_rig', 'dropshot', 'cheburashka', 'jighead', 'jig_rig', 'texas', 'carolina'];

  const rolledRarity = rollRarityForCrate(crateId);
  const rarity: ItemRarity =
    rolledRarity === 'basic'
      ? 'uncommon'
      : rolledRarity === 'mythic'
      ? 'unique'
      : rolledRarity;
  const isMythicVault = crateId === 'mythic_vault';

  if (Math.random() < 0.5) {
    const pickId = leaderIds[Math.floor(Math.random() * leaderIds.length)];
    const ld = LEADERS.find((l) => l.id === pickId) ?? LEADERS[1];
    const rolledStats = isMythicVault
      ? rollMythicVaultTerminalStats('leader', rarity, {
          isWireLeader: ld.category === 'string_steel',
        })
      : rollTerminalStatsForRarity('leader', rarity, {
          isWireLeader: ld.category === 'string_steel',
        });
    const res = addTerminalInstanceToInventory(
      profile,
      'leader',
      ld.id,
      rarity,
      ld.packSize,
      'lootbox',
      true,
      rolledStats
    );
    return {
      profile: res.profile,
      bonusTerminal: {
        kind: 'leader',
        id: ld.id,
        name: ld.name,
        qty: ld.packSize,
        rarity,
        stats: rolledStats,
        instanceId: res.instance.instanceId,
      },
    };
  }
  const pickId = rigIds[Math.floor(Math.random() * rigIds.length)];
  const rg = RIGS.find((r) => r.id === pickId) ?? RIGS[1];
  const wSpec = rollWeightForRig(rg.id, crateId);
  const rolledStats = isMythicVault
    ? rollMythicVaultTerminalStats('rig', rarity)
    : rollTerminalStatsForRarity('rig', rarity);
  const res = addTerminalInstanceToInventory(
    profile,
    'rig',
    rg.id,
    rarity,
    RIG_DROP_PACK_SIZE,
    'lootbox',
    true,
    rolledStats,
    { weightId: wSpec.id, weightG: wSpec.grams }
  );
  return {
    profile: res.profile,
    bonusTerminal: {
      kind: 'rig',
      id: rg.id,
      name: rg.name,
      qty: RIG_DROP_PACK_SIZE,
      rarity,
      stats: rolledStats,
      instanceId: res.instance.instanceId,
      weightId: wSpec.id,
      weightG: wSpec.grams,
    },
  };
}

export function getCrateSetPityCount(
  profile: PlayerProfile | null | undefined,
  crateId: LootboxCrateId
): number {
  return Math.max(
    0,
    Math.min(LOOTBOX_SET_PITY_THRESHOLD - 1, profile?.lootboxSetPityByCrate?.[crateId] ?? 0)
  );
}

/**
 * Opens a Playstyle Lootbox with equalized key pricing (5 keys specialized, 3 keys wildcard)
 * and an independent per-crate guaranteed Set Item Pity Timer (every 10th crate without a Set item!).
 */
export function openLootbox(
  profile: PlayerProfile,
  crateId: LootboxCrateId
): { profile: PlayerProfile; reward?: LootboxReward; error?: string } {
  const crate = PLAYSTYLE_LOOTBOXES.find((c) => c.id === crateId);
  if (!crate) return { profile, error: 'Lootbox not found.' };
  const keys = profile.lootboxKeys ?? 0;
  if (keys < crate.keyCost) {
    return {
      profile,
      error: `Need ${crate.keyCost} keys (you have ${keys}).`,
    };
  }

  const curPity = getCrateSetPityCount(profile, crateId);
  const pityGuaranteed = curPity >= LOOTBOX_SET_PITY_THRESHOLD - 1;
  const isMythicVault = crateId === 'mythic_vault';
  const tierWeights =
    crateId === 'wildcard'
      ? { budget: 0.2, mid: 0.48, flagship: 0.32 }
      : isMythicVault
      ? { budget: 0, mid: 0.12, flagship: 0.88 }
      : { budget: 0, mid: 0.42, flagship: 0.58 };

  const rodPoolBase =
    crateId === 'finesse'
      ? RODS.filter((r) => r.maxTestG <= 14)
      : crateId === 'predator'
      ? RODS.filter((r) => r.maxTestG >= 18)
      : RODS;
  const reelPoolBase =
    crateId === 'finesse'
      ? REELS.filter((r) => r.size <= 2500)
      : crateId === 'predator'
      ? REELS.filter((r) => r.size >= 3000)
      : REELS;
  const braidPoolBase =
    crateId === 'finesse'
      ? BRAIDS.filter((b) => b.pe <= 0.8)
      : crateId === 'predator'
      ? BRAIDS.filter((b) => b.pe >= 0.8)
      : BRAIDS;
  const lurePoolBase =
    crateId === 'finesse'
      ? LURES.filter((l) => l.lengthMm <= 76)
      : crateId === 'predator'
      ? LURES.filter((l) => l.lengthMm >= 75)
      : LURES;

  let working: PlayerProfile = {
    ...profile,
    lootboxKeys: keys - crate.keyCost,
    updatedAt: Date.now(),
  };

  const rollPrimarySet = pityGuaranteed || Math.random() < crate.primarySetChance;
  const pickedSet = rollPrimarySet ? pickCrateSet(crate) : null;
  const rawPrimaryRarity = rollRarityForCrate(crateId);
  const primaryBaseRarity: ItemRarity =
    rawPrimaryRarity === 'mythic' ? 'unique' : rawPrimaryRarity;
  let primaryReward: LootboxReward;

  const rollGearStats = (rar: ItemRarity, isSet: boolean) =>
    isMythicVault
      ? rollMythicVaultGearStats(isSet ? 'set' : rar)
      : isSet
      ? rollSetItemStatsForGear()
      : rollGearStatsForRarity(rar);

  const rollBraidStats = (rar: ItemRarity, isSet: boolean) =>
    isMythicVault
      ? rollMythicVaultBraidStats(isSet ? 'set' : rar)
      : isSet
      ? rollSetItemStatsForBraid()
      : rollBraidStatsForRarity(rar);

  const rollLureStats = (rar: ItemRarity, isSet: boolean, lure: (typeof LURES)[number]) =>
    isMythicVault
      ? rollMythicVaultLureStats(isSet ? 'set' : rar, lure)
      : isSet
      ? rollSetItemStatsForLure()
      : rollLureStatsForRarity(rar, lure);

  if (crateId === 'tackle_master') {
    const setBraids = pickedSet
      ? BRAIDS.filter((b) => pickedSet.braidIds.includes(b.id))
      : [];
    const useSet = Boolean(pickedSet && setBraids.length > 0);
    const braid = useSet
      ? setBraids[Math.floor(Math.random() * setBraids.length)]
      : pickCratePoolItem(braidPoolBase.length > 0 ? braidPoolBase : BRAIDS, tierWeights);
    const finalRarity: ItemRarity = useSet ? 'set' : primaryBaseRarity;
    const braidStats = rollBraidStats(primaryBaseRarity, useSet);
    const addedBraid = addBraidInstance(working, braid.id, {
      rarity: finalRarity,
      setId: useSet ? pickedSet!.id : undefined,
      stats: braidStats,
      source: 'lootbox',
    });
    working = addedBraid.profile;
    primaryReward = {
      kind: 'braid',
      rarity: finalRarity,
      setId: useSet ? pickedSet!.id : undefined,
      baseId: braid.id,
      name: `${braid.brand} ${braid.label}`,
      subtitle: `${useSet ? `[SET: ${pickedSet!.name}] · ` : ''}PE #${braid.pe} · ${braid.breakKg}kg · ${
        braidStats.some((s) => s.id === 'braid_infinite_spool')
          ? '∞ m spool'
          : `${addedBraid.instance.maxLengthM}m spool`
      }`,
      qty: 1,
      braidInstance: addedBraid.instance,
      braidStats,
    };
  } else if (Math.random() < 0.5) {
    const setRods = pickedSet
      ? RODS.filter((r) => doesRodMatchSet(r, pickedSet))
      : [];
    const useSet = Boolean(pickedSet && setRods.length > 0);
    const rod = useSet
      ? setRods[Math.floor(Math.random() * setRods.length)]
      : pickCratePoolItem(rodPoolBase.length > 0 ? rodPoolBase : RODS, tierWeights);
    const finalRarity: ItemRarity = useSet ? 'set' : primaryBaseRarity;
    const stats = rollGearStats(primaryBaseRarity, useSet);
    const added = addGearInstance(working, 'rod', rod.id, {
      rarity: finalRarity,
      setId: useSet ? pickedSet!.id : undefined,
      stats,
      source: 'lootbox',
    });
    working = added.profile;
    primaryReward = {
      kind: 'rod',
      rarity: finalRarity,
      setId: useSet ? pickedSet!.id : undefined,
      baseId: rod.id,
      name: rod.name,
      subtitle: useSet
        ? `[SET: ${pickedSet!.name}] · ${rod.brand} · ${rod.variantLabel}`
        : `${rod.brand} · ${rod.variantLabel} · ${rod.shopSource}`,
      qty: 1,
      instance: added.instance,
    };
  } else {
    const setReels = pickedSet
      ? REELS.filter((r) => doesReelMatchSet(r, pickedSet))
      : [];
    const useSet = Boolean(pickedSet && setReels.length > 0);
    const reel = useSet
      ? setReels[Math.floor(Math.random() * setReels.length)]
      : pickCratePoolItem(reelPoolBase.length > 0 ? reelPoolBase : REELS, tierWeights);
    const finalRarity: ItemRarity = useSet ? 'set' : primaryBaseRarity;
    const stats = rollGearStats(primaryBaseRarity, useSet);
    const added = addGearInstance(working, 'reel', reel.id, {
      rarity: finalRarity,
      setId: useSet ? pickedSet!.id : undefined,
      stats,
      source: 'lootbox',
    });
    working = added.profile;
    primaryReward = {
      kind: 'reel',
      rarity: finalRarity,
      setId: useSet ? pickedSet!.id : undefined,
      baseId: reel.id,
      name: reel.name,
      subtitle: useSet
        ? `[SET: ${pickedSet!.name}] · ${reel.brand} · Size ${reel.size}`
        : `${reel.brand} · Size ${reel.size} · ${reel.shopSource}`,
      qty: 1,
      instance: added.instance,
    };
  }

  let anySetDropped = primaryReward.rarity === 'set';

  const rollBonusLure = (): LootboxBonusLure => {
    const setChance = anySetDropped ? crate.bonusSetChance * 0.5 : crate.bonusSetChance;
    const bonusSet = Math.random() < setChance ? pickCrateSet(crate) : null;
    const setPool = bonusSet
      ? LURES.filter((l) => bonusSet.lureGroups.includes(l.modelGroup))
      : [];
    const useSet = Boolean(bonusSet && setPool.length > 0);
    const lurePool = lurePoolBase.length > 0 ? lurePoolBase : LURES;
    const lure = useSet
      ? setPool[Math.floor(Math.random() * setPool.length)]
      : lurePool[Math.floor(Math.random() * lurePool.length)] ?? LURES[0];
    const colors = getColorsForCategory(lure.category);
    const chosenColor =
      colors[Math.floor(Math.random() * colors.length)] ?? getLureColorById(lure.defaultColorId);
    const rawLureRar = rollRarityForCrate(crateId);
    const lureRarity: ItemRarity = useSet ? 'set' : rawLureRar === 'mythic' ? 'unique' : rawLureRar;
    const lureStats = rollLureStats(lureRarity, useSet, lure);
    const qty = lure.category === 'softbait' ? lure.packSize : 1;
    const addedLure = addSpecialLureStack(
      working,
      lure.id,
      chosenColor.id,
      qty,
      lureRarity,
      lureStats,
      useSet ? bonusSet!.id : undefined
    );
    working = addedLure.profile;
    if (useSet) anySetDropped = true;
    return {
      rarity: lureRarity,
      setId: useSet ? bonusSet!.id : undefined,
      baseId: lure.id,
      name: lure.name,
      subtitle: `${useSet && bonusSet ? `[SET: ${bonusSet.name}] · ` : ''}${chosenColor.name} · ${lure.category === 'softbait' ? `${qty}-pack` : lure.category}`,
      qty,
      lureStackKey: addedLure.stackKey,
      lureColorId: chosenColor.id,
      lureStats,
    };
  };

  const bonusLure = rollBonusLure();
  const secondBonusLure = crateId === 'tackle_master' ? rollBonusLure() : undefined;

  let bonusBraid: LootboxBonusBraid | undefined;
  if (crateId !== 'tackle_master') {
    const braidSetChance = anySetDropped ? crate.bonusSetChance * 0.5 : crate.bonusSetChance;
    const bonusSetForBraid = Math.random() < braidSetChance ? pickCrateSet(crate) : null;
    const setBraidPool = bonusSetForBraid
      ? BRAIDS.filter((b) => bonusSetForBraid.braidIds.includes(b.id))
      : [];
    const useBraidSet = Boolean(bonusSetForBraid && setBraidPool.length > 0);
    const braid = useBraidSet
      ? setBraidPool[Math.floor(Math.random() * setBraidPool.length)]
      : pickCratePoolItem(braidPoolBase.length > 0 ? braidPoolBase : BRAIDS, tierWeights);
    const rawBraidRar = rollRarityForCrate(crateId);
    const braidRarity: ItemRarity = useBraidSet ? 'set' : rawBraidRar === 'mythic' ? 'unique' : rawBraidRar;
    const braidStats = rollBraidStats(braidRarity, useBraidSet);
    const addedBraid = addBraidInstance(working, braid.id, {
      rarity: braidRarity,
      setId: useBraidSet ? bonusSetForBraid!.id : undefined,
      stats: braidStats,
      source: 'lootbox',
    });
    working = addedBraid.profile;
    if (useBraidSet) anySetDropped = true;
    bonusBraid = {
      rarity: braidRarity,
      setId: useBraidSet ? bonusSetForBraid!.id : undefined,
      baseId: braid.id,
      name: `${braid.brand} ${braid.label}`,
      subtitle: `${useBraidSet && bonusSetForBraid ? `[SET: ${bonusSetForBraid.name}] · ` : ''}PE #${braid.pe} · ${braid.breakKg}kg · ${
        braidStats.some((s) => s.id === 'braid_infinite_spool')
          ? '∞ m spool'
          : `${addedBraid.instance.maxLengthM}m spool`
      }`,
      braidInstance: addedBraid.instance,
      braidStats,
    };
  }

  let mythicRigDrop: LootboxReward['mythicRigDrop'];
  if (isMythicVault && Math.random() < 0.01) {
    const mRes = rollGuaranteedMythicDrop(working);
    working = mRes.profile;
    mythicRigDrop = mRes.mythicRigDrop;
  }

  let bonusTerminal: LootboxReward['bonusTerminal'];
  if (crateId !== 'wildcard' || Math.random() < 0.35) {
    const termRes = rollCrateBonusTerminal(working, crateId);
    working = termRes.profile;
    bonusTerminal = termRes.bonusTerminal;
  }

  const nextPity = anySetDropped
    ? 0
    : Math.min(LOOTBOX_SET_PITY_THRESHOLD - 1, curPity + 1);
  working = {
    ...working,
    lootboxSetPityByCrate: {
      ...(working.lootboxSetPityByCrate ?? {}),
      [crateId]: nextPity,
    },
  };

  return {
    profile: working,
    reward: {
      ...primaryReward,
      bonusLure,
      secondBonusLure,
      bonusBraid,
      bonusTerminal,
      mythicRigDrop,
      pityTriggered: pityGuaranteed && anySetDropped,
      nextPityCount: nextPity,
    },
  };
}

/**
 * Opens multiple lootboxes of the same crate in one atomic batch, updating set pity per box.
 */
export function openMultipleLootboxes(
  profile: PlayerProfile,
  crateId: LootboxCrateId,
  count: number
): { profile: PlayerProfile; rewards?: LootboxReward[]; error?: string } {
  const safeCount = Math.max(1, Math.min(20, Math.floor(count)));
  const crate = PLAYSTYLE_LOOTBOXES.find((c) => c.id === crateId);
  if (!crate) return { profile, error: 'Lootbox not found.' };
  const totalCost = crate.keyCost * safeCount;
  const keys = profile.lootboxKeys ?? 0;
  if (keys < totalCost) {
    return {
      profile,
      error: `Need ${totalCost} keys (you have ${keys}).`,
    };
  }
  let working = profile;
  const rewards: LootboxReward[] = [];
  for (let i = 0; i < safeCount; i++) {
    const res = openLootbox(working, crateId);
    if (res.error || !res.reward) {
      return { profile: working, rewards: rewards.length > 0 ? rewards : undefined, error: res.error };
    }
    working = res.profile;
    rewards.push(res.reward);
  }
  return { profile: working, rewards };
}

export interface GoldfishLootDropEntry {
  kind: 'rod' | 'reel' | 'braid' | 'softbait' | 'hardbait' | 'spoon';
  name: string;
  subtitle: string;
  rarity: ItemRarity;
  setId?: GearSetId;
  qty: number;
  gearStats?: RolledStat[];
  braidStats?: RolledBraidStat[];
  lureStats?: RolledLureStat[];
}

export type CatchLootDropEntry = GoldfishLootDropEntry;

export interface CatchDropOutcome {
  foundKey: boolean;
  keysFound: number;
  bonusLure?: {
    lure: LureSpec;
    colorId: string;
    colorName: string;
    qty: number;
    rarity: ItemRarity;
    stats: RolledLureStat[];
    stackKey: string;
  };
  goldfishBundle?: GoldfishLootDropEntry[];
  giantDrops?: CatchLootDropEntry[];
  specimenDrops?: CatchLootDropEntry[];
  mythicRigDrop?: {
    kind?: 'rig' | 'leader' | 'rod' | 'reel' | 'braid';
    rigId: string;
    name: string;
    weightG: number;
    perkId: AnyMythicPerkId;
    instanceId: string;
  };
}

function rollGoldfishJackpotDrops(
  profile: PlayerProfile,
  lengthCm: number
): { profile: PlayerProfile; drops: CatchDropOutcome } {
  const size01 = Math.max(0, Math.min(1, (lengthCm - 20) / 130));
  const keysFound = Math.max(3, Math.min(16, Math.round(3 + size01 * 13)));
  const uniqueCount = size01 >= 0.88 ? 4 : size01 >= 0.61 ? 3 : size01 >= 0.30 ? 2 : 1;
  const setChance = 0.28 + size01 * 0.18;
  const flagshipSets = getSetsForTier('flagship');

  let working = addLootboxKeys(profile, keysFound);
  const bundle: GoldfishLootDropEntry[] = [];

  const pickSet = () =>
    flagshipSets.length > 0 && Math.random() < setChance
      ? flagshipSets[Math.floor(Math.random() * flagshipSets.length)]
      : null;

  const pickTopByPrice = <T extends { priceFc: number }>(items: T[], topN: number): T => {
    const sorted = [...items].sort((a, b) => b.priceFc - a.priceFc);
    const pool = sorted.slice(0, Math.max(1, Math.min(topN, sorted.length)));
    return pool[Math.floor(Math.random() * pool.length)];
  };

  // 1) High-tier Rod
  const rodSet = pickSet();
  const rodSetPool = rodSet ? RODS.filter((r) => doesRodMatchSet(r, rodSet)) : [];
  const flagshipRods = RODS.filter((r) => r.tier === 'flagship');
  const rod =
    rodSetPool.length > 0
      ? rodSetPool[Math.floor(Math.random() * rodSetPool.length)]
      : flagshipRods.length > 0
      ? flagshipRods[Math.floor(Math.random() * flagshipRods.length)]
      : pickTopByPrice(RODS, 10);
  const useRodSet = Boolean(rodSet && rodSetPool.length > 0);
  const rodRarity: ItemRarity = useRodSet ? 'set' : 'unique';
  const rodStats = rollGoldfishGearStats(uniqueCount, useRodSet);
  working = addGearInstance(working, 'rod', rod.id, {
    rarity: rodRarity,
    setId: useRodSet ? rodSet!.id : undefined,
    stats: rodStats,
    source: 'lootbox',
  }).profile;
  bundle.push({
    kind: 'rod',
    name: rod.name,
    subtitle: `${rod.brand} · ${rod.variantLabel}`,
    rarity: rodRarity,
    setId: useRodSet ? rodSet!.id : undefined,
    qty: 1,
    gearStats: rodStats,
  });

  // 2) High-tier Reel
  const reelSet = pickSet();
  const reelSetPool = reelSet ? REELS.filter((r) => doesReelMatchSet(r, reelSet)) : [];
  const flagshipReels = REELS.filter((r) => r.tier === 'flagship');
  const reel =
    reelSetPool.length > 0
      ? reelSetPool[Math.floor(Math.random() * reelSetPool.length)]
      : flagshipReels.length > 0
      ? flagshipReels[Math.floor(Math.random() * flagshipReels.length)]
      : pickTopByPrice(REELS, 10);
  const useReelSet = Boolean(reelSet && reelSetPool.length > 0);
  const reelRarity: ItemRarity = useReelSet ? 'set' : 'unique';
  const reelStats = rollGoldfishGearStats(uniqueCount, useReelSet);
  working = addGearInstance(working, 'reel', reel.id, {
    rarity: reelRarity,
    setId: useReelSet ? reelSet!.id : undefined,
    stats: reelStats,
    source: 'lootbox',
  }).profile;
  bundle.push({
    kind: 'reel',
    name: reel.name,
    subtitle: `${reel.brand} · Size ${reel.size}`,
    rarity: reelRarity,
    setId: useReelSet ? reelSet!.id : undefined,
    qty: 1,
    gearStats: reelStats,
  });

  // 3) High-tier Braid
  const braidSet = pickSet();
  const braidSetPool = braidSet ? BRAIDS.filter((b) => braidSet.braidIds.includes(b.id)) : [];
  const flagshipBraids = BRAIDS.filter((b) => b.tier === 'flagship');
  const braid =
    braidSetPool.length > 0
      ? braidSetPool[Math.floor(Math.random() * braidSetPool.length)]
      : flagshipBraids.length > 0
      ? flagshipBraids[Math.floor(Math.random() * flagshipBraids.length)]
      : pickTopByPrice(BRAIDS, 8);
  const useBraidSet = Boolean(braidSet && braidSetPool.length > 0);
  const braidRarity: ItemRarity = useBraidSet ? 'set' : 'unique';
  const braidStats = rollGoldfishBraidStats(uniqueCount, useBraidSet);
  working = addBraidInstance(working, braid.id, {
    rarity: braidRarity,
    setId: useBraidSet ? braidSet!.id : undefined,
    stats: braidStats,
    source: 'lootbox',
  }).profile;
  bundle.push({
    kind: 'braid',
    name: `${braid.brand} ${braid.label}`,
    subtitle: `PE #${braid.pe} · ${braid.breakKg}kg`,
    rarity: braidRarity,
    setId: useBraidSet ? braidSet!.id : undefined,
    qty: 1,
    braidStats,
  });

  // 4–6) 1 High-tier Softbait + 1 High-tier Hardbait + 1 High-tier Spoon
  const lureSpecs: Array<{ cat: 'softbait' | 'hardbait' | 'spoon'; topN: number }> = [
    { cat: 'softbait', topN: 12 },
    { cat: 'hardbait', topN: 12 },
    { cat: 'spoon', topN: 4 },
  ];
  for (const { cat, topN } of lureSpecs) {
    const lSet = pickSet();
    const catLures = LURES.filter((l) => l.category === cat);
    const lSetPool = lSet
      ? catLures.filter((l) => lSet.lureGroups.includes(l.modelGroup))
      : [];
    const lure =
      lSetPool.length > 0
        ? lSetPool[Math.floor(Math.random() * lSetPool.length)]
        : pickTopByPrice(catLures, topN);
    const colors = getColorsForCategory(lure.category);
    const chosenColor =
      colors[Math.floor(Math.random() * colors.length)] ?? getLureColorById(lure.defaultColorId);
    const useLureSet = Boolean(lSet && lSetPool.length > 0);
    const lRarity: ItemRarity = useLureSet ? 'set' : 'unique';
    const lStats = rollGoldfishLureStats(uniqueCount, lure, useLureSet);
    const qty = lure.category === 'softbait' ? lure.packSize : 1;
    working = addSpecialLureStack(
      working,
      lure.id,
      chosenColor.id,
      qty,
      lRarity,
      lStats,
      useLureSet ? lSet!.id : undefined
    ).profile;
    bundle.push({
      kind: cat,
      name: lure.name,
      subtitle: `${chosenColor.name}${qty > 1 ? ` · ×${qty}` : ''}`,
      rarity: lRarity,
      setId: useLureSet ? lSet!.id : undefined,
      qty,
      lureStats: lStats,
    });
  }

  return {
    profile: working,
    drops: { foundKey: true, keysFound, goldfishBundle: bundle },
  };
}

export const GIANT_DROP_MIN_LENGTH_CM = 150;
export const GIANT_DROP_MIN_WEIGHT_KG = 20;
export const GIANT_DROP_MAX_COUNT = 10;

const FINESSE_SPECIES = new Set<FishSpeciesId>([
  'small_perch',
  'big_perch',
  'crucian_carp',
  'common_roach',
  'european_chub',
  'tench',
  'brown_trout',
  'asp',
]);

const FINESSE_SET_IDS = new Set<GearSetId>([
  'set_nano_grandmaster',
  'set_perch_monarch',
  'set_marsh_tench',
  'set_tournament_blitz',
  'set_storm_breaker',
  'set_evergreen_sovereign',
  'set_mythic_seeker',
  'set_stream_trout',
  'set_silver_torpedo',
  'set_gilded_fortune',
]);

const HEAVY_SET_IDS = new Set<GearSetId>([
  'set_apex_leviathan',
  'set_ambush_stalker',
  'set_carp_sovereign',
  'set_zephyr_overlord',
  'set_abyssal_zander',
  'set_topwater_phantom',
  'set_apex_surface',
  'set_mythic_seeker',
]);

export function computeGiantFishDropCount(lengthCm: number, weightKg: number): number {
  if (lengthCm <= GIANT_DROP_MIN_LENGTH_CM && weightKg <= GIANT_DROP_MIN_WEIGHT_KG) {
    return 0;
  }
  const lenExcess = Math.max(0, Math.min(1, (lengthCm - GIANT_DROP_MIN_LENGTH_CM) / 135));
  const wtExcess = Math.max(0, Math.min(1, (weightKg - GIANT_DROP_MIN_WEIGHT_KG) / 115));
  const combined = Math.min(
    1,
    0.55 * Math.max(lenExcess, wtExcess) + 0.45 * ((lenExcess + wtExcess) * 0.5)
  );
  const curved = Math.pow(combined, 0.72);
  return Math.max(
    1,
    Math.min(GIANT_DROP_MAX_COUNT, Math.round(1 + curved * (GIANT_DROP_MAX_COUNT - 1)))
  );
}

function pickBiasedSet(tierId: LootboxTierId, preferSetIds: Set<GearSetId>, biasChance: number): GearSetDef | null {
  if (Math.random() < biasChance) {
    const setTier: 'budget' | 'mid' | 'flagship' =
      tierId === 'unique' ? 'flagship' : tierId === 'rare' ? 'mid' : 'budget';
    const preferred = getSetsForTier(setTier).filter((s) => preferSetIds.has(s.id));
    const fallback = preferred.length > 0
      ? preferred
      : Array.from(preferSetIds).map((id) => GEAR_SETS[id]).filter(Boolean);
    if (fallback.length > 0) {
      return fallback[Math.floor(Math.random() * fallback.length)];
    }
  }
  return pickSetForLootbox(tierId);
}

function ascendDropRarity(rarity: ItemRarity): ItemRarity {
  if (rarity === 'basic') return 'uncommon';
  if (rarity === 'uncommon') return 'rare';
  if (rarity === 'rare') return 'unique';
  return rarity;
}

function rollWeightedBundleDrops(
  profile: PlayerProfile,
  count: number,
  opts: {
    tierId: LootboxTierId;
    setChance: number;
    uniqueChance: number;
    rareChance: number;
    mode: 'heavy' | 'finesse' | 'balanced';
    preferTopHalfLures: boolean;
    ascendRarity?: boolean;
  }
): { profile: PlayerProfile; drops: CatchLootDropEntry[] } {
  const { tierId, setChance, uniqueChance, rareChance, mode, preferTopHalfLures, ascendRarity } = opts;
  const rollDropRarity = (): ItemRarity => {
    const r = Math.random();
    const base: ItemRarity =
      r < uniqueChance ? 'unique' : r < uniqueChance + rareChance ? 'rare' : 'uncommon';
    return ascendRarity ? ascendDropRarity(base) : base;
  };

  let working = profile;
  const drops: CatchLootDropEntry[] = [];
  const biasChance = mode === 'finesse' ? 0.85 : mode === 'heavy' ? 0.78 : 0;

  for (let i = 0; i < count; i++) {
    const catRoll = Math.random();
    const kind: CatchLootDropEntry['kind'] =
      catRoll < 0.14
        ? 'rod'
        : catRoll < 0.28
        ? 'reel'
        : catRoll < 0.44
        ? 'braid'
        : catRoll < 0.66
        ? 'softbait'
        : catRoll < 0.86
        ? 'hardbait'
        : 'spoon';

    const pickedSet =
      Math.random() < setChance
        ? mode === 'finesse'
          ? pickBiasedSet(tierId, FINESSE_SET_IDS, biasChance)
          : mode === 'heavy'
          ? pickBiasedSet(tierId, HEAVY_SET_IDS, biasChance)
          : pickSetForLootbox(tierId)
        : null;

    if (kind === 'rod') {
      const rodPool = pickedSet
        ? RODS.filter((r) => doesRodMatchSet(r, pickedSet))
        : [];
      const biasedRods =
        mode === 'finesse' && Math.random() < biasChance
          ? RODS.filter((r) => r.maxTestG <= 12)
          : mode === 'heavy' && Math.random() < biasChance
          ? RODS.filter((r) => r.maxTestG >= 20)
          : RODS;
      const rod =
        rodPool.length > 0
          ? rodPool[Math.floor(Math.random() * rodPool.length)]
          : pickWeightedGear(biasedRods.length > 0 ? biasedRods : RODS, tierId);
      const useSet = Boolean(pickedSet && rodPool.length > 0);
      const rarity: ItemRarity = useSet ? 'set' : rollDropRarity();
      const setId = useSet ? pickedSet!.id : undefined;
      const stats = useSet ? rollSetItemStatsForGear() : rollGearStatsForRarity(rarity);
      working = addGearInstance(working, 'rod', rod.id, {
        rarity,
        setId,
        stats,
        source: 'lootbox',
      }).profile;
      drops.push({
        kind: 'rod',
        name: rod.name,
        subtitle: `${rod.brand} · ${rod.variantLabel}`,
        rarity,
        setId,
        qty: 1,
        gearStats: stats,
      });
    } else if (kind === 'reel') {
      const reelPool = pickedSet
        ? REELS.filter((r) => doesReelMatchSet(r, pickedSet))
        : [];
      const biasedReels =
        mode === 'finesse' && Math.random() < biasChance
          ? REELS.filter((r) => r.size <= 2500)
          : mode === 'heavy' && Math.random() < biasChance
          ? REELS.filter((r) => r.size >= 3000)
          : REELS;
      const reel =
        reelPool.length > 0
          ? reelPool[Math.floor(Math.random() * reelPool.length)]
          : pickWeightedGear(biasedReels.length > 0 ? biasedReels : REELS, tierId);
      const useSet = Boolean(pickedSet && reelPool.length > 0);
      const rarity: ItemRarity = useSet ? 'set' : rollDropRarity();
      const setId = useSet ? pickedSet!.id : undefined;
      const stats = useSet ? rollSetItemStatsForGear() : rollGearStatsForRarity(rarity);
      working = addGearInstance(working, 'reel', reel.id, {
        rarity,
        setId,
        stats,
        source: 'lootbox',
      }).profile;
      drops.push({
        kind: 'reel',
        name: reel.name,
        subtitle: `${reel.brand} · Size ${reel.size}`,
        rarity,
        setId,
        qty: 1,
        gearStats: stats,
      });
    } else if (kind === 'braid') {
      const braidPool = pickedSet
        ? BRAIDS.filter((b) => pickedSet.braidIds.includes(b.id))
        : [];
      const biasedBraids =
        mode === 'finesse' && Math.random() < biasChance
          ? BRAIDS.filter((b) => b.pe <= 0.6)
          : mode === 'heavy' && Math.random() < biasChance
          ? BRAIDS.filter((b) => b.pe >= 1.0)
          : BRAIDS;
      const braid =
        braidPool.length > 0
          ? braidPool[Math.floor(Math.random() * braidPool.length)]
          : pickWeightedGear(biasedBraids.length > 0 ? biasedBraids : BRAIDS, tierId);
      const useSet = Boolean(pickedSet && braidPool.length > 0);
      const rarity: ItemRarity = useSet ? 'set' : rollDropRarity();
      const setId = useSet ? pickedSet!.id : undefined;
      const stats = useSet ? rollSetItemStatsForBraid() : rollBraidStatsForRarity(rarity);
      working = addBraidInstance(working, braid.id, {
        rarity,
        setId,
        stats,
        source: 'lootbox',
      }).profile;
      drops.push({
        kind: 'braid',
        name: `${braid.brand} ${braid.label}`,
        subtitle: `PE #${braid.pe} · ${braid.breakKg}kg`,
        rarity,
        setId,
        qty: 1,
        braidStats: stats,
      });
    } else {
      const rawCatLures = LURES.filter((l) => l.category === kind);
      const catLures =
        mode === 'finesse' && Math.random() < biasChance
          ? rawCatLures.filter((l) => l.lengthMm <= 85)
          : mode === 'heavy' && Math.random() < biasChance
          ? rawCatLures.filter((l) => l.lengthMm >= 75 || l.weightG >= 10)
          : rawCatLures;
      const effCatLures = catLures.length > 0 ? catLures : rawCatLures;
      const lSetPool = pickedSet
        ? rawCatLures.filter((l) => pickedSet.lureGroups.includes(l.modelGroup))
        : [];
      let lure: LureSpec;
      if (lSetPool.length > 0) {
        lure = lSetPool[Math.floor(Math.random() * lSetPool.length)];
      } else if (preferTopHalfLures && Math.random() < 0.65 && effCatLures.length > 1) {
        const sorted = [...effCatLures].sort((a, b) => b.priceFc - a.priceFc);
        const topHalf = sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 2)));
        lure = topHalf[Math.floor(Math.random() * topHalf.length)];
      } else {
        lure = effCatLures[Math.floor(Math.random() * effCatLures.length)] ?? LURES[0];
      }
      const colors = getColorsForCategory(lure.category);
      const chosenColor =
        colors[Math.floor(Math.random() * colors.length)] ?? getLureColorById(lure.defaultColorId);
      const useSet = Boolean(pickedSet && lSetPool.length > 0);
      const rarity: ItemRarity = useSet ? 'set' : rollDropRarity();
      const setId = useSet ? pickedSet!.id : undefined;
      const stats = useSet ? rollSetItemStatsForLure() : rollLureStatsForRarity(rarity, lure);
      const qty = lure.category === 'softbait' ? lure.packSize : 1;
      working = addSpecialLureStack(
        working,
        lure.id,
        chosenColor.id,
        qty,
        rarity,
        stats,
        setId
      ).profile;
      drops.push({
        kind,
        name: lure.name,
        subtitle: `${chosenColor.name}${qty > 1 ? ` · ×${qty}` : ''}`,
        rarity,
        setId,
        qty,
        lureStats: stats,
      });
    }
  }

  const rarityRank: Record<ItemRarity, number> = {
    mythic: 5,
    set: 4,
    unique: 3,
    rare: 2,
    uncommon: 1,
    basic: 0,
  };
  drops.sort(
    (a, b) =>
      (rarityRank[b.setId ? 'set' : b.rarity] ?? 0) -
      (rarityRank[a.setId ? 'set' : a.rarity] ?? 0)
  );

  return { profile: working, drops };
}

function rollGiantFishAdditionalDrops(
  profile: PlayerProfile,
  lengthCm: number,
  weightKg: number,
  rpgBonuses?: AggregatedRpgBonuses
): { profile: PlayerProfile; drops: CatchLootDropEntry[] } {
  const baseCount = computeGiantFishDropCount(lengthCm, weightKg);
  if (baseCount <= 0) {
    return { profile, drops: [] };
  }
  const extraCount = rpgBonuses?.mythicDoubleRewards
    ? Math.max(1, Math.min(3, Math.ceil(baseCount * 0.5)))
    : 0;
  const setExtra = rpgBonuses?.setExtraSpecimenDrop ? 1 : 0;
  const count = baseCount + extraCount + setExtra;

  const giantScore = (baseCount - 1) / (GIANT_DROP_MAX_COUNT - 1);
  const rawSetChance = 0.08 + giantScore * 0.14;
  return rollWeightedBundleDrops(profile, count, {
    tierId: giantScore >= 0.65 ? 'unique' : giantScore >= 0.25 ? 'rare' : 'uncommon',
    setChance: rpgBonuses?.mythicRarityAscend ? Math.min(0.55, rawSetChance * 2) : rawSetChance,
    uniqueChance: 0.14 + giantScore * 0.38,
    rareChance: 0.42 + giantScore * 0.06,
    mode: 'heavy',
    preferTopHalfLures: giantScore >= 0.3,
    ascendRarity: Boolean(rpgBonuses?.mythicRarityAscend),
  });
}

function rollSpecimenTrophyDrops(
  profile: PlayerProfile,
  speciesId: FishSpeciesId,
  lengthCm: number,
  sizeCategory?: FishSizeCategory,
  rpgBonuses?: AggregatedRpgBonuses
): { profile: PlayerProfile; drops: CatchLootDropEntry[] } {
  if (speciesId === 'small_perch' || speciesId === 'small_pike') {
    return { profile, drops: [] };
  }
  const tier = sizeCategory ?? getFishSizeCategory(speciesId, lengthCm);
  if (tier !== 'trophy') {
    return { profile, drops: [] };
  }
  const trophyBand = FISH_SIZE_TIERS[speciesId]?.trophy;
  const trophyFrac = trophyBand
    ? Math.max(
        0,
        Math.min(
          1,
          (lengthCm - trophyBand.minLengthCm) /
            Math.max(1, trophyBand.maxLengthCm - trophyBand.minLengthCm)
        )
      )
    : 0.5;
  const baseCount = trophyFrac >= 0.85 ? 3 : trophyFrac >= 0.5 ? 2 : 1;
  const setExtra = rpgBonuses?.setExtraSpecimenDrop ? 1 : 0;
  const count =
    (rpgBonuses?.mythicDoubleRewards
      ? baseCount + Math.max(1, Math.min(3, Math.ceil(baseCount * 0.5)))
      : baseCount) + setExtra;
  const isFinesse = FINESSE_SPECIES.has(speciesId);
  const isHeavy =
    speciesId === 'large_pike' ||
    speciesId === 'wels_catfish' ||
    speciesId === 'zander';
  const rawSetChance = trophyFrac >= 0.85 ? 0.28 : trophyFrac >= 0.5 ? 0.22 : 0.16;
  return rollWeightedBundleDrops(profile, count, {
    tierId: trophyFrac >= 0.5 ? 'unique' : 'rare',
    setChance: rpgBonuses?.mythicRarityAscend ? Math.min(0.55, rawSetChance * 2) : rawSetChance,
    uniqueChance: trophyFrac >= 0.85 ? 0.52 : trophyFrac >= 0.5 ? 0.42 : 0.28,
    rareChance: trophyFrac >= 0.85 ? 0.4 : 0.44,
    mode: isFinesse ? 'finesse' : isHeavy ? 'heavy' : 'balanced',
    preferTopHalfLures: true,
    ascendRarity: Boolean(rpgBonuses?.mythicRarityAscend),
  });
}

function rollGuaranteedMythicDrop(
  profile: PlayerProfile
): {
  profile: PlayerProfile;
  mythicRigDrop: NonNullable<CatchDropOutcome['mythicRigDrop']>;
} {
  const roll = Math.random();
  // 24% Mythic Rod | 24% Mythic Reel | 22% Mythic Braid | 15% Mythic Rig | 15% Mythic Leader
  if (roll < 0.24) {
    const perkId =
      MYTHIC_ROD_PERK_IDS[Math.floor(Math.random() * MYTHIC_ROD_PERK_IDS.length)];
    const pool = RODS.filter((r) => r.tier === 'flagship');
    const rod = pool[Math.floor(Math.random() * pool.length)] ?? RODS[RODS.length - 1];
    const stats = rollMythicChassisGearStats();
    const added = addGearInstance(profile, 'rod', rod.id, {
      rarity: 'mythic',
      mythicPerkId: perkId,
      stats,
      source: 'lootbox',
    });
    return {
      profile: added.profile,
      mythicRigDrop: {
        kind: 'rod',
        rigId: rod.id,
        name: rod.name,
        weightG: 0,
        perkId,
        instanceId: added.instance.instanceId,
      },
    };
  }
  if (roll < 0.48) {
    const perkId =
      MYTHIC_REEL_PERK_IDS[Math.floor(Math.random() * MYTHIC_REEL_PERK_IDS.length)];
    const pool = REELS.filter((r) => r.tier === 'flagship');
    const reel = pool[Math.floor(Math.random() * pool.length)] ?? REELS[REELS.length - 1];
    const stats = rollMythicChassisGearStats();
    const added = addGearInstance(profile, 'reel', reel.id, {
      rarity: 'mythic',
      mythicPerkId: perkId,
      stats,
      source: 'lootbox',
    });
    return {
      profile: added.profile,
      mythicRigDrop: {
        kind: 'reel',
        rigId: reel.id,
        name: reel.name,
        weightG: 0,
        perkId,
        instanceId: added.instance.instanceId,
      },
    };
  }
  if (roll < 0.70) {
    const perkId =
      MYTHIC_BRAID_PERK_IDS[Math.floor(Math.random() * MYTHIC_BRAID_PERK_IDS.length)];
    const pool = BRAIDS.filter((b) => b.tier === 'flagship');
    const braid = pool[Math.floor(Math.random() * pool.length)] ?? BRAIDS[BRAIDS.length - 1];
    const stats = rollMythicChassisBraidStats();
    const added = addBraidInstance(profile, braid.id, {
      rarity: 'mythic',
      mythicPerkId: perkId,
      stats,
      source: 'lootbox',
    });
    return {
      profile: added.profile,
      mythicRigDrop: {
        kind: 'braid',
        rigId: braid.id,
        name: `${braid.brand} ${braid.label}`,
        weightG: 0,
        perkId,
        instanceId: added.instance.instanceId,
      },
    };
  }
  if (roll < 0.85) {
    const perkId =
      MYTHIC_LEADER_STAT_IDS[Math.floor(Math.random() * MYTHIC_LEADER_STAT_IDS.length)];
    const heavyPerk = perkId === 'mythic_drag_50kg' || perkId === 'mythic_cast_200m';
    const leaderPool = LEADERS.filter(
      (l) => l.id !== 'none' && (!heavyPerk || l.breakKg >= 8)
    );
    const ld =
      leaderPool[Math.floor(Math.random() * leaderPool.length)] ??
      LEADERS.find((l) => l.id !== 'none')!;
    const added = addTerminalInstanceToInventory(
      profile,
      'leader',
      ld.id,
      'mythic',
      1,
      'lootbox',
      true,
      [{ id: perkId, value: 1 }]
    );
    return {
      profile: added.profile,
      mythicRigDrop: {
        kind: 'leader',
        rigId: ld.id,
        name: ld.name,
        weightG: 0,
        perkId,
        instanceId: added.instance.instanceId,
      },
    };
  }

  const perkId = MYTHIC_RIG_STAT_IDS[Math.floor(Math.random() * MYTHIC_RIG_STAT_IDS.length)];
  const heavyPerk = perkId === 'mythic_drag_50kg' || perkId === 'mythic_cast_200m';
  const rigPool = heavyPerk
    ? ['cheburashka', 'jighead', 'jig_rig', 'carolina', 'texas']
    : ['cheburashka', 'jighead', 'jig_rig', 'dropshot', 'carolina', 'texas', 'mormyshka_rig'];
  const pickedRigId = rigPool[Math.floor(Math.random() * rigPool.length)];
  const rg = RIGS.find((r) => r.id === pickedRigId) ?? RIGS[1];

  const weightPoolIds = heavyPerk
    ? ['w_10', 'w_14', 'w_20', 'w_28', 'w_40', 'w_60']
    : rg.id === 'mormyshka_rig'
    ? ['w_05', 'w_07', 'w_1', 'w_15', 'w_2']
    : ['w_15', 'w_2', 'w_35', 'w_5', 'w_7', 'w_10', 'w_14', 'w_20', 'w_28', 'w_40'];
  const pickedWeightId = weightPoolIds[Math.floor(Math.random() * weightPoolIds.length)];
  const wSpec =
    WEIGHTS.find((w) => w.id === pickedWeightId && w.grams > 0) ??
    getDefaultWeightForRig(rg.id);

  const added = addTerminalInstanceToInventory(
    profile,
    'rig',
    rg.id,
    'mythic',
    1,
    'lootbox',
    true,
    [{ id: perkId, value: 1 }],
    { weightId: wSpec.id, weightG: wSpec.grams }
  );

  return {
    profile: added.profile,
    mythicRigDrop: {
      kind: 'rig',
      rigId: rg.id,
      name: rg.name,
      weightG: wSpec.grams,
      perkId,
      instanceId: added.instance.instanceId,
    },
  };
}

function rollMythicRigDrop(
  profile: PlayerProfile,
  speciesId: FishSpeciesId,
  lengthCm: number,
  sizeCategory: FishSizeCategory,
  rpgBonuses?: AggregatedRpgBonuses
): {
  profile: PlayerProfile;
  mythicRigDrop?: CatchDropOutcome['mythicRigDrop'];
} {
  if (
    speciesId === 'small_perch' ||
    speciesId === 'small_pike' ||
    speciesId === 'goldfish' ||
    speciesId === 'santa_carpussy' ||
    sizeCategory !== 'trophy'
  ) {
    return { profile };
  }
  const sp = FISH_SPECIES[speciesId];
  const trophyBand = FISH_SIZE_TIERS[speciesId]?.trophy;
  if (!sp || !trophyBand) return { profile };

  const lenFrac = Math.max(
    0,
    Math.min(1, (lengthCm - sp.minLengthCm) / Math.max(1, sp.maxLengthCm - sp.minLengthCm))
  );
  const trophyFrac = Math.max(
    0,
    Math.min(
      1,
      (lengthCm - trophyBand.minLengthCm) /
        Math.max(1, trophyBand.maxLengthCm - trophyBand.minLengthCm)
    )
  );

  // Guaranteed Mythic drop on top 3% species record-breakers; scaling chance across trophy band
  const rawDropChance =
    lenFrac >= 0.97
      ? 1.0
      : trophyFrac >= 0.75
      ? 0.08 + ((lenFrac - 0.75) / Math.max(0.05, 0.22)) * 0.37
      : 0.025 + trophyFrac * 0.045;
  const dropChance = rawDropChance * (rpgBonuses?.setMythicSeeker2x ? 2.0 : 1.0);
  if (Math.random() >= Math.min(1, Math.max(0.025, dropChance))) {
    return { profile };
  }

  return rollGuaranteedMythicDrop(profile);
}

/**
 * Primary loot source: catching fish! Drop chances AND lure rarity scale directly
 * with both species tier AND specimen size within its species bracket.
 * Softbaits from fish drops always drop as a 10-pack!
 */
export function rollCatchLootDrops(
  profile: PlayerProfile,
  speciesId: FishSpeciesId,
  lengthCm: number,
  rpgBonuses?: AggregatedRpgBonuses,
  sizeCategory?: FishSizeCategory,
  weightKg = 0,
  eventModifiers?: { keyMult?: number; lootDropMult?: number }
): { profile: PlayerProfile; drops: CatchDropOutcome } {
  if (speciesId === 'goldfish') {
    return rollGoldfishJackpotDrops(profile, lengthCm);
  }
  if (speciesId === 'santa_carpussy') {
    const gfRes = rollGoldfishJackpotDrops(profile, lengthCm);
    const mythicRes = rollGuaranteedMythicDrop(gfRes.profile);
    return {
      profile: mythicRes.profile,
      drops: {
        ...gfRes.drops,
        mythicRigDrop: mythicRes.mythicRigDrop,
      },
    };
  }
  const sp = FISH_SPECIES[speciesId];
  const tier = sizeCategory ?? getFishSizeCategory(speciesId, lengthCm);
  const sizeFrac = Math.max(
    0,
    Math.min(1, (lengthCm - sp.minLengthCm) / Math.max(1, sp.maxLengthCm - sp.minLengthCm))
  );
  const lootDropMult = eventModifiers?.lootDropMult ?? 1.0;
  const keyMult =
    (1 + (rpgBonuses?.keyFinderPct ?? 0) / 100) *
    (rpgBonuses?.mythicKeySurge ? 2.0 : 1.0) *
    (eventModifiers?.keyMult ?? 1.0) *
    lootDropMult;
  const treasureMult =
    (1 + (rpgBonuses?.treasureMagnetPct ?? 0) / 100) *
    (rpgBonuses?.mythicDoubleRewards ? 1.85 : 1.0) *
    lootDropMult;
  const tierKeyBonus = tier === 'trophy' ? 0.16 : tier === 'big' ? 0.04 : 0;
  const tierLureBonus = tier === 'trophy' ? 0.09 : tier === 'big' ? 0.025 : 0;

  const baseKeyChance =
    (speciesId === 'wels_catfish'
      ? 0.72 + sizeFrac * 0.23
      : speciesId === 'common_carp' || speciesId === 'grass_carp'
      ? 0.50 + sizeFrac * 0.35
      : speciesId === 'crucian_carp' || speciesId === 'tench'
      ? 0.36 + sizeFrac * 0.34
      : speciesId === 'brown_trout' || speciesId === 'asp'
      ? 0.30 + sizeFrac * 0.32
      : speciesId === 'large_pike'
      ? 0.32 + sizeFrac * 0.36
      : speciesId === 'zander'
      ? 0.18 + sizeFrac * 0.26
      : speciesId === 'small_pike'
      ? 0.16 + sizeFrac * 0.20
      : speciesId === 'big_perch'
      ? 0.14 + sizeFrac * 0.24
      : speciesId === 'european_chub'
      ? 0.09 + sizeFrac * 0.16
      : 0.05 + sizeFrac * 0.09) + tierKeyBonus;

  const baseLureChance =
    (speciesId === 'wels_catfish'
      ? 0.38 + sizeFrac * 0.25
      : speciesId === 'common_carp' || speciesId === 'grass_carp'
      ? 0.24 + sizeFrac * 0.22
      : speciesId === 'crucian_carp' || speciesId === 'tench'
      ? 0.16 + sizeFrac * 0.18
      : speciesId === 'brown_trout' || speciesId === 'asp'
      ? 0.14 + sizeFrac * 0.18
      : speciesId === 'large_pike'
      ? 0.12 + sizeFrac * 0.18
      : speciesId === 'zander'
      ? 0.07 + sizeFrac * 0.12
      : speciesId === 'small_pike'
      ? 0.06 + sizeFrac * 0.09
      : speciesId === 'big_perch'
      ? 0.05 + sizeFrac * 0.11
      : speciesId === 'european_chub'
      ? 0.03 + sizeFrac * 0.07
      : 0.015 + sizeFrac * 0.04) + tierLureBonus;

  let working = profile;
  let keysFound = 0;
  let bonusLure: CatchDropOutcome['bonusLure'];

  if (Math.random() < Math.min(rpgBonuses?.mythicKeySurge ? 0.98 : 0.95, baseKeyChance * keyMult)) {
    const baseDoubleRoll =
      speciesId === 'wels_catfish'
        ? 0.55
        : speciesId === 'common_carp' || speciesId === 'grass_carp'
        ? sizeFrac >= 0.55
          ? 0.35
          : 0
        : speciesId === 'crucian_carp'
        ? sizeFrac >= 0.75
          ? 0.2
          : 0
        : (speciesId === 'large_pike' && sizeFrac >= 0.72) ||
          (speciesId === 'big_perch' && sizeFrac >= 0.85)
        ? 0.25
        : 0;
    const doubleRollChance = tier === 'trophy' ? Math.max(baseDoubleRoll, 0.35) : baseDoubleRoll;
    const trophyDouble = doubleRollChance > 0 && Math.random() < doubleRollChance;
    keysFound = trophyDouble ? 2 : 1;

    // Key Finder % (e.g. Apex Leviathan +50% Keys, Gilded Fortune, gear rolls) also grants
    // extra key quantity so high-tier key builds still scale once drop chance nears the cap.
    const kfPct = Math.max(0, rpgBonuses?.keyFinderPct ?? 0);
    if (kfPct > 0) {
      const guaranteedExtra = Math.floor(kfPct / 100);
      const fracExtra = (kfPct % 100) / 100;
      keysFound += guaranteedExtra + (Math.random() < fracExtra ? 1 : 0);
    }
    if (rpgBonuses?.mythicKeySurge) {
      keysFound += 1;
    }
    if (rpgBonuses?.mythicDoubleRewards) {
      keysFound *= 2;
    }
    const eventKeyMult = eventModifiers?.keyMult ?? 1.0;
    if (eventKeyMult > 1.0) {
      keysFound = Math.max(keysFound + 1, Math.round(keysFound * eventKeyMult));
    }
    working = addLootboxKeys(working, keysFound);
  }

  if (Math.random() < Math.min(rpgBonuses?.mythicDoubleRewards ? 0.9 : 0.65, baseLureChance * treasureMult)) {
    const lureTierHint: LootboxTierId =
      speciesId === 'wels_catfish' || speciesId === 'large_pike' || tier === 'trophy'
        ? 'unique'
        : speciesId === 'zander' || speciesId === 'big_perch' || tier === 'big'
        ? 'rare'
        : 'uncommon';
    const lure = pickWeightedLootLure(lureTierHint);
    const colors = getColorsForCategory(lure.category);
    const chosenColor = colors[Math.floor(Math.random() * colors.length)] ?? getLureColorById(lure.defaultColorId);
    const r = Math.random();
    const uniqueChance =
      (speciesId === 'wels_catfish'
        ? 0.22 + sizeFrac * 0.35
        : speciesId === 'common_carp' || speciesId === 'grass_carp'
        ? 0.12 + sizeFrac * 0.28
        : speciesId === 'crucian_carp'
        ? 0.06 + sizeFrac * 0.18
        : speciesId === 'large_pike'
        ? 0.08 + sizeFrac * 0.24
        : speciesId === 'zander' || speciesId === 'small_pike' || speciesId === 'big_perch'
        ? 0.02 + sizeFrac * 0.14
        : speciesId === 'european_chub'
        ? 0.015 + sizeFrac * 0.09
        : 0.005 + sizeFrac * 0.045) + (tier === 'trophy' ? 0.12 : 0);
    const rareChance =
      (speciesId === 'wels_catfish'
        ? 0.42 + sizeFrac * 0.28
        : speciesId === 'common_carp' || speciesId === 'grass_carp'
        ? 0.38 + sizeFrac * 0.28
        : speciesId === 'crucian_carp'
        ? 0.30 + sizeFrac * 0.28
        : speciesId === 'large_pike'
        ? 0.32 + sizeFrac * 0.28
        : speciesId === 'zander' || speciesId === 'small_pike' || speciesId === 'big_perch'
        ? 0.20 + sizeFrac * 0.32
        : speciesId === 'european_chub'
        ? 0.16 + sizeFrac * 0.28
        : 0.10 + sizeFrac * 0.25) + (tier === 'trophy' ? 0.1 : 0);
    const rawRarity: ItemRarity =
      r < uniqueChance ? 'unique' : r < uniqueChance + rareChance ? 'rare' : 'uncommon';
    const rarity: ItemRarity = rpgBonuses?.mythicRarityAscend
      ? ascendDropRarity(rawRarity)
      : rawRarity;
    const stats = rollLureStatsForRarity(rarity, lure);
    const baseQty = lure.category === 'softbait' ? lure.packSize : 1;
    const qty =
      rpgBonuses?.mythicDoubleRewards && lure.category === 'softbait' ? baseQty * 2 : baseQty;
    const added = addSpecialLureStack(working, lure.id, chosenColor.id, qty, rarity, stats);
    working = added.profile;
    bonusLure = {
      lure,
      colorId: chosenColor.id,
      colorName: chosenColor.name,
      qty,
      rarity,
      stats,
      stackKey: added.stackKey,
    };
  }

  const giantRes = rollGiantFishAdditionalDrops(working, lengthCm, weightKg, rpgBonuses);
  working = giantRes.profile;
  const specimenRes =
    giantRes.drops.length === 0
      ? rollSpecimenTrophyDrops(working, speciesId, lengthCm, tier, rpgBonuses)
      : { profile: working, drops: [] };
  working = specimenRes.profile;
  const mythicRes = rollMythicRigDrop(working, speciesId, lengthCm, tier, rpgBonuses);
  working = mythicRes.profile;

  return {
    profile: working,
    drops: {
      foundKey: keysFound > 0,
      keysFound,
      bonusLure,
      giantDrops: giantRes.drops.length > 0 ? giantRes.drops : undefined,
      specimenDrops: specimenRes.drops.length > 0 ? specimenRes.drops : undefined,
      mythicRigDrop: mythicRes.mythicRigDrop,
    },
  };
}

export function addWeightToInventory(
  profile: PlayerProfile,
  weightId: string,
  qtyToAdd: number = SINKER_PACK_SIZE,
  markNew = true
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
  const nextProf: PlayerProfile = {
    ...profile,
    ownedWeights,
    weightStock: baseStock,
    sinkerSupplyVersion: SINKER_SUPPLY_VERSION,
    updatedAt: Date.now(),
  };
  return markNew && qtyToAdd > 0 ? markItemNew(nextProf, 'weight', weightId) : nextProf;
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

const RARITY_RANK_TERM: Record<ItemRarity, number> = {
  basic: 0,
  uncommon: 1,
  rare: 2,
  unique: 3,
  set: 4,
  mythic: 5,
};

export function generateTerminalInstanceId(kind: 'leader' | 'rig'): string {
  return makeInstanceId(kind === 'leader' ? 'ldr' : 'rig');
}

export function syncTerminalFieldsFromInstances(
  profile: PlayerProfile,
  leaderInstances: OwnedTerminalInstance[],
  rigInstances: OwnedTerminalInstance[]
): PlayerProfile {
  const cleanLeaders = leaderInstances.filter((i) => i.qty > 0 && i.baseId !== 'none');
  const cleanRigs = rigInstances.filter((i) => i.qty > 0 && i.baseId !== 'direct');

  const leaderStock: Record<string, number> = {};
  const leaderDurability: Record<string, number> = {};
  for (const inst of cleanLeaders) {
    leaderStock[inst.baseId] = (leaderStock[inst.baseId] ?? 0) + inst.qty;
    if (typeof leaderDurability[inst.baseId] !== 'number' || inst.durability > leaderDurability[inst.baseId]) {
      leaderDurability[inst.baseId] = inst.durability;
    }
  }
  const rigStock: Record<string, number> = {};
  const rigDurability: Record<string, number> = {};
  for (const inst of cleanRigs) {
    rigStock[inst.baseId] = (rigStock[inst.baseId] ?? 0) + inst.qty;
    if (typeof rigDurability[inst.baseId] !== 'number' || inst.durability > rigDurability[inst.baseId]) {
      rigDurability[inst.baseId] = inst.durability;
    }
  }

  return {
    ...profile,
    leaderInstances: cleanLeaders,
    rigInstances: cleanRigs,
    leaderStock,
    leaderDurability,
    ownedLeaders: ['none', ...Object.keys(leaderStock)],
    rigStock,
    rigDurability,
    ownedRigs: ['direct', ...Object.keys(rigStock)],
    terminalSupplyVersion: TERMINAL_SUPPLY_VERSION,
  };
}

export function getLeaderInstanceById(
  profile: PlayerProfile | null | undefined,
  instanceId?: string,
  fallbackBaseId?: string
): OwnedTerminalInstance | undefined {
  if (!profile?.leaderInstances?.length) return undefined;
  if (instanceId) {
    const exact = profile.leaderInstances.find((i) => i.instanceId === instanceId && i.qty > 0);
    if (exact && (!fallbackBaseId || exact.baseId === fallbackBaseId)) return exact;
  }
  if (fallbackBaseId && fallbackBaseId !== 'none') {
    const matches = profile.leaderInstances
      .filter((i) => i.baseId === fallbackBaseId && i.qty > 0)
      .sort((a, b) => (RARITY_RANK_TERM[b.rarity] ?? 0) - (RARITY_RANK_TERM[a.rarity] ?? 0));
    return matches[0];
  }
  return undefined;
}

export function getRigInstanceById(
  profile: PlayerProfile | null | undefined,
  instanceId?: string,
  fallbackBaseId?: string
): OwnedTerminalInstance | undefined {
  if (!profile?.rigInstances?.length) return undefined;
  if (instanceId) {
    const exact = profile.rigInstances.find((i) => i.instanceId === instanceId && i.qty > 0);
    if (exact && (!fallbackBaseId || exact.baseId === fallbackBaseId)) return exact;
  }
  if (fallbackBaseId && fallbackBaseId !== 'direct') {
    const matches = profile.rigInstances
      .filter((i) => i.baseId === fallbackBaseId && i.qty > 0)
      .sort((a, b) => (RARITY_RANK_TERM[b.rarity] ?? 0) - (RARITY_RANK_TERM[a.rarity] ?? 0));
    return matches[0];
  }
  return undefined;
}

export function addTerminalInstanceToInventory(
  profile: PlayerProfile,
  kind: 'leader' | 'rig',
  baseId: string,
  rarity: ItemRarity,
  qtyToAdd?: number,
  source: OwnedTerminalInstance['source'] = 'shop',
  markNew = true,
  preRolledStats?: RolledTerminalStat[],
  extra?: { weightId?: string; weightG?: number; durability?: number; instanceId?: string }
): { profile: PlayerProfile; instance: OwnedTerminalInstance } {
  const isLeader = kind === 'leader';
  const specPack = isLeader
    ? LEADERS.find((l) => l.id === baseId)?.packSize ?? LEADER_PACK_SIZE
    : RIGS.find((r) => r.id === baseId)?.packSize ?? RIG_PACK_SIZE;
  const addQty = Math.max(1, qtyToAdd ?? specPack);
  const stats = preRolledStats ?? [];
  const curLeaders = [...(profile.leaderInstances ?? [])];
  const curRigs = [...(profile.rigInstances ?? [])];
  const list = isLeader ? curLeaders : curRigs;

  const resolvedW = !isLeader
    ? (extra?.weightId
        ? WEIGHTS.find((w) => w.id === extra.weightId && w.grams > 0)
        : undefined) ?? getDefaultWeightForRig(baseId)
    : undefined;

  // Stack ONLY plain basic shop packs onto existing basic 0-stat instance (matching weight for rigs).
  // Every rolled/rare/unique/weighted lootbox drop ALWAYS gets its own separate RPG instance card!
  if (rarity === 'basic' && stats.length === 0 && source === 'shop') {
    const existingIdx = list.findIndex((i) =>
      isLeader
        ? i.baseId === baseId && i.rarity === 'basic' && i.stats.length === 0
        : i.baseId === baseId &&
          i.rarity === 'basic' &&
          i.stats.length === 0 &&
          i.weightId === resolvedW!.id
    );
    if (existingIdx >= 0) {
      const updatedInst: OwnedTerminalInstance = {
        ...list[existingIdx],
        qty: list[existingIdx].qty + addQty,
      };
      list[existingIdx] = updatedInst;
      const synced = syncTerminalFieldsFromInstances(
        { ...profile, terminalRpgVersion: TERMINAL_RPG_VERSION, updatedAt: Date.now() },
        curLeaders,
        curRigs
      );
      return {
        profile: markNew ? markItemNew(synced, kind, updatedInst.instanceId) : synced,
        instance: updatedInst,
      };
    }
  }

  const instance: OwnedTerminalInstance = {
    instanceId: extra?.instanceId || generateTerminalInstanceId(kind),
    baseId,
    kind,
    rarity,
    stats,
    qty: addQty,
    durability:
      typeof extra?.durability === 'number' && Number.isFinite(extra.durability)
        ? Math.max(1, Math.min(100, extra.durability))
        : 100,
    ...(resolvedW ? { weightId: resolvedW.id, weightG: resolvedW.grams } : {}),
    obtainedAt: Date.now(),
    source,
  };
  list.push(instance);
  const synced = syncTerminalFieldsFromInstances(
    { ...profile, terminalRpgVersion: TERMINAL_RPG_VERSION, updatedAt: Date.now() },
    curLeaders,
    curRigs
  );
  return {
    profile: markNew ? markItemNew(synced, kind, instance.instanceId) : synced,
    instance,
  };
}

export function addLeaderToInventory(
  profile: PlayerProfile,
  leaderId: string,
  qtyToAdd?: number,
  markNew = true
): PlayerProfile {
  if (leaderId === 'none') return profile;
  return addTerminalInstanceToInventory(
    profile,
    'leader',
    leaderId,
    'basic',
    qtyToAdd,
    'shop',
    markNew,
    []
  ).profile;
}

export function consumeOneLeaderUnit(
  profile: PlayerProfile,
  leaderId: string,
  instanceId?: string,
  opts?: { qty?: number; forceRemove?: boolean }
): { profile: PlayerProfile; remainingQty: number } {
  if (leaderId === 'none') return { profile, remainingQty: Infinity };
  const removeCount = Math.max(1, Math.floor(opts?.qty ?? 1));
  const forceRemove = Boolean(opts?.forceRemove);
  if (profile.leaderInstances) {
    const list = [...profile.leaderInstances];
    let idx = instanceId ? list.findIndex((i) => i.instanceId === instanceId && i.qty > 0) : -1;
    if (idx < 0) idx = list.findIndex((i) => i.baseId === leaderId && i.qty > 0);
    if (idx < 0) return { profile, remainingQty: 0 };
    const inst = list[idx];
    if (!forceRemove && (isMythicTerminalInstance(inst) || hasTerminalStat(inst.stats, 'term_indestructible'))) {
      return { profile, remainingQty: inst.qty };
    }
    const actualRemove = Math.min(inst.qty, removeCount);
    const remainingQty = Math.max(0, inst.qty - actualRemove);
    if (remainingQty === 0) {
      list.splice(idx, 1);
    } else {
      list[idx] = { ...inst, qty: remainingQty, durability: 100 };
    }
    return {
      profile: syncTerminalFieldsFromInstances(
        { ...profile, updatedAt: Date.now() },
        list,
        profile.rigInstances ?? []
      ),
      remainingQty,
    };
  }
  const baseStock: Record<string, number> = profile.leaderStock
    ? { ...profile.leaderStock }
    : Object.fromEntries(
        profile.ownedLeaders
          .filter((l) => l !== 'none')
          .map((l) => [l, LEADERS.find((x) => x.id === l)?.packSize ?? LEADER_PACK_SIZE])
      );
  const curQty = Math.max(0, baseStock[leaderId] ?? 0);
  if (curQty <= 0) return { profile, remainingQty: 0 };
  const remainingQty = Math.max(0, curQty - Math.min(curQty, removeCount));
  const baseDur: Record<string, number> = { ...(profile.leaderDurability ?? {}) };
  if (remainingQty === 0) {
    delete baseStock[leaderId];
    delete baseDur[leaderId];
  } else {
    baseStock[leaderId] = remainingQty;
    baseDur[leaderId] = 100;
  }
  const ownedLeaders =
    remainingQty === 0
      ? profile.ownedLeaders.filter((l) => l !== leaderId)
      : profile.ownedLeaders.includes(leaderId)
      ? profile.ownedLeaders
      : [...profile.ownedLeaders, leaderId];
  return {
    profile: {
      ...profile,
      ownedLeaders,
      leaderStock: baseStock,
      leaderDurability: baseDur,
      terminalSupplyVersion: TERMINAL_SUPPLY_VERSION,
      updatedAt: Date.now(),
    },
    remainingQty,
  };
}

export function damageLeaderDurability(
  profile: PlayerProfile,
  leaderId: string,
  rawDamage: number,
  instanceId?: string
): { profile: PlayerProfile; wornOut: boolean; newDurability: number; remainingQty: number } {
  if (leaderId === 'none' || rawDamage <= 0) {
    return { profile, wornOut: false, newDurability: 100, remainingQty: Infinity };
  }
  if (profile.leaderInstances) {
    const list = [...profile.leaderInstances];
    let idx = instanceId ? list.findIndex((i) => i.instanceId === instanceId && i.qty > 0) : -1;
    if (idx < 0) idx = list.findIndex((i) => i.baseId === leaderId && i.qty > 0);
    if (idx < 0) return { profile, wornOut: false, newDurability: 0, remainingQty: 0 };
    const inst = list[idx];
    if (isMythicTerminalInstance(inst) || hasTerminalStat(inst.stats, 'term_indestructible')) {
      return { profile, wornOut: false, newDurability: 100, remainingQty: inst.qty };
    }
    const spec = LEADERS.find((l) => l.id === leaderId);
    const wearMult = (spec?.wearResistMult ?? 1) / (1 + getTerminalStatValue(inst.stats, 'term_durability') / 100);
    const scaledDmg = Math.max(1, Math.round(rawDamage * wearMult));
    const nextDur = inst.durability - scaledDmg;
    if (nextDur <= 0) {
      const res = consumeOneLeaderUnit(profile, leaderId, inst.instanceId);
      return {
        profile: res.profile,
        wornOut: true,
        newDurability: res.remainingQty > 0 ? 100 : 0,
        remainingQty: res.remainingQty,
      };
    }
    list[idx] = { ...inst, durability: nextDur };
    return {
      profile: syncTerminalFieldsFromInstances(
        { ...profile, updatedAt: Date.now() },
        list,
        profile.rigInstances ?? []
      ),
      wornOut: false,
      newDurability: nextDur,
      remainingQty: inst.qty,
    };
  }
  const qty = getLeaderStockQty(profile, leaderId);
  if (qty <= 0) return { profile, wornOut: false, newDurability: 0, remainingQty: 0 };
  const spec = LEADERS.find((l) => l.id === leaderId);
  const scaledDmg = Math.max(1, Math.round(rawDamage * (spec?.wearResistMult ?? 1)));
  const curDur = getLeaderDurability(profile, leaderId);
  const nextDur = curDur - scaledDmg;
  if (nextDur <= 0) {
    const res = consumeOneLeaderUnit(profile, leaderId);
    return {
      profile: res.profile,
      wornOut: true,
      newDurability: res.remainingQty > 0 ? 100 : 0,
      remainingQty: res.remainingQty,
    };
  }
  return {
    profile: {
      ...profile,
      leaderDurability: {
        ...(profile.leaderDurability ?? {}),
        [leaderId]: nextDur,
      },
      terminalSupplyVersion: TERMINAL_SUPPLY_VERSION,
      updatedAt: Date.now(),
    },
    wornOut: false,
    newDurability: nextDur,
    remainingQty: qty,
  };
}

export function addRigToInventory(
  profile: PlayerProfile,
  rigId: string,
  qtyToAdd?: number,
  markNew = true,
  weightId?: string
): PlayerProfile {
  if (rigId === 'direct') return profile;
  const wSpec =
    (weightId ? WEIGHTS.find((w) => w.id === weightId && w.grams > 0) : undefined) ??
    getDefaultWeightForRig(rigId);
  return addTerminalInstanceToInventory(
    profile,
    'rig',
    rigId,
    'basic',
    qtyToAdd,
    'shop',
    markNew,
    [],
    { weightId: wSpec.id, weightG: wSpec.grams }
  ).profile;
}

export function consumeOneRigUnit(
  profile: PlayerProfile,
  rigId: string,
  instanceId?: string,
  opts?: { qty?: number; forceRemove?: boolean }
): { profile: PlayerProfile; remainingQty: number } {
  if (rigId === 'direct') return { profile, remainingQty: Infinity };
  const removeCount = Math.max(1, Math.floor(opts?.qty ?? 1));
  const forceRemove = Boolean(opts?.forceRemove);
  if (profile.rigInstances) {
    const list = [...profile.rigInstances];
    let idx = instanceId ? list.findIndex((i) => i.instanceId === instanceId && i.qty > 0) : -1;
    if (idx < 0) idx = list.findIndex((i) => i.baseId === rigId && i.qty > 0);
    if (idx < 0) return { profile, remainingQty: 0 };
    const inst = list[idx];
    if (!forceRemove && (isMythicTerminalInstance(inst) || hasTerminalStat(inst.stats, 'term_indestructible'))) {
      return { profile, remainingQty: inst.qty };
    }
    const actualRemove = Math.min(inst.qty, removeCount);
    const remainingQty = Math.max(0, inst.qty - actualRemove);
    if (remainingQty === 0) {
      list.splice(idx, 1);
    } else {
      list[idx] = { ...inst, qty: remainingQty, durability: 100 };
    }
    return {
      profile: syncTerminalFieldsFromInstances(
        { ...profile, updatedAt: Date.now() },
        profile.leaderInstances ?? [],
        list
      ),
      remainingQty,
    };
  }
  const baseStock: Record<string, number> = profile.rigStock
    ? { ...profile.rigStock }
    : Object.fromEntries(
        profile.ownedRigs
          .filter((r) => r !== 'direct')
          .map((r) => [r, RIGS.find((x) => x.id === r)?.packSize ?? RIG_PACK_SIZE])
      );
  const curQty = Math.max(0, baseStock[rigId] ?? 0);
  if (curQty <= 0) return { profile, remainingQty: 0 };
  const remainingQty = Math.max(0, curQty - Math.min(curQty, removeCount));
  const baseDur: Record<string, number> = { ...(profile.rigDurability ?? {}) };
  if (remainingQty === 0) {
    delete baseStock[rigId];
    delete baseDur[rigId];
  } else {
    baseStock[rigId] = remainingQty;
    baseDur[rigId] = 100;
  }
  const ownedRigs =
    remainingQty === 0
      ? profile.ownedRigs.filter((r) => r !== rigId)
      : profile.ownedRigs.includes(rigId)
      ? profile.ownedRigs
      : [...profile.ownedRigs, rigId];
  return {
    profile: {
      ...profile,
      ownedRigs,
      rigStock: baseStock,
      rigDurability: baseDur,
      terminalSupplyVersion: TERMINAL_SUPPLY_VERSION,
      updatedAt: Date.now(),
    },
    remainingQty,
  };
}

export function damageRigDurability(
  profile: PlayerProfile,
  rigId: string,
  rawDamage: number,
  instanceId?: string
): { profile: PlayerProfile; wornOut: boolean; newDurability: number; remainingQty: number } {
  if (rigId === 'direct' || rawDamage <= 0) {
    return { profile, wornOut: false, newDurability: 100, remainingQty: Infinity };
  }
  if (profile.rigInstances) {
    const list = [...profile.rigInstances];
    let idx = instanceId ? list.findIndex((i) => i.instanceId === instanceId && i.qty > 0) : -1;
    if (idx < 0) idx = list.findIndex((i) => i.baseId === rigId && i.qty > 0);
    if (idx < 0) return { profile, wornOut: false, newDurability: 0, remainingQty: 0 };
    const inst = list[idx];
    if (isMythicTerminalInstance(inst) || hasTerminalStat(inst.stats, 'term_indestructible')) {
      return { profile, wornOut: false, newDurability: 100, remainingQty: inst.qty };
    }
    const spec = RIGS.find((r) => r.id === rigId);
    const wearMult = (spec?.wearResistMult ?? 1) / (1 + getTerminalStatValue(inst.stats, 'term_durability') / 100);
    const scaledDmg = Math.max(1, Math.round(rawDamage * wearMult));
    const nextDur = inst.durability - scaledDmg;
    if (nextDur <= 0) {
      const res = consumeOneRigUnit(profile, rigId, inst.instanceId);
      return {
        profile: res.profile,
        wornOut: true,
        newDurability: res.remainingQty > 0 ? 100 : 0,
        remainingQty: res.remainingQty,
      };
    }
    list[idx] = { ...inst, durability: nextDur };
    return {
      profile: syncTerminalFieldsFromInstances(
        { ...profile, updatedAt: Date.now() },
        profile.leaderInstances ?? [],
        list
      ),
      wornOut: false,
      newDurability: nextDur,
      remainingQty: inst.qty,
    };
  }
  const qty = getRigStockQty(profile, rigId);
  if (qty <= 0) return { profile, wornOut: false, newDurability: 0, remainingQty: 0 };
  const spec = RIGS.find((r) => r.id === rigId);
  const scaledDmg = Math.max(1, Math.round(rawDamage * (spec?.wearResistMult ?? 1)));
  const curDur = getRigDurability(profile, rigId);
  const nextDur = curDur - scaledDmg;
  if (nextDur <= 0) {
    const res = consumeOneRigUnit(profile, rigId);
    return {
      profile: res.profile,
      wornOut: true,
      newDurability: res.remainingQty > 0 ? 100 : 0,
      remainingQty: res.remainingQty,
    };
  }
  return {
    profile: {
      ...profile,
      rigDurability: {
        ...(profile.rigDurability ?? {}),
        [rigId]: nextDur,
      },
      terminalSupplyVersion: TERMINAL_SUPPLY_VERSION,
      updatedAt: Date.now(),
    },
    wornOut: false,
    newDurability: nextDur,
    remainingQty: qty,
  };
}

export type TerminalLossReason = 'pike_cutoff' | 'snag' | 'snap';

/**
 * Applies exact terminal tackle loss rules on pike bite-offs, snags, and line snaps:
 * - Fluorocarbon leaders: lost on pike_cutoff, snag, or snap.
 * - Wire / titanium leaders: lost on snag or snap ONLY (never on pike_cutoff).
 * - Sinkers & softbait rigs: lost on pike_cutoff, snag, or snap.
 * - Indestructible rolled leaders/rigs are never lost!
 */
export function applyTerminalTackleLoss(
  profile: PlayerProfile,
  loadout: TackleLoadout,
  reason: TerminalLossReason,
  instanceIds?: { leaderInstanceId?: string; rigInstanceId?: string }
): {
  profile: PlayerProfile;
  lostLeader: { name: string; remainingQty: number } | null;
  lostRig: { name: string; remainingQty: number } | null;
  lostWeight: { label: string; remainingQty: number } | null;
  summaryParts: string[];
} {
  let working = profile;
  let lostLeader: { name: string; remainingQty: number } | null = null;
  let lostRig: { name: string; remainingQty: number } | null = null;
  let lostWeight: { label: string; remainingQty: number } | null = null;
  const summaryParts: string[] = [];

  if (loadout.leader.id !== 'none') {
    const ldInst = getLeaderInstanceById(working, instanceIds?.leaderInstanceId, loadout.leader.id);
    const ldProtected =
      isMythicTerminalInstance(ldInst) || hasTerminalStat(ldInst?.stats, 'term_indestructible');
    const loseFluoro =
      loadout.leader.category === 'fluorocarbon' &&
      (reason === 'pike_cutoff' || reason === 'snag' || reason === 'snap');
    const loseWire =
      loadout.leader.category === 'string_steel' &&
      (reason === 'snag' || reason === 'snap');
    if (!ldProtected && (loseFluoro || loseWire)) {
      const res = consumeOneLeaderUnit(working, loadout.leader.id, ldInst?.instanceId);
      working = res.profile;
      lostLeader = { name: loadout.leader.name, remainingQty: res.remainingQty };
      summaryParts.push(`${loadout.leader.name} (${res.remainingQty} left)`);
    }
  }

  let rigHasBuiltInWeight = false;
  if (loadout.lure.supportsRig && loadout.rig.id !== 'direct') {
    const rgInst = getRigInstanceById(working, instanceIds?.rigInstanceId, loadout.rig.id);
    rigHasBuiltInWeight = Boolean(rgInst?.weightG && rgInst.weightG > 0);
    const rgProtected = isMythicTerminalInstance(rgInst) || hasTerminalStat(rgInst?.stats, 'term_indestructible');
    if (!rgProtected) {
      const res = consumeOneRigUnit(working, loadout.rig.id, rgInst?.instanceId);
      working = res.profile;
      lostRig = { name: loadout.rig.name, remainingQty: res.remainingQty };
      summaryParts.push(
        `${rigHasBuiltInWeight && rgInst?.weightG ? `${rgInst.weightG}g ` : ''}${loadout.rig.name} (${res.remainingQty} left)`
      );
    }
  }

  if (loadout.lure.supportsRig && !rigHasBuiltInWeight && loadout.weight.grams > 0) {
    const res = consumeOneWeightUnit(working, loadout.weight.id);
    working = res.profile;
    lostWeight = { label: loadout.weight.label, remainingQty: res.remainingQty };
    summaryParts.push(`${loadout.weight.label} sinker (${res.remainingQty} left)`);
  }

  return { profile: working, lostLeader, lostRig, lostWeight, summaryParts };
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
  if (getLeaderStockQty(profile, bundle.leaderId) <= 0) {
    cost += LEADERS.find((l) => l.id === bundle.leaderId)?.priceFc ?? 0;
  }
  const bundleRigPrice = RIGS.find((r) => r.id === bundle.rigId)?.priceFc ?? 0;
  for (const wid of bundle.weightIds) {
    if (getRigStockQtyForWeight(profile, bundle.rigId, wid) <= 0) {
      cost += bundleRigPrice;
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
    updatedAt: Date.now(),
  };
  if (bundle.leaderId !== 'none' && getLeaderStockQty(next, bundle.leaderId) <= 0) {
    next = addLeaderToInventory(next, bundle.leaderId);
  }
  if (bundle.rigId !== 'direct') {
    for (const wid of bundle.weightIds) {
      if (getRigStockQtyForWeight(next, bundle.rigId, wid) <= 0) {
        next = addRigToInventory(next, bundle.rigId, undefined, true, wid);
      }
    }
    if (getRigStockQty(next, bundle.rigId) <= 0) {
      next = addRigToInventory(next, bundle.rigId);
    }
  }

  let rodInstanceId = next.rodInstances?.find((i) => i.baseId === bundle.rodId)?.instanceId;
  if (!rodInstanceId) {
    const added = addGearInstance(next, 'rod', bundle.rodId, { rarity: 'basic', source: 'shop' });
    next = added.profile;
    rodInstanceId = added.instance.instanceId;
  }
  let reelInstanceId = next.reelInstances?.find((i) => i.baseId === bundle.reelId)?.instanceId;
  if (!reelInstanceId) {
    const added = addGearInstance(next, 'reel', bundle.reelId, { rarity: 'basic', source: 'shop' });
    next = added.profile;
    reelInstanceId = added.instance.instanceId;
  }
  let braidInstanceId = next.braidInstances?.find((i) => i.baseId === bundle.braidId)?.instanceId;
  if (!braidInstanceId) {
    const added = addBraidInstance(next, bundle.braidId, { rarity: 'basic', stats: [], source: 'shop' });
    next = added.profile;
    braidInstanceId = added.instance.instanceId;
  }

  for (const l of bundle.lures) {
    const key = makeLureStackKey(l.lureId, l.colorId);
    if (!next.ownedLures[key] || next.ownedLures[key].qty <= 0) {
      next = addLureToInventory(next, l.lureId, l.colorId, l.qty);
    }
  }

  const firstLure = bundle.lures[0];
  const lureSpec = LURES.find((x) => x.id === firstLure.lureId);
  const primaryWeightId = bundle.weightIds[1] ?? bundle.weightIds[0] ?? 'w_1';
  const primaryRigInst = lureSpec?.supportsRig
    ? next.rigInstances?.find(
        (i) => i.baseId === bundle.rigId && i.weightId === primaryWeightId && i.qty > 0
      ) ?? next.rigInstances?.find((i) => i.baseId === bundle.rigId && i.qty > 0)
    : undefined;
  const primaryLeaderInst =
    bundle.leaderId !== 'none'
      ? getLeaderInstanceById(next, undefined, bundle.leaderId)
      : undefined;
  const lastLoadout: SavedLoadoutIds = {
    rodId: bundle.rodId,
    rodInstanceId,
    reelId: bundle.reelId,
    reelInstanceId,
    gearRatioId: 'std',
    braidId: bundle.braidId,
    braidInstanceId,
    leaderId: bundle.leaderId,
    leaderInstanceId: primaryLeaderInst?.instanceId,
    lureId: firstLure.lureId,
    lureColorId: firstLure.colorId,
    lureStackKey: makeLureStackKey(firstLure.lureId, firstLure.colorId),
    rigId: lureSpec?.supportsRig ? bundle.rigId : 'direct',
    rigInstanceId: primaryRigInst?.instanceId,
    weightId: lureSpec?.supportsRig ? (primaryRigInst?.weightId ?? primaryWeightId) : 'w_0',
  };
  next = { ...next, lastLoadout };
  return { profile: next, costFc: cost, lastLoadout };
}

export type SellableGearKind = 'rod' | 'reel' | 'braid' | 'leader' | 'rig' | 'weight' | 'lure';

export function getSellRefundFc(kind: SellableGearKind, id: string): number {
  if (kind === 'rod') return Math.floor((RODS.find((x) => x.id === id)?.priceFc ?? 0) * INSTANT_SELL_PCT);
  if (kind === 'reel') return Math.floor((REELS.find((x) => x.id === id)?.priceFc ?? 0) * INSTANT_SELL_PCT);
  if (kind === 'braid') return Math.floor((BRAIDS.find((x) => x.id === id)?.priceFc ?? 0) * INSTANT_SELL_PCT);
  if (kind === 'leader') {
    const ld = LEADERS.find((x) => x.id === id);
    const price = ld?.priceFc ?? 0;
    const pack = ld?.packSize ?? LEADER_PACK_SIZE;
    return price > 0 ? Math.max(1, Math.floor((price * INSTANT_SELL_PCT) / pack)) : 0;
  }
  if (kind === 'rig') {
    const rg = RIGS.find((x) => x.id === id);
    const price = rg?.priceFc ?? 0;
    const pack = rg?.packSize ?? RIG_PACK_SIZE;
    return price > 0 ? Math.max(1, Math.floor((price * INSTANT_SELL_PCT) / pack)) : 0;
  }
  if (kind === 'weight') {
    const price = WEIGHTS.find((x) => x.id === id)?.priceFc ?? 0;
    return price > 0 ? Math.max(1, Math.floor((price * INSTANT_SELL_PCT) / SINKER_PACK_SIZE)) : 0;
  }
  const lure = LURES.find((x) => x.id === id);
  // Softbaits are STRICTLY non-sellable for instant sell!
  if (!lure || lure.category === 'softbait') return 0;
  return Math.floor(lure.priceFc * INSTANT_SELL_PCT);
}

/**
 * Sells owned gear back for 20% of its purchase price (scaled by rarity + 20% of upgrade FC).
 * Increments marketplaceRevision so stale localStorage copies can never resurrect sold items.
 */
export function sellOwnedItem(
  profile: PlayerProfile,
  kind: SellableGearKind,
  id: string,
  colorId?: string,
  instanceOrStackKey?: string,
  sellAll = false
): { profile: PlayerProfile; refundFc: number; error?: string } {
  if (kind === 'lure') {
    const lure = LURES.find((l) => l.id === id);
    if (!lure) return { profile, refundFc: 0, error: 'Lure not found.' };
    if (lure.category === 'softbait') {
      return { profile, refundFc: 0, error: 'Softbait lures cannot be sold.' };
    }
    if (lure.priceFc <= 0) return { profile, refundFc: 0, error: 'Free items cannot be sold.' };
    const col = colorId ?? lure.defaultColorId;
    const key = instanceOrStackKey || makeLureStackKey(id, col);
    if (isItemLocked(profile, 'lure', key)) {
      return { profile, refundFc: 0, error: 'Item is locked. Unlock it first.' };
    }
    const stack = profile.ownedLures[key];
    if (!stack || stack.qty <= 0) return { profile, refundFc: 0, error: 'Item not owned.' };
    const refundFc = getLureStackSellRefundFc(stack, lure);
    const res = consumeOneLureUnit(profile, id, col, key, true);
    return {
      profile: {
        ...res.profile,
        coins: res.profile.coins + refundFc,
        marketplaceRevision: (profile.marketplaceRevision ?? 0) + 1,
        updatedAt: Date.now(),
      },
      refundFc,
    };
  }

  if (kind === 'rod') {
    if (isItemLocked(profile, 'rod', instanceOrStackKey ?? id)) {
      return { profile, refundFc: 0, error: 'Item is locked. Unlock it first.' };
    }
    const instances = [...(profile.rodInstances ?? [])];
    const idx = instanceOrStackKey
      ? instances.findIndex((i) => i.instanceId === instanceOrStackKey)
      : instances.findIndex((i) => i.baseId === id);
    if (idx >= 0) {
      const inst = instances[idx];
      const basePrice = RODS.find((r) => r.id === inst.baseId)?.priceFc ?? 0;
      const refundFc = getGearInstanceSellRefundFc(inst, basePrice);
      if (refundFc <= 0) return { profile, refundFc: 0, error: 'Free starter items cannot be sold.' };
      instances.splice(idx, 1);
      const ownedRods = Array.from(new Set(instances.map((i) => i.baseId)));
      return {
        profile: {
          ...profile,
          coins: profile.coins + refundFc,
          ownedRods,
          rodInstances: instances,
          marketplaceRevision: (profile.marketplaceRevision ?? 0) + 1,
          updatedAt: Date.now(),
        },
        refundFc,
      };
    }
    if (instanceOrStackKey) {
      return { profile, refundFc: 0, error: 'Item already sold or not found.' };
    }
    if (!profile.ownedRods.includes(id)) return { profile, refundFc: 0, error: 'Not owned.' };
    const refundFc = getSellRefundFc(kind, id);
    if (refundFc <= 0) return { profile, refundFc: 0, error: 'Free starter items cannot be sold.' };
    return {
      profile: {
        ...profile,
        coins: profile.coins + refundFc,
        ownedRods: profile.ownedRods.filter((x) => x !== id),
        marketplaceRevision: (profile.marketplaceRevision ?? 0) + 1,
        updatedAt: Date.now(),
      },
      refundFc,
    };
  }

  if (kind === 'reel') {
    if (isItemLocked(profile, 'reel', instanceOrStackKey ?? id)) {
      return { profile, refundFc: 0, error: 'Item is locked. Unlock it first.' };
    }
    const instances = [...(profile.reelInstances ?? [])];
    const idx = instanceOrStackKey
      ? instances.findIndex((i) => i.instanceId === instanceOrStackKey)
      : instances.findIndex((i) => i.baseId === id);
    if (idx >= 0) {
      const inst = instances[idx];
      const basePrice = REELS.find((r) => r.id === inst.baseId)?.priceFc ?? 0;
      const refundFc = getGearInstanceSellRefundFc(inst, basePrice);
      if (refundFc <= 0) return { profile, refundFc: 0, error: 'Free starter items cannot be sold.' };
      instances.splice(idx, 1);
      const ownedReels = Array.from(new Set(instances.map((i) => i.baseId)));
      return {
        profile: {
          ...profile,
          coins: profile.coins + refundFc,
          ownedReels,
          reelInstances: instances,
          marketplaceRevision: (profile.marketplaceRevision ?? 0) + 1,
          updatedAt: Date.now(),
        },
        refundFc,
      };
    }
    if (instanceOrStackKey) {
      return { profile, refundFc: 0, error: 'Item already sold or not found.' };
    }
    if (!profile.ownedReels.includes(id)) return { profile, refundFc: 0, error: 'Not owned.' };
    const refundFc = getSellRefundFc(kind, id);
    if (refundFc <= 0) return { profile, refundFc: 0, error: 'Free starter items cannot be sold.' };
    return {
      profile: {
        ...profile,
        coins: profile.coins + refundFc,
        ownedReels: profile.ownedReels.filter((x) => x !== id),
        marketplaceRevision: (profile.marketplaceRevision ?? 0) + 1,
        updatedAt: Date.now(),
      },
      refundFc,
    };
  }

  const refundFc = getSellRefundFc(kind, id);
  if (refundFc <= 0) {
    return { profile, refundFc: 0, error: 'Free starter items cannot be sold.' };
  }
  if (kind === 'braid') {
    if (isItemLocked(profile, 'braid', instanceOrStackKey ?? id)) {
      return { profile, refundFc: 0, error: 'Item is locked. Unlock it first.' };
    }
    const instances = [...(profile.braidInstances ?? [])];
    const idx = instanceOrStackKey
      ? instances.findIndex((b) => b.instanceId === instanceOrStackKey)
      : instances.findIndex((b) => b.baseId === id);
    if (idx >= 0) {
      const inst = instances[idx];
      const basePrice = BRAIDS.find((b) => b.id === inst.baseId)?.priceFc ?? 0;
      const mult = RARITY_META[inst.rarity ?? 'basic'].sellMult;
      const refundFc = Math.floor(basePrice * INSTANT_SELL_PCT * mult);
      if (refundFc <= 0) return { profile, refundFc: 0, error: 'Free starter items cannot be sold.' };
      instances.splice(idx, 1);
      const ownedBraids = Array.from(new Set(instances.map((b) => b.baseId)));
      return {
        profile: {
          ...profile,
          coins: profile.coins + refundFc,
          ownedBraids,
          braidInstances: instances,
          marketplaceRevision: (profile.marketplaceRevision ?? 0) + 1,
          updatedAt: Date.now(),
        },
        refundFc,
      };
    }
    if (instanceOrStackKey) {
      return { profile, refundFc: 0, error: 'Item already sold or not found.' };
    }
    if (!profile.ownedBraids.includes(id)) return { profile, refundFc: 0, error: 'Not owned.' };
    return {
      profile: {
        ...profile,
        coins: profile.coins + refundFc,
        ownedBraids: profile.ownedBraids.filter((x) => x !== id),
        marketplaceRevision: (profile.marketplaceRevision ?? 0) + 1,
        updatedAt: Date.now(),
      },
      refundFc,
    };
  }
  if (kind === 'leader') {
    const stockQty = getLeaderStockQty(profile, id);
    if (id === 'none' || (stockQty <= 0 && !instanceOrStackKey)) {
      return { profile, refundFc: 0, error: 'No leaders of this type to sell.' };
    }
    const inst = instanceOrStackKey
      ? profile.leaderInstances?.find((i) => i.instanceId === instanceOrStackKey && i.qty > 0)
      : getLeaderInstanceById(profile, undefined, id);
    if (instanceOrStackKey && !inst) {
      return { profile, refundFc: 0, error: 'Leader already sold or not found.' };
    }
    if (isItemLocked(profile, 'leader', inst?.instanceId ?? instanceOrStackKey ?? id)) {
      return { profile, refundFc: 0, error: 'Item is locked. Unlock it first.' };
    }
    const ldSpec = LEADERS.find((x) => x.id === (inst?.baseId ?? id));
    const unitRefund = inst && ldSpec
      ? getTerminalInstanceSellRefundFc(inst, ldSpec.priceFc, ldSpec.packSize ?? LEADER_PACK_SIZE)
      : refundFc;
    const unitsToSell = sellAll ? Math.max(1, inst ? inst.qty : stockQty) : 1;
    const totalRefund = unitRefund * unitsToSell;
    const res = consumeOneLeaderUnit(profile, inst?.baseId ?? id, inst?.instanceId, {
      qty: unitsToSell,
      forceRemove: true,
    });
    return {
      profile: {
        ...res.profile,
        coins: res.profile.coins + totalRefund,
        marketplaceRevision: (profile.marketplaceRevision ?? 0) + 1,
        updatedAt: Date.now(),
      },
      refundFc: totalRefund,
    };
  }
  if (kind === 'rig') {
    const stockQty = getRigStockQty(profile, id);
    if (id === 'direct' || (stockQty <= 0 && !instanceOrStackKey)) {
      return { profile, refundFc: 0, error: 'No rigs of this type to sell.' };
    }
    const inst = instanceOrStackKey
      ? profile.rigInstances?.find((i) => i.instanceId === instanceOrStackKey && i.qty > 0)
      : getRigInstanceById(profile, undefined, id);
    if (instanceOrStackKey && !inst) {
      return { profile, refundFc: 0, error: 'Rig already sold or not found.' };
    }
    if (isItemLocked(profile, 'rig', inst?.instanceId ?? instanceOrStackKey ?? id)) {
      return { profile, refundFc: 0, error: 'Item is locked. Unlock it first.' };
    }
    const rgSpec = RIGS.find((x) => x.id === (inst?.baseId ?? id));
    const unitRefund = inst && rgSpec
      ? getTerminalInstanceSellRefundFc(inst, rgSpec.priceFc, rgSpec.packSize ?? RIG_PACK_SIZE)
      : refundFc;
    const unitsToSell = sellAll ? Math.max(1, inst ? inst.qty : stockQty) : 1;
    const totalRefund = unitRefund * unitsToSell;
    const res = consumeOneRigUnit(profile, inst?.baseId ?? id, inst?.instanceId, {
      qty: unitsToSell,
      forceRemove: true,
    });
    return {
      profile: {
        ...res.profile,
        coins: res.profile.coins + totalRefund,
        marketplaceRevision: (profile.marketplaceRevision ?? 0) + 1,
        updatedAt: Date.now(),
      },
      refundFc: totalRefund,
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
      marketplaceRevision: (profile.marketplaceRevision ?? 0) + 1,
      updatedAt: Date.now(),
    },
    refundFc,
  };
}

export function extractLoadoutIds(
  loadout: TackleLoadout,
  extra?: {
    rodInstanceId?: string;
    reelInstanceId?: string;
    braidInstanceId?: string;
    leaderInstanceId?: string;
    rigInstanceId?: string;
    lureStackKey?: string;
  }
): SavedLoadoutIds {
  const ids: SavedLoadoutIds = {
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
  if (extra?.rodInstanceId) ids.rodInstanceId = extra.rodInstanceId;
  if (extra?.reelInstanceId) ids.reelInstanceId = extra.reelInstanceId;
  if (extra?.braidInstanceId) ids.braidInstanceId = extra.braidInstanceId;
  if (extra?.leaderInstanceId) ids.leaderInstanceId = extra.leaderInstanceId;
  if (extra?.rigInstanceId) ids.rigInstanceId = extra.rigInstanceId;
  if (extra?.lureStackKey) ids.lureStackKey = extra.lureStackKey;
  return ids;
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

export type MythicLoadoutSlot = 'rod' | 'reel' | 'braid' | 'leader' | 'rig';

export interface MythicLoadoutIds {
  rodInstanceId?: string;
  reelInstanceId?: string;
  braidInstanceId?: string;
  leaderInstanceId?: string;
  rigInstanceId?: string;
}

/**
 * Enforces strict 1-Mythic total across all 5 loadout slots (Rod, Reel, Braid, Leader, Rig).
 * Keeps `preferredSlot` if it is Mythic; otherwise keeps the first Mythic slot in priority order
 * (rod -> reel -> braid -> rig -> leader) and replaces any other Mythic slots with the player's
 * best non-Mythic owned item (falling back to starter item).
 */
export function enforceSingleMythicLoadout(
  profile: PlayerProfile,
  loadout: TackleLoadout,
  ids: MythicLoadoutIds,
  preferredSlot?: MythicLoadoutSlot
): {
  loadout: TackleLoadout;
  ids: MythicLoadoutIds;
  swappedSlots: MythicLoadoutSlot[];
} {
  const rodInst = ids.rodInstanceId
    ? profile.rodInstances?.find((i) => i.instanceId === ids.rodInstanceId)
    : undefined;
  const reelInst = ids.reelInstanceId
    ? profile.reelInstances?.find((i) => i.instanceId === ids.reelInstanceId)
    : undefined;
  const braidInst = ids.braidInstanceId
    ? profile.braidInstances?.find((i) => i.instanceId === ids.braidInstanceId)
    : undefined;
  const leaderInst = ids.leaderInstanceId
    ? profile.leaderInstances?.find((i) => i.instanceId === ids.leaderInstanceId)
    : undefined;
  const rigInst =
    loadout.lure.supportsRig && ids.rigInstanceId
      ? profile.rigInstances?.find((i) => i.instanceId === ids.rigInstanceId)
      : undefined;

  const isMythic: Record<MythicLoadoutSlot, boolean> = {
    rod: isMythicGearInstance(rodInst),
    reel: isMythicGearInstance(reelInst),
    braid: isMythicBraidInstance(braidInst),
    rig: Boolean(loadout.lure.supportsRig && isMythicTerminalInstance(rigInst)),
    leader: isMythicTerminalInstance(leaderInst),
  };

  const priority: MythicLoadoutSlot[] = ['rod', 'reel', 'braid', 'rig', 'leader'];
  const mythicSlots = priority.filter((s) => isMythic[s]);
  if (mythicSlots.length <= 1) {
    return { loadout, ids, swappedSlots: [] };
  }

  const keepSlot: MythicLoadoutSlot =
    preferredSlot && isMythic[preferredSlot] ? preferredSlot : mythicSlots[0];
  const swappedSlots: MythicLoadoutSlot[] = [];
  let nextLd = loadout;
  const nextIds: MythicLoadoutIds = { ...ids };

  const pickBestGear = (kind: 'rod' | 'reel') => {
    const list = (kind === 'rod' ? profile.rodInstances : profile.reelInstances) ?? [];
    const safe = list.filter((i) => !isMythicGearInstance(i));
    safe.sort((a, b) => {
      const rr = (RARITY_RANK[getEffectiveGearRarity(b)] ?? 0) - (RARITY_RANK[getEffectiveGearRarity(a)] ?? 0);
      if (rr !== 0) return rr;
      const specA = (kind === 'rod' ? RODS : REELS).find((x) => x.id === a.baseId);
      const specB = (kind === 'rod' ? RODS : REELS).find((x) => x.id === b.baseId);
      return (specB?.priceFc ?? 0) - (specA?.priceFc ?? 0);
    });
    return safe[0];
  };

  const pickBestBraid = () => {
    const safe = (profile.braidInstances ?? []).filter((i) => !isMythicBraidInstance(i));
    safe.sort((a, b) => {
      const rr = (RARITY_RANK[b.setId ? 'set' : b.rarity] ?? 0) - (RARITY_RANK[a.setId ? 'set' : a.rarity] ?? 0);
      if (rr !== 0) return rr;
      const specA = BRAIDS.find((x) => x.id === a.baseId);
      const specB = BRAIDS.find((x) => x.id === b.baseId);
      return (specB?.priceFc ?? 0) - (specA?.priceFc ?? 0);
    });
    return safe[0];
  };

  for (const slot of mythicSlots) {
    if (slot === keepSlot) continue;
    swappedSlots.push(slot);
    if (slot === 'rod') {
      const safe = pickBestGear('rod');
      const spec = (safe && RODS.find((r) => r.id === safe.baseId)) || RODS[0];
      nextIds.rodInstanceId = safe?.instanceId;
      nextLd = { ...nextLd, rod: spec };
    } else if (slot === 'reel') {
      const safe = pickBestGear('reel');
      const spec = (safe && REELS.find((r) => r.id === safe.baseId)) || REELS[0];
      nextIds.reelInstanceId = safe?.instanceId;
      nextLd = { ...nextLd, reel: spec };
    } else if (slot === 'braid') {
      const safe = pickBestBraid();
      const spec = (safe && BRAIDS.find((b) => b.id === safe.baseId)) || BRAIDS[0];
      nextIds.braidInstanceId = safe?.instanceId;
      nextLd = { ...nextLd, braid: spec };
    } else if (slot === 'leader') {
      const safe = profile.leaderInstances?.find((i) => i.qty > 0 && !isMythicTerminalInstance(i));
      const spec = (safe && LEADERS.find((l) => l.id === safe.baseId)) || LEADERS[0];
      nextIds.leaderInstanceId = safe?.instanceId;
      nextLd = { ...nextLd, leader: spec };
    } else if (slot === 'rig') {
      const safe = profile.rigInstances?.find(
        (i) =>
          i.qty > 0 &&
          !isMythicTerminalInstance(i) &&
          RIGS.some((r) => r.id === i.baseId && r.requiresSoftbait)
      );
      const spec = (safe && RIGS.find((r) => r.id === safe.baseId)) || RIGS[0];
      nextIds.rigInstanceId = safe?.instanceId;
      const wSpec = safe?.weightId ? WEIGHTS.find((w) => w.id === safe.weightId) : WEIGHTS[0];
      nextLd = { ...nextLd, rig: spec, ...(wSpec ? { weight: wSpec } : {}) };
    }
  }

  return { loadout: nextLd, ids: nextIds, swappedSlots };
}

/**
 * Vault Forger (Mythic Reel) Trophy catch proc:
 * - 15% chance to drop & auto-open a free 5-key Playstyle Crate (finesse/predator/tackle_master)
 * - Otherwise adds +1 Set Pity to all 4 standard crates
 * - Tracks every 10 Trophies to award +1 Free Workshop Stat Reroll Token
 */
export function applyVaultForgerTrophyProc(profile: PlayerProfile): {
  profile: PlayerProfile;
  freeCrateId?: LootboxCrateId;
  freeCrateReward?: LootboxReward;
  pityBoosted: boolean;
  earnedRerollToken: boolean;
} {
  let working: PlayerProfile = profile;
  let freeCrateId: LootboxCrateId | undefined;
  let freeCrateReward: LootboxReward | undefined;
  let pityBoosted = false;

  if (Math.random() < 0.15) {
    const crates: LootboxCrateId[] = ['finesse', 'predator', 'tackle_master'];
    freeCrateId = crates[Math.floor(Math.random() * crates.length)];
    const tempWithKeys: PlayerProfile = {
      ...working,
      lootboxKeys: (working.lootboxKeys ?? 0) + 5,
    };
    const res = openLootbox(tempWithKeys, freeCrateId);
    if (res.reward) {
      working = res.profile;
      freeCrateReward = res.reward;
    }
  }

  if (!freeCrateReward) {
    const prevPity = working.lootboxSetPityByCrate ?? {};
    const nextPity: Partial<Record<LootboxCrateId, number>> = { ...prevPity };
    for (const cid of ['finesse', 'predator', 'tackle_master', 'wildcard'] as LootboxCrateId[]) {
      nextPity[cid] = Math.min(LOOTBOX_SET_PITY_THRESHOLD - 1, (prevPity[cid] ?? 0) + 1);
    }
    working = { ...working, lootboxSetPityByCrate: nextPity };
    pityBoosted = true;
  }

  const nextCounter = (working.vaultForgerTrophyCounter ?? 0) + 1;
  const earnedRerollToken = nextCounter >= 10;
  working = {
    ...working,
    vaultForgerTrophyCounter: earnedRerollToken ? nextCounter - 10 : nextCounter,
    ...(earnedRerollToken ? { freeRerollTokens: (working.freeRerollTokens ?? 0) + 1 } : {}),
    updatedAt: Date.now(),
  };

  return { profile: working, freeCrateId, freeCrateReward, pityBoosted, earnedRerollToken };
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
    leaderStock: {},
    leaderDurability: {},
    rigStock: {},
    rigDurability: {},
    terminalSupplyVersion: TERMINAL_SUPPLY_VERSION,
    ownedLures: {},
    lootboxKeys: 1,
    lootboxSetPity: 0,
    newItemKeys: [],
    rodInstances: [],
    reelInstances: [],
    braidInstances: [],
    leaderInstances: [],
    rigInstances: [],
    rpgProfileVersion: RPG_PROFILE_VERSION,
    terminalRpgVersion: TERMINAL_RPG_VERSION,
    setReworkVersion: SET_REWORK_VERSION,
    indestructibleRefundVersion: INDESTRUCTIBLE_REFUND_VERSION,
    goldenRingRefundVersion: GOLDEN_RING_REFUND_VERSION,
    bestPerchKg: 0,
    bestPerchCm: 0,
    bestPikeKg: 0,
    bestPikeCm: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function getOwnedLureStacks(profile: PlayerProfile): OwnedLureStack[] {
  return Object.entries(profile.ownedLures ?? {})
    .filter(([, s]) => s.qty > 0)
    .map(([k, s]) => ({ ...s, stackKey: s.stackKey || k, rarity: s.rarity ?? 'basic' }));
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
    const hasWeightedRig = (profile.rigInstances ?? []).some(
      (i) => i.qty > 0 && (i.weightG ?? 0) > 0
    );
    if (!hasNonSoftLure && !hasWeightedRig) {
      missing.push('Softbait Rig');
    }
  }
  return { ready: missing.length === 0, missing };
}

export function isLoadoutRiggedToFish(loadout: TackleLoadout): {
  ok: boolean;
  reason: string | null;
} {
  if (loadout.lure.supportsRig && (loadout.rig.id === 'direct' || loadout.weight.grams <= 0)) {
    return {
      ok: false,
      reason: 'Select a weighted softbait rig before fishing with a softbait.',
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
  recordRank?: 1 | 2 | 3 | null,
  sizeCategory?: FishSizeCategory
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
  } else if (speciesId === 'large_pike') {
    // large_pike: 60–130cm (1.75–16.5kg) -> 270 to 1,480 FC
    base = Math.max(265, Math.round(180 + Math.pow(weightKg, 0.78) * 145 + (lengthCm - 60) * 2.1));
  } else if (speciesId === 'common_carp') {
    // Very rare, super tough fight -> 2x coins!
    base =
      Math.max(120, Math.round(95 + Math.pow(weightKg, 0.78) * 145 + Math.max(0, lengthCm - 35) * 1.9)) *
      2;
  } else if (speciesId === 'grass_carp') {
    // Very rare, super tough fight -> 2x coins!
    base =
      Math.max(135, Math.round(105 + Math.pow(weightKg, 0.78) * 150 + Math.max(0, lengthCm - 42) * 1.9)) *
      2;
  } else if (speciesId === 'crucian_carp') {
    // Very rare super-light carp -> 2x coins!
    base =
      Math.max(40, Math.round(35 + Math.pow(weightKg, 0.9) * 115 + Math.max(0, lengthCm - 15) * 1.1)) *
      2;
  } else if (speciesId === 'zander') {
    base = Math.max(45, Math.round(40 + Math.pow(weightKg, 0.85) * 125 + Math.max(0, lengthCm - 28) * 1.2));
  } else if (speciesId === 'common_roach') {
    base = Math.max(12, Math.round(10 + weightKg * 65 + Math.max(0, lengthCm - 10) * 0.35));
  } else if (speciesId === 'tench') {
    // Rare dawn reed finesse carp-family collector -> 2x payout
    base =
      Math.max(48, Math.round(42 + Math.pow(weightKg, 0.88) * 128 + Math.max(0, lengthCm - 18) * 1.3)) *
      2;
  } else if (speciesId === 'brown_trout') {
    // Rare acrobatic predator/collector
    base = Math.max(65, Math.round(58 + Math.pow(weightKg, 0.85) * 155 + Math.max(0, lengthCm - 20) * 1.7));
  } else if (speciesId === 'asp') {
    // Rare fast topwater predator
    base = Math.max(70, Math.round(62 + Math.pow(weightKg, 0.84) * 138 + Math.max(0, lengthCm - 28) * 1.6));
  } else if (speciesId === 'wels_catfish') {
    // Titanic rarest apex jackpot -> huge reward!
    base = Math.max(600, Math.round(420 + Math.pow(weightKg, 0.86) * 195 + Math.max(0, lengthCm - 65) * 4.5));
  } else if (speciesId === 'goldfish' || speciesId === 'santa_carpussy') {
    // Mythic rare treasure fish -> huge coin payout!
    base = Math.max(450, Math.round(450 + Math.pow(weightKg, 0.85) * 320 + Math.max(0, lengthCm - 20) * 18));
  } else {
    // european_chub: normal rewards
    base = Math.max(24, Math.round(22 + Math.pow(weightKg, 0.9) * 95 + Math.max(0, lengthCm - 20) * 0.85));
  }
  const tier = sizeCategory ?? getFishSizeCategory(speciesId, lengthCm);
  if (tier === 'trophy') {
    base = Math.round(base * 1.25);
  } else if (tier === 'big' && speciesId !== 'big_perch' && speciesId !== 'large_pike') {
    base = Math.round(base * 1.08);
  }
  const bonusPct = getRecordSellBonusPct(recordRank);
  return bonusPct > 0 ? Math.round(base * (1 + bonusPct / 100)) : base;
}

export function addLureToInventory(
  profile: PlayerProfile,
  lureId: string,
  colorId: string,
  qtyToAdd: number,
  markNew = true
): PlayerProfile {
  const key = makeLureStackKey(lureId, colorId);
  const existing = profile.ownedLures[key];
  const nextStack: OwnedLureStack = existing
    ? {
        ...existing,
        stackKey: key,
        rarity: existing.rarity ?? 'basic',
        qty: existing.qty + qtyToAdd,
        durability: existing.qty <= 0 ? 100 : existing.durability,
      }
    : {
        lureId,
        colorId,
        stackKey: key,
        rarity: 'basic',
        qty: qtyToAdd,
        durability: 100,
      };
  const nextProf: PlayerProfile = {
    ...profile,
    ownedLures: {
      ...profile.ownedLures,
      [key]: nextStack,
    },
    updatedAt: Date.now(),
  };
  return markNew && qtyToAdd > 0 ? markItemNew(nextProf, 'lure', key) : nextProf;
}

export function addSpecialLureStack(
  profile: PlayerProfile,
  lureId: string,
  colorId: string,
  qtyToAdd: number,
  rarity: ItemRarity,
  stats: RolledLureStat[],
  setId?: GearSetId,
  deterministicKey?: string,
  markNew = true
): { profile: PlayerProfile; stackKey: string } {
  if (rarity === 'basic' && !setId && (!stats || stats.length === 0)) {
    const basicKey = makeLureStackKey(lureId, colorId);
    return {
      profile: addLureToInventory(profile, lureId, colorId, qtyToAdd, markNew),
      stackKey: basicKey,
    };
  }
  const baseKey = makeLureStackKey(lureId, colorId);
  let stackKey =
    deterministicKey ||
    `${baseKey}::${setId ? 'set' : 'sp'}_${Math.random().toString(36).slice(2, 7)}`;
  if (!deterministicKey) {
    while (profile.ownedLures[stackKey]) {
      stackKey = `${baseKey}::${setId ? 'set' : 'sp'}_${Math.random().toString(36).slice(2, 9)}`;
    }
  }
  const finalRarity: ItemRarity = setId ? 'set' : rarity;
  const nextStack: OwnedLureStack = {
    lureId,
    colorId,
    stackKey,
    rarity: finalRarity,
    ...(setId ? { setId } : {}),
    stats: [...stats],
    qty: Math.max(1, qtyToAdd),
    durability: 100,
  };
  const nextProf: PlayerProfile = {
    ...profile,
    ownedLures: {
      ...profile.ownedLures,
      [stackKey]: nextStack,
    },
    updatedAt: Date.now(),
  };
  return {
    profile: markNew ? markItemNew(nextProf, 'lure', stackKey) : nextProf,
    stackKey,
  };
}

export interface MarketplaceItemSnapshot {
  kind: MarketplaceItemKind;
  baseId: string;
  itemName: string;
  subtitle: string;
  rarity: ItemRarity;
  setId?: GearSetId;
  mythicPerkId?: MythicGearPerkId | MythicBraidPerkId;
  stats: Array<RolledStat | RolledBraidStat | RolledLureStat | RolledTerminalStat>;
  upgrades?: Record<string, string>;
  investedUpgradeFc?: number;
  colorId?: string;
  colorName?: string;
  qty: number;
  remainingLengthM?: number;
  maxLengthM?: number;
  weightId?: string;
  weightG?: number;
  durability?: number;
  directSellFc?: number;
}

export interface TradeOfferItemPick {
  kind: MarketplaceItemKind;
  baseId: string;
  instanceOrStackKey: string;
  colorId?: string;
}

export function getSnapshotDirectSellFc(
  item: Pick<
    MarketplaceItemSnapshot,
    'kind' | 'baseId' | 'rarity' | 'investedUpgradeFc' | 'qty' | 'directSellFc'
  >
): number {
  if (typeof item.directSellFc === 'number' && Number.isFinite(item.directSellFc)) {
    return Math.max(0, Math.floor(item.directSellFc));
  }
  const mult = RARITY_META[item.rarity ?? 'basic']?.sellMult ?? 1;
  const qty = Math.max(1, item.qty ?? 1);
  if (item.kind === 'rod') {
    const spec = RODS.find((r) => r.id === item.baseId);
    if (!spec) return 0;
    return (
      Math.max(0, Math.floor(spec.priceFc * INSTANT_SELL_PCT * mult)) +
      Math.floor((item.investedUpgradeFc ?? 0) * INSTANT_SELL_PCT)
    );
  }
  if (item.kind === 'reel') {
    const spec = REELS.find((r) => r.id === item.baseId);
    if (!spec) return 0;
    return (
      Math.max(0, Math.floor(spec.priceFc * INSTANT_SELL_PCT * mult)) +
      Math.floor((item.investedUpgradeFc ?? 0) * INSTANT_SELL_PCT)
    );
  }
  if (item.kind === 'braid') {
    const spec = BRAIDS.find((b) => b.id === item.baseId);
    if (!spec) return 0;
    return Math.max(0, Math.floor(spec.priceFc * INSTANT_SELL_PCT * mult));
  }
  if (item.kind === 'leader') {
    const spec = LEADERS.find((l) => l.id === item.baseId);
    if (!spec || spec.priceFc <= 0) return 0;
    const perUnit = Math.max(1, Math.floor((spec.priceFc * INSTANT_SELL_PCT) / Math.max(1, spec.packSize)));
    return Math.max(1, Math.round(perUnit * mult)) * qty;
  }
  if (item.kind === 'rig') {
    const spec = RIGS.find((r) => r.id === item.baseId);
    if (!spec || spec.priceFc <= 0) return 0;
    const perUnit = Math.max(1, Math.floor((spec.priceFc * INSTANT_SELL_PCT) / Math.max(1, spec.packSize)));
    return Math.max(1, Math.round(perUnit * mult)) * qty;
  }
  const lure = LURES.find((l) => l.id === item.baseId);
  if (!lure || lure.priceFc <= 0) return 0;
  if (lure.category === 'softbait') {
    return Math.max(
      0,
      Math.floor((lure.priceFc * INSTANT_SELL_PCT * mult * qty) / Math.max(1, lure.packSize))
    );
  }
  return Math.max(0, Math.floor(lure.priceFc * INSTANT_SELL_PCT * mult * qty));
}

/**
 * Pure atomic helper used inside Firestore transactions when listing an item on the Marketplace.
 * Removes the item from inventory, deducts the 10% listing fee, and increments marketplaceRevision.
 */
export function removeItemForMarketplaceListing(
  profile: PlayerProfile,
  params: {
    kind: MarketplaceItemKind;
    baseId: string;
    instanceOrStackKey?: string;
    colorId?: string;
    priceFc: number;
    tradeOnly?: boolean;
  }
): { profile: PlayerProfile; snapshot?: MarketplaceItemSnapshot; feeFc: number; error?: string } {
  const isTradeOnly = Boolean(params.tradeOnly);
  const cleanPrice = isTradeOnly ? 0 : Math.round(params.priceFc);
  if (!isTradeOnly && (!Number.isFinite(cleanPrice) || cleanPrice < 10 || cleanPrice > 5_000_000)) {
    return { profile, feeFc: 0, error: 'Listing price must be between 10 and 5,000,000 FC.' };
  }
  const feeFc = isTradeOnly ? 0 : getMarketplaceListingFeeFc(cleanPrice);
  if (feeFc > 0 && profile.coins < feeFc) {
    return {
      profile,
      feeFc,
      error: `Need ${feeFc.toLocaleString()} FC for the 10% listing fee (you have ${profile.coins.toLocaleString()} FC).`,
    };
  }
  const nextRev = (profile.marketplaceRevision ?? 0) + 1;

  if (params.kind === 'rod' || params.kind === 'reel') {
    const list =
      params.kind === 'rod'
        ? [...(profile.rodInstances ?? [])]
        : [...(profile.reelInstances ?? [])];
    const idx = params.instanceOrStackKey
      ? list.findIndex((i) => i.instanceId === params.instanceOrStackKey)
      : list.findIndex((i) => i.baseId === params.baseId);
    if (idx < 0) return { profile, feeFc, error: 'Item no longer exists in your inventory.' };
    const inst = list[idx];
    if (isItemLocked(profile, params.kind, inst.instanceId)) {
      return { profile, feeFc: 0, error: 'This item is locked. Unlock it first.' };
    }
    const spec =
      params.kind === 'rod'
        ? RODS.find((r) => r.id === inst.baseId)
        : REELS.find((r) => r.id === inst.baseId);
    if (!spec) return { profile, feeFc, error: 'Gear specification not found.' };
    list.splice(idx, 1);
    const ownedIds = Array.from(new Set(list.map((i) => i.baseId)));
    const setMeta = getGearSetDef(inst.setId);
    const nextProfile: PlayerProfile =
      params.kind === 'rod'
        ? {
            ...profile,
            coins: profile.coins - feeFc,
            ownedRods: ownedIds,
            rodInstances: list,
            marketplaceRevision: nextRev,
            updatedAt: Date.now(),
          }
        : {
            ...profile,
            coins: profile.coins - feeFc,
            ownedReels: ownedIds,
            reelInstances: list,
            marketplaceRevision: nextRev,
            updatedAt: Date.now(),
          };
    return {
      profile: nextProfile,
      feeFc,
      snapshot: {
        kind: params.kind,
        baseId: inst.baseId,
        itemName: spec.name,
        subtitle: `${setMeta ? `[SET: ${setMeta.name}] · ` : ''}${spec.brand} · ${spec.variantLabel}`,
        rarity: inst.rarity ?? 'basic',
        ...(inst.setId ? { setId: inst.setId } : {}),
        ...(inst.mythicPerkId ? { mythicPerkId: inst.mythicPerkId } : {}),
        stats: [...(inst.stats ?? [])],
        upgrades: { ...(inst.upgrades ?? {}) },
        investedUpgradeFc: inst.investedUpgradeFc ?? 0,
        qty: 1,
        directSellFc: getGearInstanceSellRefundFc(inst, spec.priceFc),
      },
    };
  }

  if (params.kind === 'braid') {
    const list = [...(profile.braidInstances ?? [])];
    const idx = params.instanceOrStackKey
      ? list.findIndex((b) => b.instanceId === params.instanceOrStackKey)
      : list.findIndex((b) => b.baseId === params.baseId);
    if (idx < 0) return { profile, feeFc, error: 'Braided line no longer exists in your inventory.' };
    const inst = list[idx];
    if (isItemLocked(profile, 'braid', inst.instanceId)) {
      return { profile, feeFc: 0, error: 'This line is locked. Unlock it first.' };
    }
    const spec = BRAIDS.find((b) => b.id === inst.baseId);
    if (!spec) return { profile, feeFc, error: 'Braid specification not found.' };
    list.splice(idx, 1);
    const ownedBraids = Array.from(new Set(list.map((b) => b.baseId)));
    const setMeta = getGearSetDef(inst.setId);
    return {
      profile: {
        ...profile,
        coins: profile.coins - feeFc,
        ownedBraids,
        braidInstances: list,
        marketplaceRevision: nextRev,
        updatedAt: Date.now(),
      },
      feeFc,
      snapshot: {
        kind: 'braid',
        baseId: inst.baseId,
        itemName: `${spec.brand} ${spec.series} #${spec.pe}`,
        subtitle: `${setMeta ? `[SET: ${setMeta.name}] · ` : ''}PE #${spec.pe} · ${Math.round(inst.remainingLengthM)}/${inst.maxLengthM}m`,
        rarity: inst.rarity ?? 'basic',
        ...(inst.setId ? { setId: inst.setId } : {}),
        ...(inst.mythicPerkId ? { mythicPerkId: inst.mythicPerkId } : {}),
        stats: [...(inst.stats ?? [])],
        qty: 1,
        remainingLengthM: inst.remainingLengthM,
        maxLengthM: inst.maxLengthM,
        directSellFc: getBraidInstanceSellRefundFc(inst, spec.priceFc),
      },
    };
  }

  if (params.kind === 'leader' || params.kind === 'rig') {
    const isLeader = params.kind === 'leader';
    const curLeaders = [...(profile.leaderInstances ?? [])];
    const curRigs = [...(profile.rigInstances ?? [])];
    const list = isLeader ? curLeaders : curRigs;
    const idx = params.instanceOrStackKey
      ? list.findIndex((i) => i.instanceId === params.instanceOrStackKey && i.qty > 0)
      : list.findIndex((i) => i.baseId === params.baseId && i.qty > 0);
    if (idx < 0) {
      return {
        profile,
        feeFc,
        error: isLeader
          ? 'Leader no longer exists in your inventory.'
          : 'Rig no longer exists in your inventory.',
      };
    }
    const inst = list[idx];
    if (isItemLocked(profile, params.kind, inst.instanceId)) {
      return { profile, feeFc: 0, error: 'This item is locked. Unlock it first.' };
    }
    if (isLeader) {
      const spec = LEADERS.find((l) => l.id === inst.baseId);
      if (!spec || spec.id === 'none') {
        return { profile, feeFc, error: 'Leader specification not found.' };
      }
      list.splice(idx, 1);
      const synced = syncTerminalFieldsFromInstances(
        {
          ...profile,
          coins: profile.coins - feeFc,
          marketplaceRevision: nextRev,
          updatedAt: Date.now(),
        },
        curLeaders,
        curRigs
      );
      return {
        profile: synced,
        feeFc,
        snapshot: {
          kind: 'leader',
          baseId: inst.baseId,
          itemName: spec.name,
          subtitle: `${spec.breakKg}kg · ${spec.diameterMm}mm · ×${inst.qty}`,
          rarity: inst.rarity ?? 'basic',
          stats: [...(inst.stats ?? [])],
          qty: inst.qty,
          durability: inst.durability,
          directSellFc:
            getTerminalInstanceSellRefundFc(inst, spec.priceFc, spec.packSize ?? LEADER_PACK_SIZE) *
            inst.qty,
        },
      };
    }
    const spec = RIGS.find((r) => r.id === inst.baseId);
    if (!spec || spec.id === 'direct') {
      return { profile, feeFc, error: 'Rig specification not found.' };
    }
    list.splice(idx, 1);
    const synced = syncTerminalFieldsFromInstances(
      {
        ...profile,
        coins: profile.coins - feeFc,
        marketplaceRevision: nextRev,
        updatedAt: Date.now(),
      },
      curLeaders,
      curRigs
    );
    return {
      profile: synced,
      feeFc,
      snapshot: {
        kind: 'rig',
        baseId: inst.baseId,
        itemName: spec.name,
        subtitle: `${inst.weightG && inst.weightG > 0 ? `${inst.weightG}g · ` : ''}×${inst.qty}`,
        rarity: inst.rarity ?? 'basic',
        stats: [...(inst.stats ?? [])],
        qty: inst.qty,
        durability: inst.durability,
        ...(inst.weightId ? { weightId: inst.weightId, weightG: inst.weightG } : {}),
        directSellFc:
          getTerminalInstanceSellRefundFc(inst, spec.priceFc, spec.packSize ?? RIG_PACK_SIZE) *
          inst.qty,
      },
    };
  }

  // Lure
  const lure = LURES.find((l) => l.id === params.baseId);
  if (!lure) return { profile, feeFc, error: 'Lure specification not found.' };
  const colId = params.colorId ?? lure.defaultColorId;
  const key = params.instanceOrStackKey || makeLureStackKey(params.baseId, colId);
  if (isItemLocked(profile, 'lure', key)) {
    return { profile, feeFc, error: 'This item is locked. Unlock it first.' };
  }
  const stack = profile.ownedLures[key];
  if (!stack || stack.qty <= 0) {
    return { profile, feeFc, error: 'Lure is no longer in your inventory.' };
  }
  const colorSpec = getLureColorById(stack.colorId, lure.category);
  const listQty = lure.category === 'softbait' ? stack.qty : 1;
  const nextLures = { ...profile.ownedLures };
  if (lure.category === 'softbait' || stack.qty <= 1) {
    delete nextLures[key];
  } else {
    nextLures[key] = { ...stack, qty: stack.qty - 1 };
  }
  const setMeta = getGearSetDef(stack.setId);
  return {
    profile: {
      ...profile,
      coins: profile.coins - feeFc,
      ownedLures: nextLures,
      marketplaceRevision: nextRev,
      updatedAt: Date.now(),
    },
    feeFc,
    snapshot: {
      kind: 'lure',
      baseId: lure.id,
      itemName: lure.name,
      subtitle: `${setMeta ? `[SET: ${setMeta.name}] · ` : ''}${lure.brand} · ${colorSpec.name}${listQty > 1 ? ` · ×${listQty}` : ''}`,
      rarity: stack.rarity ?? 'basic',
      ...(stack.setId ? { setId: stack.setId } : {}),
      stats: [...(stack.stats ?? [])],
      colorId: stack.colorId,
      colorName: colorSpec.name,
      qty: listQty,
      directSellFc: getSnapshotDirectSellFc({
        kind: 'lure',
        baseId: lure.id,
        rarity: stack.rarity ?? 'basic',
        qty: listQty,
      }),
    },
  };
}

/**
 * Pure idempotent helper used inside Firestore transactions when delivering a purchased
 * or cancelled Marketplace listing back to a player profile.
 */
export function addMarketplaceItemToProfile(
  profile: PlayerProfile,
  listing: MarketplaceItemSnapshot,
  opts?: { deltaCoins?: number; deterministicId?: string; markNew?: boolean }
): PlayerProfile {
  const deltaCoins = opts?.deltaCoins ?? 0;
  const detId = opts?.deterministicId;
  const markNew = opts?.markNew !== false;
  const nextRev = (profile.marketplaceRevision ?? 0) + 1;
  let working: PlayerProfile = {
    ...profile,
    coins: Math.max(0, profile.coins + deltaCoins),
    marketplaceRevision: nextRev,
    updatedAt: Date.now(),
  };

  if (listing.kind === 'rod' || listing.kind === 'reel') {
    const existingList =
      listing.kind === 'rod' ? working.rodInstances ?? [] : working.reelInstances ?? [];
    if (detId && existingList.some((i) => i.instanceId === detId)) {
      return working; // Idempotent retry guard
    }
    working = addGearInstance(working, listing.kind, listing.baseId, {
      rarity: listing.rarity,
      setId: resolveGearSetId(listing.setId),
      mythicPerkId: listing.mythicPerkId as MythicGearPerkId | undefined,
      stats: listing.stats as RolledStat[],
      upgrades: listing.upgrades,
      investedUpgradeFc: listing.investedUpgradeFc,
      instanceId: detId,
      source: 'marketplace',
      markNew,
    }).profile;
  } else if (listing.kind === 'braid') {
    const existingList = working.braidInstances ?? [];
    if (detId && existingList.some((b) => b.instanceId === detId)) {
      return working; // Idempotent retry guard
    }
    working = addBraidInstance(working, listing.baseId, {
      rarity: listing.rarity,
      setId: resolveGearSetId(listing.setId),
      mythicPerkId: listing.mythicPerkId as MythicBraidPerkId | undefined,
      stats: listing.stats as RolledBraidStat[],
      maxLengthM: listing.maxLengthM,
      remainingLengthM: listing.remainingLengthM,
      instanceId: detId,
      source: 'marketplace',
      markNew,
    }).profile;
  } else if (listing.kind === 'leader' || listing.kind === 'rig') {
    const existingList =
      listing.kind === 'leader' ? working.leaderInstances ?? [] : working.rigInstances ?? [];
    if (detId && existingList.some((i) => i.instanceId === detId)) {
      return working; // Idempotent retry guard
    }
    working = addTerminalInstanceToInventory(
      working,
      listing.kind,
      listing.baseId,
      listing.rarity ?? 'basic',
      Math.max(1, listing.qty),
      'marketplace',
      markNew,
      (listing.stats as RolledTerminalStat[]) ?? [],
      {
        weightId: listing.weightId,
        weightG: listing.weightG,
        durability: listing.durability ?? 100,
        instanceId: detId,
      }
    ).profile;
  } else {
    const lure = LURES.find((l) => l.id === listing.baseId);
    const colId = listing.colorId ?? lure?.defaultColorId ?? 'motor_oil';
    const isBasic =
      (!listing.rarity || listing.rarity === 'basic') &&
      !listing.setId &&
      (!listing.stats || listing.stats.length === 0);
    if (isBasic) {
      working = addLureToInventory(working, listing.baseId, colId, Math.max(1, listing.qty), markNew);
    } else {
      const detKey = detId
        ? `${makeLureStackKey(listing.baseId, colId)}::${detId}`
        : undefined;
      if (detKey && working.ownedLures[detKey]) {
        return working; // Idempotent retry guard
      }
      working = addSpecialLureStack(
        working,
        listing.baseId,
        colId,
        Math.max(1, listing.qty),
        listing.rarity,
        listing.stats as RolledLureStat[],
        resolveGearSetId(listing.setId),
        detKey,
        markNew
      ).profile;
    }
  }
  return {
    ...working,
    marketplaceRevision: nextRev,
    updatedAt: Date.now(),
  };
}

/**
 * Pure atomic helper used inside Firestore transactions when creating a Trade Offer.
 * Removes up to 8 selected items (no listing fee!) and escrows offeredFc from the offerer.
 */
export function removeItemsForTradeOffer(
  profile: PlayerProfile,
  items: TradeOfferItemPick[],
  offeredFc: number
): {
  profile: PlayerProfile;
  snapshots: MarketplaceItemSnapshot[];
  totalDirectSellFc: number;
  error?: string;
} {
  const cleanFc = Math.max(0, Math.round(offeredFc));
  if (!Number.isFinite(cleanFc) || cleanFc < 0 || cleanFc > 5_000_000) {
    return {
      profile,
      snapshots: [],
      totalDirectSellFc: 0,
      error: 'Offered Fish Coins must be between 0 and 5,000,000 FC.',
    };
  }
  if (items.length > 8) {
    return {
      profile,
      snapshots: [],
      totalDirectSellFc: 0,
      error: 'You can offer up to 8 items per trade.',
    };
  }
  if (items.length === 0 && cleanFc <= 0) {
    return {
      profile,
      snapshots: [],
      totalDirectSellFc: 0,
      error: 'Select at least one item or enter Fish Coins to offer.',
    };
  }
  if (profile.coins < cleanFc) {
    return {
      profile,
      snapshots: [],
      totalDirectSellFc: 0,
      error: `Need ${cleanFc.toLocaleString()} FC (you have ${profile.coins.toLocaleString()} FC).`,
    };
  }

  const seenKeys = new Set<string>();
  let working: PlayerProfile = {
    ...profile,
    rodInstances: [...(profile.rodInstances ?? [])],
    reelInstances: [...(profile.reelInstances ?? [])],
    braidInstances: [...(profile.braidInstances ?? [])],
    leaderInstances: [...(profile.leaderInstances ?? [])],
    rigInstances: [...(profile.rigInstances ?? [])],
    ownedLures: { ...(profile.ownedLures ?? {}) },
  };
  const snapshots: MarketplaceItemSnapshot[] = [];

  for (const pick of items) {
    const dedupKey = `${pick.kind}:${pick.instanceOrStackKey}`;
    if (seenKeys.has(dedupKey)) {
      return {
        profile,
        snapshots: [],
        totalDirectSellFc: 0,
        error: 'Duplicate item selected in trade offer.',
      };
    }
    seenKeys.add(dedupKey);

    if (isItemLocked(profile, pick.kind, pick.instanceOrStackKey)) {
      return {
        profile,
        snapshots: [],
        totalDirectSellFc: 0,
        error: 'One of the selected items is locked. Unlock it first.',
      };
    }
    if (pick.kind === 'rod' || pick.kind === 'reel') {
      const list =
        pick.kind === 'rod'
          ? [...(working.rodInstances ?? [])]
          : [...(working.reelInstances ?? [])];
      const idx = list.findIndex((i) => i.instanceId === pick.instanceOrStackKey);
      if (idx < 0) {
        return {
          profile,
          snapshots: [],
          totalDirectSellFc: 0,
          error: 'One of the selected items is no longer in your inventory.',
        };
      }
      const inst = list[idx];
      const spec =
        pick.kind === 'rod'
          ? RODS.find((r) => r.id === inst.baseId)
          : REELS.find((r) => r.id === inst.baseId);
      if (!spec) {
        return { profile, snapshots: [], totalDirectSellFc: 0, error: 'Gear spec not found.' };
      }
      list.splice(idx, 1);
      const ownedIds = Array.from(new Set(list.map((i) => i.baseId)));
      working =
        pick.kind === 'rod'
          ? { ...working, ownedRods: ownedIds, rodInstances: list }
          : { ...working, ownedReels: ownedIds, reelInstances: list };
      const setMeta = getGearSetDef(inst.setId);
      snapshots.push({
        kind: pick.kind,
        baseId: inst.baseId,
        itemName: spec.name,
        subtitle: `${setMeta ? `[SET: ${setMeta.name}] · ` : ''}${spec.brand} · ${spec.variantLabel}`,
        rarity: inst.rarity ?? 'basic',
        ...(inst.setId ? { setId: inst.setId } : {}),
        ...(inst.mythicPerkId ? { mythicPerkId: inst.mythicPerkId } : {}),
        stats: [...(inst.stats ?? [])],
        upgrades: { ...(inst.upgrades ?? {}) },
        investedUpgradeFc: inst.investedUpgradeFc ?? 0,
        qty: 1,
        directSellFc: getGearInstanceSellRefundFc(inst, spec.priceFc),
      });
    } else if (pick.kind === 'braid') {
      const list = [...(working.braidInstances ?? [])];
      const idx = list.findIndex((b) => b.instanceId === pick.instanceOrStackKey);
      if (idx < 0) {
        return {
          profile,
          snapshots: [],
          totalDirectSellFc: 0,
          error: 'Selected braided line is no longer in your inventory.',
        };
      }
      const inst = list[idx];
      const spec = BRAIDS.find((b) => b.id === inst.baseId);
      if (!spec) {
        return { profile, snapshots: [], totalDirectSellFc: 0, error: 'Braid spec not found.' };
      }
      list.splice(idx, 1);
      working = {
        ...working,
        ownedBraids: Array.from(new Set(list.map((b) => b.baseId))),
        braidInstances: list,
      };
      const setMeta = getGearSetDef(inst.setId);
      snapshots.push({
        kind: 'braid',
        baseId: inst.baseId,
        itemName: `${spec.brand} ${spec.series} #${spec.pe}`,
        subtitle: `${setMeta ? `[SET: ${setMeta.name}] · ` : ''}PE #${spec.pe} · ${Math.round(inst.remainingLengthM)}/${inst.maxLengthM}m`,
        rarity: inst.rarity ?? 'basic',
        ...(inst.setId ? { setId: inst.setId } : {}),
        ...(inst.mythicPerkId ? { mythicPerkId: inst.mythicPerkId } : {}),
        stats: [...(inst.stats ?? [])],
        qty: 1,
        remainingLengthM: inst.remainingLengthM,
        maxLengthM: inst.maxLengthM,
        directSellFc: getBraidInstanceSellRefundFc(inst, spec.priceFc),
      });
    } else if (pick.kind === 'leader' || pick.kind === 'rig') {
      const isLeader = pick.kind === 'leader';
      const curLeaders = [...(working.leaderInstances ?? [])];
      const curRigs = [...(working.rigInstances ?? [])];
      const list = isLeader ? curLeaders : curRigs;
      const idx = list.findIndex((i) => i.instanceId === pick.instanceOrStackKey && i.qty > 0);
      if (idx < 0) {
        return {
          profile,
          snapshots: [],
          totalDirectSellFc: 0,
          error: isLeader
            ? 'Selected leader is no longer in your inventory.'
            : 'Selected rig is no longer in your inventory.',
        };
      }
      const inst = list[idx];
      if (isLeader) {
        const spec = LEADERS.find((l) => l.id === inst.baseId);
        if (!spec || spec.id === 'none') {
          return { profile, snapshots: [], totalDirectSellFc: 0, error: 'Leader spec not found.' };
        }
        list.splice(idx, 1);
        working = syncTerminalFieldsFromInstances(working, curLeaders, curRigs);
        snapshots.push({
          kind: 'leader',
          baseId: inst.baseId,
          itemName: spec.name,
          subtitle: `${spec.breakKg}kg · ${spec.diameterMm}mm · ×${inst.qty}`,
          rarity: inst.rarity ?? 'basic',
          stats: [...(inst.stats ?? [])],
          qty: inst.qty,
          durability: inst.durability,
          directSellFc:
            getTerminalInstanceSellRefundFc(inst, spec.priceFc, spec.packSize ?? LEADER_PACK_SIZE) *
            inst.qty,
        });
      } else {
        const spec = RIGS.find((r) => r.id === inst.baseId);
        if (!spec || spec.id === 'direct') {
          return { profile, snapshots: [], totalDirectSellFc: 0, error: 'Rig spec not found.' };
        }
        list.splice(idx, 1);
        working = syncTerminalFieldsFromInstances(working, curLeaders, curRigs);
        snapshots.push({
          kind: 'rig',
          baseId: inst.baseId,
          itemName: spec.name,
          subtitle: `${inst.weightG && inst.weightG > 0 ? `${inst.weightG}g · ` : ''}×${inst.qty}`,
          rarity: inst.rarity ?? 'basic',
          stats: [...(inst.stats ?? [])],
          qty: inst.qty,
          durability: inst.durability,
          ...(inst.weightId ? { weightId: inst.weightId, weightG: inst.weightG } : {}),
          directSellFc:
            getTerminalInstanceSellRefundFc(inst, spec.priceFc, spec.packSize ?? RIG_PACK_SIZE) *
            inst.qty,
        });
      }
    } else {
      const lure = LURES.find((l) => l.id === pick.baseId);
      if (!lure) {
        return { profile, snapshots: [], totalDirectSellFc: 0, error: 'Lure spec not found.' };
      }
      const key =
        pick.instanceOrStackKey || makeLureStackKey(pick.baseId, pick.colorId ?? lure.defaultColorId);
      const stack = working.ownedLures[key];
      if (!stack || stack.qty <= 0) {
        return {
          profile,
          snapshots: [],
          totalDirectSellFc: 0,
          error: 'Selected lure is no longer in your inventory.',
        };
      }
      const colorSpec = getLureColorById(stack.colorId, lure.category);
      const offerQty = lure.category === 'softbait' ? stack.qty : 1;
      const nextLures = { ...working.ownedLures };
      if (lure.category === 'softbait' || stack.qty <= 1) {
        delete nextLures[key];
      } else {
        nextLures[key] = { ...stack, qty: stack.qty - 1 };
      }
      working = { ...working, ownedLures: nextLures };
      const setMeta = getGearSetDef(stack.setId);
      snapshots.push({
        kind: 'lure',
        baseId: lure.id,
        itemName: lure.name,
        subtitle: `${setMeta ? `[SET: ${setMeta.name}] · ` : ''}${lure.brand} · ${colorSpec.name}${offerQty > 1 ? ` · ×${offerQty}` : ''}`,
        rarity: stack.rarity ?? 'basic',
        ...(stack.setId ? { setId: stack.setId } : {}),
        stats: [...(stack.stats ?? [])],
        colorId: stack.colorId,
        colorName: colorSpec.name,
        qty: offerQty,
        directSellFc: getSnapshotDirectSellFc({
          kind: 'lure',
          baseId: lure.id,
          rarity: stack.rarity ?? 'basic',
          qty: offerQty,
        }),
      });
    }
  }

  const totalDirectSellFc = snapshots.reduce(
    (sum, s) => sum + (s.directSellFc ?? getSnapshotDirectSellFc(s)),
    0
  );
  const nextProfile: PlayerProfile = {
    ...working,
    coins: working.coins - cleanFc,
    marketplaceRevision: (working.marketplaceRevision ?? 0) + 1,
    updatedAt: Date.now(),
  };
  return { profile: nextProfile, snapshots, totalDirectSellFc };
}

/**
 * Pure idempotent helper used inside Firestore transactions when delivering multiple
 * trade offer items + optional Fish Coins to a player profile (with 500-item array cap guard).
 */
export function addMultipleMarketplaceItemsToProfile(
  profile: PlayerProfile,
  items: MarketplaceItemSnapshot[],
  opts?: { deltaCoins?: number; deterministicPrefix?: string; trackEarnedCoins?: boolean; markNew?: boolean }
): { profile: PlayerProfile; error?: string } {
  const deltaCoins = Math.max(0, Math.round(opts?.deltaCoins ?? 0));
  const prefix = opts?.deterministicPrefix;
  const markNew = opts?.markNew !== false;

  let addRods = 0;
  let addReels = 0;
  let addBraids = 0;
  const existingRods = new Set((profile.rodInstances ?? []).map((i) => i.instanceId));
  const existingReels = new Set((profile.reelInstances ?? []).map((i) => i.instanceId));
  const existingBraids = new Set((profile.braidInstances ?? []).map((i) => i.instanceId));
  items.forEach((it, idx) => {
    const detId = prefix ? `${prefix}_${idx}` : undefined;
    if (it.kind === 'rod' && (!detId || !existingRods.has(detId))) addRods++;
    if (it.kind === 'reel' && (!detId || !existingReels.has(detId))) addReels++;
    if (it.kind === 'braid' && (!detId || !existingBraids.has(detId))) addBraids++;
  });
  const MAX_GEAR_INSTANCES = 500;
  if (
    (addRods > 0 && (profile.rodInstances?.length ?? 0) + addRods > MAX_GEAR_INSTANCES) ||
    (addReels > 0 && (profile.reelInstances?.length ?? 0) + addReels > MAX_GEAR_INSTANCES) ||
    (addBraids > 0 && (profile.braidInstances?.length ?? 0) + addBraids > MAX_GEAR_INSTANCES)
  ) {
    return {
      profile,
      error: `Inventory full (max ${MAX_GEAR_INSTANCES} rods/reels/braids). Sell or remove items first.`,
    };
  }

  let working: PlayerProfile = {
    ...profile,
    coins: Math.min(5_000_000, profile.coins + deltaCoins),
    ...(opts?.trackEarnedCoins && deltaCoins > 0
      ? { totalEarnedCoins: (profile.totalEarnedCoins ?? 0) + deltaCoins }
      : {}),
    marketplaceRevision: (profile.marketplaceRevision ?? 0) + 1,
    updatedAt: Date.now(),
  };

  items.forEach((item, idx) => {
    working = addMarketplaceItemToProfile(working, item, {
      deltaCoins: 0,
      deterministicId: prefix ? `${prefix}_${idx}` : undefined,
      markNew,
    });
  });

  return { profile: working };
}

export function consumeOneLureUnit(
  profile: PlayerProfile,
  lureId: string,
  colorId: string,
  stackKey?: string,
  forceSell = false,
  indestructibleFromSet = false
): { profile: PlayerProfile; remainingQty: number; protected?: boolean } {
  const key = stackKey || makeLureStackKey(lureId, colorId);
  const existing = profile.ownedLures[key];
  if (!existing || existing.qty <= 0) {
    return { profile, remainingQty: 0 };
  }
  // Indestructible lures (rolled OR set-bonus) can NEVER be lost in water/snags/pike bite-offs (only manually sold)
  if (!forceSell && (indestructibleFromSet || hasLureStat(existing.stats, 'lure_cannot_lose'))) {
    return { profile, remainingQty: existing.qty, protected: true };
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
 * Respects `lure_cannot_lose` (infinite durability & never lost) and `softbaitSavePct`.
 */
export function applySoftbaitHitWear(
  profile: PlayerProfile,
  lure: LureSpec,
  colorId: string,
  event: 'short_strike' | 'catch_perch' | 'catch_pike',
  stackKey?: string,
  softbaitSavePct = 0,
  indestructibleFromSet = false
): {
  profile: PlayerProfile;
  rippedOff: boolean;
  wornOut: boolean;
  newDurability: number;
  remainingQty: number;
} {
  const key = stackKey || makeLureStackKey(lure.id, colorId);
  const existing = profile.ownedLures[key];
  if (lure.category !== 'softbait') {
    return {
      profile,
      rippedOff: false,
      wornOut: false,
      newDurability: 100,
      remainingQty: existing?.qty ?? 1,
    };
  }
  if (!existing || existing.qty <= 0) {
    return { profile, rippedOff: false, wornOut: false, newDurability: 0, remainingQty: 0 };
  }
  // Confirmed rule: if a softbait rolls `lure_cannot_lose` OR a Set bonus grants Indestructible, it has INFINITE durability!
  if (indestructibleFromSet || hasLureStat(existing.stats, 'lure_cannot_lose')) {
    return {
      profile,
      rippedOff: false,
      wornOut: false,
      newDurability: 100,
      remainingQty: existing.qty,
    };
  }

  const wearScale = Math.max(0.45, 1 - softbaitSavePct / 100);
  // Small chance to rip/lose a softbait right on a hit!
  const ripChance =
    (event === 'catch_pike' ? 0.05 : event === 'short_strike' ? 0.02 : 0.015) * wearScale;
  if (Math.random() < ripChance) {
    const res = consumeOneLureUnit(profile, lure.id, colorId, key, false, indestructibleFromSet);
    return {
      profile: res.profile,
      rippedOff: true,
      wornOut: false,
      newDurability: res.remainingQty > 0 ? 100 : 0,
      remainingQty: res.remainingQty,
    };
  }

  const rawDamage =
    event === 'catch_pike'
      ? 22 + Math.round(Math.random() * 16)
      : event === 'catch_perch'
      ? 8 + Math.round(Math.random() * 8)
      : 4 + Math.round(Math.random() * 6);
  const damage = Math.max(2, Math.round(rawDamage * wearScale));

  const nextDur = existing.durability - damage;
  if (nextDur <= 0) {
    const res = consumeOneLureUnit(profile, lure.id, colorId, key, false, indestructibleFromSet);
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

export type SnagSeverity = 'light' | 'stubborn' | 'deadlock';

/**
 * Rolls snag severity based on snag reason, lure/rig type, and snag resistance bonuses.
 */
export function rollSnagSeverity(
  loadout: TackleLoadout,
  reason: 'reeds' | 'bottom',
  rpgBonuses?: AggregatedRpgBonuses
): SnagSeverity {
  let light = reason === 'reeds' ? 0.44 : 0.34;
  let deadlock = reason === 'reeds' ? 0.16 : 0.22;

  if (loadout.lure.category === 'hardbait' || loadout.lure.category === 'spoon') {
    deadlock += 0.07;
    light -= 0.07;
  }
  if (loadout.lure.supportsRig && loadout.rig.id === 'texas') {
    deadlock -= 0.09;
    light += 0.09;
  }

  const totalResist =
    (rpgBonuses?.snagResistPct ?? 0) +
    (rpgBonuses?.lureSnagGuardPct ?? 0) +
    (loadout.leader.snagResistPct ?? 0);
  const shift = Math.min(0.10, totalResist * 0.0012);
  deadlock -= shift;
  light += shift * 0.8;

  deadlock = Math.max(0.08, Math.min(0.35, deadlock));
  light = Math.max(0.18, Math.min(0.62, light));

  const r = Math.random();
  if (r < light) return 'light';
  if (r < light + (1 - light - deadlock)) return 'stubborn';
  return 'deadlock';
}

/**
 * Evaluates immediate snag chance when a cast lure splashes down directly inside a reed bed.
 */
export function evaluateReedCastSnag(
  loadout: TackleLoadout,
  isHeavyMarsh: boolean,
  rpgBonuses?: AggregatedRpgBonuses
): boolean {
  if (rpgBonuses?.mythicSnagGhost) return false;
  let prob = isHeavyMarsh ? 0.78 : 0.42;
  const rigSnagResist = loadout.lure.supportsRig ? loadout.rig.snagResistPct ?? 0 : 0;
  if (rigSnagResist > 0) {
    prob *= Math.max(0.25, 1 - rigSnagResist / 100);
  }
  if (loadout.lure.targetRunDepthM === 0.05) {
    prob *= 0.35;
  } else if (loadout.lure.category === 'hardbait' || loadout.lure.category === 'spoon') {
    prob *= 1.32;
  }
  const snagReduction = Math.max(
    0.35,
    1 -
      ((rpgBonuses?.snagResistPct ?? 0) +
        (rpgBonuses?.lureSnagGuardPct ?? 0) +
        (loadout.leader.snagResistPct ?? 0)) /
        100
  );
  prob = Math.max(0.05, Math.min(0.92, prob * snagReduction));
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
  dt: number,
  rpgBonuses?: AggregatedRpgBonuses,
  lakeId: LakeId = 'lisi_lake'
): { snagged: boolean; reason: 'reeds' | 'bottom' | null } {
  if (!isMoving || rpgBonuses?.mythicSnagGhost) return { snagged: false, reason: null };

  const rigSnagResist = loadout.lure.supportsRig ? loadout.rig.snagResistPct ?? 0 : 0;
  const rigFactor = rigSnagResist > 0 ? Math.max(0.25, 1 - rigSnagResist / 100) : 1;
  const snagReduction = Math.max(
    0.35,
    1 -
      ((rpgBonuses?.snagResistPct ?? 0) +
        (rpgBonuses?.lureSnagGuardPct ?? 0) +
        (loadout.leader.snagResistPct ?? 0)) /
        100
  );

  const reedCheck = isInsideReedBedFor(lakeId, lureX, lureZ);
  if (reedCheck.inReeds) {
    let reedRate = reedCheck.isHeavyMarsh ? 0.52 : 0.24;
    reedRate *= rigFactor;
    if (loadout.lure.targetRunDepthM === 0.05) {
      reedRate *= 0.35;
    } else if (loadout.lure.category === 'hardbait' || loadout.lure.category === 'spoon') {
      reedRate *= 1.3;
    }
    reedRate *= snagReduction;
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
  baseRatePerSec *= rigFactor;
  if (loadout.lure.category === 'hardbait' || loadout.lure.category === 'spoon') {
    baseRatePerSec *= 1.25;
  }
  baseRatePerSec *= snagReduction;

  return Math.random() < baseRatePerSec * dt
    ? { snagged: true, reason: 'bottom' }
    : { snagged: false, reason: null };
}

/**
 * Evaluates freeing a snag vs. snapping off and losing the bait.
 */
export function resolveSnagAttempt(
  loadout: TackleLoadout,
  rpgBonuses?: AggregatedRpgBonuses
): {
  freed: boolean;
  foundBonusLure: boolean;
} {
  // Stronger braid & weedless rigs pull free more reliably
  const strengthBonus = Math.min(0.24, loadout.braid.breakKg * 0.018);
  const rigSnagResist = loadout.lure.supportsRig ? loadout.rig.snagResistPct ?? 0 : 0;
  const weedlessBonus = rigSnagResist >= 40 ? 0.18 : rigSnagResist >= 25 ? 0.09 : 0;
  const rpgFreeBonus = (rpgBonuses?.snagFreePct ?? 0) / 100;
  const freeProb = Math.min(0.92, 0.5 + strengthBonus + weedlessBonus + rpgFreeBonus);
  const freed = Math.random() < freeProb;
  // Heavily reduced snag bonus lure rate so catching fish is always more rewarding
  const treasureMult = 1 + (rpgBonuses?.treasureMagnetPct ?? 0) / 100;
  const foundBonusLure = freed && Math.random() < 0.012 * treasureMult;
  return { freed, foundBonusLure };
}

/**
 * Rolls a random lost lure from the game catalog (softbait 1pc, spoon, or hardbait)
 * with a chance to be uncommon, rare, or unique!
 */
export function rollRandomFoundLure(treasureMagnetPct = 0): {
  lure: LureSpec;
  colorId: string;
  colorName: string;
  rarity: ItemRarity;
  stats: RolledLureStat[];
} {
  // Weight toward softbaits & hardbaits so 3–7" shads and 20–80g hardbaits can also be recovered!
  const roll = Math.random();
  let pool: LureSpec[];
  if (roll < 0.55) {
    pool = LURES.filter((l) => l.category === 'softbait');
  } else if (roll < 0.73) {
    pool = LURES.filter((l) => l.category === 'spoon');
  } else {
    pool = LURES.filter((l) => l.category === 'hardbait');
  }
  const lure = pool[Math.floor(Math.random() * pool.length)] ?? LURES[0];
  const colors = getColorsForCategory(lure.category);
  const chosenColor = colors[Math.floor(Math.random() * colors.length)] ?? getLureColorById(lure.defaultColorId);

  const tmBoost = Math.min(0.12, (Math.max(0, treasureMagnetPct) / 100) * 0.15);
  const uniqueChance = 0.06 + tmBoost * 0.25;
  const rareChance = 0.16 + tmBoost * 0.45;
  const uncommonChance = 0.33 + tmBoost * 0.3;
  const rRoll = Math.random();
  const rarity: ItemRarity =
    rRoll < uniqueChance
      ? 'unique'
      : rRoll < uniqueChance + rareChance
      ? 'rare'
      : rRoll < uniqueChance + rareChance + uncommonChance
      ? 'uncommon'
      : 'basic';
  const stats = rarity === 'basic' ? [] : rollLureStatsForRarity(rarity, lure);

  return {
    lure,
    colorId: chosenColor.id,
    colorName: chosenColor.name,
    rarity,
    stats,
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
  return resolveOwnedLoadout(
    profile,
    {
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
    },
    ids.lureStackKey,
    ids.rigInstanceId
  );
}

/**
 * Helper to resolve a valid TackleLoadout from a player's owned gear (falling back gracefully).
 */
export function resolveOwnedLoadout(
  profile: PlayerProfile,
  current: TackleLoadout,
  preferredLureStackKey?: string,
  preferredRigInstanceId?: string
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
    ((current.leader.id === 'none' || getLeaderStockQty(profile, current.leader.id) > 0) &&
      LEADERS.find((l) => l.id === current.leader.id)) ||
    LEADERS.find((l) => l.id === 'none' || getLeaderStockQty(profile, l.id) > 0) ||
    LEADERS[0];

  const ownedStacks = getOwnedLureStacks(profile);
  const prefStack = preferredLureStackKey ? profile.ownedLures[preferredLureStackKey] : undefined;
  const basicStack = profile.ownedLures[makeLureStackKey(current.lure.id, current.lureColorId)];
  const matchedSpecialStack = ownedStacks.find(
    (s) => s.lureId === current.lure.id && s.colorId === current.lureColorId
  );
  const curStack =
    prefStack && prefStack.qty > 0
      ? prefStack
      : basicStack && basicStack.qty > 0
      ? basicStack
      : matchedSpecialStack;
  const chosenStack = curStack && curStack.qty > 0 ? curStack : ownedStacks[0];

  const lure =
    (chosenStack && LURES.find((l) => l.id === chosenStack.lureId)) || LURES[0];
  const lureColorId = chosenStack ? chosenStack.colorId : lure.defaultColorId;

  const hasRig = (rId: string) => rId === 'direct' || getRigStockQty(profile, rId) > 0;
  let rig = RIGS[0];
  let rigInst: OwnedTerminalInstance | undefined;
  let weight = WEIGHTS[0];
  if (lure.supportsRig) {
    const ownedSoftInsts = (profile.rigInstances ?? []).filter(
      (i) => i.qty > 0 && RIGS.some((r) => r.id === i.baseId && r.requiresSoftbait)
    );
    const exactRigInst = preferredRigInstanceId
      ? ownedSoftInsts.find((i) => i.instanceId === preferredRigInstanceId)
      : undefined;
    if (exactRigInst) {
      rigInst = exactRigInst;
    } else if (ownedSoftInsts.length > 0) {
      const targetG = current.weight.grams > 0 ? current.weight.grams : 5;
      const rodMaxG = rod.maxTestG;
      const fitsRod = ownedSoftInsts.filter((i) => (i.weightG ?? 0) <= rodMaxG);
      const pool = fitsRod.length > 0 ? fitsRod : ownedSoftInsts;
      rigInst = [...pool].sort((a, b) => {
        const dA = Math.abs((a.weightG ?? 5) - targetG);
        const dB = Math.abs((b.weightG ?? 5) - targetG);
        if (dA !== dB) return dA - dB;
        const sameA = a.baseId === current.rig.id ? 0 : 1;
        const sameB = b.baseId === current.rig.id ? 0 : 1;
        if (sameA !== sameB) return sameA - sameB;
        return (RARITY_RANK_TERM[b.rarity] ?? 0) - (RARITY_RANK_TERM[a.rarity] ?? 0);
      })[0];
    }
    if (rigInst) {
      rig = RIGS.find((r) => r.id === rigInst!.baseId && r.requiresSoftbait) ?? RIGS[0];
      const builtInWeight = rigInst.weightId
        ? WEIGHTS.find((w) => w.id === rigInst!.weightId && w.grams > 0)
        : undefined;
      weight = builtInWeight ?? WEIGHTS[0];
    } else {
      const ownedSoftRig = RIGS.find((r) => r.requiresSoftbait && hasRig(r.id));
      rig = ownedSoftRig ?? RIGS[0];
      weight = WEIGHTS[0];
    }
  }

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

export function upsertTacklePreset(
  profile: PlayerProfile,
  preset: TacklePreset
): { ok: boolean; profile: PlayerProfile; error?: string } {
  const cleanName = preset.name.trim().slice(0, 22);
  if (!cleanName) {
    return { ok: false, profile, error: 'Preset name is required.' };
  }
  const existing = [...(profile.presets ?? [])];
  const existingIdx = existing.findIndex((p) => p.id === preset.id);
  if (existingIdx < 0 && existing.length >= MAX_TACKLE_PRESETS) {
    return { ok: false, profile, error: `Maximum ${MAX_TACKLE_PRESETS} presets allowed.` };
  }
  const iconTaken = existing.find(
    (p) => p.id !== preset.id && p.iconId === preset.iconId
  );
  if (iconTaken) {
    return {
      ok: false,
      profile,
      error: `Icon already used by "${iconTaken.name}".`,
    };
  }
  const savedPreset: TacklePreset = {
    ...preset,
    name: cleanName,
    updatedAt: Date.now(),
  };
  if (existingIdx >= 0) {
    existing[existingIdx] = savedPreset;
  } else {
    existing.push(savedPreset);
  }
  return {
    ok: true,
    profile: {
      ...profile,
      presets: existing,
      updatedAt: Date.now(),
    },
  };
}

export function deleteTacklePreset(
  profile: PlayerProfile,
  presetId: string
): PlayerProfile {
  const next = (profile.presets ?? []).filter((p) => p.id !== presetId);
  return {
    ...profile,
    presets: next,
    updatedAt: Date.now(),
  };
}

export function inspectPresetMissingSlots(
  profile: PlayerProfile,
  preset: TacklePreset
): Array<'rod' | 'reel' | 'braid' | 'leader' | 'lure' | 'rig'> {
  const missing: Array<'rod' | 'reel' | 'braid' | 'leader' | 'lure' | 'rig'> = [];
  const hasRod = preset.rodInstanceId
    ? Boolean(profile.rodInstances?.some((i) => i.instanceId === preset.rodInstanceId))
    : profile.ownedRods.includes(preset.rodId);
  if (!hasRod) missing.push('rod');

  const hasReel = preset.reelInstanceId
    ? Boolean(profile.reelInstances?.some((i) => i.instanceId === preset.reelInstanceId))
    : profile.ownedReels.includes(preset.reelId);
  if (!hasReel) missing.push('reel');

  const hasBraid = preset.braidInstanceId
    ? Boolean(profile.braidInstances?.some((i) => i.instanceId === preset.braidInstanceId))
    : profile.ownedBraids.includes(preset.braidId);
  if (!hasBraid) missing.push('braid');

  if (preset.leaderId !== 'none') {
    const hasLeader = preset.leaderInstanceId
      ? Boolean(
          profile.leaderInstances?.some(
            (i) => i.instanceId === preset.leaderInstanceId && i.qty > 0
          )
        )
      : getLeaderStockQty(profile, preset.leaderId) > 0;
    if (!hasLeader) missing.push('leader');
  }

  const stack =
    (preset.lureStackKey ? profile.ownedLures[preset.lureStackKey] : undefined) ??
    profile.ownedLures[makeLureStackKey(preset.lureId, preset.lureColorId)];
  if (!stack || stack.qty <= 0) missing.push('lure');

  const lureSpec = LURES.find((l) => l.id === preset.lureId);
  if (lureSpec?.supportsRig) {
    const ownedSoftInsts = (profile.rigInstances ?? []).filter(
      (i) => i.qty > 0 && RIGS.some((r) => r.id === i.baseId && r.requiresSoftbait)
    );
    const hasRig = preset.rigInstanceId
      ? ownedSoftInsts.some((i) => i.instanceId === preset.rigInstanceId)
      : ownedSoftInsts.some(
          (i) =>
            (!preset.rigId || preset.rigId === 'direct' || i.baseId === preset.rigId) &&
            (!preset.weightId || preset.weightId === 'w_0' || i.weightId === preset.weightId)
        ) || ownedSoftInsts.length > 0;
    if (!hasRig) missing.push('rig');
  }

  return missing;
}

export function resolvePresetToLoadout(
  profile: PlayerProfile,
  preset: TacklePreset,
  fallback: TackleLoadout
): {
  loadout: TackleLoadout;
  rodInstanceId?: string;
  reelInstanceId?: string;
  braidInstanceId?: string;
  leaderInstanceId?: string;
  rigInstanceId?: string;
  lureStackKey?: string;
  missingSlots: Array<'rod' | 'reel' | 'braid' | 'leader' | 'lure' | 'rig'>;
} {
  const missingSlots = inspectPresetMissingSlots(profile, preset);

  const rodInst =
    (preset.rodInstanceId &&
      profile.rodInstances?.find((i) => i.instanceId === preset.rodInstanceId)) ||
    profile.rodInstances?.find((i) => i.baseId === preset.rodId) ||
    profile.rodInstances?.[0];
  const rod =
    (rodInst && RODS.find((r) => r.id === rodInst.baseId)) ||
    (profile.ownedRods.includes(preset.rodId) && RODS.find((r) => r.id === preset.rodId)) ||
    fallback.rod;

  const reelInst =
    (preset.reelInstanceId &&
      profile.reelInstances?.find((i) => i.instanceId === preset.reelInstanceId)) ||
    profile.reelInstances?.find((i) => i.baseId === preset.reelId) ||
    profile.reelInstances?.[0];
  const reel =
    (reelInst && REELS.find((r) => r.id === reelInst.baseId)) ||
    (profile.ownedReels.includes(preset.reelId) && REELS.find((r) => r.id === preset.reelId)) ||
    fallback.reel;

  const gearRatio =
    REEL_GEAR_RATIOS.find((g) => g.id === preset.gearRatioId) ?? fallback.gearRatio;

  const braidInst =
    (preset.braidInstanceId &&
      profile.braidInstances?.find((i) => i.instanceId === preset.braidInstanceId)) ||
    profile.braidInstances?.find((i) => i.baseId === preset.braidId) ||
    profile.braidInstances?.[0];
  const braid =
    (braidInst && BRAIDS.find((b) => b.id === braidInst.baseId)) ||
    (profile.ownedBraids.includes(preset.braidId) &&
      BRAIDS.find((b) => b.id === preset.braidId)) ||
    fallback.braid;

  let leaderInst =
    (preset.leaderInstanceId &&
      profile.leaderInstances?.find((i) => i.instanceId === preset.leaderInstanceId && i.qty > 0)) ||
    getLeaderInstanceById(profile, undefined, preset.leaderId);
  let leader =
    ((preset.leaderId === 'none' || getLeaderStockQty(profile, preset.leaderId) > 0) &&
      LEADERS.find((l) => l.id === (leaderInst?.baseId ?? preset.leaderId))) ||
    (fallback.leader.id === 'none' || getLeaderStockQty(profile, fallback.leader.id) > 0
      ? fallback.leader
      : LEADERS[0]);

  const exactStack =
    (preset.lureStackKey ? profile.ownedLures[preset.lureStackKey] : undefined) ??
    profile.ownedLures[makeLureStackKey(preset.lureId, preset.lureColorId)];
  const ownedStacks = getOwnedLureStacks(profile);
  const chosenStack =
    exactStack && exactStack.qty > 0
      ? exactStack
      : ownedStacks.find((s) => s.lureId === preset.lureId && s.colorId === preset.lureColorId) ??
        ownedStacks[0];
  const lure =
    (chosenStack && LURES.find((l) => l.id === chosenStack.lureId)) || fallback.lure;
  const lureColorId = chosenStack ? chosenStack.colorId : lure.defaultColorId;
  const lureStackKey =
    chosenStack?.stackKey ?? makeLureStackKey(lure.id, lureColorId);

  let rig = RIGS[0];
  let rigInst: OwnedTerminalInstance | undefined;
  let weight = WEIGHTS[0];
  if (lure.supportsRig) {
    rigInst =
      (preset.rigInstanceId &&
        profile.rigInstances?.find((i) => i.instanceId === preset.rigInstanceId && i.qty > 0)) ||
      (preset.rigId && preset.rigId !== 'direct' && preset.weightId
        ? profile.rigInstances?.find(
            (i) => i.baseId === preset.rigId && i.weightId === preset.weightId && i.qty > 0
          )
        : undefined) ||
      (preset.rigId && preset.rigId !== 'direct'
        ? getRigInstanceById(profile, undefined, preset.rigId)
        : undefined);
    rig =
      (preset.rigId &&
        preset.rigId !== 'direct' &&
        getRigStockQty(profile, preset.rigId) > 0 &&
        RIGS.find((r) => r.id === (rigInst?.baseId ?? preset.rigId) && r.requiresSoftbait)) ||
      RIGS.find((r) => r.requiresSoftbait && getRigStockQty(profile, r.id) > 0) ||
      (fallback.rig.requiresSoftbait && getRigStockQty(profile, fallback.rig.id) > 0
        ? fallback.rig
        : RIGS[0]);
    if (!rigInst && rig.id !== 'direct') {
      rigInst = getRigInstanceById(profile, undefined, rig.id);
    }
    const rigWeightId = rigInst?.weightId;
    const builtInW = rigWeightId
      ? WEIGHTS.find((w) => w.id === rigWeightId && w.grams > 0)
      : undefined;
    weight = builtInW ?? WEIGHTS[0];
  }

  // Enforce 1 Mythic terminal item max (Rig takes precedence if legacy preset stores both)
  if (isMythicTerminalInstance(leaderInst) && isMythicTerminalInstance(rigInst)) {
    const safeLeaderInst = profile.leaderInstances?.find(
      (i) => i.qty > 0 && !isMythicTerminalInstance(i)
    );
    leaderInst = safeLeaderInst;
    leader =
      (safeLeaderInst && LEADERS.find((l) => l.id === safeLeaderInst.baseId)) || LEADERS[0];
  }

  return {
    loadout: {
      rod,
      reel,
      gearRatio,
      braid,
      leader,
      lure,
      lureColorId,
      rig,
      weight,
    },
    rodInstanceId: rodInst?.instanceId,
    reelInstanceId: reelInst?.instanceId,
    braidInstanceId: braidInst?.instanceId,
    leaderInstanceId: leaderInst?.instanceId,
    rigInstanceId: rigInst?.instanceId,
    lureStackKey,
    missingSlots,
  };
}

// ==================== HARDCORE CHALLENGE ESCROWED LOOT POOL ====================

export interface HardcoreEscrowedLure {
  stackKey: string;
  stack: OwnedLureStack;
  deltaQty: number;
}

export interface HardcoreLootSummaryLine {
  label: string;
  rarity?: ItemRarity;
  qty?: number;
  catcherName?: string;
}

export interface HardcoreLootPool {
  lootboxKeys: number;
  rodInstances: OwnedGearInstance[];
  reelInstances: OwnedGearInstance[];
  braidInstances: OwnedBraidInstance[];
  leaderInstances: OwnedTerminalInstance[];
  rigInstances: OwnedTerminalInstance[];
  lureStacks: HardcoreEscrowedLure[];
  summaryLines: HardcoreLootSummaryLine[];
}

function stripUndefinedDeep<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createEmptyHardcoreLootPool(): HardcoreLootPool {
  return {
    lootboxKeys: 0,
    rodInstances: [],
    reelInstances: [],
    braidInstances: [],
    leaderInstances: [],
    rigInstances: [],
    lureStacks: [],
    summaryLines: [],
  };
}

export function countHardcoreLootItems(pool: HardcoreLootPool | null | undefined): number {
  if (!pool) return 0;
  return (
    Math.max(0, pool.lootboxKeys ?? 0) +
    (pool.rodInstances?.length ?? 0) +
    (pool.reelInstances?.length ?? 0) +
    (pool.braidInstances?.length ?? 0) +
    (pool.leaderInstances?.length ?? 0) +
    (pool.rigInstances?.length ?? 0) +
    (pool.lureStacks?.length ?? 0)
  );
}

/**
 * Computes the exact positive loot delta between a pre-drop profile and post-drop
 * profile so Hardcore Challenges can escrow every caught fish drop into Firestore.
 * Returns null if nothing dropped.
 */
export function extractHardcoreLootDelta(
  before: PlayerProfile,
  after: PlayerProfile,
  catcherName?: string
): HardcoreLootPool | null {
  const pool = createEmptyHardcoreLootPool();
  const keysDiff = Math.max(0, (after.lootboxKeys ?? 0) - (before.lootboxKeys ?? 0));
  if (keysDiff > 0) {
    pool.lootboxKeys = keysDiff;
    pool.summaryLines.push({
      label: `Lootbox Key${keysDiff > 1 ? 's' : ''}`,
      qty: keysDiff,
      catcherName,
    });
  }

  const beforeRodIds = new Set((before.rodInstances ?? []).map((i) => i.instanceId));
  for (const inst of after.rodInstances ?? []) {
    if (!beforeRodIds.has(inst.instanceId)) {
      pool.rodInstances.push(stripUndefinedDeep(inst));
      const spec = RODS.find((r) => r.id === inst.baseId);
      pool.summaryLines.push({
        label: spec ? `${spec.brand} ${spec.name}` : inst.baseId,
        rarity: getEffectiveGearRarity(inst),
        qty: 1,
        catcherName,
      });
    }
  }

  const beforeReelIds = new Set((before.reelInstances ?? []).map((i) => i.instanceId));
  for (const inst of after.reelInstances ?? []) {
    if (!beforeReelIds.has(inst.instanceId)) {
      pool.reelInstances.push(stripUndefinedDeep(inst));
      const spec = REELS.find((r) => r.id === inst.baseId);
      pool.summaryLines.push({
        label: spec ? `${spec.brand} ${spec.name}` : inst.baseId,
        rarity: getEffectiveGearRarity(inst),
        qty: 1,
        catcherName,
      });
    }
  }

  const beforeBraidIds = new Set((before.braidInstances ?? []).map((i) => i.instanceId));
  for (const inst of after.braidInstances ?? []) {
    if (!beforeBraidIds.has(inst.instanceId)) {
      pool.braidInstances.push(stripUndefinedDeep(inst));
      const spec = BRAIDS.find((b) => b.id === inst.baseId);
      pool.summaryLines.push({
        label: spec ? spec.label : inst.baseId,
        rarity: inst.rarity,
        qty: 1,
        catcherName,
      });
    }
  }

  const beforeLeaderMap = new Map<string, number>();
  for (const inst of before.leaderInstances ?? []) {
    beforeLeaderMap.set(inst.instanceId, inst.qty);
  }
  for (const inst of after.leaderInstances ?? []) {
    const prevQty = beforeLeaderMap.get(inst.instanceId) ?? 0;
    const diffQty = inst.qty - prevQty;
    if (diffQty > 0) {
      const cloned = stripUndefinedDeep({ ...inst, qty: diffQty });
      pool.leaderInstances.push(cloned);
      const spec = LEADERS.find((l) => l.id === inst.baseId);
      pool.summaryLines.push({
        label: spec ? spec.name : inst.baseId,
        rarity: inst.rarity,
        qty: diffQty,
        catcherName,
      });
    }
  }

  const beforeRigMap = new Map<string, number>();
  for (const inst of before.rigInstances ?? []) {
    beforeRigMap.set(inst.instanceId, inst.qty);
  }
  for (const inst of after.rigInstances ?? []) {
    const prevQty = beforeRigMap.get(inst.instanceId) ?? 0;
    const diffQty = inst.qty - prevQty;
    if (diffQty > 0) {
      const cloned = stripUndefinedDeep({ ...inst, qty: diffQty });
      pool.rigInstances.push(cloned);
      const spec = RIGS.find((r) => r.id === inst.baseId);
      const wPrefix = inst.weightG && inst.weightG > 0 ? `${inst.weightG}g ` : '';
      pool.summaryLines.push({
        label: `${wPrefix}${spec ? spec.name : inst.baseId}`,
        rarity: inst.rarity,
        qty: diffQty,
        catcherName,
      });
    }
  }

  const beforeLures = before.ownedLures ?? {};
  for (const [key, st] of Object.entries(after.ownedLures ?? {})) {
    const prevQty = beforeLures[key]?.qty ?? 0;
    const diffQty = (st?.qty ?? 0) - prevQty;
    if (diffQty > 0) {
      const cleanStack = stripUndefinedDeep({ ...st, qty: diffQty, durability: 100 });
      pool.lureStacks.push({ stackKey: key, stack: cleanStack, deltaQty: diffQty });
      const lure = LURES.find((l) => l.id === st.lureId);
      pool.summaryLines.push({
        label: lure ? lure.name : st.lureId,
        rarity: st.rarity ?? 'basic',
        qty: diffQty,
        catcherName,
      });
    }
  }

  if (countHardcoreLootItems(pool) === 0) return null;
  return stripUndefinedDeep(pool);
}

export function mergeHardcoreLootPools(
  a?: HardcoreLootPool | null,
  b?: HardcoreLootPool | null
): HardcoreLootPool {
  const baseA = a ?? createEmptyHardcoreLootPool();
  const baseB = b ?? createEmptyHardcoreLootPool();
  return stripUndefinedDeep({
    lootboxKeys: Math.max(0, baseA.lootboxKeys ?? 0) + Math.max(0, baseB.lootboxKeys ?? 0),
    rodInstances: [...(baseA.rodInstances ?? []), ...(baseB.rodInstances ?? [])],
    reelInstances: [...(baseA.reelInstances ?? []), ...(baseB.reelInstances ?? [])],
    braidInstances: [...(baseA.braidInstances ?? []), ...(baseB.braidInstances ?? [])],
    leaderInstances: [...(baseA.leaderInstances ?? []), ...(baseB.leaderInstances ?? [])],
    rigInstances: [...(baseA.rigInstances ?? []), ...(baseB.rigInstances ?? [])],
    lureStacks: [...(baseA.lureStacks ?? []), ...(baseB.lureStacks ?? [])],
    summaryLines: [...(baseA.summaryLines ?? []), ...(baseB.summaryLines ?? [])],
  });
}

export function applyHardcoreLootPoolToProfile(
  profile: PlayerProfile,
  pool: HardcoreLootPool | null | undefined
): PlayerProfile {
  if (!pool || countHardcoreLootItems(pool) === 0) return profile;
  let next: PlayerProfile = { ...profile };

  if (pool.lootboxKeys > 0) {
    next = addLootboxKeys(next, pool.lootboxKeys);
  }

  if (pool.rodInstances?.length) {
    const ownedRods = [...next.ownedRods];
    const rodInstances = [...(next.rodInstances ?? [])];
    for (const inst of pool.rodInstances) {
      const freshId = makeInstanceId('rod');
      rodInstances.push({ ...inst, instanceId: freshId });
      if (!ownedRods.includes(inst.baseId)) ownedRods.push(inst.baseId);
      next = markItemNew(next, 'rod', freshId);
    }
    next = { ...next, ownedRods, rodInstances };
  }

  if (pool.reelInstances?.length) {
    const ownedReels = [...next.ownedReels];
    const reelInstances = [...(next.reelInstances ?? [])];
    for (const inst of pool.reelInstances) {
      const freshId = makeInstanceId('reel');
      reelInstances.push({ ...inst, instanceId: freshId });
      if (!ownedReels.includes(inst.baseId)) ownedReels.push(inst.baseId);
      next = markItemNew(next, 'reel', freshId);
    }
    next = { ...next, ownedReels, reelInstances };
  }

  if (pool.braidInstances?.length) {
    const ownedBraids = [...next.ownedBraids];
    const braidInstances = [...(next.braidInstances ?? [])];
    for (const inst of pool.braidInstances) {
      const freshId = makeInstanceId('brd');
      braidInstances.push({ ...inst, instanceId: freshId });
      if (!ownedBraids.includes(inst.baseId)) ownedBraids.push(inst.baseId);
      next = markItemNew(next, 'braid', freshId);
    }
    next = { ...next, ownedBraids, braidInstances };
  }

  if (pool.leaderInstances?.length || pool.rigInstances?.length) {
    const leaderInstances = [...(next.leaderInstances ?? [])];
    const rigInstances = [...(next.rigInstances ?? [])];
    for (const inst of pool.leaderInstances ?? []) {
      const freshId = generateTerminalInstanceId('leader');
      leaderInstances.push({ ...inst, instanceId: freshId });
      next = markItemNew(next, 'leader', freshId);
    }
    for (const inst of pool.rigInstances ?? []) {
      const freshId = generateTerminalInstanceId('rig');
      rigInstances.push({ ...inst, instanceId: freshId });
      next = markItemNew(next, 'rig', freshId);
    }
    next = syncTerminalFieldsFromInstances(next, leaderInstances, rigInstances);
  }

  for (const entry of pool.lureStacks ?? []) {
    const st = entry.stack;
    const qty = Math.max(1, entry.deltaQty || st.qty || 1);
    const hasSpecial =
      (st.rarity && st.rarity !== 'basic') || Boolean(st.setId) || Boolean(st.stats?.length);
    if (hasSpecial) {
      const added = addSpecialLureStack(
        next,
        st.lureId,
        st.colorId,
        qty,
        st.rarity ?? 'uncommon',
        st.stats ?? [],
        st.setId,
        undefined,
        true
      );
      next = added.profile;
    } else {
      next = addLureToInventory(next, st.lureId, st.colorId, qty, true);
    }
  }

  return {
    ...next,
    updatedAt: Date.now(),
  };
}

// ==================== BLACK MARKET TRADER (3-TO-1 EXCHANGE) ====================

export type BlackMarketCategory =
  | 'line'
  | 'rig'
  | 'wire'
  | 'fluoro'
  | 'spoon'
  | 'hardbait'
  | 'softbait';

export interface BlackMarketOdds {
  basic: number;
  uncommon: number;
  rare: number;
  unique: number;
  set: number;
  mythic: number;
}

export interface BlackMarketResultItem {
  category: BlackMarketCategory;
  kind: 'braid' | 'leader' | 'rig' | 'lure';
  baseId: string;
  name: string;
  subtitle: string;
  rarity: ItemRarity;
  setId?: GearSetId;
  qty: number;
  upgraded: boolean;
  sameSetReforged?: boolean;
  braidInstance?: OwnedBraidInstance;
  leaderInstance?: OwnedTerminalInstance;
  rigInstance?: OwnedTerminalInstance;
  lureStackKey?: string;
  lureColorId?: string;
  lureStats?: RolledLureStat[];
}

function getBlackMarketRarityRank(r: ItemRarity): number {
  switch (r) {
    case 'basic': return 0;
    case 'uncommon': return 1;
    case 'rare': return 2;
    case 'unique': return 3;
    case 'set': return 4;
    case 'mythic': return 5;
    default: return 0;
  }
}

export function getBlackMarketOdds(
  category: BlackMarketCategory,
  inputRarities: ItemRarity[],
  opts?: { sameSetId?: GearSetId }
): BlackMarketOdds {
  const canRollSet =
    category === 'line' ||
    category === 'spoon' ||
    category === 'hardbait' ||
    category === 'softbait';
  const canRollMythic = category === 'rig' || category === 'wire' || category === 'fluoro';

  const tier: ItemRarity = inputRarities[0] ?? 'basic';
  if (category === 'line' && tier === 'set' && opts?.sameSetId) {
    return { basic: 0, uncommon: 0, rare: 0, unique: 0, set: 1, mythic: 0 };
  }
  let raw: BlackMarketOdds;

  if (canRollSet) {
    switch (tier) {
      case 'uncommon':
        raw = { basic: 0, uncommon: 0.40, rare: 0.42, unique: 0.11, set: 0.07, mythic: 0 };
        break;
      case 'rare':
        raw = { basic: 0, uncommon: 0, rare: 0.44, unique: 0.36, set: 0.20, mythic: 0 };
        break;
      case 'unique':
        raw = { basic: 0, uncommon: 0, rare: 0, unique: 0.62, set: 0.38, mythic: 0 };
        break;
      case 'set':
        raw = { basic: 0, uncommon: 0, rare: 0, unique: 0, set: 1, mythic: 0 };
        break;
      case 'basic':
      default:
        raw = { basic: 0.28, uncommon: 0.54, rare: 0.12, unique: 0.03, set: 0.03, mythic: 0 };
        break;
    }
  } else {
    const mythicChance = canRollMythic ? 0.0001 : 0;
    switch (tier) {
      case 'uncommon':
        raw = { basic: 0, uncommon: 0.42 - mythicChance, rare: 0.44, unique: 0.14, set: 0, mythic: mythicChance };
        break;
      case 'rare':
        raw = { basic: 0, uncommon: 0, rare: 0.48 - mythicChance, unique: 0.52, set: 0, mythic: mythicChance };
        break;
      case 'unique':
      case 'set':
        raw = { basic: 0, uncommon: 0, rare: 0, unique: 1.0 - mythicChance, set: 0, mythic: mythicChance };
        break;
      case 'basic':
      default:
        raw = { basic: 0.30 - mythicChance, uncommon: 0.55, rare: 0.12, unique: 0.03, set: 0, mythic: mythicChance };
        break;
    }
  }

  const sum = raw.basic + raw.uncommon + raw.rare + raw.unique + raw.set + raw.mythic;
  if (sum <= 0) return { basic: 0.28, uncommon: 0.54, rare: 0.12, unique: 0.03, set: 0.03, mythic: 0 };
  return {
    basic: raw.basic / sum,
    uncommon: raw.uncommon / sum,
    rare: raw.rare / sum,
    unique: raw.unique / sum,
    set: raw.set / sum,
    mythic: raw.mythic / sum,
  };
}

function rollRarityFromBlackMarketOdds(odds: BlackMarketOdds): ItemRarity {
  const order: ItemRarity[] = ['mythic', 'set', 'unique', 'rare', 'uncommon', 'basic'];
  let roll = Math.random();
  let lastNonZero: ItemRarity = 'basic';
  for (const r of order) {
    const p = odds[r];
    if (p <= 0) continue;
    lastNonZero = r;
    roll -= p;
    if (roll <= 0) return r;
  }
  return lastNonZero;
}

function pickWeightedBlackMarketModel<T extends { id: string; priceFc: number }>(
  pool: T[],
  inputBaseIds: Set<string>,
  avgInputPriceFc: number,
  outRarity: ItemRarity
): T {
  const excluding = pool.filter((item) => !inputBaseIds.has(item.id));
  const finalPool = excluding.length > 0 ? excluding : pool;
  const minPrice = Math.max(1, avgInputPriceFc * 0.65);
  const maxPrice = Math.max(minPrice + 10, avgInputPriceFc * 2.2);
  const highBoost =
    outRarity === 'mythic' || outRarity === 'set' || outRarity === 'unique'
      ? 1.65
      : outRarity === 'rare'
      ? 1.25
      : 1.0;

  const weighted = finalPool.map((item) => {
    const price = Math.max(1, item.priceFc);
    let w = 0.45;
    if (price >= minPrice && price <= maxPrice) {
      w = 2.6;
    } else if (price > maxPrice) {
      w = 0.9 * highBoost;
    } else {
      w = 0.35;
    }
    if (price > avgInputPriceFc && highBoost > 1) {
      w *= highBoost;
    }
    return { item, w };
  });

  const totalW = weighted.reduce((s, e) => s + e.w, 0);
  let r = Math.random() * totalW;
  for (const e of weighted) {
    r -= e.w;
    if (r <= 0) return e.item;
  }
  return finalPool[finalPool.length - 1];
}

function pickWeightedCount(entries: ReadonlyArray<[number, number]>): number {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [val, w] of entries) {
    r -= w;
    if (r <= 0) return val;
  }
  return entries[entries.length - 1][0];
}

function rollBlackMarketBonusCount(rarity: ItemRarity): number {
  switch (rarity) {
    case 'basic':
      return pickWeightedCount([[0, 0.35], [1, 0.45], [2, 0.20]]);
    case 'uncommon':
      return pickWeightedCount([[1, 0.45], [2, 0.40], [3, 0.15]]);
    case 'rare':
      return pickWeightedCount([[1, 0.20], [2, 0.42], [3, 0.28], [4, 0.10]]);
    case 'set':
      return pickWeightedCount([[1, 0.15], [2, 0.40], [3, 0.32], [4, 0.13]]);
    case 'unique':
      return pickWeightedCount([[2, 0.25], [3, 0.48], [4, 0.27]]);
    case 'mythic':
      return pickWeightedCount([[0, 0.35], [1, 0.45], [2, 0.20]]);
    default:
      return 1;
  }
}

function rollIntInclusive(min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.floor(lo + Math.random() * (hi - lo + 1));
}

function pickTierIndex(weights: [number, number, number]): 0 | 1 | 2 {
  const sum = weights[0] + weights[1] + weights[2];
  let r = Math.random() * sum;
  if (r < weights[0]) return 0;
  r -= weights[0];
  if (r < weights[1]) return 1;
  return 2;
}

function rollBlackMarketBraidStats(
  outRarity: ItemRarity,
  opts?: { sameSetReforge?: boolean }
): RolledBraidStat[] {
  const isReforge = Boolean(opts?.sameSetReforge);
  const count = isReforge
    ? pickWeightedCount([[2, 0.30], [3, 0.45], [4, 0.25]])
    : rollBlackMarketBonusCount(outRarity);
  if (count <= 0) return [];
  const tierWeights: [number, number, number] = isReforge
    ? [0.32, 0.30, 0.38]
    : outRarity === 'unique'
    ? [0.40, 0.28, 0.32]
    : outRarity === 'set'
    ? [0.48, 0.27, 0.25]
    : outRarity === 'rare'
    ? [0.52, 0.26, 0.22]
    : outRarity === 'uncommon'
    ? [0.65, 0.22, 0.13]
    : [0.75, 0.17, 0.08];

  const out: RolledBraidStat[] = [];
  const used = new Set<string>();
  const stdPool = BRAID_STAT_DEFS.filter((d) => d.tier === 'standard');
  const rarePool = BRAID_STAT_DEFS.filter((d) => d.tier === 'rare');
  const chasePool = BRAID_STAT_DEFS.filter((d) => d.tier === 'chase');
  const pools = [stdPool, rarePool, chasePool];

  for (let i = 0; i < count; i++) {
    const canPick = (d: (typeof BRAID_STAT_DEFS)[number]) =>
      !used.has(d.id) &&
      !(used.has('braid_infinite_spool') && d.id === 'braid_spool_capacity') &&
      !(used.has('braid_spool_capacity') && d.id === 'braid_infinite_spool');
    const ti = pickTierIndex(tierWeights);
    let avail = pools[ti].filter(canPick);
    if (avail.length === 0) avail = BRAID_STAT_DEFS.filter(canPick);
    if (avail.length === 0) break;
    const def = avail[Math.floor(Math.random() * avail.length)];
    used.add(def.id);
    const val = def.isBoolean
      ? def.minVal
      : isReforge
      ? rollIntInclusive(Math.round(def.minVal + (def.maxVal - def.minVal) * 0.45), def.maxVal)
      : rollIntInclusive(def.minVal, def.maxVal);
    out.push({ id: def.id, value: val });
  }
  return out;
}

function rollBlackMarketTerminalStats(
  termKind: 'leader' | 'rig',
  outRarity: ItemRarity,
  isWireLeader = false
): RolledTerminalStat[] {
  const matches = (d: (typeof TERMINAL_STAT_DEFS)[number]) =>
    (d.forKind === 'both' || d.forKind === termKind) &&
    !(termKind === 'leader' && isWireLeader && d.id === 'term_razor_guard');

  if (outRarity === 'mythic') {
    const mythicPool = termKind === 'rig' ? MYTHIC_RIG_STAT_IDS : MYTHIC_LEADER_STAT_IDS;
    const perkId = mythicPool[Math.floor(Math.random() * mythicPool.length)];
    const out: RolledTerminalStat[] = [{ id: perkId, value: 1 }];
    const extraCount = rollBlackMarketBonusCount('mythic');
    const used = new Set<string>([perkId]);
    const stdPool = TERMINAL_STAT_DEFS.filter((d) => d.tier === 'standard' && matches(d));
    const rarePool = TERMINAL_STAT_DEFS.filter(
      (d) => d.tier === 'rare' && matches(d) && d.id !== 'term_indestructible'
    );
    for (let i = 0; i < extraCount; i++) {
      const wantRare = Math.random() < 0.45;
      let avail = (wantRare ? rarePool : stdPool).filter((d) => !used.has(d.id));
      if (avail.length === 0) {
        avail = [...stdPool, ...rarePool].filter((d) => !used.has(d.id));
      }
      if (avail.length === 0) break;
      const def = avail[Math.floor(Math.random() * avail.length)];
      used.add(def.id);
      out.push({
        id: def.id,
        value: def.isBoolean ? 1 : rollIntInclusive(def.minVal, def.maxVal),
      });
    }
    return out;
  }

  const count = rollBlackMarketBonusCount(outRarity);
  if (count <= 0) return [];
  const tierWeights: [number, number, number] =
    outRarity === 'unique'
      ? [0.42, 0.34, 0.24]
      : outRarity === 'rare'
      ? [0.52, 0.30, 0.18]
      : outRarity === 'uncommon'
      ? [0.64, 0.25, 0.11]
      : [0.75, 0.19, 0.06];

  const stdPool = TERMINAL_STAT_DEFS.filter((d) => d.tier === 'standard' && matches(d));
  const rarePool = TERMINAL_STAT_DEFS.filter((d) => d.tier === 'rare' && matches(d));
  const chasePool = TERMINAL_STAT_DEFS.filter((d) => d.tier === 'chase' && matches(d));
  const pools = [stdPool, rarePool, chasePool];
  const allNonMythic = [...stdPool, ...rarePool, ...chasePool];
  const used = new Set<string>();
  const out: RolledTerminalStat[] = [];

  for (let i = 0; i < count; i++) {
    const ti = pickTierIndex(tierWeights);
    let avail = pools[ti].filter((d) => !used.has(d.id));
    if (avail.length === 0) avail = allNonMythic.filter((d) => !used.has(d.id));
    if (avail.length === 0) break;
    const def = avail[Math.floor(Math.random() * avail.length)];
    used.add(def.id);
    out.push({
      id: def.id,
      value: def.isBoolean ? 1 : rollIntInclusive(def.minVal, def.maxVal),
    });
  }
  return out;
}

function rollBlackMarketLureStats(
  outRarity: ItemRarity,
  lure: { category: 'softbait' | 'hardbait' | 'spoon'; lengthMm: number; weightG: number }
): RolledLureStat[] {
  const count = rollBlackMarketBonusCount(outRarity);
  if (count <= 0) return [];
  const tierWeights: [number, number, number] =
    outRarity === 'unique'
      ? [0.38, 0.28, 0.34]
      : outRarity === 'set'
      ? [0.48, 0.26, 0.26]
      : outRarity === 'rare'
      ? [0.52, 0.26, 0.22]
      : outRarity === 'uncommon'
      ? [0.64, 0.22, 0.14]
      : [0.76, 0.16, 0.08];

  const regular = LURE_SPECIAL_STATS.filter((s) => !s.isChase);
  const generalChase = LURE_SPECIAL_STATS.filter((s) => s.isChase && !s.uniqueOnly);
  const isLight = lure.category === 'softbait' ? lure.lengthMm <= 76 : lure.weightG <= 15;
  const isHeavy = lure.category === 'softbait' ? lure.lengthMm >= 76 : lure.weightG >= 15;
  const speciesChase = LURE_SPECIAL_STATS.filter(
    (s) => s.uniqueOnly && ((s.lurePool === 'light' && isLight) || (s.lurePool === 'heavy' && isHeavy))
  );
  const pools = [regular, generalChase, speciesChase];
  const allValid = [...regular, ...generalChase, ...speciesChase];
  const used = new Set<string>();
  const out: RolledLureStat[] = [];

  for (let i = 0; i < count; i++) {
    const ti = pickTierIndex(tierWeights);
    let avail = pools[ti].filter((s) => !used.has(s.id));
    if (avail.length === 0) avail = allValid.filter((s) => !used.has(s.id));
    if (avail.length === 0) break;
    const def = avail[Math.floor(Math.random() * avail.length)];
    used.add(def.id);
    out.push({
      id: def.id,
      value: def.isBoolean ? 1 : rollIntInclusive(def.minPct, def.maxPct),
    });
  }
  return out;
}

export function getBlackMarketItemMaxSelect(
  profile: PlayerProfile,
  category: BlackMarketCategory,
  itemKey: string,
  equipped: {
    braidInstanceId?: string;
    leaderInstanceId?: string;
    rigInstanceId?: string;
    lureStackKey?: string;
  }
): { max: number; consumeQtyPerSlot: number; reason?: string } {
  if (category === 'line') {
    const inst = (profile.braidInstances ?? []).find((b) => b.instanceId === itemKey);
    if (!inst) return { max: 0, consumeQtyPerSlot: 1, reason: 'Item not found.' };
    if (inst.instanceId === equipped.braidInstanceId) {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Equipped item cannot be traded.' };
    }
    if (isItemLocked(profile, 'braid', inst.instanceId)) {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Locked item cannot be traded.' };
    }
    if (inst.rarity === 'mythic') {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Mythic items are protected.' };
    }
    return { max: 1, consumeQtyPerSlot: 1 };
  }

  if (category === 'rig') {
    const inst = (profile.rigInstances ?? []).find((r) => r.instanceId === itemKey && r.qty > 0);
    if (!inst || inst.baseId === 'direct') {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Item not found.' };
    }
    const spec = RIGS.find((r) => r.id === inst.baseId);
    if (!spec || !spec.requiresSoftbait) {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Wrong rig type.' };
    }
    if (inst.instanceId === equipped.rigInstanceId) {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Equipped item cannot be traded.' };
    }
    if (isItemLocked(profile, 'rig', inst.instanceId)) {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Locked item cannot be traded.' };
    }
    if (inst.rarity === 'mythic') {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Mythic items are protected.' };
    }
    const packSize = Math.max(1, spec.packSize ?? RIG_PACK_SIZE);
    const isPlainBasic = inst.rarity === 'basic' && (inst.stats?.length ?? 0) === 0;
    if (isPlainBasic && inst.qty > packSize) {
      return { max: Math.floor(inst.qty / packSize), consumeQtyPerSlot: packSize };
    }
    return { max: 1, consumeQtyPerSlot: inst.qty };
  }

  if (category === 'wire' || category === 'fluoro') {
    const inst = (profile.leaderInstances ?? []).find((l) => l.instanceId === itemKey && l.qty > 0);
    if (!inst || inst.baseId === 'none') {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Item not found.' };
    }
    const spec = LEADERS.find((l) => l.id === inst.baseId);
    const expectedCat = category === 'wire' ? 'string_steel' : 'fluorocarbon';
    if (!spec || spec.category !== expectedCat) {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Wrong leader type.' };
    }
    if (inst.instanceId === equipped.leaderInstanceId) {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Equipped item cannot be traded.' };
    }
    if (isItemLocked(profile, 'leader', inst.instanceId)) {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Locked item cannot be traded.' };
    }
    if (inst.rarity === 'mythic') {
      return { max: 0, consumeQtyPerSlot: 1, reason: 'Mythic items are protected.' };
    }
    const packSize = Math.max(1, spec.packSize ?? LEADER_PACK_SIZE);
    const isPlainBasic = inst.rarity === 'basic' && (inst.stats?.length ?? 0) === 0;
    if (isPlainBasic && inst.qty > packSize) {
      return { max: Math.floor(inst.qty / packSize), consumeQtyPerSlot: packSize };
    }
    return { max: 1, consumeQtyPerSlot: inst.qty };
  }

  const stack = profile.ownedLures?.[itemKey];
  if (!stack || stack.qty <= 0) {
    return { max: 0, consumeQtyPerSlot: 1, reason: 'Item not found.' };
  }
  const spec = LURES.find((l) => l.id === stack.lureId);
  if (!spec || spec.category !== category) {
    return { max: 0, consumeQtyPerSlot: 1, reason: 'Wrong lure type.' };
  }
  if (itemKey === equipped.lureStackKey) {
    return { max: 0, consumeQtyPerSlot: 1, reason: 'Equipped item cannot be traded.' };
  }
  if (isItemLocked(profile, 'lure', itemKey)) {
    return { max: 0, consumeQtyPerSlot: 1, reason: 'Locked item cannot be traded.' };
  }
  if (stack.rarity === 'mythic') {
    return { max: 0, consumeQtyPerSlot: 1, reason: 'Mythic items are protected.' };
  }
  const isPlainBasic =
    (!stack.rarity || stack.rarity === 'basic') &&
    !stack.setId &&
    (!stack.stats || stack.stats.length === 0);
  if (category === 'softbait') {
    const packSize = Math.max(1, spec.packSize || 10);
    if (isPlainBasic && stack.qty > packSize) {
      return { max: Math.floor(stack.qty / packSize), consumeQtyPerSlot: packSize };
    }
    return { max: 1, consumeQtyPerSlot: stack.qty };
  }
  if (isPlainBasic && stack.qty > 1) {
    return { max: stack.qty, consumeQtyPerSlot: 1 };
  }
  return { max: 1, consumeQtyPerSlot: stack.qty };
}

export function exchangeBlackMarketItems(
  profile: PlayerProfile,
  category: BlackMarketCategory,
  itemKeys: string[],
  equipped: {
    braidInstanceId?: string;
    leaderInstanceId?: string;
    rigInstanceId?: string;
    lureStackKey?: string;
  }
): { profile: PlayerProfile; result?: BlackMarketResultItem; error?: string } {
  if (itemKeys.length !== 3) {
    return { profile, error: 'Select exactly 3 items to exchange.' };
  }

  const counts = new Map<string, number>();
  const inputRarities: ItemRarity[] = [];
  const inputBaseIds = new Set<string>();
  const inputSetIds = new Set<string>();
  const inputBraidSetIds: Array<GearSetId | undefined> = [];
  let maxInputBraidStats = 0;
  let totalInputPriceFc = 0;

  for (const key of itemKeys) {
    const check = getBlackMarketItemMaxSelect(profile, category, key, equipped);
    if (check.max <= 0) {
      return { profile, error: check.reason ?? 'Invalid item selected.' };
    }
    const nextCount = (counts.get(key) ?? 0) + 1;
    if (nextCount > check.max) {
      return { profile, error: 'Not enough copies available for this item.' };
    }
    counts.set(key, nextCount);

    if (category === 'line') {
      const inst = (profile.braidInstances ?? []).find((b) => b.instanceId === key)!;
      const spec = BRAIDS.find((b) => b.id === inst.baseId);
      const resolvedSet = resolveGearSetId(inst.setId);
      const effRar: ItemRarity = resolvedSet ? 'set' : (inst.rarity ?? 'basic');
      inputRarities.push(effRar);
      inputBaseIds.add(inst.baseId);
      if (resolvedSet) inputSetIds.add(resolvedSet);
      inputBraidSetIds.push(resolvedSet);
      maxInputBraidStats = Math.max(maxInputBraidStats, inst.stats?.length ?? 0);
      totalInputPriceFc += spec?.priceFc ?? 100;
    } else if (category === 'rig') {
      const inst = (profile.rigInstances ?? []).find((r) => r.instanceId === key)!;
      const spec = RIGS.find((r) => r.id === inst.baseId);
      inputRarities.push(inst.rarity ?? 'basic');
      inputBaseIds.add(inst.baseId);
      totalInputPriceFc += spec?.priceFc ?? 40;
    } else if (category === 'wire' || category === 'fluoro') {
      const inst = (profile.leaderInstances ?? []).find((l) => l.instanceId === key)!;
      const spec = LEADERS.find((l) => l.id === inst.baseId);
      inputRarities.push(inst.rarity ?? 'basic');
      inputBaseIds.add(inst.baseId);
      totalInputPriceFc += spec?.priceFc ?? 80;
    } else {
      const stack = profile.ownedLures[key];
      const spec = LURES.find((l) => l.id === stack.lureId);
      const resolvedSet = resolveGearSetId(stack.setId);
      const effRar: ItemRarity = resolvedSet ? 'set' : (stack.rarity ?? 'basic');
      inputRarities.push(effRar);
      inputBaseIds.add(stack.lureId);
      if (resolvedSet) inputSetIds.add(resolvedSet);
      totalInputPriceFc += spec?.priceFc ?? 80;
    }
  }

  if (inputRarities[0] !== inputRarities[1] || inputRarities[1] !== inputRarities[2]) {
    return { profile, error: 'All 3 items must have the same quality.' };
  }

  const inputRarity = inputRarities[0];
  const avgInputPriceFc = totalInputPriceFc / 3;
  const sameSetBraidId: GearSetId | undefined =
    category === 'line' &&
    inputRarity === 'set' &&
    inputSetIds.size === 1 &&
    inputBraidSetIds.length === 3 &&
    inputBraidSetIds.every(Boolean)
      ? (Array.from(inputSetIds)[0] as GearSetId)
      : undefined;
  const odds = getBlackMarketOdds(category, inputRarities, { sameSetId: sameSetBraidId });
  const outRarity = rollRarityFromBlackMarketOdds(odds);

  // Consume sacrificed items cleanly
  const removedNewKeys: string[] = [];
  const removedLockedKeys: string[] = [];
  const removedBraidIds = new Set<string>();
  const removedLeaderIds = new Set<string>();
  const removedRigIds = new Set<string>();
  const removedLureKeys = new Set<string>();

  let working: PlayerProfile = { ...profile };

  if (category === 'line') {
    const braidInstances = (working.braidInstances ?? []).filter((b) => {
      if (counts.has(b.instanceId)) {
        removedBraidIds.add(b.instanceId);
        removedNewKeys.push(makeNewItemKey('braid', b.instanceId));
        removedLockedKeys.push(`braid:${b.instanceId}`);
        return false;
      }
      return true;
    });
    const ownedBraids = Array.from(new Set(braidInstances.map((b) => b.baseId)));
    working = { ...working, braidInstances, ownedBraids };
  } else if (category === 'rig') {
    const rigInstances = [...(working.rigInstances ?? [])];
    for (const [key, count] of counts.entries()) {
      const idx = rigInstances.findIndex((r) => r.instanceId === key);
      if (idx < 0) continue;
      const inst = rigInstances[idx];
      const info = getBlackMarketItemMaxSelect(profile, category, key, equipped);
      const removeQty = info.consumeQtyPerSlot * count;
      if (removeQty >= inst.qty) {
        rigInstances.splice(idx, 1);
        removedRigIds.add(key);
        removedNewKeys.push(makeNewItemKey('rig', key));
        removedLockedKeys.push(`rig:${key}`);
      } else {
        rigInstances[idx] = { ...inst, qty: inst.qty - removeQty };
      }
    }
    working = syncTerminalFieldsFromInstances(working, working.leaderInstances ?? [], rigInstances);
  } else if (category === 'wire' || category === 'fluoro') {
    const leaderInstances = [...(working.leaderInstances ?? [])];
    for (const [key, count] of counts.entries()) {
      const idx = leaderInstances.findIndex((l) => l.instanceId === key);
      if (idx < 0) continue;
      const inst = leaderInstances[idx];
      const info = getBlackMarketItemMaxSelect(profile, category, key, equipped);
      const removeQty = info.consumeQtyPerSlot * count;
      if (removeQty >= inst.qty) {
        leaderInstances.splice(idx, 1);
        removedLeaderIds.add(key);
        removedNewKeys.push(makeNewItemKey('leader', key));
        removedLockedKeys.push(`leader:${key}`);
      } else {
        leaderInstances[idx] = { ...inst, qty: inst.qty - removeQty };
      }
    }
    working = syncTerminalFieldsFromInstances(working, leaderInstances, working.rigInstances ?? []);
  } else {
    const ownedLures = { ...working.ownedLures };
    for (const [key, count] of counts.entries()) {
      const stack = ownedLures[key];
      if (!stack) continue;
      const info = getBlackMarketItemMaxSelect(profile, category, key, equipped);
      const removeQty = info.consumeQtyPerSlot * count;
      if (removeQty >= stack.qty) {
        delete ownedLures[key];
        removedLureKeys.add(key);
        removedNewKeys.push(makeNewItemKey('lure', key));
        removedLockedKeys.push(`lure:${key}`);
      } else {
        ownedLures[key] = { ...stack, qty: stack.qty - removeQty };
      }
    }
    working = { ...working, ownedLures };
  }

  if (removedNewKeys.length > 0 && working.newItemKeys?.length) {
    const rm = new Set(removedNewKeys);
    working = { ...working, newItemKeys: working.newItemKeys.filter((k) => !rm.has(k)) };
  }
  if (removedLockedKeys.length > 0 && working.lockedItemKeys?.length) {
    const rm = new Set(removedLockedKeys);
    working = { ...working, lockedItemKeys: working.lockedItemKeys.filter((k) => !rm.has(k)) };
  }
  if (working.presets?.length) {
    working = {
      ...working,
      presets: working.presets.map((p) => {
        let changed = false;
        let next = p;
        if (next.braidInstanceId && removedBraidIds.has(next.braidInstanceId)) {
          next = { ...next, braidInstanceId: undefined };
          changed = true;
        }
        if (next.leaderInstanceId && removedLeaderIds.has(next.leaderInstanceId)) {
          next = { ...next, leaderInstanceId: undefined };
          changed = true;
        }
        if (next.rigInstanceId && removedRigIds.has(next.rigInstanceId)) {
          next = { ...next, rigInstanceId: undefined };
          changed = true;
        }
        if (next.lureStackKey && removedLureKeys.has(next.lureStackKey)) {
          next = { ...next, lureStackKey: undefined };
          changed = true;
        }
        return changed ? next : p;
      }),
    };
  }

  const upgraded =
    getBlackMarketRarityRank(outRarity) > getBlackMarketRarityRank(inputRarity) ||
    (outRarity === 'set' && inputRarity !== 'set') ||
    outRarity === 'mythic';

  let result: BlackMarketResultItem;

  if (category === 'line') {
    let chosenBraid = pickWeightedBlackMarketModel(BRAIDS, inputBaseIds, avgInputPriceFc, outRarity);
    let setId: GearSetId | undefined;
    let sameSetUpgraded = false;
    let stats: RolledBraidStat[];

    if (sameSetBraidId && outRarity === 'set') {
      setId = sameSetBraidId;
      const setDefRef = GEAR_SETS[sameSetBraidId];
      if (inputBaseIds.size === 1) {
        const singleId = Array.from(inputBaseIds)[0];
        const exact = BRAIDS.find((b) => b.id === singleId);
        if (exact) chosenBraid = exact;
      } else {
        const braidCands = BRAIDS.filter((b) => setDefRef.braidIds.includes(b.id));
        if (braidCands.length > 0) {
          chosenBraid = pickWeightedBlackMarketModel(braidCands, inputBaseIds, avgInputPriceFc, outRarity);
        }
      }
      stats = rollBlackMarketBraidStats('set', { sameSetReforge: true });
      sameSetUpgraded =
        stats.some((s) => getBonusHighlightTier('braid', s.id) === 'extra_rare') ||
        stats.length > maxInputBraidStats;
    } else {
      if (outRarity === 'set') {
        const setsWithBraid = ALL_GEAR_SET_IDS.map((id) => GEAR_SETS[id]).filter(
          (s) => s.braidIds.length > 0
        );
        const diffSetAndBraid = setsWithBraid.filter(
          (s) => !inputSetIds.has(s.id) && s.braidIds.some((bid) => !inputBaseIds.has(bid))
        );
        const preferredSets =
          diffSetAndBraid.length > 0
            ? diffSetAndBraid
            : setsWithBraid.filter((s) => s.braidIds.some((bid) => !inputBaseIds.has(bid)));
        const setPool = preferredSets.length > 0 ? preferredSets : setsWithBraid;
        const pickedSet = setPool[Math.floor(Math.random() * setPool.length)];
        if (pickedSet) {
          setId = pickedSet.id;
          const braidCands = BRAIDS.filter((b) => pickedSet.braidIds.includes(b.id));
          if (braidCands.length > 0) {
            chosenBraid = pickWeightedBlackMarketModel(braidCands, inputBaseIds, avgInputPriceFc, outRarity);
          }
        }
      }
      stats = rollBlackMarketBraidStats(outRarity);
    }

    const added = addBraidInstance(working, chosenBraid.id, {
      rarity: outRarity,
      setId,
      stats,
      source: 'black_market',
      markNew: true,
    });
    working = added.profile;
    const setDef = getGearSetDef(setId);
    result = {
      category,
      kind: 'braid',
      baseId: chosenBraid.id,
      name: `${chosenBraid.brand} ${chosenBraid.label}`,
      subtitle: `${setDef ? `[${setDef.name}] · ` : ''}PE #${chosenBraid.pe} · ${chosenBraid.breakKg}kg · ${
        stats.some((s) => s.id === 'braid_infinite_spool')
          ? '∞ m'
          : `${added.instance.maxLengthM}m`
      }`,
      rarity: outRarity,
      setId,
      qty: 1,
      upgraded: upgraded || sameSetUpgraded,
      sameSetReforged: Boolean(sameSetBraidId),
      braidInstance: added.instance,
    };
  } else if (category === 'rig') {
    const stats = rollBlackMarketTerminalStats('rig', outRarity);
    const mythicPerk = outRarity === 'mythic' ? stats[0]?.id : undefined;
    const heavyPerk =
      mythicPerk === 'mythic_drag_50kg' || mythicPerk === 'mythic_cast_200m';
    const heavyIds = ['cheburashka', 'jighead', 'jig_rig', 'carolina', 'texas'];
    const rigPool = RIGS.filter(
      (r) => r.id !== 'direct' && r.requiresSoftbait && (!heavyPerk || heavyIds.includes(r.id))
    );
    const chosenRig = pickWeightedBlackMarketModel(
      rigPool.length > 0 ? rigPool : RIGS.filter((r) => r.id !== 'direct'),
      inputBaseIds,
      avgInputPriceFc,
      outRarity
    );
    const heavyWeightPool = ['w_10', 'w_14', 'w_20', 'w_28', 'w_40', 'w_60']
      .map((id) => WEIGHTS.find((w) => w.id === id && w.grams > 0))
      .filter((w): w is WeightSpec => Boolean(w));
    const weightPool = heavyPerk ? heavyWeightPool : getWeightPoolForRig(chosenRig.id);
    const wSpec =
      weightPool.length > 0
        ? weightPool[Math.floor(Math.random() * weightPool.length)]
        : getDefaultWeightForRig(chosenRig.id);
    const qty = outRarity === 'mythic' ? 1 : RIG_DROP_PACK_SIZE;

    const added = addTerminalInstanceToInventory(
      working,
      'rig',
      chosenRig.id,
      outRarity,
      qty,
      'black_market',
      true,
      stats,
      { weightId: wSpec.id, weightG: wSpec.grams }
    );
    working = added.profile;
    result = {
      category,
      kind: 'rig',
      baseId: chosenRig.id,
      name: chosenRig.name,
      subtitle: `${wSpec.grams}g · ×${qty}`,
      rarity: outRarity,
      qty,
      upgraded,
      rigInstance: added.instance,
    };
  } else if (category === 'wire' || category === 'fluoro') {
    const targetLeaderCat = category === 'wire' ? 'string_steel' : 'fluorocarbon';
    const leaderPool = LEADERS.filter((l) => l.category === targetLeaderCat);
    const chosenLeader = pickWeightedBlackMarketModel(leaderPool, inputBaseIds, avgInputPriceFc, outRarity);
    const qty = Math.max(1, chosenLeader.packSize ?? LEADER_PACK_SIZE);
    const stats = rollBlackMarketTerminalStats('leader', outRarity, category === 'wire');

    const added = addTerminalInstanceToInventory(
      working,
      'leader',
      chosenLeader.id,
      outRarity,
      qty,
      'black_market',
      true,
      stats
    );
    working = added.profile;
    result = {
      category,
      kind: 'leader',
      baseId: chosenLeader.id,
      name: chosenLeader.name,
      subtitle: `${chosenLeader.diameterMm}mm · ${chosenLeader.breakKg}kg · ×${qty}`,
      rarity: outRarity,
      qty,
      upgraded,
      leaderInstance: added.instance,
    };
  } else {
    const lurePool = LURES.filter((l) => l.category === category);
    let chosenLure = pickWeightedBlackMarketModel(lurePool, inputBaseIds, avgInputPriceFc, outRarity);
    let setId: GearSetId | undefined;

    if (outRarity === 'set') {
      const setsWithCat = ALL_GEAR_SET_IDS.map((id) => GEAR_SETS[id]).filter((s) =>
        LURES.some((l) => l.category === category && s.lureGroups.includes(l.modelGroup))
      );
      const diffSetAndLure = setsWithCat.filter(
        (s) =>
          !inputSetIds.has(s.id) &&
          LURES.some(
            (l) =>
              l.category === category &&
              s.lureGroups.includes(l.modelGroup) &&
              !inputBaseIds.has(l.id)
          )
      );
      const preferredSets =
        diffSetAndLure.length > 0
          ? diffSetAndLure
          : setsWithCat.filter((s) =>
              LURES.some(
                (l) =>
                  l.category === category &&
                  s.lureGroups.includes(l.modelGroup) &&
                  !inputBaseIds.has(l.id)
              )
            );
      const setPool = preferredSets.length > 0 ? preferredSets : setsWithCat;
      const pickedSet = setPool[Math.floor(Math.random() * setPool.length)];
      if (pickedSet) {
        setId = pickedSet.id;
        const setLureCands = LURES.filter(
          (l) => l.category === category && pickedSet.lureGroups.includes(l.modelGroup)
        );
        if (setLureCands.length > 0) {
          chosenLure = pickWeightedBlackMarketModel(
            setLureCands,
            inputBaseIds,
            avgInputPriceFc,
            outRarity
          );
        }
      }
    }

    const stats = rollBlackMarketLureStats(outRarity, chosenLure);

    const colors = getColorsForCategory(chosenLure.category);
    const chosenColor =
      colors[Math.floor(Math.random() * colors.length)] ??
      getLureColorById(chosenLure.defaultColorId);
    const qty = chosenLure.category === 'softbait' ? Math.max(1, chosenLure.packSize || 10) : 1;
    const added = addSpecialLureStack(
      working,
      chosenLure.id,
      chosenColor.id,
      qty,
      outRarity,
      stats,
      setId,
      undefined,
      true
    );
    working = added.profile;
    const setDef = getGearSetDef(setId);
    result = {
      category,
      kind: 'lure',
      baseId: chosenLure.id,
      name: chosenLure.name,
      subtitle: `${setDef ? `[${setDef.name}] · ` : ''}${chosenColor.name} · ${
        chosenLure.category === 'softbait' ? `${qty}-pack` : `${chosenLure.weightG}g`
      }`,
      rarity: outRarity,
      setId,
      qty,
      upgraded,
      lureStackKey: added.stackKey,
      lureColorId: chosenColor.id,
      lureStats: stats,
    };
  }

  working = {
    ...working,
    marketplaceRevision: (working.marketplaceRevision ?? 0) + 1,
    updatedAt: Date.now(),
  };

  return { profile: working, result };
}
