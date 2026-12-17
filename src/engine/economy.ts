import {
  BRAIDS,
  LEADERS,
  LURES,
  REELS,
  RIGS,
  RODS,
  WEIGHTS,
  type FishSpeciesId,
  type LureSpec,
  type TackleLoadout,
} from '../data/tackle';
import { getColorsForCategory, getLureColorById } from '../data/lureColors';
import { LISI_REED_CLUSTERS } from '../data/lisiMap';

export const STARTING_FISHCOINS = 2200;

export interface OwnedLureStack {
  lureId: string;
  colorId: string;
  /** Number of pieces owned (softbaits bought in 10-packs!) */
  qty: number;
  /** Current active piece durability (1..100). Softbaits wear down; hardbaits/spoons stay 100. */
  durability: number;
}

export interface PlayerProfile {
  playerId: string;
  name: string;
  coins: number;
  totalEarnedCoins: number;
  totalCatches: number;
  ownedRods: string[];
  ownedReels: string[];
  ownedBraids: string[];
  ownedLeaders: string[];
  ownedRigs: string[];
  ownedWeights: string[];
  ownedLures: Record<string, OwnedLureStack>;
  bestPerchKg: number;
  bestPerchCm: number;
  bestPikeKg: number;
  bestPikeCm: number;
  createdAt: number;
  updatedAt: number;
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
    name: name.trim().slice(0, 24),
    coins: STARTING_FISHCOINS,
    totalEarnedCoins: 0,
    totalCatches: 0,
    ownedRods: [],
    ownedReels: [],
    ownedBraids: [],
    ownedLeaders: ['none'],
    ownedRigs: ['direct'],
    ownedWeights: ['w_0'],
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
    const hasSinker = profile.ownedWeights.some((wid) => {
      const w = WEIGHTS.find((x) => x.id === wid);
      return Boolean(w && w.grams > 0);
    });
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
 * Balanced FishCoin sell prices so players progress smoothly from starter Meteori/Ebisu gear
 * into mid-tier tackle, while flagship JDM combos (6,000–9,400 FC) remain a rewarding grind!
 */
export function calculateFishSellPrice(
  speciesId: FishSpeciesId,
  weightKg: number,
  lengthCm: number
): number {
  if (speciesId === 'small_perch') {
    // 12–25cm (0.03–0.28kg) -> 14 to 52 FC
    return Math.max(14, Math.round(12 + weightKg * 125 + Math.max(0, lengthCm - 12) * 0.45));
  }
  if (speciesId === 'big_perch') {
    // 26–55cm (0.30–2.55kg) -> 65 to 345 FC
    return Math.max(62, Math.round(45 + Math.pow(weightKg, 0.92) * 112 + (lengthCm - 26) * 1.1));
  }
  if (speciesId === 'small_pike') {
    // 24–59cm (0.12–1.65kg) -> 48 to 235 FC
    return Math.max(46, Math.round(38 + weightKg * 102 + (lengthCm - 24) * 0.8));
  }
  // large_pike: 60–130cm (1.75–16.5kg) -> 270 to 1,480 FC
  return Math.max(265, Math.round(180 + Math.pow(weightKg, 0.78) * 145 + (lengthCm - 60) * 2.1));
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
 * Evaluates small snag chance near bottom structure, reedbeds, or sunken wood.
 */
export function evaluateSnagEvent(
  loadout: TackleLoadout,
  lureX: number,
  lureZ: number,
  lureDepthM: number,
  bottomDepthM: number,
  isRetrieving: boolean,
  dt: number
): boolean {
  if (!isRetrieving) return false;
  const distFromBottom = Math.max(0, bottomDepthM - lureDepthM);
  const nearBottom = distFromBottom < 0.35;

  // Check proximity to Lisi reed clusters / shoreline wood
  let nearReeds = false;
  for (const rc of LISI_REED_CLUSTERS) {
    if (Math.hypot(lureX - rc.x, lureZ - rc.z) < rc.radius + 4) {
      nearReeds = true;
      break;
    }
  }

  if (!nearBottom && !nearReeds) return false;

  // Topwater poppers almost never snag on bottom
  if (loadout.lure.targetRunDepthM === 0.05 && !nearReeds) return false;

  let baseRatePerSec = 0.0022; // Very small baseline chance!
  if (nearBottom) baseRatePerSec += 0.0026;
  if (nearReeds) baseRatePerSec += 0.0034;

  // Texas weedless rig dramatically cuts snags
  if (loadout.rig.id === 'texas') baseRatePerSec *= 0.32;
  else if (loadout.rig.id === 'dropshot') baseRatePerSec *= 0.65;
  // Treble hooks on diving cranks/spoons snag slightly easier near cover
  else if (loadout.lure.category === 'hardbait' || loadout.lure.category === 'spoon') {
    baseRatePerSec *= 1.25;
  }

  return Math.random() < baseRatePerSec * dt;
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
    (w) => w.grams > 0 && profile.ownedWeights.includes(w.id)
  );
  const weight = lure.supportsRig
    ? (current.weight.grams > 0 &&
        profile.ownedWeights.includes(current.weight.id) &&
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
