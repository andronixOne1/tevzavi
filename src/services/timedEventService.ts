import {
  doc,
  onSnapshot,
  runTransaction,
} from 'firebase/firestore';
import { db, saveLocalProfile } from './firebaseDb';
import { addLootboxKeys, type PlayerProfile } from '../engine/economy';
import {
  EVENT_COMP_PRIZES,
  MIN_EVENT_ANGLERS,
  getTimedEventForHourSlot,
  type TimedEventDef,
  type TimedEventKind,
} from '../data/timedEvents';

const EVENTS_COLL = 'timed_events';
const PLAYERS_COLL = 'players';

export interface TimedEventEntry {
  playerId: string;
  playerName: string;
  lengthCm: number;
  weightKg: number;
  caughtAt: number;
}

export interface TimedEventDoc {
  eventId: string;
  hourSlot: number;
  kind: TimedEventKind;
  lakeId: string;
  targetSpecies?: string;
  bonusType?: string;
  participants: Record<string, { name: string; joinedAt: number }>;
  entries?: Record<string, TimedEventEntry>;
  claimedBy?: Record<string, boolean>;
  activated: boolean;
  updatedAt: number;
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

export async function submitTimedEventCatchAtomic(
  eventDef: TimedEventDef,
  playerId: string,
  playerName: string,
  lengthCm: number,
  weightKg: number
): Promise<boolean> {
  if (eventDef.kind !== 'competition') return false;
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
          lakeId: eventDef.lakeId,
          ...(eventDef.targetSpecies ? { targetSpecies: eventDef.targetSpecies } : {}),
          ...(eventDef.bonusType ? { bonusType: eventDef.bonusType } : {}),
          participants: { [playerId]: { name: playerName.slice(0, 24), joinedAt: now } },
          entries: {
            [playerId]: {
              playerId,
              playerName: playerName.slice(0, 24),
              lengthCm: Number(lengthCm.toFixed(1)),
              weightKg: Number(weightKg.toFixed(2)),
              caughtAt: now,
            },
          },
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
        participants[playerId] = { name: playerName.slice(0, 24), joinedAt: Date.now() };
      }
      const activated = Boolean(cur.activated) || Object.keys(participants).length >= MIN_EVENT_ANGLERS;
      const entries = { ...(cur.entries ?? {}) };
      const existing = entries[playerId];
      if (existing && existing.lengthCm >= lengthCm) return false;
      entries[playerId] = {
        playerId,
        playerName: playerName.slice(0, 24),
        lengthCm: Number(lengthCm.toFixed(1)),
        weightKg: Number(weightKg.toFixed(2)),
        caughtAt: Date.now(),
      };
      tx.set(
        ref,
        sanitize({
          ...cur,
          participants,
          entries,
          activated,
          updatedAt: Date.now(),
        })
      );
      return true;
    });
  } catch (err) {
    console.warn('[TimedEvents] Submit catch failed:', err);
    return false;
  }
}

export async function claimCompletedTimedEventPrizeAtomic(
  playerId: string,
  hourSlot: number
): Promise<{ profile?: PlayerProfile; rank?: number; coins: number; keys: number }> {
  const def = getTimedEventForHourSlot(hourSlot);
  if (def.kind !== 'competition') return { coins: 0, keys: 0 };
  const evRef = doc(db, EVENTS_COLL, def.eventId);
  const playerRef = doc(db, PLAYERS_COLL, playerId);

  try {
    const res = await runTransaction(db, async (tx) => {
      const [evSnap, pSnap] = await Promise.all([tx.get(evRef), tx.get(playerRef)]);
      if (!evSnap.exists() || !pSnap.exists()) return null;
      const ev = evSnap.data() as TimedEventDoc;
      if (MIN_EVENT_ANGLERS > 0 && !ev.activated) return null;
      if (ev.claimedBy?.[playerId]) return null;
      const sorted = Object.values(ev.entries ?? {}).sort((a, b) => b.lengthCm - a.lengthCm);
      const rankIdx = sorted.findIndex((e) => e.playerId === playerId);
      if (rankIdx < 0 || rankIdx >= 3) return null;
      const prize = EVENT_COMP_PRIZES[rankIdx];
      if (!prize) return null;

      const curP = pSnap.data() as PlayerProfile;
      let nextP: PlayerProfile = {
        ...curP,
        coins: curP.coins + prize.fc,
        totalEarnedCoins: (curP.totalEarnedCoins ?? 0) + prize.fc,
        updatedAt: Date.now(),
      };
      if (prize.keys > 0) nextP = addLootboxKeys(nextP, prize.keys);
      const claimedBy = { ...(ev.claimedBy ?? {}), [playerId]: true };
      tx.set(playerRef, sanitize(nextP));
      tx.set(evRef, sanitize({ ...ev, claimedBy, updatedAt: Date.now() }));
      return { profile: nextP, rank: rankIdx + 1, coins: prize.fc, keys: prize.keys };
    });
    if (res?.profile) {
      saveLocalProfile(res.profile);
      return res;
    }
  } catch (err) {
    console.warn('[TimedEvents] Prize claim failed:', err);
  }
  return { coins: 0, keys: 0 };
}
