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
  addMultipleMarketplaceItemsToProfile,
  getSnapshotDirectSellFc,
  removeItemForMarketplaceListing,
  removeItemsForTradeOffer,
  type MarketplaceItemKind,
  type MarketplaceItemSnapshot,
  type PlayerProfile,
  type TradeOfferItemPick,
} from '../engine/economy';

export type MarketplaceListingStatus = 'active' | 'sold' | 'cancelled';

export interface MarketplaceListing extends MarketplaceItemSnapshot {
  id: string;
  sellerId: string;
  sellerName: string;
  priceFc: number;
  listingFeeFc: number;
  tradeOnly?: boolean;
  status: MarketplaceListingStatus;
  buyerId?: string;
  buyerName?: string;
  createdAt: number;
  soldAt?: number;
  sellerClaimed?: boolean;
  tradedViaOfferId?: string;
}

export type TradeOfferStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'superseded';

export interface MarketplaceTradeOffer {
  id: string;
  listingId: string;
  listingSnapshot: MarketplaceItemSnapshot;
  listingPriceFc: number;
  listingDirectSellFc: number;
  sellerId: string;
  sellerName: string;
  offererId: string;
  offererName: string;
  offeredItems: MarketplaceItemSnapshot[];
  offeredFc: number;
  totalOfferedDirectSellFc: number;
  status: TradeOfferStatus;
  offererClaimed: boolean;
  createdAt: number;
  resolvedAt?: number;
}

const MARKET_COLL = 'marketplace_listings';
const OFFERS_COLL = 'marketplace_trade_offers';
const PLAYERS_COLL = 'players';
export const MARKET_PAGE_SIZE = 40;
const MARKET_HISTORY_LIMIT = 50;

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

/**
 * ACID multi-document transaction: atomically removes item from seller's inventory,
 * deducts 10% listing fee, increments marketplaceRevision, and creates the listing.
 * Idempotent: if listingId already exists, aborts safely without double-charging.
 */
export async function createMarketplaceListingAtomic(params: {
  listingId: string;
  sellerId: string;
  sellerName: string;
  kind: MarketplaceItemKind;
  baseId: string;
  instanceOrStackKey?: string;
  colorId?: string;
  priceFc: number;
  tradeOnly?: boolean;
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
        tradeOnly: Boolean(params.tradeOnly),
      });
      if (removal.error || !removal.snapshot) {
        return { ok: false as const, error: removal.error ?? 'Could not list item.' };
      }

      const isTradeOnly = Boolean(params.tradeOnly);
      const listing: MarketplaceListing = {
        ...removal.snapshot,
        id: params.listingId,
        sellerId: params.sellerId,
        sellerName: params.sellerName,
        priceFc: isTradeOnly ? 0 : Math.round(params.priceFc),
        listingFeeFc: removal.feeFc,
        ...(isTradeOnly ? { tradeOnly: true } : {}),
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
      if (listingData.tradeOnly || listingData.priceFc <= 0) {
        return { ok: false as const, error: 'This listing only accepts trade offers.' };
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
      supersedePendingOffersForListing(params.listingId).catch(() => {});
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
        markNew: false,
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
      supersedePendingOffersForListing(params.listingId).catch(() => {});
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
    const q = query(
      collection(db, MARKET_COLL),
      where('sellerId', '==', sellerId),
      where('status', '==', 'sold'),
      where('sellerClaimed', '==', false)
    );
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
            listingData.sellerClaimed ||
            listingData.tradeOnly ||
            listingData.priceFc <= 0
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
  const q = query(
    collection(db, MARKET_COLL),
    where('sellerId', '==', playerId),
    where('status', '==', 'sold'),
    where('sellerClaimed', '==', false)
  );
  return onSnapshot(
    q,
    (snap) => {
      onCount(snap.size);
    },
    (err) => {
      console.warn('[Marketplace] Unclaimed listener error:', err);
    }
  );
}

// ==================== TRADE OFFERS ====================

export const TRADE_OFFER_TTL_MS = 72 * 60 * 60 * 1000;

export function generateTradeOfferId(): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `trd_${Date.now().toString(36)}_${rand}`;
}

export async function fetchPlayerTradeOffers(playerId: string): Promise<{
  incoming: MarketplaceTradeOffer[];
  sent: MarketplaceTradeOffer[];
}> {
  try {
    const inQ = query(
      collection(db, OFFERS_COLL),
      where('sellerId', '==', playerId),
      limit(60)
    );
    const outQ = query(
      collection(db, OFFERS_COLL),
      where('offererId', '==', playerId),
      limit(60)
    );
    const [inSnap, outSnap] = await Promise.all([getDocs(inQ), getDocs(outQ)]);
    const incoming: MarketplaceTradeOffer[] = [];
    const sent: MarketplaceTradeOffer[] = [];
    inSnap.forEach((d) => {
      incoming.push({ ...(d.data() as Omit<MarketplaceTradeOffer, 'id'>), id: d.id });
    });
    outSnap.forEach((d) => {
      sent.push({ ...(d.data() as Omit<MarketplaceTradeOffer, 'id'>), id: d.id });
    });
    incoming.sort((a, b) => {
      const ap = a.status === 'pending' ? 0 : 1;
      const bp = b.status === 'pending' ? 0 : 1;
      if (ap !== bp) return ap - bp;
      return (b.createdAt ?? 0) - (a.createdAt ?? 0);
    });
    sent.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    return { incoming, sent };
  } catch (err) {
    console.warn('[Marketplace] Failed to fetch trade offers:', err);
    return { incoming: [], sent: [] };
  }
}

function buildSnapshotFromListing(listing: MarketplaceListing): MarketplaceItemSnapshot {
  const directSellFc = getSnapshotDirectSellFc(listing);
  return {
    kind: listing.kind,
    baseId: listing.baseId,
    itemName: listing.itemName,
    subtitle: listing.subtitle,
    rarity: listing.rarity ?? 'basic',
    ...(listing.setId ? { setId: listing.setId } : {}),
    ...(listing.mythicPerkId ? { mythicPerkId: listing.mythicPerkId } : {}),
    stats: [...(listing.stats ?? [])],
    ...(listing.upgrades ? { upgrades: { ...listing.upgrades } } : {}),
    ...(typeof listing.investedUpgradeFc === 'number'
      ? { investedUpgradeFc: listing.investedUpgradeFc }
      : {}),
    ...(listing.colorId ? { colorId: listing.colorId } : {}),
    ...(listing.colorName ? { colorName: listing.colorName } : {}),
    qty: Math.max(1, listing.qty ?? 1),
    ...(typeof listing.remainingLengthM === 'number'
      ? { remainingLengthM: listing.remainingLengthM }
      : {}),
    ...(typeof listing.maxLengthM === 'number' ? { maxLengthM: listing.maxLengthM } : {}),
    directSellFc,
  };
}

export async function supersedePendingOffersForListing(
  listingId: string,
  exceptOfferId?: string
): Promise<number> {
  let superseded = 0;
  try {
    const q = query(collection(db, OFFERS_COLL), where('listingId', '==', listingId));
    const snap = await getDocs(q);
    const targets: string[] = [];
    snap.forEach((d) => {
      const data = d.data() as MarketplaceTradeOffer;
      if (data.status === 'pending' && d.id !== exceptOfferId) {
        targets.push(d.id);
      }
    });
    for (const offerId of targets) {
      const ref = doc(db, OFFERS_COLL, offerId);
      try {
        const changed = await runTransaction(db, async (tx) => {
          const s = await tx.get(ref);
          if (!s.exists()) return false;
          const cur = s.data() as Omit<MarketplaceTradeOffer, 'id'>;
          if (cur.status !== 'pending') return false;
          tx.set(
            ref,
            sanitizeForFirestore({
              ...cur,
              status: 'superseded' as TradeOfferStatus,
              offererClaimed: false,
              resolvedAt: Date.now(),
            })
          );
          return true;
        });
        if (changed) superseded++;
      } catch (err) {
        console.warn('[Marketplace] Failed superseding offer', offerId, err);
      }
    }
  } catch (err) {
    console.warn('[Marketplace] Supersede sweep failed:', err);
  }
  return superseded;
}

export async function createTradeOfferAtomic(params: {
  offerId: string;
  listingId: string;
  offererId: string;
  offererName: string;
  items: TradeOfferItemPick[];
  offeredFc: number;
}): Promise<{
  ok: boolean;
  profile?: PlayerProfile;
  offer?: MarketplaceTradeOffer;
  error?: string;
}> {
  const playerRef = doc(db, PLAYERS_COLL, params.offererId);
  const listingRef = doc(db, MARKET_COLL, params.listingId);
  const offerRef = doc(db, OFFERS_COLL, params.offerId);

  try {
    const result = await runTransaction(db, async (tx) => {
      const [playerSnap, listingSnap, offerSnap] = await Promise.all([
        tx.get(playerRef),
        tx.get(listingRef),
        tx.get(offerRef),
      ]);
      if (offerSnap.exists()) {
        return { ok: false as const, error: 'Trade offer already submitted.' };
      }
      if (!listingSnap.exists()) {
        return { ok: false as const, error: 'Listing no longer exists.' };
      }
      const listingData: MarketplaceListing = {
        ...(listingSnap.data() as Omit<MarketplaceListing, 'id'>),
        id: listingSnap.id,
      };
      if (listingData.status !== 'active') {
        return { ok: false as const, error: 'This listing is no longer active.' };
      }
      if (listingData.sellerId === params.offererId) {
        return { ok: false as const, error: 'You cannot offer a trade on your own listing.' };
      }
      if (!playerSnap.exists()) {
        return { ok: false as const, error: 'Player cloud profile not found. Please retry.' };
      }
      const curProfile = playerSnap.data() as PlayerProfile;
      const removal = removeItemsForTradeOffer(curProfile, params.items, params.offeredFc);
      if (removal.error) {
        return { ok: false as const, error: removal.error };
      }

      const listingSnapshot = buildSnapshotFromListing(listingData);
      const offer: MarketplaceTradeOffer = {
        id: params.offerId,
        listingId: listingData.id,
        listingSnapshot,
        listingPriceFc: listingData.priceFc,
        listingDirectSellFc: listingSnapshot.directSellFc ?? 0,
        sellerId: listingData.sellerId,
        sellerName: listingData.sellerName,
        offererId: params.offererId,
        offererName: params.offererName,
        offeredItems: removal.snapshots,
        offeredFc: Math.max(0, Math.round(params.offeredFc)),
        totalOfferedDirectSellFc: removal.totalDirectSellFc,
        status: 'pending',
        offererClaimed: false,
        createdAt: Date.now(),
      };

      const { id: _id, ...offerBody } = offer;
      tx.set(playerRef, sanitizeForFirestore(removal.profile));
      tx.set(offerRef, sanitizeForFirestore(offerBody));
      return { ok: true as const, profile: removal.profile, offer };
    });

    if (result.ok && result.profile) {
      saveLocalProfile(result.profile);
    }
    return result;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? 'network';
    console.warn('[Marketplace] Create trade offer failed:', err);
    return {
      ok: false,
      error: `Could not send trade offer (${code}). Nothing was deducted.`,
    };
  }
}

export async function cancelTradeOfferAtomic(params: {
  offerId: string;
  offererId: string;
}): Promise<{
  ok: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const playerRef = doc(db, PLAYERS_COLL, params.offererId);
  const offerRef = doc(db, OFFERS_COLL, params.offerId);

  try {
    const result = await runTransaction(db, async (tx) => {
      const [playerSnap, offerSnap] = await Promise.all([
        tx.get(playerRef),
        tx.get(offerRef),
      ]);
      if (!offerSnap.exists()) {
        return { ok: false as const, error: 'Trade offer not found.' };
      }
      const offerData = offerSnap.data() as Omit<MarketplaceTradeOffer, 'id'>;
      if (offerData.offererId !== params.offererId) {
        return { ok: false as const, error: 'Only the sender can withdraw this offer.' };
      }
      if (offerData.status !== 'pending') {
        return { ok: false as const, error: 'This offer is no longer pending.' };
      }
      if (!playerSnap.exists()) {
        return { ok: false as const, error: 'Player cloud profile not found.' };
      }
      const curProfile = playerSnap.data() as PlayerProfile;
      const delivered = addMultipleMarketplaceItemsToProfile(curProfile, offerData.offeredItems, {
        deltaCoins: offerData.offeredFc,
        deterministicPrefix: `trdc_${params.offerId}`,
        markNew: false,
      });
      if (delivered.error) {
        return { ok: false as const, error: delivered.error };
      }
      tx.set(playerRef, sanitizeForFirestore(delivered.profile));
      tx.set(
        offerRef,
        sanitizeForFirestore({
          ...offerData,
          status: 'cancelled' as TradeOfferStatus,
          offererClaimed: true,
          resolvedAt: Date.now(),
        })
      );
      return { ok: true as const, profile: delivered.profile };
    });

    if (result.ok && result.profile) {
      saveLocalProfile(result.profile);
    }
    return result;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? 'network';
    console.warn('[Marketplace] Cancel trade offer failed:', err);
    return {
      ok: false,
      error: `Could not withdraw offer (${code}). Please retry.`,
    };
  }
}

export async function declineTradeOfferAtomic(params: {
  offerId: string;
  sellerId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const offerRef = doc(db, OFFERS_COLL, params.offerId);
  try {
    return await runTransaction(db, async (tx) => {
      const offerSnap = await tx.get(offerRef);
      if (!offerSnap.exists()) {
        return { ok: false, error: 'Trade offer not found.' };
      }
      const offerData = offerSnap.data() as Omit<MarketplaceTradeOffer, 'id'>;
      if (offerData.sellerId !== params.sellerId) {
        return { ok: false, error: 'Only the seller can decline this offer.' };
      }
      if (offerData.status !== 'pending') {
        return { ok: false, error: 'This offer was already resolved.' };
      }
      tx.set(
        offerRef,
        sanitizeForFirestore({
          ...offerData,
          status: 'declined' as TradeOfferStatus,
          offererClaimed: false,
          resolvedAt: Date.now(),
        })
      );
      return { ok: true };
    });
  } catch (err) {
    const code = (err as { code?: string })?.code ?? 'network';
    console.warn('[Marketplace] Decline trade offer failed:', err);
    return { ok: false, error: `Could not decline offer (${code}).` };
  }
}

export async function acceptTradeOfferAtomic(params: {
  offerId: string;
  listingId: string;
  sellerId: string;
}): Promise<{
  ok: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const playerRef = doc(db, PLAYERS_COLL, params.sellerId);
  const listingRef = doc(db, MARKET_COLL, params.listingId);
  const offerRef = doc(db, OFFERS_COLL, params.offerId);

  // Pre-read competing pending offers on this listing so we can supersede them in the SAME transaction
  let otherOfferIds: string[] = [];
  try {
    const q = query(collection(db, OFFERS_COLL), where('listingId', '==', params.listingId));
    const snap = await getDocs(q);
    snap.forEach((d) => {
      const data = d.data() as MarketplaceTradeOffer;
      if (d.id !== params.offerId && data.status === 'pending' && otherOfferIds.length < 25) {
        otherOfferIds.push(d.id);
      }
    });
  } catch {
    otherOfferIds = [];
  }

  try {
    const result = await runTransaction(db, async (tx) => {
      const otherRefs = otherOfferIds.map((oid) => doc(db, OFFERS_COLL, oid));
      const [playerSnap, listingSnap, offerSnap, ...otherSnaps] = await Promise.all([
        tx.get(playerRef),
        tx.get(listingRef),
        tx.get(offerRef),
        ...otherRefs.map((r) => tx.get(r)),
      ]);
      if (!listingSnap.exists()) {
        return { ok: false as const, error: 'Listing no longer exists.' };
      }
      if (!offerSnap.exists()) {
        return { ok: false as const, error: 'Trade offer no longer exists.' };
      }
      const listingData = listingSnap.data() as Omit<MarketplaceListing, 'id'>;
      const offerData = offerSnap.data() as Omit<MarketplaceTradeOffer, 'id'>;
      if (listingData.sellerId !== params.sellerId || offerData.sellerId !== params.sellerId) {
        return { ok: false as const, error: 'Only the seller can accept this trade.' };
      }
      if (listingData.status !== 'active') {
        return { ok: false as const, error: 'This listing was already sold or removed.' };
      }
      if (offerData.status !== 'pending' || offerData.listingId !== params.listingId) {
        return { ok: false as const, error: 'This trade offer is no longer pending.' };
      }
      if (!playerSnap.exists()) {
        return { ok: false as const, error: 'Player cloud profile not found.' };
      }

      const curProfile = playerSnap.data() as PlayerProfile;
      const delivered = addMultipleMarketplaceItemsToProfile(curProfile, offerData.offeredItems, {
        deltaCoins: offerData.offeredFc,
        deterministicPrefix: `trda_${params.offerId}`,
        trackEarnedCoins: true,
      });
      if (delivered.error) {
        return { ok: false as const, error: delivered.error };
      }

      const now = Date.now();
      tx.set(playerRef, sanitizeForFirestore(delivered.profile));
      tx.set(
        listingRef,
        sanitizeForFirestore({
          ...listingData,
          status: 'sold' as MarketplaceListingStatus,
          buyerId: offerData.offererId,
          buyerName: offerData.offererName,
          soldAt: now,
          sellerClaimed: true,
          tradedViaOfferId: params.offerId,
        })
      );
      tx.set(
        offerRef,
        sanitizeForFirestore({
          ...offerData,
          status: 'accepted' as TradeOfferStatus,
          offererClaimed: false,
          resolvedAt: now,
        })
      );
      otherSnaps.forEach((os, idx) => {
        if (!os.exists()) return;
        const oData = os.data() as Omit<MarketplaceTradeOffer, 'id'>;
        if (oData.status !== 'pending') return;
        tx.set(
          otherRefs[idx],
          sanitizeForFirestore({
            ...oData,
            status: 'superseded' as TradeOfferStatus,
            offererClaimed: false,
            resolvedAt: now,
          })
        );
      });

      return { ok: true as const, profile: delivered.profile };
    });

    if (result.ok && result.profile) {
      saveLocalProfile(result.profile);
      supersedePendingOffersForListing(params.listingId, params.offerId).catch(() => {});
    }
    return result;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? 'network';
    console.warn('[Marketplace] Accept trade offer failed:', err);
    return {
      ok: false,
      error: `Could not accept trade (${code}). Please retry.`,
    };
  }
}

export async function claimResolvedTradeOffersAtomic(playerId: string): Promise<{
  profile?: PlayerProfile;
  acceptedCount: number;
  refundedCount: number;
  refundedCoins: number;
  receivedNames: string[];
  claimErrors: string[];
}> {
  let latestProfile: PlayerProfile | undefined;
  let acceptedCount = 0;
  let refundedCount = 0;
  let refundedCoins = 0;
  const receivedNames: string[] = [];
  const claimErrors: string[] = [];

  try {
    const q = query(collection(db, OFFERS_COLL), where('offererId', '==', playerId));
    const snap = await getDocs(q);
    const now = Date.now();
    const pendingIds: string[] = [];
    const expiredIds: string[] = [];
    snap.forEach((d) => {
      const data = d.data() as MarketplaceTradeOffer;
      if (!data.offererClaimed && data.status !== 'pending' && data.status !== 'cancelled') {
        pendingIds.push(d.id);
      } else if (data.status === 'pending' && now - (data.createdAt ?? 0) >= TRADE_OFFER_TTL_MS) {
        expiredIds.push(d.id);
      }
    });
    for (const expId of expiredIds) {
      const expRef = doc(db, OFFERS_COLL, expId);
      try {
        await runTransaction(db, async (tx) => {
          const s = await tx.get(expRef);
          if (!s.exists()) return;
          const cur = s.data() as Omit<MarketplaceTradeOffer, 'id'>;
          if (cur.status !== 'pending') return;
          tx.set(
            expRef,
            sanitizeForFirestore({
              ...cur,
              status: 'superseded' as TradeOfferStatus,
              offererClaimed: false,
              resolvedAt: Date.now(),
            })
          );
          pendingIds.push(expId);
        });
      } catch {
        // non-fatal
      }
    }
    if (pendingIds.length === 0) {
      return {
        acceptedCount: 0,
        refundedCount: 0,
        refundedCoins: 0,
        receivedNames: [],
        claimErrors: [],
      };
    }

    const playerRef = doc(db, PLAYERS_COLL, playerId);
    for (const offerId of pendingIds) {
      const offerRef = doc(db, OFFERS_COLL, offerId);
      try {
        const res = await runTransaction(db, async (tx) => {
          const [playerSnap, offerSnap] = await Promise.all([
            tx.get(playerRef),
            tx.get(offerRef),
          ]);
          if (!playerSnap.exists() || !offerSnap.exists()) return null;
          const offerData = offerSnap.data() as Omit<MarketplaceTradeOffer, 'id'>;
          if (
            offerData.offererId !== playerId ||
            offerData.offererClaimed ||
            offerData.status === 'pending' ||
            offerData.status === 'cancelled'
          ) {
            return null;
          }
          const curProfile = playerSnap.data() as PlayerProfile;
          const isAccepted = offerData.status === 'accepted';
          const delivered = isAccepted
            ? addMultipleMarketplaceItemsToProfile(curProfile, [offerData.listingSnapshot], {
                deltaCoins: 0,
                deterministicPrefix: `trdw_${offerId}`,
              })
            : addMultipleMarketplaceItemsToProfile(curProfile, offerData.offeredItems, {
                deltaCoins: offerData.offeredFc,
                deterministicPrefix: `trdr_${offerId}`,
                markNew: false,
              });
          if (delivered.error) {
            console.warn('[Marketplace] Could not deliver resolved trade offer:', delivered.error);
            claimErrors.push(delivered.error);
            return null;
          }
          tx.set(playerRef, sanitizeForFirestore(delivered.profile));
          tx.set(
            offerRef,
            sanitizeForFirestore({
              ...offerData,
              offererClaimed: true,
            })
          );
          return {
            nextProfile: delivered.profile,
            isAccepted,
            itemName: offerData.listingSnapshot.itemName,
            refundedFc: isAccepted ? 0 : offerData.offeredFc,
          };
        });
        if (res) {
          latestProfile = res.nextProfile;
          saveLocalProfile(res.nextProfile);
          if (res.isAccepted) {
            acceptedCount++;
            receivedNames.push(res.itemName);
          } else {
            refundedCount++;
            refundedCoins += res.refundedFc;
          }
        }
      } catch (err) {
        console.warn('[Marketplace] Failed claiming trade offer', offerId, err);
      }
    }
  } catch (err) {
    console.warn('[Marketplace] Trade offer claim scan failed:', err);
  }

  return {
    profile: latestProfile,
    acceptedCount,
    refundedCount,
    refundedCoins,
    receivedNames,
    claimErrors,
  };
}

export function subscribeIncomingTradeOffersCount(
  playerId: string,
  onCount: (count: number) => void
): () => void {
  const q = query(collection(db, OFFERS_COLL), where('sellerId', '==', playerId));
  return onSnapshot(
    q,
    (snap) => {
      let count = 0;
      snap.forEach((d) => {
        if ((d.data() as MarketplaceTradeOffer).status === 'pending') count++;
      });
      onCount(count);
    },
    (err) => {
      console.warn('[Marketplace] Incoming trade offers listener error:', err);
    }
  );
}

export function subscribeOffererPendingClaims(
  playerId: string,
  onHasClaims: (count: number) => void
): () => void {
  const q = query(collection(db, OFFERS_COLL), where('offererId', '==', playerId));
  return onSnapshot(
    q,
    (snap) => {
      let count = 0;
      snap.forEach((d) => {
        const data = d.data() as MarketplaceTradeOffer;
        if (!data.offererClaimed && data.status !== 'pending' && data.status !== 'cancelled') {
          count++;
        }
      });
      onHasClaims(count);
    },
    (err) => {
      console.warn('[Marketplace] Trade offer claims listener error:', err);
    }
  );
}
