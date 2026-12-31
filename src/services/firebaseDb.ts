import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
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
  runTransaction,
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
export const auth = getAuth(app);

let anonAuthPromise: Promise<string | null> | null = null;
let authDisabledWarningLogged = false;

export function getCurrentAuthUid(): string | null {
  try {
    return auth.currentUser?.uid ?? null;
  } catch {
    return null;
  }
}

/**
 * Ensures an anonymous Firebase Auth session when enabled in the Firebase Console.
 * Fails gracefully (returns null) if Anonymous Auth isn't turned on yet or offline.
 */
export function ensureAnonymousAuth(): Promise<string | null> {
  if (auth.currentUser?.uid) {
    return Promise.resolve(auth.currentUser.uid);
  }
  if (anonAuthPromise) return anonAuthPromise;
  anonAuthPromise = signInAnonymously(auth)
    .then((cred) => cred.user?.uid ?? null)
    .catch((err) => {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/configuration-not-found' ||
        code === 'auth/operation-not-allowed' ||
        code === 'auth/admin-restricted-operation'
      ) {
        if (!authDisabledWarningLogged) {
          authDisabledWarningLogged = true;
          console.info(
            '[Tevzavi Firebase] Anonymous Auth not enabled in Console yet; continuing without uid lock.'
          );
        }
      } else {
        console.warn('[Tevzavi Firebase] Anonymous Auth skipped:', code || err);
      }
      // Clear so transient network errors can retry later (but don't spam when disabled)
      if (
        code !== 'auth/configuration-not-found' &&
        code !== 'auth/operation-not-allowed' &&
        code !== 'auth/admin-restricted-operation'
      ) {
        anonAuthPromise = null;
      }
      return null;
    });
  return anonAuthPromise;
}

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
export const LEADERBOARD_TOP_CAP = 10;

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

const PROFILE_SYNC_DEBOUNCE_MS = 4000;

let latestProfileSyncPromise: Promise<void> | null = null;
let pendingProfileTimer: ReturnType<typeof setTimeout> | null = null;
let pendingProfilePayload: PlayerProfile | null = null;
let lastSyncedCriticalKey: string | null = null;

function makeCriticalProfileKey(p: PlayerProfile): string {
  const presetsKey = (p.presets ?? []).map((pr) => `${pr.id}:${pr.updatedAt}`).join(',');
  const contractsClaimed = [
    ...(p.contracts?.daily ?? []).map((c) => (c.claimed ? '1' : '0')),
    p.contracts?.weekly?.claimed ? '1' : '0',
    p.contracts?.dailyBonusClaimed ? '1' : '0',
    p.contracts?.grandSlamClaimed ? '1' : '0',
  ].join('');
  return [
    p.playerId,
    p.ownerUid ?? '',
    p.coins,
    p.lootboxKeys ?? 0,
    p.totalCatches ?? 0,
    p.marketplaceRevision ?? 0,
    (p.rodInstances ?? []).length,
    (p.reelInstances ?? []).length,
    (p.braidInstances ?? []).length,
    (p.rigInstances ?? []).length,
    (p.leaderInstances ?? []).length,
    Object.keys(p.ownedLures ?? {}).length,
    p.fishpedia?.claimedMilestones?.length ?? 0,
    contractsClaimed,
    presetsKey,
  ].join('|');
}

function writeProfileDocNow(normalized: PlayerProfile): Promise<void> {
  lastSyncedCriticalKey = makeCriticalProfileKey(normalized);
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
  return run.finally(() => {
    if (latestProfileSyncPromise === run) {
      latestProfileSyncPromise = null;
    }
  });
}

export async function flushPendingProfileSync(): Promise<void> {
  if (pendingProfileTimer !== null) {
    clearTimeout(pendingProfileTimer);
    pendingProfileTimer = null;
  }
  const payload = pendingProfilePayload;
  pendingProfilePayload = null;
  if (payload) {
    await writeProfileDocNow(payload);
  }
}

export async function awaitPendingProfileSync(timeoutMs = 3500): Promise<void> {
  if (pendingProfilePayload) {
    await Promise.race([
      flushPendingProfileSync().catch(() => {}),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
    return;
  }
  const p = latestProfileSyncPromise;
  if (!p) return;
  await Promise.race([
    p.catch(() => {}),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

export async function syncProfileToCloud(
  profile: PlayerProfile,
  opts?: { immediate?: boolean }
): Promise<void> {
  const now = Date.now();
  const uid = getCurrentAuthUid();
  const stampedOwnerUid =
    profile.ownerUid && profile.ownerUid.length > 0
      ? profile.ownerUid
      : uid || undefined;
  const normalized: PlayerProfile = {
    ...profile,
    ...(stampedOwnerUid ? { ownerUid: stampedOwnerUid } : {}),
    nameLower: profile.name.trim().toLowerCase(),
    updatedAt: now,
  };
  saveLocalProfile(normalized);

  const criticalKey = makeCriticalProfileKey(normalized);
  const isCriticalChange =
    opts?.immediate === true ||
    lastSyncedCriticalKey === null ||
    criticalKey !== lastSyncedCriticalKey;

  if (isCriticalChange) {
    if (pendingProfileTimer !== null) {
      clearTimeout(pendingProfileTimer);
      pendingProfileTimer = null;
    }
    pendingProfilePayload = null;
    await writeProfileDocNow(normalized);
    return;
  }

  pendingProfilePayload = normalized;
  if (pendingProfileTimer !== null) {
    clearTimeout(pendingProfileTimer);
  }
  pendingProfileTimer = setTimeout(() => {
    pendingProfileTimer = null;
    const toSend = pendingProfilePayload;
    pendingProfilePayload = null;
    if (toSend) {
      writeProfileDocNow(toSend).catch(() => {});
    }
  }, PROFILE_SYNC_DEBOUNCE_MS);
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
        where('species', '==', speciesKey),
        limit(100)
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
 * Fetches a player's historical catch records from the `leaderboard` collection
 * using a single-field equality query (no composite index required).
 * Intentionally rethrows network/permission errors so callers don't mark an
 * offline backfill as complete.
 */
export async function fetchPlayerLeaderboardCatches(
  playerId: string,
  maxResults = 3000
): Promise<LeaderboardEntry[]> {
  if (!playerId) return [];
  const q = query(
    collection(db, 'leaderboard'),
    where('playerId', '==', playerId),
    limit(maxResults)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<LeaderboardEntry, 'id'>),
  }));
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

const NY2027_START_MS = Date.parse('2026-12-31T23:59:00+04:00');
const NY2027_END_MS = Date.parse('2027-01-01T23:59:59+04:00');

export async function claimNewYear2027FirstCatch(
  playerId: string,
  playerName: string
): Promise<boolean> {
  const safeId = (playerId || 'anon').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const lsKey = `tevzavi_ny2027_bozuka_p_${safeId}`;
  try {
    const now = Date.now();
    if (now < NY2027_START_MS || now > NY2027_END_MS) return false;
    if (typeof localStorage !== 'undefined' && localStorage.getItem(lsKey) === '1') {
      return false;
    }
    const legacySnap = await getDoc(doc(db, 'haptics_diagnostics', 'ny_2027_first_catch_bozuka'));
    if (legacySnap.exists()) {
      const legacyData = legacySnap.data() as { tests?: { claimedBy?: string } } | undefined;
      if (legacyData?.tests?.claimedBy === playerId) {
        if (typeof localStorage !== 'undefined') localStorage.setItem(lsKey, '1');
        return false;
      }
    }
    const ref = doc(db, 'haptics_diagnostics', `ny_2027_bozuka_${safeId}`);
    const claimed = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) {
        return false;
      }
      tx.set(ref, {
        createdAt: Date.now(),
        userAgent: (playerName || 'Angler').slice(0, 100),
        tests: {
          claimedBy: playerId,
          event: 'ny_2027_bozuka_daily',
        },
      });
      return true;
    });
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(lsKey, '1');
    }
    return claimed;
  } catch {
    try {
      if (typeof localStorage !== 'undefined') {
        if (localStorage.getItem(lsKey) === '1') return false;
        localStorage.setItem(lsKey, '1');
        return true;
      }
    } catch {
      // ignore storage errors
    }
    return false;
  }
}

const SANTA_CARPUSSY_START_MS = Date.parse('2027-01-01T00:00:00+04:00');
const SANTA_CARPUSSY_END_MS = Date.parse('2027-01-01T23:59:59+04:00');
export const SANTA_CARPUSSY_ELIGIBLE_IDS: ReadonlySet<string> = new Set([
  '0213863e-7f0d-48ac-8d29-ad877acdbd24', // Sonnya
  '04f5b600-3146-4d93-b4ad-ce8cdc884144', // ვიზანა? სხვიზანა!
  '05016ca5-c641-4fdc-a42c-95a5303b11d4', // დრამერა
  '3349de4d-08c1-4fd5-bea1-b502c98fcad7', // TestBot999
  '37a6e801-de0e-418c-b733-0367bdfff0b0', // Qouva
  '6958ca96-0bf9-47a9-8a70-8ba3d7186fc2', // El Chainiko
  '7654ebd2-31b0-4311-82a4-2a1294c9b7a8', // Soulkalmakhi
  '9517196f-f023-4ffb-9900-c382fe3515ab', // viIis
  'aa579778-e6c9-47c1-b280-6ed6e9b2dcb7', // ProdSpotTest
  'af316777-5e4f-468a-8250-48c22ad22da8', // დრამერ
  'b942317e-55dc-4a2d-a819-41d78c8fc3a7', // SpotReproTest
  'bdf6414b-a873-418a-b6f9-01e926b7a1d9', // leki
  'c9f022c9-f1ff-4e4e-8580-093641bd9e4e', // Frenjiko
  'd34ea014-a6f4-4e7d-b9d1-6b34869766a3', // Sonnya
  'd3667bb4-3a78-48a1-93ea-361a48988c61', // ტყვნარტურჩიკ
  'd5fa5042-4090-4b09-9db5-c059f6033549', // HitTestBot
  'e56ba93f-bb85-4d57-a0a4-8ff43c544f54', // zabo
  'f29d4aaf-6da4-4e42-8f9a-c3f182e80164', // Darso
]);

function santaCarpussySafeId(playerId: string): string {
  return (playerId || 'anon').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
}

export function isEligibleForSantaCarpussy2027(
  profile: PlayerProfile | null | undefined
): boolean {
  if (!profile) return false;
  const now = Date.now();
  if (now < SANTA_CARPUSSY_START_MS || now > SANTA_CARPUSSY_END_MS) return false;
  if (!SANTA_CARPUSSY_ELIGIBLE_IDS.has(profile.playerId)) return false;
  if (profile.santaCarpussy2027Caught) return false;
  try {
    if (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(`tevzavi_santa_carpussy_2027_${santaCarpussySafeId(profile.playerId)}`) === '1'
    ) {
      return false;
    }
  } catch {
    // ignore storage errors
  }
  return true;
}

export async function checkSantaCarpussy2027Claimed(playerId: string): Promise<boolean> {
  const safeId = santaCarpussySafeId(playerId);
  const lsKey = `tevzavi_santa_carpussy_2027_${safeId}`;
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(lsKey) === '1') {
      return true;
    }
    const snap = await getDoc(doc(db, 'haptics_diagnostics', `santa_carpussy_2027_${safeId}`));
    if (snap.exists()) {
      if (typeof localStorage !== 'undefined') localStorage.setItem(lsKey, '1');
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function markSantaCarpussy2027Claimed(
  playerId: string,
  playerName: string
): Promise<void> {
  const safeId = santaCarpussySafeId(playerId);
  const lsKey = `tevzavi_santa_carpussy_2027_${safeId}`;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(lsKey, '1');
    const ref = doc(db, 'haptics_diagnostics', `santa_carpussy_2027_${safeId}`);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) return;
      tx.set(ref, {
        createdAt: Date.now(),
        userAgent: (playerName || 'Angler').slice(0, 100),
        tests: {
          claimedBy: playerId,
          event: 'santa_carpussy_2027',
        },
      });
    });
  } catch {
    // localStorage + profile flag already protect single catch
  }
}
