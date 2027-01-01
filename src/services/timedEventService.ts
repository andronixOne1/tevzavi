import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
} from 'firebase/firestore';
import { awaitPendingProfileSync, db, saveLocalProfile } from './firebaseDb';
import { addLootboxKeys, type PlayerProfile } from '../engine/economy';
import {
  EVENT_COMP_PRIZES,
  MIN_EVENT_ANGLERS,
  getCompletedCompetitionSlots,
  getTimedEventForHourSlot,
  type TimedEventCompetitionType,
  type TimedEventDef,
  type TimedEventKind,
} from '../data/timedEvents';
import type { BaseSpeciesId } from '../data/tackle';

const EVENTS_COLL = 'timed_events';
const PLAYERS_COLL = 'players';

export interface TimedEventEntry {
  playerId: string;
  playerName: string;
  lengthCm: number;
  weightKg: number;
  caughtAt: number;
  catchCount?: number;
  totalWeightKg?: number;
  totalLengthCm?: number;
  speciesCaught?: string[];
}

export interface TimedEventDoc {
  eventId: string;
  hourSlot: number;
  kind: TimedEventKind;
  competitionType?: TimedEventCompetitionType;
  lakeId: string;
  targetSpecies?: string;
  bonusType?: string;
  participants: Record<string, { name: string; joinedAt: number }>;
  entries?: Record<string, TimedEventEntry>;
  claimedBy?: Record<string, boolean>;
  activated: boolean;
  updatedAt: number;
}

export function sortTimedEventEntries(
  entries: TimedEventEntry[],
  compType: TimedEventCompetitionType = 'biggest_species'
): TimedEventEntry[] {
  return [...entries].sort((a, b) => {
    if (compType === 'most_fish') {
      const diff = (b.catchCount ?? 1) - (a.catchCount ?? 1);
      if (diff !== 0) return diff;
      return (b.totalLengthCm ?? b.lengthCm) - (a.totalLengthCm ?? a.lengthCm);
    }
    if (compType === 'total_weight') {
      const diff = (b.totalWeightKg ?? b.weightKg) - (a.totalWeightKg ?? a.weightKg);
      if (Math.abs(diff) > 0.0001) return diff;
      return (b.catchCount ?? 1) - (a.catchCount ?? 1);
    }
    if (compType === 'species_hunter') {
      const diff = (b.speciesCaught?.length ?? 1) - (a.speciesCaught?.length ?? 1);
      if (diff !== 0) return diff;
      return (b.totalLengthCm ?? b.lengthCm) - (a.totalLengthCm ?? a.lengthCm);
    }
    const diff = b.lengthCm - a.lengthCm;
    if (Math.abs(diff) > 0.0001) return diff;
    return b.weightKg - a.weightKg;
  });
}

function sanitize<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export function subscribeTimedEvent(
  eventId: string,
  onDoc: (docData: TimedEventDoc | null) => void
): () => void {
  const ref = doc(db, EVENTS_COLL, eventId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onDoc(null);
        return;
      }
      onDoc(snap.data() as TimedEventDoc);
    },
    (err) => {
      console.warn('[TimedEvents] Snapshot error:', err);
      onDoc(null);
    }
  );
}

export async function joinTimedEventAtomic(
  eventDef: TimedEventDef,
  playerId: string,
  playerName: string
): Promise<{ ok: boolean; activated: boolean; count: number }> {
  const ref = doc(db, EVENTS_COLL, eventDef.eventId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const now = Date.now();
      if (!snap.exists()) {
        const fresh: TimedEventDoc = {
          eventId: eventDef.eventId,
          hourSlot: eventDef.hourSlot,
          kind: eventDef.kind,
          ...(eventDef.competitionType ? { competitionType: eventDef.competitionType } : {}),
          lakeId: eventDef.lakeId,
          ...(eventDef.targetSpecies ? { targetSpecies: eventDef.targetSpecies } : {}),
          ...(eventDef.bonusType ? { bonusType: eventDef.bonusType } : {}),
          participants: { [playerId]: { name: playerName.slice(0, 24), joinedAt: now } },
          entries: {},
          claimedBy: {},
          activated: 1 >= MIN_EVENT_ANGLERS,
          updatedAt: now,
        };
        tx.set(ref, sanitize(fresh));
        return { ok: true, activated: 1 >= MIN_EVENT_ANGLERS, count: 1 };
      }
      const cur = snap.data() as TimedEventDoc;
      const participants = { ...(cur.participants ?? {}) };
      participants[playerId] = {
        name: playerName.slice(0, 24),
        joinedAt: participants[playerId]?.joinedAt ?? now,
      };
      const count = Object.keys(participants).length;
      const activated = Boolean(cur.activated) || count >= MIN_EVENT_ANGLERS;
      tx.set(
        ref,
        sanitize({
          ...cur,
          participants,
          activated,
          updatedAt: now,
        })
      );
      return { ok: true, activated, count };
    });
  } catch (err) {
    console.warn('[TimedEvents] Join failed:', err);
    return { ok: false, activated: false, count: 0 };
  }
}

export interface TimedEventCatchPayload {
  baseSpecies: BaseSpeciesId;
  lengthCm: number;
  weightKg: number;
}

export async function submitTimedEventCatchAtomic(
  eventDef: TimedEventDef,
  playerId: string,
  playerName: string,
  catches: TimedEventCatchPayload[]
): Promise<boolean> {
  if (eventDef.kind !== 'competition' || catches.length === 0) return false;
  const compType: TimedEventCompetitionType = eventDef.competitionType ?? 'biggest_species';
  const qualifying =
    compType === 'biggest_species'
      ? catches.filter((c) => c.baseSpecies === eventDef.targetSpecies)
      : catches;
  if (qualifying.length === 0) return false;

  const ref = doc(db, EVENTS_COLL, eventDef.eventId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const now = Date.now();
      const buildNextEntry = (existing?: TimedEventEntry): TimedEventEntry | null => {
        if (compType === 'biggest_species') {
          const best = qualifying.reduce((acc, c) => (c.lengthCm > acc.lengthCm ? c : acc));
          if (existing && existing.lengthCm >= best.lengthCm) return null;
          return {
            playerId,
            playerName: playerName.slice(0, 24),
            lengthCm: Number(best.lengthCm.toFixed(1)),
            weightKg: Number(best.weightKg.toFixed(2)),
            caughtAt: now,
            catchCount: (existing?.catchCount ?? 0) + qualifying.length,
            totalLengthCm: Number(((existing?.totalLengthCm ?? 0) + best.lengthCm).toFixed(1)),
            totalWeightKg: Number(((existing?.totalWeightKg ?? 0) + best.weightKg).toFixed(2)),
          };
        }
        const sumLen = qualifying.reduce((s, c) => s + c.lengthCm, 0);
        const sumWt = qualifying.reduce((s, c) => s + c.weightKg, 0);
        const maxLen = Math.max(...qualifying.map((c) => c.lengthCm));
        const maxWt = Math.max(...qualifying.map((c) => c.weightKg));
        const speciesSet = new Set<string>(existing?.speciesCaught ?? []);
        for (const c of qualifying) speciesSet.add(c.baseSpecies);
        return {
          playerId,
          playerName: playerName.slice(0, 24),
          lengthCm: Number(Math.max(existing?.lengthCm ?? 0, maxLen).toFixed(1)),
          weightKg: Number(Math.max(existing?.weightKg ?? 0, maxWt).toFixed(2)),
          caughtAt: now,
          catchCount: (existing?.catchCount ?? 0) + qualifying.length,
          totalLengthCm: Number(((existing?.totalLengthCm ?? 0) + sumLen).toFixed(1)),
          totalWeightKg: Number(((existing?.totalWeightKg ?? 0) + sumWt).toFixed(2)),
          speciesCaught: Array.from(speciesSet),
        };
      };

      if (!snap.exists()) {
        const entry = buildNextEntry();
        if (!entry) return false;
        const fresh: TimedEventDoc = {
          eventId: eventDef.eventId,
          hourSlot: eventDef.hourSlot,
          kind: eventDef.kind,
          ...(eventDef.competitionType ? { competitionType: eventDef.competitionType } : {}),
          lakeId: eventDef.lakeId,
          ...(eventDef.targetSpecies ? { targetSpecies: eventDef.targetSpecies } : {}),
          ...(eventDef.bonusType ? { bonusType: eventDef.bonusType } : {}),
          participants: { [playerId]: { name: playerName.slice(0, 24), joinedAt: now } },
          entries: { [playerId]: entry },
          claimedBy: {},
          activated: 1 >= MIN_EVENT_ANGLERS,
          updatedAt: now,
        };
        tx.set(ref, sanitize(fresh));
        return true;
      }
      const cur = snap.data() as TimedEventDoc;
      const participants = { ...(cur.participants ?? {}) };
      if (!participants[playerId]) {
        participants[playerId] = { name: playerName.slice(0, 24), joinedAt: now };
      }
      const activated = Boolean(cur.activated) || Object.keys(participants).length >= MIN_EVENT_ANGLERS;
      const entries = { ...(cur.entries ?? {}) };
      const nextEntry = buildNextEntry(entries[playerId]);
      if (!nextEntry) return false;
      entries[playerId] = nextEntry;
      tx.set(
        ref,
        sanitize({
          ...cur,
          participants,
          entries,
          activated,
          updatedAt: now,
        })
      );
      return true;
    });
  } catch (err) {
    console.warn('[TimedEvents] Submit catch failed:', err);
    return false;
  }
}

const CHECKED_EVENTS_STORAGE_KEY = 'tevzavi_checked_ev_v1';

function loadCheckedEventKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(CHECKED_EVENTS_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveCheckedEventKeys(keys: Set<string>): void {
  try {
    const arr = Array.from(keys).slice(-60);
    localStorage.setItem(CHECKED_EVENTS_STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // ignore storage errors
  }
}

export interface ClaimedTimedEventPrize {
  eventId: string;
  lakeId: string;
  targetSpecies?: string;
  rank: number;
  coins: number;
  keys: number;
}

export async function claimCompletedTimedEventPrizeAtomic(
  playerId: string,
  hourSlot: number
): Promise<{
  profile?: PlayerProfile;
  rank?: number;
  coins: number;
  keys: number;
  checked: boolean;
  eventId?: string;
  lakeId?: string;
  targetSpecies?: string;
}> {
  const def = getTimedEventForHourSlot(hourSlot);
  if (def.kind !== 'competition') return { coins: 0, keys: 0, checked: true };
  if (Date.now() < def.endAt) return { coins: 0, keys: 0, checked: false };

  const evRef = doc(db, EVENTS_COLL, def.eventId);
  const playerRef = doc(db, PLAYERS_COLL, playerId);

  try {
    // Cheap pre-read avoids opening write transactions for events with no prize for this player
    const preSnap = await getDoc(evRef);
    if (!preSnap.exists()) return { coins: 0, keys: 0, checked: true };
    const preEv = preSnap.data() as TimedEventDoc;
    if (MIN_EVENT_ANGLERS > 0 && !preEv.activated) return { coins: 0, keys: 0, checked: true };
    if (preEv.claimedBy?.[playerId]) return { coins: 0, keys: 0, checked: true };
    const preSorted = sortTimedEventEntries(
      Object.values(preEv.entries ?? {}),
      def.competitionType ?? 'biggest_species'
    );
    const preRankIdx = preSorted.findIndex((e) => e.playerId === playerId);
    if (preRankIdx < 0 || preRankIdx >= 3) return { coins: 0, keys: 0, checked: true };

    await awaitPendingProfileSync(2500);

    const res = await runTransaction(db, async (tx) => {
      const [evSnap, pSnap] = await Promise.all([tx.get(evRef), tx.get(playerRef)]);
      if (!evSnap.exists() || !pSnap.exists()) return null;
      const ev = evSnap.data() as TimedEventDoc;
      if (MIN_EVENT_ANGLERS > 0 && !ev.activated) return null;
      if (ev.claimedBy?.[playerId]) return null;
      const sorted = sortTimedEventEntries(
        Object.values(ev.entries ?? {}),
        def.competitionType ?? 'biggest_species'
      );
      const rankIdx = sorted.findIndex((e) => e.playerId === playerId);
      if (rankIdx < 0 || rankIdx >= 3) return null;
      const prize = EVENT_COMP_PRIZES[rankIdx];
      if (!prize) return null;

      const curP = pSnap.data() as PlayerProfile;
      let nextP: PlayerProfile = {
        ...curP,
        coins: curP.coins + prize.fc,
        totalEarnedCoins: (curP.totalEarnedCoins ?? 0) + prize.fc,
        marketplaceRevision: (curP.marketplaceRevision ?? 0) + 1,
        updatedAt: Date.now(),
      };
      if (prize.keys > 0) nextP = addLootboxKeys(nextP, prize.keys);
      const claimedBy = { ...(ev.claimedBy ?? {}), [playerId]: true };
      tx.set(playerRef, sanitize(nextP));
      tx.set(evRef, sanitize({ ...ev, claimedBy, updatedAt: Date.now() }));
      return {
        profile: nextP,
        rank: rankIdx + 1,
        coins: prize.fc,
        keys: prize.keys,
        checked: true,
        eventId: def.eventId,
        lakeId: def.lakeId,
        targetSpecies: def.targetSpecies,
      };
    });
    if (res?.profile) {
      saveLocalProfile(res.profile);
      return res;
    }
    return { coins: 0, keys: 0, checked: true };
  } catch (err) {
    console.warn('[TimedEvents] Prize claim failed:', err);
    return { coins: 0, keys: 0, checked: false };
  }
}

export async function claimAllPendingTimedEventPrizesAtomic(
  playerId: string,
  opts?: { forceRecheck?: boolean }
): Promise<{ profile?: PlayerProfile; claimed: ClaimedTimedEventPrize[] }> {
  if (!playerId) return { claimed: [] };
  const slots = getCompletedCompetitionSlots(Date.now(), 48);
  const checkedKeys = loadCheckedEventKeys();
  const claimed: ClaimedTimedEventPrize[] = [];
  let latestProfile: PlayerProfile | undefined;
  let dirtyKeys = false;

  for (const slot of slots) {
    const key = `${playerId}:ev_${slot}`;
    if (!opts?.forceRecheck && checkedKeys.has(key)) continue;
    const res = await claimCompletedTimedEventPrizeAtomic(playerId, slot);
    if (res.profile && res.rank && res.eventId && res.lakeId) {
      latestProfile = res.profile;
      claimed.push({
        eventId: res.eventId,
        lakeId: res.lakeId,
        targetSpecies: res.targetSpecies,
        rank: res.rank,
        coins: res.coins,
        keys: res.keys,
      });
    }
    if (res.checked) {
      checkedKeys.add(key);
      dirtyKeys = true;
    }
  }

  if (dirtyKeys) {
    saveCheckedEventKeys(checkedKeys);
  }
  return { profile: latestProfile, claimed };
}
