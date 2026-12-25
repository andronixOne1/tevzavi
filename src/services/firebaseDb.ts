import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
} from 'firebase/firestore';
import type { PlayerProfile } from '../engine/economy';
import {
  getLakeConfig,
  type LakeId,
  type LeaderboardSpeciesBucket,
} from '../data/lakesRegistry';
export type { LeaderboardSpeciesBucket };

const firebaseConfig = {
  apiKey: 'AIzaSyDmoj_SgfPpACWQVzYn6CAmpGEJa5x9rzs',
  authDomain: 'tevzavi-fishing.firebaseapp.com',
  projectId: 'tevzavi-fishing',
  storageBucket: 'tevzavi-fishing.firebasestorage.app',
  messagingSenderId: '750949784379',
  appId: '1:750949784379:web:2cdda362f3a397b6ec751e',
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const db = getFirestore(app);

export function makeLeaderboardSpeciesKey(
  lakeId: string,
  bucket: LeaderboardSpeciesBucket
): string {
  // Preserve existing Lisi Lake records verbatim without needing migration
  return lakeId === 'lisi_lake' ? bucket : `${lakeId}::${bucket}`;
}

export interface LeaderboardEntry {
  id?: string;
  lakeId?: string;
  playerId: string;
  playerName: string;
  species: string;
  speciesLabel: string;
  weightKg: number;
  lengthCm: number;
  lureName: string;
  colorName: string;
  spotLabel: string;
  caughtAt: number;
}

export interface LakeLeaderboardEntry {
  id?: string;
  lakeId: string;
  playerId: string;
  playerName: string;
  totalLengthCm: number;
  catchCount: number;
  updatedAt: number;
}

export const DEFAULT_LAKE_ID = 'lisi_lake';
export const LEADERBOARD_TOP_CAP = 20;

const LOCAL_PROFILE_KEY = 'tevzavi_player_profile_v2';
const PENDING_LB_QUEUE_KEY = 'tevzavi_pending_lb_v1';
const PENDING_LB_QUEUE_CAP = 100;

type PendingLeaderboardItem =
  | {
      id: string;
      kind: 'species';
      docId: string;
      entry: Omit<LeaderboardEntry, 'id'>;
    }
  | {
      id: string;
      kind: 'lake_length';
      playerId: string;
      playerName: string;
      lengthCm: number;
      lakeId: string;
      catchCountDelta?: number;
    };

let flushingPromise: Promise<number> | null = null;

function loadPendingQueue(): PendingLeaderboardItem[] {
  try {
    const raw = localStorage.getItem(PENDING_LB_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingLeaderboardItem[]) : [];
  } catch {
    return [];
  }
}

function savePendingQueue(items: PendingLeaderboardItem[]): void {
  try {
    localStorage.setItem(
      PENDING_LB_QUEUE_KEY,
      JSON.stringify(items.slice(-PENDING_LB_QUEUE_CAP))
    );
  } catch {
    // Ignore storage quota errors
  }
}

function enqueuePendingItem(item: PendingLeaderboardItem): void {
  const queue = loadPendingQueue();
  if (queue.some((q) => q.id === item.id)) return;
  queue.push(item);
  savePendingQueue(queue);
}

function sanitizeLeaderboardEntry(
  entry: Omit<LeaderboardEntry, 'id'>
): Omit<LeaderboardEntry, 'id'> {
  return {
    ...entry,
    playerName: (entry.playerName || 'Angler').trim().slice(0, 32) || 'Angler',
    weightKg: Number(Math.max(0.01, Math.min(150, entry.weightKg || 0.01)).toFixed(2)),
    lengthCm: Number(Math.max(1, entry.lengthCm || 1).toFixed(1)),
    caughtAt: typeof entry.caughtAt === 'number' && entry.caughtAt > 0 ? entry.caughtAt : Date.now(),
  };
}

async function writeLakeCatchLengthDirect(
  playerId: string,
  playerName: string,
  lengthCm: number,
  lakeId: string,
  catchCountDelta = 1
): Promise<void> {
  const docId = `${lakeId}_${playerId}`;
  const ref = doc(db, 'lake_leaderboards', docId);
  const snap = await getDoc(ref);
  const prev = snap.exists() ? (snap.data() as Partial<LakeLeaderboardEntry>) : null;
  const nextTotal = Number(((prev?.totalLengthCm ?? 0) + lengthCm).toFixed(1));
  const nextCount = (prev?.catchCount ?? 0) + catchCountDelta;
  await setDoc(
    ref,
    {
      lakeId,
      playerId,
      playerName: playerName.trim().slice(0, 24),
      totalLengthCm: nextTotal,
      catchCount: nextCount,
      updatedAt: Date.now(),
    },
    { merge: true }
  );
}

export async function flushPendingLeaderboardQueue(): Promise<number> {
  if (flushingPromise) return flushingPromise;
  const snapshot = loadPendingQueue();
  if (snapshot.length === 0) return 0;

  flushingPromise = (async () => {
    const succeededIds = new Set<string>();
    for (const item of snapshot) {
      try {
        if (item.kind === 'species') {
          await setDoc(doc(db, 'leaderboard', item.docId), item.entry);
        } else {
          await writeLakeCatchLengthDirect(
            item.playerId,
            item.playerName,
            item.lengthCm,
            item.lakeId,
            item.catchCountDelta ?? 1
          );
        }
        succeededIds.add(item.id);
      } catch (err) {
        console.warn('[Tevzavi Firebase] Queued leaderboard retry deferred:', item.id, err);
      }
    }
    if (succeededIds.size > 0) {
      const remaining = loadPendingQueue().filter((q) => !succeededIds.has(q.id));
      savePendingQueue(remaining);
    }
    return succeededIds.size;
  })().finally(() => {
    flushingPromise = null;
  });

  return flushingPromise;
}

export function loadLocalProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerProfile;
    if (!parsed || typeof parsed.playerId !== 'string' || typeof parsed.coins !== 'number') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

let latestProfileSyncPromise: Promise<void> | null = null;

export async function awaitPendingProfileSync(timeoutMs = 3500): Promise<void> {
  const p = latestProfileSyncPromise;
  if (!p) return;
  await Promise.race([
    p.catch(() => {}),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

export async function syncProfileToCloud(profile: PlayerProfile): Promise<void> {
  const now = Date.now();
  const normalized: PlayerProfile = {
    ...profile,
    nameLower: profile.name.trim().toLowerCase(),
    updatedAt: now,
  };
  saveLocalProfile(normalized);
  const run = (async () => {
    try {
      const ref = doc(db, 'players', normalized.playerId);
      const sanitized = JSON.parse(JSON.stringify(normalized));
      // Full replace (no merge:true) so deleted map keys in ownedLures / weightStock
      // are actually removed in Firestore instead of resurrecting on next reload.
      await setDoc(ref, sanitized);
    } catch (err) {
      console.warn('[Tevzavi Firebase] Profile sync skipped:', err);
    }
  })();
  latestProfileSyncPromise = run;
  try {
    await run;
  } finally {
    if (latestProfileSyncPromise === run) {
      latestProfileSyncPromise = null;
    }
  }
}

function pickBestProfile(candidates: PlayerProfile[]): PlayerProfile | null {
  if (candidates.length === 0) return null;
  const sorted = [...candidates].sort((a, b) => {
    const mktDiff = (b.marketplaceRevision ?? 0) - (a.marketplaceRevision ?? 0);
    if (mktDiff !== 0) return mktDiff;
    const catDiff = (b.totalCatches ?? 0) - (a.totalCatches ?? 0);
    if (catDiff !== 0) return catDiff;
    const coinDiff = (b.coins ?? 0) - (a.coins ?? 0);
    if (coinDiff !== 0) return coinDiff;
    return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
  });
  return sorted[0];
}

export async function findProfileByDeviceId(deviceId: string): Promise<PlayerProfile | null> {
  if (!deviceId || deviceId.trim().length < 6) return null;
  try {
    const q = query(collection(db, 'players'), where('deviceId', '==', deviceId.trim()));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const matches = snap.docs.map((d) => d.data() as PlayerProfile);
    return pickBestProfile(matches);
  } catch (err) {
    console.warn('[Tevzavi Firebase] Device profile lookup failed:', err);
    return null;
  }
}

export async function findProfileByUsername(username: string): Promise<PlayerProfile | null> {
  const trimmed = username.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  try {
    const [lowerSnap, exactSnap] = await Promise.all([
      getDocs(query(collection(db, 'players'), where('nameLower', '==', lower))),
      getDocs(query(collection(db, 'players'), where('name', '==', trimmed))),
    ]);
    const byId = new Map<string, PlayerProfile>();
    for (const d of [...lowerSnap.docs, ...exactSnap.docs]) {
      const data = d.data() as PlayerProfile;
      if (data && typeof data.playerId === 'string') {
        byId.set(data.playerId, data);
      }
    }
    return pickBestProfile(Array.from(byId.values()));
  } catch (err) {
    console.warn('[Tevzavi Firebase] Username profile lookup failed:', err);
    return null;
  }
}

export async function loadProfileFromCloud(playerId: string): Promise<PlayerProfile | null> {
  try {
    const ref = doc(db, 'players', playerId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as PlayerProfile;
    }
  } catch (err) {
    console.warn('[Tevzavi Firebase] Cloud profile load skipped:', err);
  }
  return null;
}

export async function submitLeaderboardEntry(
  entry: Omit<LeaderboardEntry, 'id'>
): Promise<boolean> {
  const sanitized = sanitizeLeaderboardEntry(entry);
  const docId = `lb_${sanitized.playerId.slice(0, 12)}_${sanitized.caughtAt}_${Math.round(
    sanitized.weightKg * 100
  )}`;
  try {
    await setDoc(doc(db, 'leaderboard', docId), sanitized);
    flushPendingLeaderboardQueue().catch(() => {});
    return true;
  } catch (err) {
    console.warn('[Tevzavi Firebase] Leaderboard submit failed — queued for retry:', err);
    enqueuePendingItem({
      id: docId,
      kind: 'species',
      docId,
      entry: sanitized,
    });
    return false;
  }
}

export async function fetchSpeciesLeaderboard(
  bucket: LeaderboardSpeciesBucket,
  lakeId: string = DEFAULT_LAKE_ID,
  maxResults = LEADERBOARD_TOP_CAP
): Promise<LeaderboardEntry[]> {
  const capped = Math.min(LEADERBOARD_TOP_CAP, Math.max(1, maxResults));
  const speciesKey = makeLeaderboardSpeciesKey(lakeId, bucket);
  const sortByLength = (rows: LeaderboardEntry[]) =>
    rows
      .sort((a, b) => (b.lengthCm - a.lengthCm) || (b.weightKg - a.weightKg))
      .slice(0, capped);
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('species', '==', speciesKey),
      orderBy('lengthCm', 'desc'),
      limit(capped)
    );
    const snap = await getDocs(q);
    return sortByLength(
      snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<LeaderboardEntry, 'id'>),
      }))
    );
  } catch (err) {
    console.warn('[Tevzavi Firebase] Indexed leaderboard fetch failed, using client-sort fallback:', err);
    try {
      const qFallback = query(
        collection(db, 'leaderboard'),
        where('species', '==', speciesKey)
      );
      const snap = await getDocs(qFallback);
      return sortByLength(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LeaderboardEntry, 'id'>),
        }))
      );
    } catch (fallbackErr) {
      console.warn('[Tevzavi Firebase] Leaderboard fallback fetch failed:', fallbackErr);
      return [];
    }
  }
}

export async function recordLakeCatchLength(
  playerId: string,
  playerName: string,
  lengthCm: number,
  lakeId: string = DEFAULT_LAKE_ID,
  catchCountDelta = 1
): Promise<boolean> {
  try {
    await writeLakeCatchLengthDirect(playerId, playerName, lengthCm, lakeId, catchCountDelta);
    flushPendingLeaderboardQueue().catch(() => {});
    return true;
  } catch (err) {
    console.warn('[Tevzavi Firebase] Lake total length update failed — queued for retry:', err);
    enqueuePendingItem({
      id: `len_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'lake_length',
      playerId,
      playerName,
      lengthCm,
      lakeId,
      catchCountDelta,
    });
    return false;
  }
}

export async function fetchLakeLengthLeaderboard(
  lakeId: string = DEFAULT_LAKE_ID,
  maxResults = LEADERBOARD_TOP_CAP
): Promise<LakeLeaderboardEntry[]> {
  try {
    const capped = Math.min(LEADERBOARD_TOP_CAP, Math.max(1, maxResults));
    const q = query(
      collection(db, 'lake_leaderboards'),
      where('lakeId', '==', lakeId),
      orderBy('totalLengthCm', 'desc'),
      limit(capped)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<LakeLeaderboardEntry, 'id'>),
    }));
  } catch (err) {
    console.warn('[Tevzavi Firebase] Lake leaderboard fetch failed:', err);
    return [];
  }
}

/**
 * Checks the player's highest ranking on THIS LAKE ONLY (its supported species
 * buckets + its cumulative Total Length board). Top-3 bonuses never carry across lakes!
 */
export async function fetchPlayerBestRecordRank(
  playerId: string,
  lakeId: string = DEFAULT_LAKE_ID
): Promise<1 | 2 | 3 | null> {
  try {
    const buckets = getLakeConfig(lakeId as LakeId).leaderboardBuckets;
    const [bucketResults, lake] = await Promise.all([
      Promise.all(buckets.map((b) => fetchSpeciesLeaderboard(b, lakeId, 3))),
      fetchLakeLengthLeaderboard(lakeId, 3),
    ]);
    let bestRank: number | null = null;
    const consider = (rows: Array<{ playerId: string }>) => {
      const idx = rows.findIndex((r) => r.playerId === playerId);
      if (idx >= 0 && idx < 3) {
        const rank = idx + 1;
        if (bestRank === null || rank < bestRank) bestRank = rank;
      }
    };
    for (const res of bucketResults) consider(res);
    consider(lake);
    return bestRank as 1 | 2 | 3 | null;
  } catch {
    return null;
  }
}

export interface HapticsDiagnosticTestRecord {
  ran: boolean;
  ok: boolean;
  result: string;
  error?: string;
  durationMs: number;
  feedback?: 'felt' | 'weak' | 'nothing';
  ranAt: number;
}

export interface HapticsDiagnosticReport {
  createdAt: number;
  userAgent: string;
  label?: string;
  playerId?: string;
  playerName?: string;
  equippedRodId?: string;
  platform: string;
  isNative: boolean;
  inAppBrowser?: string;
  capabilities: Record<string, unknown>;
  battery?: Record<string, unknown>;
  prefersReducedMotion: boolean;
  userAnswers: {
    silentOrDnd: 'no' | 'yes' | 'unsure';
    batterySaver: 'no' | 'yes' | 'unsure';
    keyboardVibrates: 'yes' | 'no' | 'unsure';
  };
  tests: Record<string, HapticsDiagnosticTestRecord>;
  summaryHints: string[];
}

export async function submitHapticsDiagnostic(
  report: HapticsDiagnosticReport
): Promise<string> {
  const sanitized = JSON.parse(JSON.stringify(report)) as HapticsDiagnosticReport;
  const ref = await addDoc(collection(db, 'haptics_diagnostics'), sanitized);
  return ref.id;
}
