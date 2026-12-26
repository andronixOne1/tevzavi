import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  startAfter,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db, saveLocalProfile } from './firebaseDb';
import {
  addMarketplaceItemToProfile,
  removeItemForMarketplaceListing,
  type MarketplaceItemSnapshot,
  type PlayerProfile,
} from '../engine/economy';
import type { GearSetId, ItemRarity } from '../data/rpgItems';

export type MarketplaceListingStatus = 'active' | 'sold' | 'cancelled';

export interface MarketplaceListing extends MarketplaceItemSnapshot {
  id: string;
  sellerId: string;
  sellerName: string;
  priceFc: number;
  listingFeeFc: number;
  status: MarketplaceListingStatus;
  buyerId?: string;
  buyerName?: string;
  createdAt: number;
  soldAt?: number;
  sellerClaimed?: boolean;
}

const MARKET_COLL = 'marketplace_listings';
const PLAYERS_COLL = 'players';
export const MARKET_PAGE_SIZE = 40;
const MARKET_HISTORY_LIMIT = 50;
const MARKET_PRICE_ESTIMATE_LIMIT = 30;

function sanitizeForFirestore<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export function generateListingId(): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `mkt_${Date.now().toString(36)}_${rand}`;
}

export async function fetchActiveMarketplaceListings(
  pageSize = MARKET_PAGE_SIZE
): Promise<MarketplaceListing[]> {
  const res = await fetchActiveMarketplaceListingsPage({ pageSize });
  return res.items;
}

export async function fetchActiveMarketplaceListingsStrict(
  pageSize = MARKET_PAGE_SIZE
): Promise<{
  items: MarketplaceListing[];
  error?: string;
}> {
  const res = await fetchActiveMarketplaceListingsPage({ pageSize });
  return { items: res.items, error: res.error };
}

export async function fetchActiveMarketplaceListingsPage(opts?: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot | null;
}): Promise<{
  items: MarketplaceListing[];
  nextCursor: QueryDocumentSnapshot | null;
  hasMore: boolean;
  error?: string;
}> {
  const pageSize = Math.max(1, Math.min(60, opts?.pageSize ?? MARKET_PAGE_SIZE));
  const cursor = opts?.cursor ?? null;
  try {
    const q = cursor
      ? query(
          collection(db, MARKET_COLL),
          where('status', '==', 'active'),
          orderBy('createdAt', 'desc'),
          startAfter(cursor),
          limit(pageSize)
        )
      : query(
          collection(db, MARKET_COLL),
          where('status', '==', 'active'),
          orderBy('createdAt', 'desc'),
          limit(pageSize)
        );
    const snap = await getDocs(q);
    const items: MarketplaceListing[] = [];
    snap.forEach((d) => {
      items.push({ ...(d.data() as Omit<MarketplaceListing, 'id'>), id: d.id });
    });
    const nextCursor = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return { items, nextCursor, hasMore: snap.docs.length === pageSize };
  } catch (err) {
    const code = (err as { code?: string })?.code ?? 'network';
    // Fallback without orderBy while composite index is still building
    if (!cursor && code === 'failed-precondition') {
      try {
        const fallbackQ = query(
          collection(db, MARKET_COLL),
          where('status', '==', 'active'),
          limit(pageSize)
        );
        const snap = await getDocs(fallbackQ);
        const items: MarketplaceListing[] = [];
        snap.forEach((d) => {
          items.push({ ...(d.data() as Omit<MarketplaceListing, 'id'>), id: d.id });
        });
        items.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
        return { items, nextCursor: null, hasMore: false };
      } catch (fbErr) {
        const fbCode = (fbErr as { code?: string })?.code ?? 'network';
        console.warn('[Marketplace] Fallback active listings fetch failed:', fbErr);
        return {
          items: [],
          nextCursor: null,
          hasMore: false,
          error: `Could not load marketplace listings (${fbCode}).`,
        };
      }
    }
    console.warn('[Marketplace] Failed to fetch active listings:', err);
    return {
      items: [],
      nextCursor: null,
      hasMore: false,
      error: `Could not load marketplace listings (${code}).`,
    };
  }
}

export async function fetchPlayerMarketplaceHistory(
  playerId: string
): Promise<{
  myActive: MarketplaceListing[];
  history: MarketplaceListing[];
}> {
  try {
    const sellerQ = query(
      collection(db, MARKET_COLL),
      where('sellerId', '==', playerId),
      limit(MARKET_HISTORY_LIMIT)
    );
    const buyerQ = query(
      collection(db, MARKET_COLL),
      where('buyerId', '==', playerId),
      limit(MARKET_HISTORY_LIMIT)
    );
    const [sellerSnap, buyerSnap] = await Promise.all([getDocs(sellerQ), getDocs(buyerQ)]);

    const map = new Map<string, MarketplaceListing>();
    sellerSnap.forEach((d) => {
      map.set(d.id, { ...(d.data() as Omit<MarketplaceListing, 'id'>), id: d.id });
    });
    buyerSnap.forEach((d) => {
      map.set(d.id, { ...(d.data() as Omit<MarketplaceListing, 'id'>), id: d.id });
    });

    const all = Array.from(map.values());
    const myActive = all
      .filter((l) => l.sellerId === playerId && l.status === 'active')
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    const history = all
      .filter((l) => l.status !== 'active')
      .sort((a, b) => (b.soldAt ?? b.createdAt ?? 0) - (a.soldAt ?? a.createdAt ?? 0));

    return { myActive, history };
  } catch (err) {
    console.warn('[Marketplace] Failed to fetch player history:', err);
    return { myActive: [], history: [] };
  }
}

export async function estimateMarketPriceFc(
  kind: 'rod' | 'reel' | 'braid' | 'lure',
  baseId: string,
  rarity: ItemRarity,
  fallbackFc: number,
  setId?: GearSetId
): Promise<{ priceFc: number; sampleCount: number }> {
  try {
    const q = query(
      collection(db, MARKET_COLL),
      where('baseId', '==', baseId),
      limit(MARKET_PRICE_ESTIMATE_LIMIT)
    );
    const snap = await getDocs(q);
    const prices: number[] = [];
    snap.forEach((d) => {
      const data = d.data() as MarketplaceListing;
      if (data.kind !== kind || data.status === 'cancelled') return;
      if (data.rarity === rarity && (data.setId ?? null) === (setId ?? null)) {
        if (Number.isFinite(data.priceFc) && data.priceFc > 0) {
          prices.push(data.priceFc);
        }
      }
    });
    if (prices.length === 0) {
      return { priceFc: fallbackFc, sampleCount: 0 };
    }
    prices.sort((a, b) => a - b);
    const mid = Math.floor(prices.length / 2);
    const median =
      prices.length % 2 === 1 ? prices[mid] : Math.round((prices[mid - 1] + prices[mid]) / 2);
    return { priceFc: median, sampleCount: prices.length };
  } catch {
    return { priceFc: fallbackFc, sampleCount: 0 };
  }
}

/**
 * ACID multi-document transaction: atomically removes item from seller's inventory,
 * deducts 10% listing fee, increments marketplaceRevision, and creates the listing.
 * Idempotent: if listingId already exists, aborts safely without double-charging.
 */
export async function createMarketplaceListingAtomic(params: {
  listingId: string;
  sellerId: string;
  sellerName: string;
  kind: 'rod' | 'reel' | 'braid' | 'lure';
  baseId: string;
  instanceOrStackKey?: string;
  colorId?: string;
  priceFc: number;
}): Promise<{
  ok: boolean;
  profile?: PlayerProfile;
  listing?: MarketplaceListing;
  feeFc?: number;
  error?: string;
}> {
  const playerRef = doc(db, PLAYERS_COLL, params.sellerId);
  const listingRef = doc(db, MARKET_COLL, params.listingId);

  try {
    const result = await runTransaction(db, async (tx) => {
      const [playerSnap, listingSnap] = await Promise.all([
        tx.get(playerRef),
        tx.get(listingRef),
      ]);
      if (listingSnap.exists()) {
        return {
          ok: false as const,
          error: 'Listing already created. Check "Your Items".',
        };
      }
      if (!playerSnap.exists()) {
        return { ok: false as const, error: 'Player cloud profile not found. Please retry.' };
      }
      const curProfile = playerSnap.data() as PlayerProfile;
      const removal = removeItemForMarketplaceListing(curProfile, {
        kind: params.kind,
        baseId: params.baseId,
        instanceOrStackKey: params.instanceOrStackKey,
        colorId: params.colorId,
        priceFc: params.priceFc,
      });
      if (removal.error || !removal.snapshot) {
        return { ok: false as const, error: removal.error ?? 'Could not list item.' };
      }

      const listing: MarketplaceListing = {
        ...removal.snapshot,
        id: params.listingId,
        sellerId: params.sellerId,
        sellerName: params.sellerName,
        priceFc: Math.round(params.priceFc),
        listingFeeFc: removal.feeFc,
        status: 'active',
        createdAt: Date.now(),
        sellerClaimed: false,
      };

      const cleanProfile = sanitizeForFirestore(removal.profile);
      const { id: _id, ...listingBody } = listing;
      const cleanListing = sanitizeForFirestore(listingBody);

      tx.set(playerRef, cleanProfile);
      tx.set(listingRef, cleanListing);
      return {
        ok: true as const,
        profile: removal.profile,
        listing,
        feeFc: removal.feeFc,
      };
    });

    if (result.ok && result.profile) {
      saveLocalProfile(result.profile);
    }
    return result;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? 'network';
    console.warn('[Marketplace] Create listing transaction failed:', err);
    return {
      ok: false,
      error: `Error while listing item (${code}). Nothing was charged.`,
    };
  }
}

/**
 * ACID multi-document transaction: atomically buys an active listing, deducts coins,
 * delivers the exact item with deterministic instanceId ('mkt_' + listingId) so retries
 * can never duplicate items, increments marketplaceRevision, and marks the listing sold.
 */
export async function buyMarketplaceListingAtomic(params: {
  listingId: string;
  buyerId: string;
  buyerName: string;
}): Promise<{
  ok: boolean;
  profile?: PlayerProfile;
  listing?: MarketplaceListing;
  error?: string;
}> {
  const playerRef = doc(db, PLAYERS_COLL, params.buyerId);
  const listingRef = doc(db, MARKET_COLL, params.listingId);

  try {
    const result = await runTransaction(db, async (tx) => {
      const [playerSnap, listingSnap] = await Promise.all([
        tx.get(playerRef),
        tx.get(listingRef),
      ]);
      if (!listingSnap.exists()) {
        return { ok: false as const, error: 'Listing no longer exists.' };
      }
      const listingData = {
        ...(listingSnap.data() as Omit<MarketplaceListing, 'id'>),
        id: listingSnap.id,
      };
      if (listingData.status !== 'active') {
        return { ok: false as const, error: 'This item was already sold or removed.' };
      }
      if (listingData.sellerId === params.buyerId) {
        return { ok: false as const, error: 'You cannot buy your own listing.' };
      }
      if (!playerSnap.exists()) {
        return { ok: false as const, error: 'Player cloud profile not found. Please retry.' };
      }
      const curProfile = playerSnap.data() as PlayerProfile;
      if (curProfile.coins < listingData.priceFc) {
        return {
          ok: false as const,
          error: `Need ${listingData.priceFc.toLocaleString()} FC (you have ${curProfile.coins.toLocaleString()} FC).`,
        };
      }

      const nextProfile = addMarketplaceItemToProfile(curProfile, listingData, {
        deltaCoins: -listingData.priceFc,
        deterministicId: `mkt_${params.listingId}`,
      });
      const updatedListing: MarketplaceListing = {
        ...listingData,
        status: 'sold',
        buyerId: params.buyerId,
        buyerName: params.buyerName,
        soldAt: Date.now(),
        sellerClaimed: false,
      };

      const { id: _id, ...listingBody } = updatedListing;
      tx.set(playerRef, sanitizeForFirestore(nextProfile));
      tx.set(listingRef, sanitizeForFirestore(listingBody));

      return { ok: true as const, profile: nextProfile, listing: updatedListing };
    });

    if (result.ok && result.profile) {
      saveLocalProfile(result.profile);
    }
    return result;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? 'network';
    console.warn('[Marketplace] Buy transaction failed:', err);
    return {
      ok: false,
      error: `Transaction interrupted (${code}). No coins were deducted.`,
    };
  }
}

/**
 * ACID multi-document transaction: atomically cancels an active listing and returns
 * the exact item back to the seller's inventory with deterministic ID guard.
 */
export async function cancelMarketplaceListingAtomic(params: {
  listingId: string;
  sellerId: string;
}): Promise<{
  ok: boolean;
  alreadySold?: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const playerRef = doc(db, PLAYERS_COLL, params.sellerId);
  const listingRef = doc(db, MARKET_COLL, params.listingId);

  try {
    const result = await runTransaction(db, async (tx) => {
      const [playerSnap, listingSnap] = await Promise.all([
        tx.get(playerRef),
        tx.get(listingRef),
      ]);
      if (!listingSnap.exists()) {
        return { ok: false as const, error: 'Listing not found.' };
      }
      const listingData = {
        ...(listingSnap.data() as Omit<MarketplaceListing, 'id'>),
        id: listingSnap.id,
      };
      if (listingData.sellerId !== params.sellerId) {
        return { ok: false as const, error: 'Only the seller can remove this listing.' };
      }
      if (listingData.status === 'sold') {
        return {
          ok: false as const,
          alreadySold: true,
          error: 'Someone already bought this item! Coins are ready to claim.',
        };
      }
      if (listingData.status !== 'active') {
        return { ok: false as const, error: 'Listing was already removed.' };
      }
      if (!playerSnap.exists()) {
        return { ok: false as const, error: 'Player cloud profile not found.' };
      }
      const curProfile = playerSnap.data() as PlayerProfile;
      const nextProfile = addMarketplaceItemToProfile(curProfile, listingData, {
        deltaCoins: 0,
        deterministicId: `mktc_${params.listingId}`,
      });
      const updatedListing: MarketplaceListing = {
        ...listingData,
        status: 'cancelled',
      };
      const { id: _id, ...listingBody } = updatedListing;
      tx.set(playerRef, sanitizeForFirestore(nextProfile));
      tx.set(listingRef, sanitizeForFirestore(listingBody));
      return { ok: true as const, profile: nextProfile };
    });

    if (result.ok && result.profile) {
      saveLocalProfile(result.profile);
    }
    return result;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? 'network';
    console.warn('[Marketplace] Cancel listing transaction failed:', err);
    return {
      ok: false,
      error: `Could not remove listing right now (${code}). Please retry.`,
    };
  }
}

/**
 * ACID idempotent claim: settles all sold, unclaimed listings belonging to `sellerId`.
 * Each listing is claimed in a transaction so double-triggers / crashes / calls can NEVER double-pay.
 */
export async function claimUnclaimedSalesAtomic(sellerId: string): Promise<{
  profile?: PlayerProfile;
  claimedListings: MarketplaceListing[];
  totalCoins: number;
}> {
  const claimedListings: MarketplaceListing[] = [];
  let totalCoins = 0;
  let latestProfile: PlayerProfile | undefined;

  try {
    const q = query(collection(db, MARKET_COLL), where('sellerId', '==', sellerId));
    const snap = await getDocs(q);
    const pendingIds: string[] = [];
    snap.forEach((d) => {
      const data = d.data() as MarketplaceListing;
      if (data.status === 'sold' && !data.sellerClaimed) {
        pendingIds.push(d.id);
      }
    });

    if (pendingIds.length === 0) {
      return { claimedListings: [], totalCoins: 0 };
    }

    const playerRef = doc(db, PLAYERS_COLL, sellerId);
    for (const listingId of pendingIds) {
      const listingRef = doc(db, MARKET_COLL, listingId);
      try {
        const res = await runTransaction(db, async (tx) => {
          const [playerSnap, listingSnap] = await Promise.all([
            tx.get(playerRef),
            tx.get(listingRef),
          ]);
          if (!playerSnap.exists() || !listingSnap.exists()) return null;
          const listingData = {
            ...(listingSnap.data() as Omit<MarketplaceListing, 'id'>),
            id: listingSnap.id,
          };
          if (
            listingData.sellerId !== sellerId ||
            listingData.status !== 'sold' ||
            listingData.sellerClaimed
          ) {
            return null;
          }
          const curProfile = playerSnap.data() as PlayerProfile;
          const nextProfile: PlayerProfile = {
            ...curProfile,
            coins: curProfile.coins + listingData.priceFc,
            totalEarnedCoins: (curProfile.totalEarnedCoins ?? 0) + listingData.priceFc,
            marketplaceRevision: (curProfile.marketplaceRevision ?? 0) + 1,
            updatedAt: Date.now(),
          };
          const updatedListing: MarketplaceListing = {
            ...listingData,
            sellerClaimed: true,
          };
          const { id: _id, ...listingBody } = updatedListing;
          tx.set(playerRef, sanitizeForFirestore(nextProfile));
          tx.set(listingRef, sanitizeForFirestore(listingBody));
          return { nextProfile, updatedListing };
        });
        if (res) {
          latestProfile = res.nextProfile;
          claimedListings.push(res.updatedListing);
          totalCoins += res.updatedListing.priceFc;
          saveLocalProfile(res.nextProfile);
        }
      } catch (err) {
        console.warn('[Marketplace] Failed claiming listing', listingId, err);
      }
    }
  } catch (err) {
    console.warn('[Marketplace] Claim scan failed:', err);
  }

  return { profile: latestProfile, claimedListings, totalCoins };
}

/**
 * Lightweight single-field listener that keeps the glowing Marketplace button updated live
 * whenever another player buys one of your listed items.
 */
export function subscribeUnclaimedSalesCount(
  playerId: string,
  onCount: (count: number) => void
): () => void {
  const q = query(collection(db, MARKET_COLL), where('sellerId', '==', playerId));
  return onSnapshot(
    q,
    (snap) => {
      let count = 0;
      snap.forEach((d) => {
        const data = d.data() as MarketplaceListing;
        if (data.status === 'sold' && !data.sellerClaimed) count++;
      });
      onCount(count);
    },
    (err) => {
      console.warn('[Marketplace] Unclaimed listener error:', err);
    }
  );
}
