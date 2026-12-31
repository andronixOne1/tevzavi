import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebaseDb';
import type { BaseSpeciesId, FishingSpot } from '../data/tackle';
import {
  getLakeConfig,
  isValidWalkPositionFor,
  type LakeId,
} from '../data/lakesRegistry';
import {
  countHardcoreLootItems,
  createEmptyHardcoreLootPool,
  mergeHardcoreLootPools,
  type HardcoreLootPool,
} from '../engine/economy';

export const PARTY_MAX_MEMBERS = 4;
export const PARTY_STALE_MS = 10 * 60_000;
export const PARTY_HEARTBEAT_MS = 60_000;
export const CHALLENGE_DURATIONS_MIN = [1, 3, 5, 10, 15] as const;
export const CHALLENGE_COUNTDOWN_MS = 3500;
export const HARDCORE_ROLL_TIMEOUT_MS = 45_000;

export type PartyStatus = 'lobby' | 'in_game';
export type PartyColorSlot = 0 | 1 | 2 | 3;
export type ChallengeRuleMode = 'total_cm' | 'species';
export type ChallengeFormat = 'standard' | 'hardcore' | 'roulette';
export type ChallengeDurationMin = (typeof CHALLENGE_DURATIONS_MIN)[number];
export type ChallengeStatus = 'pending' | 'countdown' | 'active' | 'rolling' | 'settled';

export interface HardcoreRollRoundHistory {
  round: number;
  rolls: Record<string, number>;
  winnerIds: string[];
}

export interface HardcoreRollState {
  round: number;
  eligibleIds: string[];
  rolls: Record<string, number>;
  history: HardcoreRollRoundHistory[];
  forfeitedIds: string[];
  roundDeadlineAt: number;
  lastTieRoll: number | null;
}

export interface PartyColorScheme {
  name: string;
  jacketHex: string;
  wadersHex: string;
  capHex: string;
  badgeColor: string;
}

export const PARTY_COLOR_SCHEMES: Record<PartyColorSlot, PartyColorScheme> = {
  0: {
    name: 'Violet',
    jacketHex: '#7c5cfc',
    wadersHex: '#1e293b',
    capHex: '#22d3ee',
    badgeColor: '#a78bfa',
  },
  1: {
    name: 'Cyan',
    jacketHex: '#06b6d4',
    wadersHex: '#0f172a',
    capHex: '#f8fafc',
    badgeColor: '#22d3ee',
  },
  2: {
    name: 'Amber',
    jacketHex: '#f59e0b',
    wadersHex: '#1c2b22',
    capHex: '#fef3c7',
    badgeColor: '#fbbf24',
  },
  3: {
    name: 'Rose',
    jacketHex: '#f43f5e',
    wadersHex: '#18181b',
    capHex: '#fda4af',
    badgeColor: '#fb7185',
  },
};

export interface PartyMember {
  playerId: string;
  name: string;
  colorSlot: PartyColorSlot;
  spotId: string;
  spotLabel: string;
  x: number;
  z: number;
  facingYaw: number;
  joinedAt: number;
  lastSeenAt: number;
}

export interface PartyCatchEvent {
  id: string;
  playerId: string;
  playerName: string;
  colorSlot: PartyColorSlot;
  speciesBase: BaseSpeciesId;
  speciesLabel: string;
  lengthCm: number;
  weightKg: number;
  caughtAt: number;
}

export interface PartyChallenge {
  id: string;
  leaderId: string;
  ruleMode: ChallengeRuleMode;
  targetSpecies: BaseSpeciesId | null;
  targetSpeciesLabel: string | null;
  durationMin: ChallengeDurationMin;
  betFc: number;
  fishPotFc?: number;
  potFc: number;
  status: ChallengeStatus;
  format?: ChallengeFormat;
  hardcore?: boolean;
  hardcoreLootPool?: HardcoreLootPool;
  hardcoreRoll?: HardcoreRollState | null;
  participantIds: string[];
  acceptedIds: string[];
  forfeitedIds: string[];
  createdAt: number;
  countdownEndsAt: number | null;
  endsAt: number | null;
  catches: Record<string, number[]>;
  winnerIds: string[];
  payoutPerWinnerFc: number;
  refundedAll: boolean;
  claimedByIds: string[];
  summaryText: string | null;
}

export interface PartyDoc {
  id: string;
  code: string;
  name: string;
  leaderId: string;
  leaderName: string;
  lakeId: LakeId;
  status: PartyStatus;
  hasPassword: boolean;
  passwordHash: string | null;
  memberIds: string[];
  members: Record<string, PartyMember>;
  lastCatch: PartyCatchEvent | null;
  challenge: PartyChallenge | null;
  lastKicked?: { playerId: string; kickedAt: number } | null;
  createdAt: number;
  updatedAt: number;
}

export interface ChallengeStanding {
  playerId: string;
  name: string;
  colorSlot: PartyColorSlot;
  totalCm: number;
  biggestCm: number;
  catchCount: number;
  sortedDesc: number[];
  forfeited: boolean;
  isWinner: boolean;
}

export interface ChallengeRankingResult {
  standings: ChallengeStanding[];
  winnerIds: string[];
  payoutPerWinnerFc: number;
  refundedAll: boolean;
  summaryText: string;
}

const PARTIES_COLLECTION = 'parties';

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function generateJoinCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function hashPartyPassword(password: string): Promise<string> {
  const trimmed = password.trim();
  if (!trimmed) return '';
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const data = new TextEncoder().encode(`tevzavi_party_pw::${trimmed}`);
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // fall back to deterministic hash on non-secure dev origins
    }
  }
  const h1 = stableHash(`tevzavi_a::${trimmed}`).toString(16).padStart(8, '0');
  const h2 = stableHash(`tevzavi_b::${trimmed}`).toString(16).padStart(8, '0');
  return `fb_${h1}${h2}`;
}

export function getChallengeFormat(ch?: PartyChallenge | null): ChallengeFormat {
  if (!ch) return 'standard';
  if (ch.format === 'standard' || ch.format === 'hardcore' || ch.format === 'roulette') {
    return ch.format;
  }
  return ch.hardcore ? 'roulette' : 'standard';
}

export function isLootEscrowChallenge(ch?: PartyChallenge | null): boolean {
  const fmt = getChallengeFormat(ch);
  return fmt === 'hardcore' || fmt === 'roulette';
}

export function isChallengeBlockingJoin(party: PartyDoc): boolean {
  const ch = party.challenge;
  return Boolean(
    ch &&
      (ch.status === 'pending' ||
        ch.status === 'countdown' ||
        ch.status === 'active' ||
        ch.status === 'rolling')
  );
}

function sanitizeForFirestore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function secureRoll1to100(): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint32Array(1);
    const limit = 4294967200; // largest multiple of 100 <= 2^32 - 1
    while (true) {
      crypto.getRandomValues(buf);
      if (buf[0] < limit) {
        return (buf[0] % 100) + 1;
      }
    }
  }
  return Math.floor(Math.random() * 100) + 1;
}

function resolveHardcoreRound(
  ch: PartyChallenge,
  members: Record<string, PartyMember>,
  now: number,
  forceTimeoutForfeit = false
): PartyChallenge | null {
  if (!isLootEscrowChallenge(ch) || !ch.hardcoreRoll) return null;
  const rollState = ch.hardcoreRoll;
  const forfeitedSet = new Set<string>([
    ...(ch.forfeitedIds ?? []),
    ...(rollState.forfeitedIds ?? []),
  ]);

  if (forceTimeoutForfeit && now >= rollState.roundDeadlineAt) {
    for (const pid of rollState.eligibleIds) {
      if (typeof rollState.rolls[pid] !== 'number') {
        forfeitedSet.add(pid);
      }
    }
  }

  const nextForfeitedIds = Array.from(forfeitedSet);
  const activeEligible = rollState.eligibleIds.filter((id) => !forfeitedSet.has(id));

  if (activeEligible.length === 0) {
    return sanitizeForFirestore({
      ...ch,
      forfeitedIds: nextForfeitedIds,
      hardcoreRoll: { ...rollState, forfeitedIds: nextForfeitedIds },
      status: 'settled',
      winnerIds: [],
      payoutPerWinnerFc: 0,
      refundedAll: false,
      summaryText: 'All contenders forfeited — Hardcore challenge voided.',
    });
  }

  if (activeEligible.length === 1) {
    const soleId = activeEligible[0];
    const soleName = members[soleId]?.name ?? 'Last survivor';
    const winningRoll = rollState.rolls[soleId];
    return sanitizeForFirestore({
      ...ch,
      forfeitedIds: nextForfeitedIds,
      hardcoreRoll: { ...rollState, forfeitedIds: nextForfeitedIds },
      status: 'settled',
      winnerIds: [soleId],
      payoutPerWinnerFc: ch.potFc,
      refundedAll: false,
      summaryText:
        typeof winningRoll === 'number'
          ? `${soleName} wins ALL rewards (${ch.potFc.toLocaleString()} FC + drops) with ${winningRoll}!`
          : `${soleName} wins ALL rewards (${ch.potFc.toLocaleString()} FC + drops) — others forfeited!`,
    });
  }

  const allRolled = activeEligible.every((id) => typeof rollState.rolls[id] === 'number');
  if (!allRolled) {
    return sanitizeForFirestore({
      ...ch,
      forfeitedIds: nextForfeitedIds,
      hardcoreRoll: { ...rollState, forfeitedIds: nextForfeitedIds },
    });
  }

  let maxRoll = -1;
  for (const id of activeEligible) {
    const val = rollState.rolls[id] ?? 0;
    if (val > maxRoll) maxRoll = val;
  }
  const topIds = activeEligible.filter((id) => (rollState.rolls[id] ?? 0) === maxRoll);
  const nextHistory: HardcoreRollRoundHistory[] = [
    ...(rollState.history ?? []),
    {
      round: rollState.round,
      rolls: { ...rollState.rolls },
      winnerIds: topIds,
    },
  ];

  if (topIds.length === 1) {
    const winId = topIds[0];
    const winName = members[winId]?.name ?? 'Winner';
    return sanitizeForFirestore({
      ...ch,
      forfeitedIds: nextForfeitedIds,
      hardcoreRoll: {
        ...rollState,
        forfeitedIds: nextForfeitedIds,
        history: nextHistory,
      },
      status: 'settled',
      winnerIds: [winId],
      payoutPerWinnerFc: ch.potFc,
      refundedAll: false,
      summaryText: `${winName} wins ALL rewards (${ch.potFc.toLocaleString()} FC + drops) rolling ${maxRoll}!`,
    });
  }

  // Tie! Advance to a sudden-death reroll round for only the tied players.
  return sanitizeForFirestore({
    ...ch,
    forfeitedIds: nextForfeitedIds,
    hardcoreRoll: {
      round: rollState.round + 1,
      eligibleIds: topIds,
      rolls: {},
      history: nextHistory,
      forfeitedIds: nextForfeitedIds,
      roundDeadlineAt: now + HARDCORE_ROLL_TIMEOUT_MS,
      lastTieRoll: maxRoll,
    },
  });
}

/**
 * Deterministic static placement inside the teammate's fishing zone.
 * Avoids any walking/movement Firestore writes while keeping members on the
 * same preset spot standing neatly apart on shore.
 */
export function computeStaticPartyMemberPos(
  partyId: string,
  member: PartyMember,
  lakeId: LakeId
): { x: number; z: number; facingYaw: number } {
  const h = stableHash(`${partyId}:${member.playerId}:${member.spotId}`);
  const side = (h & 1) === 0 ? 1 : -1;
  const lateralMag = 2.2 + ((h >>> 1) % 41) / 10; // 2.2 .. 6.2 m
  const backMag = -1.2 + (((h >>> 8) % 25) / 10); // -1.2 .. +1.2 m

  const fx = -Math.sin(member.facingYaw);
  const fz = -Math.cos(member.facingYaw);
  const rx = Math.cos(member.facingYaw);
  const rz = -Math.sin(member.facingYaw);

  const candidates = [
    { x: member.x + rx * side * lateralMag + fx * backMag, z: member.z + rz * side * lateralMag + fz * backMag },
    { x: member.x + rx * -side * lateralMag + fx * backMag, z: member.z + rz * -side * lateralMag + fz * backMag },
    { x: member.x + rx * side * lateralMag * 0.5, z: member.z + rz * side * lateralMag * 0.5 },
    { x: member.x + rx * -side * lateralMag * 0.5, z: member.z + rz * -side * lateralMag * 0.5 },
  ];

  for (const c of candidates) {
    if (isValidWalkPositionFor(lakeId, c.x, c.z)) {
      return {
        x: Number(c.x.toFixed(2)),
        z: Number(c.z.toFixed(2)),
        facingYaw: member.facingYaw,
      };
    }
  }
  return { x: member.x, z: member.z, facingYaw: member.facingYaw };
}

/**
 * Compares two descending sorted fish-length arrays lexicographically.
 * Returns >0 if `a` wins (has a bigger fish at the first differing index),
 * <0 if `b` wins, 0 if completely tied.
 */
export function compareSortedDesc(a: number[], b: number[]): number {
  const maxLen = Math.max(a.length, b.length);
  for (let i = 0; i < maxLen; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    if (Math.abs(va - vb) > 0.05) {
      return va - vb;
    }
  }
  return 0;
}

/**
 * Exact challenge winner & tiebreaker evaluator:
 * 1. Forfeited players (who left mid-challenge) lose their bet into the pot.
 * 2. If only 1 non-forfeited player remains, they take the entire pot.
 * 3. Primary rule: `total_cm` (sum of landed valid fish) or `species` (biggest fish chain).
 * 4. Tiebreaker: biggest landed fish, then 2nd biggest, 3rd biggest, and so on.
 * 5. Exact tie on everything -> split the pot equally among tied winners.
 * 6. Zero valid catches by all active contenders -> refund every active player's bet.
 */
export function rankChallengeContenders(
  challenge: PartyChallenge,
  members: Record<string, PartyMember>
): ChallengeRankingResult {
  const forfeitedSet = new Set(challenge.forfeitedIds ?? []);
  const participantIds = challenge.participantIds ?? [];
  const activeContenders = participantIds.filter((id) => !forfeitedSet.has(id));

  const standings: ChallengeStanding[] = participantIds.map((pid) => {
    const raw = (challenge.catches?.[pid] ?? []).filter((n) => typeof n === 'number' && n > 0);
    const sortedDesc = [...raw].sort((x, y) => y - x);
    const totalCm = Number(sortedDesc.reduce((sum, v) => sum + v, 0).toFixed(1));
    const m = members[pid];
    return {
      playerId: pid,
      name: m?.name ?? 'Former Member',
      colorSlot: m?.colorSlot ?? 0,
      totalCm,
      biggestCm: sortedDesc[0] ?? 0,
      catchCount: sortedDesc.length,
      sortedDesc,
      forfeited: forfeitedSet.has(pid),
      isWinner: false,
    };
  });

  const compareEntries = (a: ChallengeStanding, b: ChallengeStanding): number => {
    if (a.forfeited !== b.forfeited) return a.forfeited ? 1 : -1;
    if (challenge.ruleMode === 'total_cm') {
      if (Math.abs(a.totalCm - b.totalCm) > 0.05) {
        return b.totalCm - a.totalCm;
      }
    }
    const chain = compareSortedDesc(b.sortedDesc, a.sortedDesc);
    if (chain !== 0) return chain;
    return a.name.localeCompare(b.name);
  };

  standings.sort(compareEntries);

  if (activeContenders.length === 0) {
    return {
      standings,
      winnerIds: [],
      payoutPerWinnerFc: 0,
      refundedAll: false,
      summaryText: 'Challenge ended — all participants left.',
    };
  }

  if (activeContenders.length === 1) {
    const soleId = activeContenders[0];
    const s = standings.find((x) => x.playerId === soleId);
    if (s) s.isWinner = true;
    return {
      standings,
      winnerIds: [soleId],
      payoutPerWinnerFc: challenge.potFc,
      refundedAll: false,
      summaryText: `${s?.name ?? 'Last angler'} wins ${challenge.potFc.toLocaleString()} FC by forfeit!`,
    };
  }

  const activeStandings = standings.filter((x) => !x.forfeited);
  const anyCatch = activeStandings.some((x) => x.catchCount > 0);
  if (!anyCatch) {
    const splitFishPot = Math.floor((challenge.fishPotFc ?? 0) / activeContenders.length);
    return {
      standings,
      winnerIds: activeContenders,
      payoutPerWinnerFc: challenge.betFc + splitFishPot,
      refundedAll: true,
      summaryText:
        splitFishPot > 0
          ? 'No qualifying fish landed — bets & pot refunded.'
          : 'No valid fish landed — all bets refunded.',
    };
  }

  const top = activeStandings[0];
  const winners = activeStandings.filter((entry) => {
    if (challenge.ruleMode === 'total_cm' && Math.abs(entry.totalCm - top.totalCm) > 0.05) {
      return false;
    }
    return compareSortedDesc(entry.sortedDesc, top.sortedDesc) === 0;
  });

  const winnerIds = winners.map((w) => w.playerId);
  const winnerSet = new Set(winnerIds);
  for (const s of standings) {
    if (winnerSet.has(s.playerId)) s.isWinner = true;
  }
  const payoutPerWinnerFc = Math.floor(challenge.potFc / winnerIds.length);
  const winnerNames = winners.map((w) => w.name).join(' & ');
  const summaryText =
    winnerIds.length > 1
      ? `Exact tie! ${winnerNames} split the pot (${payoutPerWinnerFc.toLocaleString()} FC each).`
      : `${top.name} wins ${challenge.potFc.toLocaleString()} FC!`;

  return {
    standings,
    winnerIds,
    payoutPerWinnerFc,
    refundedAll: false,
    summaryText,
  };
}

function normalizePartyDoc(id: string, data: Record<string, unknown>): PartyDoc {
  return {
    ...(data as unknown as Omit<PartyDoc, 'id'>),
    id,
    memberIds: Array.isArray(data.memberIds) ? (data.memberIds as string[]) : [],
    members: (data.members as Record<string, PartyMember>) ?? {},
    lastCatch: (data.lastCatch as PartyCatchEvent | null) ?? null,
    challenge: (data.challenge as PartyChallenge | null) ?? null,
    lastKicked: (data.lastKicked as { playerId: string; kickedAt: number } | null) ?? null,
  };
}

export function subscribeOpenParties(
  onUpdate: (parties: PartyDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, PARTIES_COLLECTION),
    orderBy('updatedAt', 'desc'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const rows: PartyDoc[] = [];
      snap.forEach((docSnap) => {
        const party = normalizePartyDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
        if (party.memberIds.length > 0 && now - (party.updatedAt || 0) <= PARTY_STALE_MS) {
          rows.push(party);
        }
      });
      onUpdate(rows);
    },
    (err) => {
      console.error('[Party] Open parties subscription error:', err);
      onError?.(err);
    }
  );
}

export function subscribeParty(
  partyId: string,
  onUpdate: (party: PartyDoc | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      console.error('[Party] Active party subscription error:', err);
      onError?.(err);
    }
  );
}

export async function createParty(opts: {
  name: string;
  password: string;
  lakeId: LakeId;
  player: { playerId: string; name: string };
  initialSpot?: FishingSpot;
}): Promise<PartyDoc> {
  const now = Date.now();
  const id = generateId('party');
  const code = generateJoinCode();
  const trimmedName = opts.name.trim().slice(0, 40) || `${opts.player.name.slice(0, 24)}'s Party`;
  const trimmedPw = opts.password.trim();
  const hasPassword = trimmedPw.length > 0;
  const passwordHash = hasPassword ? await hashPartyPassword(trimmedPw) : null;
  const spot = opts.initialSpot ?? getLakeConfig(opts.lakeId).presetSpots[0];

  const member: PartyMember = {
    playerId: opts.player.playerId,
    name: opts.player.name.slice(0, 32),
    colorSlot: 0,
    spotId: spot.id,
    spotLabel: spot.label,
    x: spot.x,
    z: spot.z,
    facingYaw: spot.facingYaw,
    joinedAt: now,
    lastSeenAt: now,
  };

  const party: PartyDoc = {
    id,
    code,
    name: trimmedName,
    leaderId: opts.player.playerId,
    leaderName: opts.player.name.slice(0, 32),
    lakeId: opts.lakeId,
    status: 'lobby',
    hasPassword,
    passwordHash,
    memberIds: [opts.player.playerId],
    members: {
      [opts.player.playerId]: member,
    },
    lastCatch: null,
    challenge: null,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, PARTIES_COLLECTION, id), party);
  return party;
}

export async function findPartyByCode(code: string): Promise<PartyDoc | null> {
  const clean = code.trim().toUpperCase();
  if (!clean) return null;
  const q = query(collection(db, PARTIES_COLLECTION), where('code', '==', clean), limit(3));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return normalizePartyDoc(d.id, d.data() as Record<string, unknown>);
}

function pickFreeColorSlot(members: Record<string, PartyMember>): PartyColorSlot {
  const used = new Set<number>(Object.values(members).map((m) => m.colorSlot));
  for (let i = 0; i < PARTY_MAX_MEMBERS; i++) {
    if (!used.has(i)) return i as PartyColorSlot;
  }
  return 0;
}

export async function joinParty(opts: {
  partyId: string;
  password: string;
  inviteId?: string;
  player: { playerId: string; name: string };
  initialSpot?: FishingSpot;
  currentLakeId?: LakeId;
}): Promise<{ party?: PartyDoc; error?: string }> {
  const pwHash = opts.password.trim() ? await hashPartyPassword(opts.password.trim()) : '';
  const ref = doc(db, PARTIES_COLLECTION, opts.partyId);
  const inviteRef = opts.inviteId ? doc(db, INVITES_COLLECTION, opts.inviteId) : null;

  try {
    const joinedParty = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const inviteSnap = inviteRef ? await tx.get(inviteRef) : null;
      if (!snap.exists()) {
        throw new Error('PARTY_NOT_FOUND');
      }
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      const alreadyIn = party.memberIds.includes(opts.player.playerId);

      const inviteData = inviteSnap?.exists()
        ? (inviteSnap.data() as Omit<PartyInvite, 'id'>)
        : null;
      const now = Date.now();
      const validInviteBypass = Boolean(
        inviteData &&
          inviteData.partyId === opts.partyId &&
          inviteData.inviteeId === opts.player.playerId &&
          inviteData.status === 'pending' &&
          inviteData.expiresAt > now
      );

      if (!alreadyIn) {
        if (party.memberIds.length >= PARTY_MAX_MEMBERS) {
          throw new Error('PARTY_FULL');
        }
        if (isChallengeBlockingJoin(party)) {
          throw new Error('CHALLENGE_ACTIVE');
        }
        if (
          !validInviteBypass &&
          party.hasPassword &&
          party.passwordHash &&
          pwHash !== party.passwordHash
        ) {
          throw new Error('WRONG_PASSWORD');
        }
      }

      const spot =
        opts.currentLakeId === party.lakeId && opts.initialSpot
          ? opts.initialSpot
          : getLakeConfig(party.lakeId).presetSpots[0];

      const existingMember = party.members[opts.player.playerId];
      const member: PartyMember = existingMember
        ? {
            ...existingMember,
            name: opts.player.name.slice(0, 32),
            lastSeenAt: now,
          }
        : {
            playerId: opts.player.playerId,
            name: opts.player.name.slice(0, 32),
            colorSlot: pickFreeColorSlot(party.members),
            spotId: spot.id,
            spotLabel: spot.label,
            x: spot.x,
            z: spot.z,
            facingYaw: spot.facingYaw,
            joinedAt: now,
            lastSeenAt: now,
          };

      const nextMemberIds = alreadyIn ? party.memberIds : [...party.memberIds, opts.player.playerId];
      const nextMembers = { ...party.members, [opts.player.playerId]: member };

      tx.update(ref, {
        memberIds: nextMemberIds,
        members: nextMembers,
        updatedAt: now,
      });

      if (inviteRef && validInviteBypass) {
        tx.update(inviteRef, { status: 'accepted' });
      }

      return {
        ...party,
        memberIds: nextMemberIds,
        members: nextMembers,
        updatedAt: now,
      };
    });

    return { party: joinedParty };
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'PARTY_NOT_FOUND') return { error: 'Party no longer exists.' };
    if (code === 'PARTY_FULL') return { error: 'Party is full (4/4).' };
    if (code === 'CHALLENGE_ACTIVE') return { error: 'Cannot join while a challenge is in progress.' };
    if (code === 'WRONG_PASSWORD') return { error: 'Incorrect party password.' };
    console.error('[Party] joinParty error:', err);
    return { error: 'Could not join party right now.' };
  }
}

export async function leaveParty(partyId: string, playerId: string): Promise<void> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      const nextMemberIds = party.memberIds.filter((id) => id !== playerId);

      if (nextMemberIds.length === 0) {
        tx.delete(ref);
        return;
      }

      const nextMembers: Record<string, PartyMember> = { ...party.members };
      const leavingMemberSnapshot = nextMembers[playerId];
      delete nextMembers[playerId];

      let nextLeaderId = party.leaderId;
      let nextLeaderName = party.leaderName;
      if (party.leaderId === playerId) {
        nextLeaderId = nextMemberIds[0];
        nextLeaderName = nextMembers[nextLeaderId]?.name ?? 'Angler';
      }

      let nextChallenge = party.challenge;
      if (nextChallenge && nextChallenge.participantIds.includes(playerId)) {
        if (nextChallenge.status === 'pending') {
          nextChallenge = null;
        } else if (nextChallenge.status === 'rolling' && isLootEscrowChallenge(nextChallenge)) {
          const membersWithLeaver = leavingMemberSnapshot
            ? { ...nextMembers, [playerId]: leavingMemberSnapshot }
            : nextMembers;
          const forfeitedIds = Array.from(new Set([...(nextChallenge.forfeitedIds ?? []), playerId]));
          const updatedCh: PartyChallenge = {
            ...nextChallenge,
            forfeitedIds,
            hardcoreRoll: nextChallenge.hardcoreRoll
              ? {
                  ...nextChallenge.hardcoreRoll,
                  forfeitedIds: Array.from(
                    new Set([...(nextChallenge.hardcoreRoll.forfeitedIds ?? []), playerId])
                  ),
                }
              : null,
          };
          nextChallenge =
            resolveHardcoreRound(updatedCh, membersWithLeaver, Date.now(), false) ?? updatedCh;
        } else if (nextChallenge.status === 'countdown' || nextChallenge.status === 'active') {
          const forfeitedIds = Array.from(new Set([...(nextChallenge.forfeitedIds ?? []), playerId]));
          const updatedCh: PartyChallenge = {
            ...nextChallenge,
            forfeitedIds,
          };
          const remaining = updatedCh.participantIds.filter((id) => !forfeitedIds.includes(id));
          if (remaining.length <= 1) {
            const membersWithLeaver = leavingMemberSnapshot
              ? { ...nextMembers, [playerId]: leavingMemberSnapshot }
              : nextMembers;
            if (isLootEscrowChallenge(updatedCh)) {
              const soleId = remaining[0];
              nextChallenge = sanitizeForFirestore({
                ...updatedCh,
                status: 'settled',
                winnerIds: soleId ? [soleId] : [],
                payoutPerWinnerFc: soleId ? updatedCh.potFc : 0,
                refundedAll: false,
                summaryText: soleId
                  ? `${membersWithLeaver[soleId]?.name ?? 'Last survivor'} wins ALL rewards by forfeit!`
                  : 'Challenge ended — all participants left.',
              });
            } else {
              const ranked = rankChallengeContenders(updatedCh, membersWithLeaver);
              nextChallenge = {
                ...updatedCh,
                status: 'settled',
                winnerIds: ranked.winnerIds,
                payoutPerWinnerFc: ranked.payoutPerWinnerFc,
                refundedAll: ranked.refundedAll,
                summaryText: ranked.summaryText,
              };
            }
          } else {
            nextChallenge = updatedCh;
          }
        }
      }

      tx.update(ref, {
        memberIds: nextMemberIds,
        members: nextMembers,
        leaderId: nextLeaderId,
        leaderName: nextLeaderName,
        challenge: nextChallenge,
        updatedAt: Date.now(),
      });
    });
  } catch (err) {
    // Fallback delete if transaction aborted on deleted doc
    if (String(err).includes('not found')) {
      await deleteDoc(ref).catch(() => {});
    } else {
      console.error('[Party] leaveParty error:', err);
    }
  }
}

export async function updatePartyLakeInLobby(
  partyId: string,
  leaderId: string,
  lakeId: LakeId
): Promise<void> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
    if (party.leaderId !== leaderId || party.status !== 'lobby') return;
    tx.update(ref, { lakeId, updatedAt: Date.now() });
  });
}

export async function startPartySession(
  partyId: string,
  leaderId: string,
  lakeId: LakeId
): Promise<void> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  const firstSpot = getLakeConfig(lakeId).presetSpots[0];
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
    if (party.leaderId !== leaderId) return;
    const now = Date.now();
    const nextMembers: Record<string, PartyMember> = {};
    for (const [id, m] of Object.entries(party.members)) {
      nextMembers[id] = {
        ...m,
        spotId: firstSpot.id,
        spotLabel: firstSpot.label,
        x: firstSpot.x,
        z: firstSpot.z,
        facingYaw: firstSpot.facingYaw,
        lastSeenAt: now,
      };
    }
    tx.update(ref, {
      lakeId,
      status: 'in_game',
      members: nextMembers,
      updatedAt: now,
    });
  });
}

/**
 * Called ONLY when a player chooses/teleports to a fishing spot (NEVER on walking!).
 */
export async function updatePartyMemberSpot(
  partyId: string,
  playerId: string,
  spot: FishingSpot
): Promise<void> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    await updateDoc(ref, {
      [`members.${playerId}.spotId`]: spot.id,
      [`members.${playerId}.spotLabel`]: spot.label,
      [`members.${playerId}.x`]: spot.x,
      [`members.${playerId}.z`]: spot.z,
      [`members.${playerId}.facingYaw`]: spot.facingYaw,
      [`members.${playerId}.lastSeenAt`]: Date.now(),
      updatedAt: Date.now(),
    });
  } catch (err) {
    console.warn('[Party] updatePartyMemberSpot skipped:', err);
  }
}

export async function sendPartyHeartbeat(partyId: string, playerId: string): Promise<void> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  const now = Date.now();
  try {
    await updateDoc(ref, {
      [`members.${playerId}.lastSeenAt`]: now,
      updatedAt: now,
    });
  } catch {
    // ignore transient network failure
  }
}

export async function recordPartyCatch(
  partyId: string,
  catchEvt: PartyCatchEvent,
  challengeEligibleLengthsCm: number[] = [],
  fishValueFc = 0,
  hardcoreLootDelta?: HardcoreLootPool | null
): Promise<void> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      const now = Date.now();
      let nextChallenge = party.challenge;

      if (
        nextChallenge &&
        nextChallenge.status === 'active' &&
        nextChallenge.participantIds.includes(catchEvt.playerId) &&
        !(nextChallenge.forfeitedIds ?? []).includes(catchEvt.playerId)
      ) {
        const startMs = nextChallenge.countdownEndsAt ?? 0;
        const endMs = nextChallenge.endsAt ?? Infinity;
        if (catchEvt.caughtAt >= startMs && catchEvt.caughtAt <= endMs) {
          const curArr = nextChallenge.catches?.[catchEvt.playerId] ?? [];
          const nextFishPot =
            (nextChallenge.fishPotFc ?? 0) + Math.max(0, Math.round(fishValueFc));
          const betPot = nextChallenge.participantIds.length * nextChallenge.betFc;
          const nextLootPool =
            isLootEscrowChallenge(nextChallenge) && hardcoreLootDelta
              ? mergeHardcoreLootPools(nextChallenge.hardcoreLootPool, hardcoreLootDelta)
              : nextChallenge.hardcoreLootPool;
          nextChallenge = sanitizeForFirestore({
            ...nextChallenge,
            fishPotFc: nextFishPot,
            potFc: betPot + nextFishPot,
            ...(nextLootPool ? { hardcoreLootPool: nextLootPool } : {}),
            catches:
              challengeEligibleLengthsCm.length > 0
                ? {
                    ...(nextChallenge.catches ?? {}),
                    [catchEvt.playerId]: [...curArr, ...challengeEligibleLengthsCm],
                  }
                : nextChallenge.catches ?? {},
          });
        }
      }

      tx.update(ref, {
        lastCatch: catchEvt,
        challenge: nextChallenge,
        updatedAt: now,
      });
    });
  } catch (err) {
    console.warn('[Party] recordPartyCatch failed:', err);
  }
}

export async function proposeChallenge(
  partyId: string,
  leaderId: string,
  opts: {
    betFc: number;
    durationMin: ChallengeDurationMin;
    ruleMode: ChallengeRuleMode;
    targetSpecies: BaseSpeciesId | null;
    targetSpeciesLabel: string | null;
    format?: ChallengeFormat;
    hardcore?: boolean;
  }
): Promise<{ ok: boolean; error?: string }> {
  const bet = Math.max(10, Math.floor(opts.betFc));
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('PARTY_MISSING');
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      if (party.leaderId !== leaderId) throw new Error('NOT_LEADER');
      if (party.memberIds.length < 2) throw new Error('NEED_TWO');
      if (isChallengeBlockingJoin(party)) throw new Error('BUSY');

      const format: ChallengeFormat = opts.format ?? (opts.hardcore ? 'roulette' : 'standard');
      const escrowsLoot = format === 'hardcore' || format === 'roulette';
      const ch: PartyChallenge = sanitizeForFirestore({
        id: generateId('ch'),
        leaderId,
        ruleMode: opts.ruleMode,
        targetSpecies: format !== 'roulette' && opts.ruleMode === 'species' ? opts.targetSpecies : null,
        targetSpeciesLabel:
          format !== 'roulette' && opts.ruleMode === 'species' ? opts.targetSpeciesLabel : null,
        durationMin: opts.durationMin,
        betFc: bet,
        fishPotFc: 0,
        potFc: bet * party.memberIds.length,
        status: 'pending',
        format,
        hardcore: escrowsLoot,
        ...(escrowsLoot
          ? {
              hardcoreLootPool: createEmptyHardcoreLootPool(),
              hardcoreRoll: null,
            }
          : {}),
        participantIds: [...party.memberIds],
        acceptedIds: [leaderId],
        forfeitedIds: [],
        createdAt: Date.now(),
        countdownEndsAt: null,
        endsAt: null,
        catches: {},
        winnerIds: [],
        payoutPerWinnerFc: 0,
        refundedAll: false,
        claimedByIds: [],
        summaryText: null,
      });

      tx.update(ref, {
        challenge: ch,
        updatedAt: Date.now(),
      });
    });
    return { ok: true };
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'NEED_TWO') return { ok: false, error: 'Need at least 2 players in the party to start a challenge.' };
    if (code === 'BUSY') return { ok: false, error: 'A challenge is already pending or active.' };
    if (code === 'NOT_LEADER') return { ok: false, error: 'Only the party leader can start a challenge.' };
    console.error('[Party] proposeChallenge error:', err);
    return { ok: false, error: 'Could not start challenge.' };
  }
}

export async function respondToChallenge(
  partyId: string,
  playerId: string,
  accept: boolean
): Promise<{ ok: boolean; error?: string }> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      const ch = party.challenge;
      if (!ch || ch.status !== 'pending') return;

      if (!accept) {
        tx.update(ref, {
          challenge: deleteField(),
          updatedAt: Date.now(),
        });
        return;
      }

      if (!ch.participantIds.includes(playerId)) return;
      const acceptedIds = Array.from(new Set([...(ch.acceptedIds ?? []), playerId]));
      const allAccepted = ch.participantIds.every((id) => acceptedIds.includes(id));
      const now = Date.now();

      const nextCh: PartyChallenge = allAccepted
        ? {
            ...ch,
            acceptedIds,
            status: 'countdown',
            countdownEndsAt: now + CHALLENGE_COUNTDOWN_MS,
            endsAt: now + CHALLENGE_COUNTDOWN_MS + ch.durationMin * 60_000,
            potFc: ch.participantIds.length * ch.betFc,
          }
        : {
            ...ch,
            acceptedIds,
          };

      tx.update(ref, {
        challenge: nextCh,
        updatedAt: now,
      });
    });
    return { ok: true };
  } catch (err) {
    console.error('[Party] respondToChallenge error:', err);
    return { ok: false, error: 'Could not respond to challenge.' };
  }
}

export async function activateChallengeIfReady(partyId: string): Promise<void> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      const ch = party.challenge;
      if (!ch || ch.status !== 'countdown' || !ch.countdownEndsAt) return;
      if (Date.now() < ch.countdownEndsAt) return;
      tx.update(ref, {
        'challenge.status': 'active',
        updatedAt: Date.now(),
      });
    });
  } catch {
    // another client already transitioned it
  }
}

export async function settleChallengeIfReady(partyId: string): Promise<PartyChallenge | null> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return null;
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      const ch = party.challenge;
      if (!ch) return null;
      if (ch.status === 'settled') return ch;
      const now = Date.now();

      // Handle Roulette / Hardcore-tiebreaker dice roll deadline auto-forfeit
      if (ch.status === 'rolling' && isLootEscrowChallenge(ch) && ch.hardcoreRoll) {
        if (now < ch.hardcoreRoll.roundDeadlineAt) return null;
        const resolved = resolveHardcoreRound(ch, party.members, now, true);
        if (!resolved) return null;
        tx.update(ref, {
          challenge: resolved,
          updatedAt: now,
        });
        return resolved;
      }

      if (ch.status !== 'active' && ch.status !== 'countdown') return null;

      const activeIds = ch.participantIds.filter(
        (id) => !(ch.forfeitedIds ?? []).includes(id)
      );
      const timedOut = ch.endsAt !== null && now >= ch.endsAt;
      if (!timedOut && activeIds.length > 1) return null;

      const fmt = getChallengeFormat(ch);
      if (fmt === 'roulette') {
        if (activeIds.length <= 1) {
          const soleId = activeIds[0];
          const settled: PartyChallenge = sanitizeForFirestore({
            ...ch,
            status: 'settled',
            winnerIds: soleId ? [soleId] : [],
            payoutPerWinnerFc: soleId ? ch.potFc : 0,
            refundedAll: false,
            summaryText: soleId
              ? `${party.members[soleId]?.name ?? 'Last survivor'} wins ALL rewards by forfeit!`
              : 'Challenge ended — all participants left.',
          });
          tx.update(ref, {
            challenge: settled,
            updatedAt: now,
          });
          return settled;
        }
        const rolling: PartyChallenge = sanitizeForFirestore({
          ...ch,
          status: 'rolling',
          hardcoreRoll: {
            round: 1,
            eligibleIds: activeIds,
            rolls: {},
            history: [],
            forfeitedIds: [...(ch.forfeitedIds ?? [])],
            roundDeadlineAt: now + HARDCORE_ROLL_TIMEOUT_MS,
            lastTieRoll: null,
          },
        });
        tx.update(ref, {
          challenge: rolling,
          updatedAt: now,
        });
        return rolling;
      }

      if (fmt === 'hardcore') {
        if (activeIds.length <= 1) {
          const soleId = activeIds[0];
          const settled: PartyChallenge = sanitizeForFirestore({
            ...ch,
            status: 'settled',
            winnerIds: soleId ? [soleId] : [],
            payoutPerWinnerFc: soleId ? ch.potFc : 0,
            refundedAll: false,
            summaryText: soleId
              ? `${party.members[soleId]?.name ?? 'Last survivor'} wins ALL rewards by forfeit!`
              : 'Challenge ended — all participants left.',
          });
          tx.update(ref, {
            challenge: settled,
            updatedAt: now,
          });
          return settled;
        }
        const ranked = rankChallengeContenders(ch, party.members);
        const dropCount = countHardcoreLootItems(ch.hardcoreLootPool);
        if (!ranked.refundedAll && ranked.winnerIds.length === 1) {
          const winId = ranked.winnerIds[0];
          const winName = party.members[winId]?.name ?? 'Winner';
          const settled: PartyChallenge = sanitizeForFirestore({
            ...ch,
            status: 'settled',
            winnerIds: [winId],
            payoutPerWinnerFc: ch.potFc,
            refundedAll: false,
            summaryText: `${winName} wins ALL rewards (${ch.potFc.toLocaleString()} FC${dropCount > 0 ? ' + drops' : ''})!`,
          });
          tx.update(ref, {
            challenge: settled,
            updatedAt: now,
          });
          return settled;
        }
        // Tie (or 0 qualifying catches) WITH escrowed drops -> sudden-death D100 tiebreaker!
        if (dropCount > 0 && (ranked.winnerIds.length > 1 || ranked.refundedAll)) {
          const tieEligible = ranked.winnerIds.length > 0 ? ranked.winnerIds : activeIds;
          const rolling: PartyChallenge = sanitizeForFirestore({
            ...ch,
            status: 'rolling',
            hardcoreRoll: {
              round: 1,
              eligibleIds: tieEligible,
              rolls: {},
              history: [],
              forfeitedIds: [...(ch.forfeitedIds ?? [])],
              roundDeadlineAt: now + HARDCORE_ROLL_TIMEOUT_MS,
              lastTieRoll: null,
            },
          });
          tx.update(ref, {
            challenge: rolling,
            updatedAt: now,
          });
          return rolling;
        }
        const settled: PartyChallenge = {
          ...ch,
          status: 'settled',
          winnerIds: ranked.winnerIds,
          payoutPerWinnerFc: ranked.payoutPerWinnerFc,
          refundedAll: ranked.refundedAll,
          summaryText: ranked.summaryText,
        };
        tx.update(ref, {
          challenge: settled,
          updatedAt: now,
        });
        return settled;
      }

      const ranked = rankChallengeContenders(ch, party.members);
      const settled: PartyChallenge = {
        ...ch,
        status: 'settled',
        winnerIds: ranked.winnerIds,
        payoutPerWinnerFc: ranked.payoutPerWinnerFc,
        refundedAll: ranked.refundedAll,
        summaryText: ranked.summaryText,
      };
      tx.update(ref, {
        challenge: settled,
        updatedAt: now,
      });
      return settled;
    });
  } catch {
    return null;
  }
}

export async function submitHardcoreRoll(
  partyId: string,
  challengeId: string,
  playerId: string
): Promise<{ ok: boolean; roll?: number; round?: number; error?: string }> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { ok: false, error: 'Party not found.' };
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      const ch = party.challenge;
      if (!ch || ch.id !== challengeId || !isLootEscrowChallenge(ch) || ch.status !== 'rolling' || !ch.hardcoreRoll) {
        return { ok: false, error: 'Roll round is no longer active.' };
      }
      const rs = ch.hardcoreRoll;
      if (
        (ch.forfeitedIds ?? []).includes(playerId) ||
        (rs.forfeitedIds ?? []).includes(playerId)
      ) {
        return { ok: false, error: 'You already forfeited this showdown.' };
      }
      if (!rs.eligibleIds.includes(playerId)) {
        return { ok: false, error: 'You are not rolling in this round.' };
      }
      if (typeof rs.rolls[playerId] === 'number') {
        return { ok: true, roll: rs.rolls[playerId], round: rs.round };
      }

      const rolled = secureRoll1to100();
      const updatedCh: PartyChallenge = {
        ...ch,
        hardcoreRoll: {
          ...rs,
          rolls: { ...rs.rolls, [playerId]: rolled },
        },
      };
      const now = Date.now();
      const nextCh = resolveHardcoreRound(updatedCh, party.members, now, false) ?? updatedCh;
      tx.update(ref, {
        challenge: sanitizeForFirestore(nextCh),
        updatedAt: now,
      });
      return { ok: true, roll: rolled, round: rs.round };
    });
  } catch (err) {
    console.error('[Party] submitHardcoreRoll error:', err);
    return { ok: false, error: 'Could not submit roll.' };
  }
}

export async function forfeitHardcoreRoll(
  partyId: string,
  challengeId: string,
  playerId: string
): Promise<{ ok: boolean }> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      const ch = party.challenge;
      if (!ch || ch.id !== challengeId || !isLootEscrowChallenge(ch) || ch.status !== 'rolling' || !ch.hardcoreRoll) {
        return;
      }
      const forfeitedIds = Array.from(new Set([...(ch.forfeitedIds ?? []), playerId]));
      const rsForfeited = Array.from(new Set([...(ch.hardcoreRoll.forfeitedIds ?? []), playerId]));
      const updatedCh: PartyChallenge = {
        ...ch,
        forfeitedIds,
        hardcoreRoll: {
          ...ch.hardcoreRoll,
          forfeitedIds: rsForfeited,
        },
      };
      const now = Date.now();
      const nextCh = resolveHardcoreRound(updatedCh, party.members, now, false) ?? updatedCh;
      tx.update(ref, {
        challenge: sanitizeForFirestore(nextCh),
        updatedAt: now,
      });
    });
    return { ok: true };
  } catch (err) {
    console.error('[Party] forfeitHardcoreRoll error:', err);
    return { ok: false };
  }
}

/**
 * Atomically claims a winner's (or refund's) share once per challengeId.
 * Returns the exact FC amount and (for Hardcore sole winners) the escrowed loot pool.
 */
export async function claimChallengePayout(
  partyId: string,
  challengeId: string,
  playerId: string
): Promise<{ payoutFc: number; hardcoreLootPool: HardcoreLootPool | null }> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { payoutFc: 0, hardcoreLootPool: null };
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      const ch = party.challenge;
      if (!ch || ch.id !== challengeId || ch.status !== 'settled') {
        return { payoutFc: 0, hardcoreLootPool: null };
      }
      if (!ch.winnerIds.includes(playerId)) {
        return { payoutFc: 0, hardcoreLootPool: null };
      }
      const claimed = ch.claimedByIds ?? [];
      if (claimed.includes(playerId)) {
        return { payoutFc: 0, hardcoreLootPool: null };
      }
      const payoutFc = Math.max(0, Math.floor(ch.payoutPerWinnerFc));
      const hardcoreLootPool =
        isLootEscrowChallenge(ch) &&
        !ch.refundedAll &&
        ch.winnerIds.length === 1 &&
        ch.winnerIds[0] === playerId &&
        ch.hardcoreLootPool
          ? sanitizeForFirestore(ch.hardcoreLootPool)
          : null;
      tx.update(ref, {
        'challenge.claimedByIds': [...claimed, playerId],
        updatedAt: Date.now(),
      });
      return { payoutFc, hardcoreLootPool };
    });
  } catch {
    return { payoutFc: 0, hardcoreLootPool: null };
  }
}

export async function clearSettledChallenge(partyId: string, leaderId: string): Promise<void> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      if (party.leaderId !== leaderId) return;
      if (party.challenge?.status !== 'settled') return;
      tx.update(ref, {
        challenge: null,
        updatedAt: Date.now(),
      });
    });
  } catch {
    // ignore
  }
}

// ==================== ONLINE PRESENCE & PARTY INVITES ====================

export const PRESENCE_COLLECTION = 'presence';
export const INVITES_COLLECTION = 'party_invites';
export const ONLINE_TTL_MS = 900_000;
export const PRESENCE_HEARTBEAT_MS = 180_000;
export const INVITE_COOLDOWN_MS = 30_000;
export const INVITE_TTL_MS = 120_000;

export interface OnlinePlayerPresence {
  playerId: string;
  name: string;
  nameLower: string;
  lakeId: LakeId;
  status: 'lobby' | 'fishing';
  partyId: string | null;
  lastSeenAt: number;
}

export interface PartyInvite {
  id: string;
  partyId: string;
  partyName: string;
  partyCode: string;
  lakeId: LakeId;
  hasPassword: boolean;
  inviterId: string;
  inviterName: string;
  inviteeId: string;
  inviteeName: string;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
  createdAt: number;
  expiresAt: number;
}

export interface SearchablePlayerEntry {
  playerId: string;
  name: string;
  nameLower: string;
  lastLakeId?: LakeId;
}

let cachedPlayersList: { fetchedAt: number; rows: SearchablePlayerEntry[] } | null = null;

export async function upsertPlayerPresence(opts: {
  playerId: string;
  name: string;
  lakeId: LakeId;
  status: 'lobby' | 'fishing';
  partyId: string | null;
}): Promise<void> {
  if (!opts.playerId) return;
  const cleanName = (opts.name || 'Angler').trim().slice(0, 32) || 'Angler';
  try {
    await setDoc(doc(db, PRESENCE_COLLECTION, opts.playerId), {
      playerId: opts.playerId,
      name: cleanName,
      nameLower: cleanName.toLowerCase(),
      lakeId: opts.lakeId,
      status: opts.status,
      partyId: opts.partyId,
      lastSeenAt: Date.now(),
    });
  } catch (err) {
    console.warn('[Party] upsertPlayerPresence skipped:', err);
  }
}

export async function markPlayerOffline(playerId: string): Promise<void> {
  if (!playerId) return;
  try {
    await updateDoc(doc(db, PRESENCE_COLLECTION, playerId), {
      lastSeenAt: 0,
    });
  } catch {
    // ignore on unload
  }
}

export function subscribeOnlinePlayers(
  onUpdate: (players: OnlinePlayerPresence[]) => void
): () => void {
  const cutoff = Date.now() - ONLINE_TTL_MS;
  const q = query(
    collection(db, PRESENCE_COLLECTION),
    where('lastSeenAt', '>=', cutoff),
    orderBy('lastSeenAt', 'desc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const rows: OnlinePlayerPresence[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as OnlinePlayerPresence;
        if (data && typeof data.lastSeenAt === 'number' && now - data.lastSeenAt <= ONLINE_TTL_MS) {
          rows.push(data);
        }
      });
      onUpdate(rows);
    },
    (err) => {
      console.warn('[Party] subscribeOnlinePlayers error:', err);
    }
  );
}

const prefixSearchCache = new Map<string, { fetchedAt: number; rows: SearchablePlayerEntry[] }>();

export async function fetchRegisteredPlayersForSearch(): Promise<SearchablePlayerEntry[]> {
  const now = Date.now();
  if (cachedPlayersList && now - cachedPlayersList.fetchedAt < 60_000) {
    return cachedPlayersList.rows;
  }
  try {
    const snap = await getDocs(query(collection(db, 'players'), limit(30)));
    const rows: SearchablePlayerEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as {
        playerId?: string;
        name?: string;
        nameLower?: string;
        lastLakeId?: LakeId;
      };
      const pid = d.playerId || docSnap.id;
      const nm = (d.name || '').trim();
      if (pid && nm) {
        rows.push({
          playerId: pid,
          name: nm,
          nameLower: (d.nameLower || nm).toLowerCase(),
          lastLakeId: d.lastLakeId,
        });
      }
    });
    cachedPlayersList = { fetchedAt: now, rows };
    return rows;
  } catch (err) {
    console.warn('[Party] fetchRegisteredPlayersForSearch error:', err);
    return cachedPlayersList?.rows ?? [];
  }
}

export async function searchPlayersByNamePrefix(
  prefix: string
): Promise<SearchablePlayerEntry[]> {
  const q = prefix.trim().toLowerCase();
  if (q.length < 2) return [];
  const now = Date.now();
  const cached = prefixSearchCache.get(q);
  if (cached && now - cached.fetchedAt < 20_000) {
    return cached.rows;
  }
  try {
    const snap = await getDocs(
      query(
        collection(db, 'players'),
        where('nameLower', '>=', q),
        where('nameLower', '<=', `${q}\uf8ff`),
        limit(20)
      )
    );
    const rows: SearchablePlayerEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as {
        playerId?: string;
        name?: string;
        nameLower?: string;
        lastLakeId?: LakeId;
      };
      const pid = d.playerId || docSnap.id;
      const nm = (d.name || '').trim();
      if (pid && nm) {
        rows.push({
          playerId: pid,
          name: nm,
          nameLower: (d.nameLower || nm).toLowerCase(),
          lastLakeId: d.lastLakeId,
        });
      }
    });
    prefixSearchCache.set(q, { fetchedAt: now, rows });
    return rows;
  } catch (err) {
    console.warn('[Party] searchPlayersByNamePrefix error:', err);
    return [];
  }
}

export async function sendPartyInvite(opts: {
  party: PartyDoc;
  inviter: { playerId: string; name: string };
  invitee: { playerId: string; name: string };
}): Promise<{ ok: boolean; createdAt?: number; cooldownRemainingSec?: number; error?: string }> {
  if (opts.inviter.playerId === opts.invitee.playerId) {
    return { ok: false, error: 'You cannot invite yourself.' };
  }
  const inviteId = `${opts.party.id}_${opts.invitee.playerId}`;
  const partyRef = doc(db, PARTIES_COLLECTION, opts.party.id);
  const inviteRef = doc(db, INVITES_COLLECTION, inviteId);

  try {
    return await runTransaction(db, async (tx) => {
      const partySnap = await tx.get(partyRef);
      const prevInviteSnap = await tx.get(inviteRef);
      if (!partySnap.exists()) {
        return { ok: false, error: 'Party no longer exists.' };
      }
      const party = normalizePartyDoc(partySnap.id, partySnap.data() as Record<string, unknown>);
      if (party.memberIds.length >= PARTY_MAX_MEMBERS) {
        return { ok: false, error: 'Party is already full (4/4).' };
      }
      if (isChallengeBlockingJoin(party)) {
        return { ok: false, error: 'Cannot invite while a challenge is active.' };
      }
      if (party.memberIds.includes(opts.invitee.playerId)) {
        return { ok: false, error: 'Player is already in your party.' };
      }

      const now = Date.now();
      if (prevInviteSnap.exists()) {
        const prev = prevInviteSnap.data() as Partial<PartyInvite>;
        if (typeof prev.createdAt === 'number' && now - prev.createdAt < INVITE_COOLDOWN_MS) {
          const rem = Math.ceil((INVITE_COOLDOWN_MS - (now - prev.createdAt)) / 1000);
          return {
            ok: false,
            cooldownRemainingSec: rem,
            error: `Wait ${rem}s before inviting ${opts.invitee.name} again.`,
          };
        }
      }

      const inviterName = (opts.inviter.name || 'Angler').trim().slice(0, 32) || 'Angler';
      const inviteeName = (opts.invitee.name || 'Angler').trim().slice(0, 32) || 'Angler';
      tx.set(inviteRef, {
        partyId: party.id,
        partyName: party.name.slice(0, 40),
        partyCode: party.code,
        lakeId: party.lakeId,
        hasPassword: Boolean(party.hasPassword),
        inviterId: opts.inviter.playerId,
        inviterName,
        inviteeId: opts.invitee.playerId,
        inviteeName,
        status: 'pending',
        createdAt: now,
        expiresAt: now + INVITE_TTL_MS,
      });

      return { ok: true, createdAt: now };
    });
  } catch (err) {
    console.error('[Party] sendPartyInvite error:', err);
    return { ok: false, error: 'Could not send invite right now.' };
  }
}

export function subscribeIncomingInvites(
  playerId: string,
  onUpdate: (invites: PartyInvite[]) => void
): () => void {
  const q = query(collection(db, INVITES_COLLECTION), where('inviteeId', '==', playerId));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const rows: PartyInvite[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Omit<PartyInvite, 'id'>;
        if (data && data.status === 'pending' && data.expiresAt > now) {
          rows.push({ id: docSnap.id, ...data });
        }
      });
      rows.sort((a, b) => b.createdAt - a.createdAt);
      onUpdate(rows);
    },
    (err) => {
      console.warn('[Party] subscribeIncomingInvites error:', err);
    }
  );
}

export async function respondToPartyInvite(
  inviteId: string,
  status: 'accepted' | 'declined'
): Promise<void> {
  try {
    await updateDoc(doc(db, INVITES_COLLECTION, inviteId), { status });
  } catch (err) {
    console.warn('[Party] respondToPartyInvite skipped:', err);
  }
}

export async function kickPartyMember(
  partyId: string,
  leaderId: string,
  targetPlayerId: string
): Promise<{
  ok: boolean;
  kickedName?: string;
  code?: 'CHALLENGE_ACTIVE' | 'NOT_LEADER' | 'NOT_FOUND';
  error?: string;
}> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        return { ok: false, code: 'NOT_FOUND' as const, error: 'Party no longer exists.' };
      }
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      if (party.leaderId !== leaderId) {
        return {
          ok: false,
          code: 'NOT_LEADER' as const,
          error: 'Only the party leader can kick members.',
        };
      }
      if (targetPlayerId === leaderId) {
        return { ok: false, error: 'You cannot kick yourself.' };
      }
      if (!party.memberIds.includes(targetPlayerId)) {
        return {
          ok: false,
          code: 'NOT_FOUND' as const,
          error: 'Player is no longer in the party.',
        };
      }
      if (isChallengeBlockingJoin(party)) {
        return {
          ok: false,
          code: 'CHALLENGE_ACTIVE' as const,
          error: 'Cannot kick a member while a challenge is ongoing.',
        };
      }
      const targetMember = party.members[targetPlayerId];
      const nextMemberIds = party.memberIds.filter((id) => id !== targetPlayerId);
      const nextMembers: Record<string, PartyMember> = { ...party.members };
      delete nextMembers[targetPlayerId];
      const now = Date.now();
      tx.update(ref, {
        memberIds: nextMemberIds,
        members: nextMembers,
        lastKicked: { playerId: targetPlayerId, kickedAt: now },
        updatedAt: now,
      });
      return { ok: true, kickedName: targetMember?.name ?? 'Angler' };
    });
  } catch (err) {
    console.error('[Party] kickPartyMember error:', err);
    return { ok: false, error: 'Could not kick member right now.' };
  }
}

export async function disbandParty(
  partyId: string,
  leaderId: string
): Promise<{ ok: boolean; error?: string }> {
  const ref = doc(db, PARTIES_COLLECTION, partyId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { ok: true };
      const party = normalizePartyDoc(snap.id, snap.data() as Record<string, unknown>);
      if (party.leaderId !== leaderId) {
        return { ok: false, error: 'Only the party leader can disband the party.' };
      }
      tx.delete(ref);
      return { ok: true };
    });
  } catch (err) {
    console.error('[Party] disbandParty error:', err);
    return { ok: false, error: 'Could not disband party right now.' };
  }
}

export async function findActivePartyForPlayer(playerId: string): Promise<PartyDoc | null> {
  if (!playerId) return null;
  try {
    const q = query(
      collection(db, PARTIES_COLLECTION),
      where('memberIds', 'array-contains', playerId),
      limit(5)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const now = Date.now();
    const candidates: PartyDoc[] = [];
    snap.forEach((docSnap) => {
      const party = normalizePartyDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
      if (party.memberIds.length > 0 && now - (party.updatedAt || 0) <= PARTY_STALE_MS) {
        candidates.push(party);
      }
    });
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return candidates[0];
  } catch (err) {
    console.warn('[Party] findActivePartyForPlayer error:', err);
    return null;
  }
}
