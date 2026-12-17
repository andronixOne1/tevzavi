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

const firebaseConfig = {
  apiKey: 'AIzaSyDmoj_SgfPpACWQVzYn6CAmpGEJa5x9rzs',
  authDomain: 'tevzavi-fishing.firebaseapp.com',
  projectId: 'tevzavi-fishing',
  storageBucket: 'tevzavi-fishing.firebasestorage.app',
  messagingSenderId: '750949784379',
  appId: '1:750949784379:web:2cdda362f3a397b6ec751e',
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db = getFirestore(app);

export interface LeaderboardEntry {
  id?: string;
  playerId: string;
  playerName: string;
  species: 'perch' | 'pike';
  speciesLabel: string;
  weightKg: number;
  lengthCm: number;
  lureName: string;
  colorName: string;
  spotLabel: string;
  caughtAt: number;
}

const LOCAL_PROFILE_KEY = 'tevzavi_player_profile_v2';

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

export async function syncProfileToCloud(profile: PlayerProfile): Promise<void> {
  saveLocalProfile(profile);
  try {
    const ref = doc(db, 'players', profile.playerId);
    await setDoc(
      ref,
      {
        ...profile,
        updatedAt: Date.now(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('[Tevzavi Firebase] Profile sync skipped:', err);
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
  try {
    await addDoc(collection(db, 'leaderboard'), entry);
    return true;
  } catch (err) {
    console.warn('[Tevzavi Firebase] Leaderboard submit failed:', err);
    return false;
  }
}

export async function fetchSpeciesLeaderboard(
  species: 'perch' | 'pike',
  maxResults = 25
): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('species', '==', species),
      orderBy('weightKg', 'desc'),
      limit(maxResults)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<LeaderboardEntry, 'id'>),
    }));
  } catch (err) {
    console.warn('[Tevzavi Firebase] Leaderboard fetch failed:', err);
    return [];
  }
}
