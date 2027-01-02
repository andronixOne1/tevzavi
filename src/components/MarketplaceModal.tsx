import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Coins,
  History,
  Inbox,
  Info,
  Layers,
  Loader2,
  Lock,
  PackageCheck,
  PlusCircle,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  BRAIDS,
  LEADERS,
  LURES,
  REELS,
  RIGS,
  RODS,
} from '../data/tackle';
import { getLureColorById } from '../data/lureColors';
import {
  getGearSetDef,
  RARITY_META,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  formatTerminalStatLabel,
  getBonusHighlightTier,
  getMythicStatId,
  hasTerminalStat,
  isMythicTerminalInstance,
  type AnyMythicPerkId,
  type ItemRarity,
  type MythicBraidPerkId,
  type MythicGearPerkId,
  type RolledBraidStat,
  type RolledLureStat,
  type RolledStat,
  type RolledTerminalStat,
} from '../data/rpgItems';
import {
  getMarketplaceListingFeeFc,
  getOwnedLureStacks,
  getPresetUsedKeys,
  getSnapshotDirectSellFc,
  isItemLocked,
  makeItemLockKey,
  type MarketplaceItemKind,
  type MarketplaceItemSnapshot,
  type PlayerProfile,
  type TradeOfferItemPick,
} from '../engine/economy';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import {
  MARKET_PAGE_SIZE,
  TRADE_OFFER_TTL_MS,
  fetchActiveMarketplaceListingsPage,
  fetchPlayerMarketplaceHistory,
  fetchPlayerTradeOffers,
  type MarketplaceListing,
  type MarketplaceTradeOffer,
} from '../services/marketplaceService';
import { TradeOfferModal } from './TradeOfferModal';
import { ItemThumbnail } from './ItemThumbnail';
import { ItemInfoModal, type InspectableInventoryItem } from './ItemInfoModal';
import type { Item3DVisualSpec } from '../scene/itemModelBuilder';
import { useI18n } from '../i18n/I18nContext';
import { translateRarity } from '../i18n/translations';
import { getLocalizedMythicPerk } from '../i18n/bonusTranslations';
import {
  buildMarketplaceSearchText,
  matchesAllTokens,
  normalizeSearchTokens,
  textMatchesAnyToken,
} from '../utils/inventorySearch';

export type MarketplaceTab = 'market' | 'offers' | 'sell' | 'mine' | 'history';

export interface MarketplaceListParams {
  kind: MarketplaceItemKind;
  baseId: string;
  instanceOrStackKey?: string;
  colorId?: string;
  priceFc: number;
  tradeOnly?: boolean;
}

interface ListableInventoryItem {
  key: string;
  kind: MarketplaceItemKind;
  baseId: string;
  instanceOrStackKey: string;
  colorId?: string;
  itemName: string;
  subtitle: string;
  rarity: ItemRarity;
  setId?: string;
  mythicPerkId?: MythicGearPerkId | MythicBraidPerkId;
  qty: number;
  suggestedPriceFc: number;
  stats: Array<RolledStat | RolledBraidStat | RolledLureStat | RolledTerminalStat>;
  upgradeCount: number;
  locked: boolean;
  inPreset: boolean;
  visualSpec: Item3DVisualSpec;
}

function buildVisualSpecFromSnapshot(l: MarketplaceItemSnapshot): Item3DVisualSpec | null {
  if (l.kind === 'rod') {
    const spec = RODS.find((r) => r.id === l.baseId);
    if (!spec) return null;
    return {
      kind: 'rod',
      spec,
      instance: {
        instanceId: 'preview',
        kind: 'rod',
        baseId: l.baseId,
        rarity: l.rarity ?? 'basic',
        setId: l.setId,
        mythicPerkId: l.mythicPerkId as MythicGearPerkId | undefined,
        stats: (l.stats as RolledStat[]) ?? [],
        upgrades: l.upgrades ?? {},
        investedUpgradeFc: l.investedUpgradeFc ?? 0,
        obtainedAt: 0,
        source: 'marketplace',
      },
    };
  }
  if (l.kind === 'reel') {
    const spec = REELS.find((r) => r.id === l.baseId);
    if (!spec) return null;
    return {
      kind: 'reel',
      spec,
      instance: {
        instanceId: 'preview',
        kind: 'reel',
        baseId: l.baseId,
        rarity: l.rarity ?? 'basic',
        setId: l.setId,
        mythicPerkId: l.mythicPerkId as MythicGearPerkId | undefined,
        stats: (l.stats as RolledStat[]) ?? [],
        upgrades: l.upgrades ?? {},
        investedUpgradeFc: l.investedUpgradeFc ?? 0,
        obtainedAt: 0,
        source: 'marketplace',
      },
    };
  }
  if (l.kind === 'braid') {
    const spec = BRAIDS.find((b) => b.id === l.baseId);
    return spec ? { kind: 'braid', spec } : null;
  }
  if (l.kind === 'leader') {
    const spec = LEADERS.find((x) => x.id === l.baseId);
    return spec ? { kind: 'leader', spec } : null;
  }
  if (l.kind === 'rig') {
    const spec = RIGS.find((x) => x.id === l.baseId);
    return spec ? { kind: 'rig', spec } : null;
  }
  const spec = LURES.find((x) => x.id === l.baseId);
  return spec ? { kind: 'lure', spec, colorId: l.colorId } : null;
}

function buildInspectableFromListing(l: MarketplaceListing): InspectableInventoryItem | null {
  const refundFc = getSnapshotDirectSellFc(l);
  if (l.kind === 'rod') {
    const spec = RODS.find((r) => r.id === l.baseId);
    if (!spec) return null;
    return {
      kind: 'rod',
      spec,
      instance: {
        instanceId: l.id,
        kind: 'rod',
        baseId: l.baseId,
        rarity: l.rarity ?? 'basic',
        setId: l.setId,
        mythicPerkId: l.mythicPerkId as MythicGearPerkId | undefined,
        stats: (l.stats as RolledStat[]) ?? [],
        upgrades: l.upgrades ?? {},
        investedUpgradeFc: l.investedUpgradeFc ?? 0,
        obtainedAt: l.createdAt,
        source: 'marketplace',
      },
      active: false,
      refundFc,
      onEquip: () => {},
    };
  }
  if (l.kind === 'reel') {
    const spec = REELS.find((r) => r.id === l.baseId);
    if (!spec) return null;
    return {
      kind: 'reel',
      spec,
      instance: {
        instanceId: l.id,
        kind: 'reel',
        baseId: l.baseId,
        rarity: l.rarity ?? 'basic',
        setId: l.setId,
        mythicPerkId: l.mythicPerkId as MythicGearPerkId | undefined,
        stats: (l.stats as RolledStat[]) ?? [],
        upgrades: l.upgrades ?? {},
        investedUpgradeFc: l.investedUpgradeFc ?? 0,
        obtainedAt: l.createdAt,
        source: 'marketplace',
      },
      hpPct: 100,
      active: false,
      refundFc,
      onEquip: () => {},
    };
  }
  if (l.kind === 'braid') {
    const spec = BRAIDS.find((b) => b.id === l.baseId);
    if (!spec) return null;
    return {
      kind: 'braid',
      spec,
      instance: {
        instanceId: l.id,
        baseId: l.baseId,
        rarity: l.rarity ?? 'basic',
        setId: l.setId,
        mythicPerkId: l.mythicPerkId as MythicBraidPerkId | undefined,
        stats: (l.stats as RolledBraidStat[]) ?? [],
        maxLengthM: l.maxLengthM ?? spec.spoolLengthM,
        remainingLengthM: l.remainingLengthM ?? spec.spoolLengthM,
        obtainedAt: l.createdAt,
        source: 'marketplace',
      },
      active: false,
      refundFc,
      onEquip: () => {},
    };
  }
  if (l.kind === 'leader') {
    const spec = LEADERS.find((x) => x.id === l.baseId);
    if (!spec) return null;
    return {
      kind: 'leader',
      spec,
      instance: {
        instanceId: l.id,
        baseId: l.baseId,
        kind: 'leader',
        rarity: l.rarity ?? 'basic',
        stats: (l.stats as RolledTerminalStat[]) ?? [],
        qty: l.qty,
        durability: l.durability ?? 100,
        obtainedAt: l.createdAt,
        source: 'marketplace',
      },
      qty: l.qty,
      durability: l.durability ?? 100,
      active: false,
      refundFc,
      onEquip: () => {},
    };
  }
  if (l.kind === 'rig') {
    const spec = RIGS.find((x) => x.id === l.baseId);
    if (!spec) return null;
    return {
      kind: 'rig',
      spec,
      instance: {
        instanceId: l.id,
        baseId: l.baseId,
        kind: 'rig',
        rarity: l.rarity ?? 'basic',
        stats: (l.stats as RolledTerminalStat[]) ?? [],
        qty: l.qty,
        durability: l.durability ?? 100,
        weightId: l.weightId,
        weightG: l.weightG,
        obtainedAt: l.createdAt,
        source: 'marketplace',
      },
      qty: l.qty,
      durability: l.durability ?? 100,
      active: false,
      refundFc,
      onEquip: () => {},
    };
  }
  const spec = LURES.find((x) => x.id === l.baseId);
  if (!spec) return null;
  return {
    kind: 'lure',
    spec,
    stack: {
      lureId: l.baseId,
      colorId: l.colorId ?? spec.defaultColorId,
      qty: l.qty,
      durability: 100,
      rarity: l.rarity ?? 'basic',
      setId: l.setId,
      stats: (l.stats as RolledLureStat[]) ?? [],
    },
    active: false,
    refundFc,
    onEquip: () => {},
  };
}

interface MarketplaceModalProps {
  profile: PlayerProfile;
  initialTab?: MarketplaceTab;
  busy?: boolean;
  claimedNotice?: { count: number; totalCoins: number } | null;
  onDismissClaimedNotice?: () => void;
  onBuyListing: (listing: MarketplaceListing) => Promise<boolean>;
  onCancelListing: (listing: MarketplaceListing) => Promise<boolean>;
  onListOnMarketplace?: (params: MarketplaceListParams) => Promise<boolean>;
  incomingOffersCount?: number;
  onCreateTradeOffer?: (params: {
    listing: MarketplaceListing;
    items: TradeOfferItemPick[];
    offeredFc: number;
  }) => Promise<boolean>;
  onAcceptTradeOffer?: (offer: MarketplaceTradeOffer) => Promise<boolean>;
  onDeclineTradeOffer?: (offer: MarketplaceTradeOffer) => Promise<boolean>;
  onCancelTradeOffer?: (offer: MarketplaceTradeOffer) => Promise<boolean>;
  onClaimSales: () => Promise<void>;
  onClose: () => void;
}

function renderListingStatLabel(
  kind: MarketplaceListing['kind'],
  stat: RolledStat | RolledBraidStat | RolledLureStat | RolledTerminalStat,
  lang: 'en' | 'ru' | 'ka'
): string {
  if (kind === 'braid') return formatBraidStatLabel(stat as RolledBraidStat, lang);
  if (kind === 'lure') return formatLureStatLabel(stat as RolledLureStat, lang);
  if (kind === 'leader' || kind === 'rig') {
    return formatTerminalStatLabel(stat as RolledTerminalStat, lang);
  }
  return formatStatLabel(stat as RolledStat, lang);
}

export const MarketplaceModal: React.FC<MarketplaceModalProps> = ({
  profile,
  initialTab = 'market',
  busy = false,
  claimedNotice,
  onDismissClaimedNotice,
  onBuyListing,
  onCancelListing,
  onListOnMarketplace,
  incomingOffersCount = 0,
  onCreateTradeOffer,
  onAcceptTradeOffer,
  onDeclineTradeOffer,
  onCancelTradeOffer,
  onClaimSales,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const [tab, setTab] = useState<MarketplaceTab>(initialTab);
  const [offersSubtab, setOffersSubtab] = useState<'incoming' | 'sent'>('incoming');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeListings, setActiveListings] = useState<MarketplaceListing[]>([]);
  const [marketCursor, setMarketCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMoreMarket, setHasMoreMarket] = useState(false);
  const [myActive, setMyActive] = useState<MarketplaceListing[]>([]);
  const [history, setHistory] = useState<MarketplaceListing[]>([]);
  const [incomingOffers, setIncomingOffers] = useState<MarketplaceTradeOffer[]>([]);
  const [sentOffers, setSentOffers] = useState<MarketplaceTradeOffer[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | MarketplaceItemKind>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | 'mythic' | 'set' | 'unique' | 'rare' | 'uncommon' | 'basic'>('all');
  const [confirmBuy, setConfirmBuy] = useState<MarketplaceListing | null>(null);
  const [tradeDraftListing, setTradeDraftListing] = useState<MarketplaceListing | null>(null);
  const [confirmAcceptOffer, setConfirmAcceptOffer] = useState<MarketplaceTradeOffer | null>(null);
  const [inspectItem, setInspectItem] = useState<InspectableInventoryItem | null>(null);
  const [listingDraft, setListingDraft] = useState<ListableInventoryItem | null>(null);
  const [listingPriceInput, setListingPriceInput] = useState<string>('');
  const [listingTradeOnly, setListingTradeOnly] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [marketRes, mineRes, offersRes] = await Promise.all([
        fetchActiveMarketplaceListingsPage({ pageSize: MARKET_PAGE_SIZE }),
        fetchPlayerMarketplaceHistory(profile.playerId),
        fetchPlayerTradeOffers(profile.playerId),
      ]);
      setActiveListings(marketRes.items);
      setMarketCursor(marketRes.nextCursor);
      setHasMoreMarket(marketRes.hasMore);
      setMyActive(mineRes.myActive);
      setHistory(mineRes.history);
      setIncomingOffers(offersRes.incoming);
      setSentOffers(offersRes.sent);
      if (marketRes.error) {
        setLoadError(marketRes.error);
      }
    } finally {
      setLoading(false);
    }
  }, [profile.playerId]);

  const loadMoreMarket = useCallback(async () => {
    if (loadingMore || !hasMoreMarket || !marketCursor) return;
    setLoadingMore(true);
    try {
      const page = await fetchActiveMarketplaceListingsPage({
        pageSize: MARKET_PAGE_SIZE,
        cursor: marketCursor,
      });
      if (page.error) {
        setLoadError(page.error);
        return;
      }
      setActiveListings((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        const merged = [...prev];
        for (const item of page.items) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setMarketCursor(page.nextCursor);
      setHasMoreMarket(page.hasMore);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMoreMarket, marketCursor]);

  useEffect(() => {
    onClaimSales().finally(() => {
      loadAll();
    });
  }, [onClaimSales, loadAll]);

  const searchTokens = useMemo(() => normalizeSearchTokens(searchQuery), [searchQuery]);

  const filteredMarket = useMemo(() => {
    return activeListings.filter((l) => {
      if (kindFilter !== 'all' && l.kind !== kindFilter) return false;
      if (rarityFilter !== 'all' && l.rarity !== rarityFilter) return false;
      if (searchTokens.length === 0) return true;
      const hay = buildMarketplaceSearchText({
        kind: l.kind,
        itemName: l.itemName,
        subtitle: l.subtitle,
        sellerName: l.sellerName,
        rarity: l.setId ? 'set' : l.rarity,
        setId: l.setId,
        mythicPerkId: l.mythicPerkId,
        stats: l.stats,
        upgrades: l.upgrades,
        lang,
      });
      return matchesAllTokens(hay, searchTokens);
    });
  }, [activeListings, kindFilter, rarityFilter, searchTokens, lang]);

  const listableInventory = useMemo<ListableInventoryItem[]>(() => {
    const out: ListableInventoryItem[] = [];
    const presetKeys = getPresetUsedKeys(profile);
    for (const inst of profile.rodInstances ?? []) {
      const spec = RODS.find((r) => r.id === inst.baseId);
      if (!spec) continue;
      const rMult = RARITY_META[inst.rarity ?? 'basic']?.sellMult ?? 1;
      out.push({
        key: `rod_${inst.instanceId}`,
        kind: 'rod',
        baseId: inst.baseId,
        instanceOrStackKey: inst.instanceId,
        itemName: spec.name,
        subtitle: `${spec.brand} · ${spec.variantLabel}`,
        rarity: inst.rarity ?? 'basic',
        setId: inst.setId,
        mythicPerkId: inst.mythicPerkId,
        qty: 1,
        suggestedPriceFc: Math.max(50, Math.round(spec.priceFc * rMult)),
        stats: inst.stats ?? [],
        upgradeCount: Object.keys(inst.upgrades ?? {}).length,
        locked: isItemLocked(profile, 'rod', inst.instanceId),
        inPreset: presetKeys.has(makeItemLockKey('rod', inst.instanceId)),
        visualSpec: { kind: 'rod', spec, instance: inst },
      });
    }
    for (const inst of profile.reelInstances ?? []) {
      const spec = REELS.find((r) => r.id === inst.baseId);
      if (!spec) continue;
      const rMult = RARITY_META[inst.rarity ?? 'basic']?.sellMult ?? 1;
      out.push({
        key: `reel_${inst.instanceId}`,
        kind: 'reel',
        baseId: inst.baseId,
        instanceOrStackKey: inst.instanceId,
        itemName: spec.name,
        subtitle: `${spec.brand} · Size ${spec.size}`,
        rarity: inst.rarity ?? 'basic',
        setId: inst.setId,
        mythicPerkId: inst.mythicPerkId,
        qty: 1,
        suggestedPriceFc: Math.max(50, Math.round(spec.priceFc * rMult)),
        stats: inst.stats ?? [],
        upgradeCount: Object.keys(inst.upgrades ?? {}).length,
        locked: isItemLocked(profile, 'reel', inst.instanceId),
        inPreset: presetKeys.has(makeItemLockKey('reel', inst.instanceId)),
        visualSpec: { kind: 'reel', spec, instance: inst },
      });
    }
    for (const inst of profile.braidInstances ?? []) {
      const spec = BRAIDS.find((b) => b.id === inst.baseId);
      if (!spec) continue;
      const rMult = RARITY_META[inst.rarity ?? 'basic']?.sellMult ?? 1;
      out.push({
        key: `braid_${inst.instanceId}`,
        kind: 'braid',
        baseId: inst.baseId,
        instanceOrStackKey: inst.instanceId,
        itemName: `${spec.brand} ${spec.label}`,
        subtitle: `PE #${spec.pe} · ${spec.breakKg}kg · ${Math.round(inst.remainingLengthM)}/${inst.maxLengthM}m`,
        rarity: inst.rarity ?? 'basic',
        setId: inst.setId,
        mythicPerkId: inst.mythicPerkId,
        qty: 1,
        suggestedPriceFc: Math.max(40, Math.round(spec.priceFc * rMult)),
        stats: inst.stats ?? [],
        upgradeCount: 0,
        locked: isItemLocked(profile, 'braid', inst.instanceId),
        inPreset: presetKeys.has(makeItemLockKey('braid', inst.instanceId)),
        visualSpec: { kind: 'braid', spec },
      });
    }
    for (const st of getOwnedLureStacks(profile)) {
      const spec = LURES.find((l) => l.id === st.lureId);
      if (!spec || st.qty <= 0) continue;
      const col = getLureColorById(st.colorId, spec.category);
      const rMult = RARITY_META[st.rarity ?? 'basic']?.sellMult ?? 1;
      const sKey = st.stackKey ?? `${st.lureId}::${st.colorId}`;
      out.push({
        key: `lure_${sKey}`,
        kind: 'lure',
        baseId: st.lureId,
        instanceOrStackKey: sKey,
        colorId: st.colorId,
        itemName: spec.name,
        subtitle: `${col.name} · ${spec.category}`,
        rarity: st.rarity ?? 'basic',
        setId: st.setId,
        qty: st.qty,
        suggestedPriceFc: Math.max(25, Math.round(spec.priceFc * rMult)),
        stats: st.stats ?? [],
        upgradeCount: 0,
        locked: isItemLocked(profile, 'lure', sKey),
        inPreset: presetKeys.has(makeItemLockKey('lure', sKey)),
        visualSpec: { kind: 'lure', spec, colorId: st.colorId },
      });
    }
    for (const inst of profile.leaderInstances ?? []) {
      if (inst.qty <= 0 || inst.baseId === 'none') continue;
      const spec = LEADERS.find((l) => l.id === inst.baseId);
      if (!spec) continue;
      const rMult = RARITY_META[inst.rarity ?? 'basic']?.sellMult ?? 1;
      const indMult =
        isMythicTerminalInstance(inst) || hasTerminalStat(inst.stats, 'term_indestructible')
          ? 1.4
          : 1;
      out.push({
        key: `leader_${inst.instanceId}`,
        kind: 'leader',
        baseId: inst.baseId,
        instanceOrStackKey: inst.instanceId,
        itemName: spec.name,
        subtitle: `${spec.breakKg}kg · ${spec.diameterMm}mm · ×${inst.qty}`,
        rarity: inst.rarity ?? 'basic',
        qty: inst.qty,
        suggestedPriceFc: Math.max(
          20,
          Math.round((spec.priceFc / Math.max(1, spec.packSize)) * inst.qty * rMult * indMult)
        ),
        stats: inst.stats ?? [],
        upgradeCount: 0,
        locked: isItemLocked(profile, 'leader', inst.instanceId),
        inPreset: presetKeys.has(makeItemLockKey('leader', inst.instanceId)),
        visualSpec: { kind: 'leader', spec },
      });
    }
    for (const inst of profile.rigInstances ?? []) {
      if (inst.qty <= 0 || inst.baseId === 'direct') continue;
      const spec = RIGS.find((r) => r.id === inst.baseId);
      if (!spec) continue;
      const rMult = RARITY_META[inst.rarity ?? 'basic']?.sellMult ?? 1;
      const indMult =
        isMythicTerminalInstance(inst) || hasTerminalStat(inst.stats, 'term_indestructible')
          ? 1.4
          : 1;
      out.push({
        key: `rig_${inst.instanceId}`,
        kind: 'rig',
        baseId: inst.baseId,
        instanceOrStackKey: inst.instanceId,
        itemName: spec.name,
        subtitle: `${inst.weightG && inst.weightG > 0 ? `${inst.weightG}g · ` : ''}×${inst.qty}`,
        rarity: inst.rarity ?? 'basic',
        qty: inst.qty,
        suggestedPriceFc: Math.max(
          20,
          Math.round((spec.priceFc / Math.max(1, spec.packSize)) * inst.qty * rMult * indMult)
        ),
        stats: inst.stats ?? [],
        upgradeCount: 0,
        locked: isItemLocked(profile, 'rig', inst.instanceId),
        inPreset: presetKeys.has(makeItemLockKey('rig', inst.instanceId)),
        visualSpec: { kind: 'rig', spec },
      });
    }
    return out;
  }, [profile]);

  const filteredSellItems = useMemo(() => {
    return listableInventory.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (rarityFilter !== 'all' && item.rarity !== rarityFilter) return false;
      if (searchTokens.length === 0) return true;
      const hay = buildMarketplaceSearchText({
        kind: item.kind,
        itemName: item.itemName,
        subtitle: item.subtitle,
        rarity: item.setId ? 'set' : item.rarity,
        setId: item.setId,
        mythicPerkId: item.mythicPerkId,
        stats: item.stats,
        lang,
      });
      return matchesAllTokens(hay, searchTokens);
    });
  }, [listableInventory, kindFilter, rarityFilter, searchTokens, lang]);

  const openListDialog = (item: ListableInventoryItem) => {
    setListingDraft(item);
    setListingPriceInput(String(item.suggestedPriceFc));
    setListingTradeOnly(false);
  };

  const handleConfirmList = async () => {
    if (!listingDraft || !onListOnMarketplace || busy || actingId) return;
    if (!listingTradeOnly) {
      const parsedPrice = Math.round(Number(listingPriceInput));
      if (!Number.isFinite(parsedPrice) || parsedPrice < 10 || parsedPrice > 5_000_000) return;
    }
    const finalPrice = listingTradeOnly ? 0 : Math.round(Number(listingPriceInput));
    setActingId(listingDraft.key);
    try {
      const ok = await onListOnMarketplace({
        kind: listingDraft.kind,
        baseId: listingDraft.baseId,
        instanceOrStackKey: listingDraft.instanceOrStackKey,
        colorId: listingDraft.colorId,
        priceFc: finalPrice,
        tradeOnly: listingTradeOnly || undefined,
      });
      if (ok) {
        setListingDraft(null);
        setTab('mine');
        await loadAll();
      }
    } finally {
      setActingId(null);
    }
  };

  const handleConfirmBuy = async () => {
    if (!confirmBuy || busy || actingId) return;
    const target = confirmBuy;
    setActingId(target.id);
    try {
      const ok = await onBuyListing(target);
      if (ok) {
        setConfirmBuy(null);
        await loadAll();
      }
    } finally {
      setActingId(null);
    }
  };

  const handleCancel = async (listing: MarketplaceListing) => {
    if (busy || actingId) return;
    setActingId(listing.id);
    try {
      await onCancelListing(listing);
      await loadAll();
    } finally {
      setActingId(null);
    }
  };

  const renderListingCard = (listing: MarketplaceListing, mode: 'market' | 'mine' | 'history') => {
    const effRarity = listing.setId ? 'set' : listing.rarity ?? 'basic';
    const rMeta = RARITY_META[effRarity] ?? RARITY_META.basic;
    const isMine = listing.sellerId === profile.playerId;
    const isTradeOnly = Boolean(listing.tradeOnly) || listing.priceFc <= 0;
    const canAfford = !isTradeOnly && profile.coins >= listing.priceFc;
    const setDef = getGearSetDef(listing.setId);
    const visualSpec = buildVisualSpecFromSnapshot(listing);
    const isSellerHistory = mode === 'history' && listing.sellerId === profile.playerId;
    const isBuyerHistory = mode === 'history' && listing.buyerId === profile.playerId;

    return (
      <div
        key={listing.id}
        className={`market-card rarity-${effRarity}`}
        style={
          effRarity === 'set'
            ? undefined
            : {
                borderColor: rMeta.borderColor,
                background: rMeta.bgTint,
              }
        }
      >
        <div className="market-card-top">
          {visualSpec && (
            <ItemThumbnail
              item={visualSpec}
              accentColor={setDef?.accentColor ?? rMeta.color}
              size="sm"
            />
          )}
          <div className="market-card-title-col">
            <div className="market-card-badges">
              <span className="market-kind-pill">
                {listing.kind === 'rod'
                  ? t('mkt.kindRod')
                  : listing.kind === 'reel'
                  ? t('mkt.kindReel')
                  : listing.kind === 'braid'
                  ? t('mkt.kindBraid')
                  : listing.kind === 'leader'
                  ? t('mkt.kindLeader')
                  : listing.kind === 'rig'
                  ? t('mkt.kindRig')
                  : t('mkt.kindLure')}
              </span>
              <span
                className={`rarity-pill rarity-${effRarity}`}
                style={
                  effRarity === 'set'
                    ? undefined
                    : {
                        color: rMeta.color,
                        borderColor: rMeta.borderColor,
                        background: 'rgba(10,12,20,0.45)',
                      }
                }
              >
                {listing.setId ? translateRarity('set', lang) : translateRarity(listing.rarity, lang)}
              </span>
              {setDef && (
                <span className="set-name-pill iridescent">
                  {setDef.shortName}
                </span>
              )}
              {listing.qty > 1 && <span className="market-qty-pill">×{listing.qty}</span>}
            </div>
            <strong className="market-item-name">{listing.itemName}</strong>
            <span className="market-item-sub">{listing.subtitle}</span>
          </div>
          <div className="market-price-col">
            {isTradeOnly ? (
              <strong className="market-price trade-only">
                <ArrowLeftRight size={12} strokeWidth={2.1} /> {t('mkt.tradesOnly')}
              </strong>
            ) : (
              <strong className="market-price">
                <Coins size={13} strokeWidth={2} /> {listing.priceFc.toLocaleString()}
              </strong>
            )}
            <span className="market-seller">
              {mode === 'history'
                ? listing.status === 'cancelled'
                  ? t('mkt.removed')
                  : isSellerHistory
                  ? `${t('mkt.soldTo')} ${listing.buyerName ?? t('mkt.angler')}`
                  : isBuyerHistory
                  ? `${t('mkt.boughtFrom')} ${listing.sellerName}`
                  : ''
                : isMine
                ? t('mkt.yourListing')
                : listing.sellerName}
            </span>
          </div>
        </div>

        {((listing.stats && listing.stats.length > 0) || Boolean(listing.mythicPerkId)) && (() => {
          const termMythicId =
            listing.kind === 'rig' || listing.kind === 'leader'
              ? getMythicStatId(listing.stats)
              : null;
          const mythicId: AnyMythicPerkId | null = listing.mythicPerkId ?? termMythicId;
          const mythicLoc = mythicId
            ? getLocalizedMythicPerk(mythicId, lang)
            : null;
          return (
            <>
              <div className="rpg-stat-chips" style={{ marginTop: 6 }}>
                {listing.mythicPerkId && mythicLoc && (
                  <span
                    className={`rpg-stat-chip mythic-stat ${
                      searchTokens.length > 0 &&
                      (textMatchesAnyToken(mythicLoc.label, searchTokens) ||
                        textMatchesAnyToken(getLocalizedMythicPerk(listing.mythicPerkId, 'en').label, searchTokens))
                        ? 'search-hit'
                        : ''
                    }`}
                  >
                    <Sparkles size={9} strokeWidth={2} />
                    {mythicLoc.label}
                  </span>
                )}
                {(listing.stats ?? []).map((st, idx) => {
                  const tier = getBonusHighlightTier(listing.kind, st.id);
                  const isMythic = tier === 'mythic' || Boolean(termMythicId && st.id === termMythicId);
                  const isExtraRare = !isMythic && tier === 'extra_rare';
                  const lbl = renderListingStatLabel(listing.kind, st, lang);
                  const isHit =
                    searchTokens.length > 0 &&
                    (textMatchesAnyToken(lbl, searchTokens) ||
                      textMatchesAnyToken(renderListingStatLabel(listing.kind, st, 'en'), searchTokens));
                  return (
                    <span
                      key={`${listing.id}_${idx}`}
                      className={`rpg-stat-chip ${isMythic ? 'mythic-stat' : isExtraRare ? 'extra-rare' : ''} ${isHit ? 'search-hit' : ''}`}
                    >
                      {(isMythic || isExtraRare) && <Sparkles size={9} strokeWidth={2} />}
                      {lbl}
                    </span>
                  );
                })}
              </div>
              {mythicLoc && (
                <p className="mythic-inline-desc">{mythicLoc.desc}</p>
              )}
            </>
          );
        })()}

        {listing.upgrades && Object.keys(listing.upgrades).length > 0 && (
          <div className="market-upgrade-note">
            <Sparkles size={10} /> {t('mkt.upgradesInstalled', { n: Object.keys(listing.upgrades).length })}
          </div>
        )}

        <div className="market-card-foot">
          <span className="market-time">
            {new Date(listing.soldAt ?? listing.createdAt).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>

          {mode === 'market' && !isMine && (
            <div className="market-card-actions">
              <button
                type="button"
                className="btn-icon-sm"
                style={{ width: 32, height: 32 }}
                title="Inspect 3D"
                aria-label="Inspect 3D"
                onClick={() => {
                  const insp = buildInspectableFromListing(listing);
                  if (insp) setInspectItem(insp);
                }}
              >
                <Info size={13} />
              </button>
              {onCreateTradeOffer && (
                <button
                  type="button"
                  className="market-trade-btn"
                  disabled={busy || actingId === listing.id}
                  onClick={() => setTradeDraftListing(listing)}
                >
                  <ArrowLeftRight size={12} /> {t('mkt.offerTrade')}
                </button>
              )}
              {!isTradeOnly && (
                <button
                  type="button"
                  className="btn-gold-pill market-buy-btn"
                  disabled={!canAfford || busy || actingId === listing.id}
                  onClick={() => setConfirmBuy(listing)}
                >
                  {actingId === listing.id ? (
                    <Loader2 size={13} className="spin" />
                  ) : (
                    <ShoppingBag size={13} />
                  )}{' '}
                  {canAfford ? t('mkt.buy') : t('mkt.needFc')}
                </button>
              )}
            </div>
          )}

          {mode === 'market' && isMine && (
            <button
              type="button"
              className="btn-ghost market-remove-btn"
              disabled={busy || actingId === listing.id}
              onClick={() => handleCancel(listing)}
            >
              <Trash2 size={12} /> {t('mkt.remove')}
            </button>
          )}

          {mode === 'mine' && (
            <button
              type="button"
              className="btn-ghost market-remove-btn"
              disabled={busy || actingId === listing.id}
              onClick={() => handleCancel(listing)}
            >
              {actingId === listing.id ? (
                <Loader2 size={12} className="spin" />
              ) : (
                <Trash2 size={12} />
              )}{' '}
              {t('mkt.removeReturn')}
            </button>
          )}

          {mode === 'history' && (
            <span
              className={`market-status-tag ${
                listing.status === 'cancelled'
                  ? 'cancelled'
                  : isSellerHistory
                  ? 'sold'
                  : 'bought'
              }`}
            >
              {listing.status === 'cancelled'
                ? t('mkt.cancelled')
                : listing.tradedViaOfferId || isTradeOnly
                ? t('mkt.traded')
                : isSellerHistory
                ? `+${listing.priceFc.toLocaleString()} FC`
                : `-${listing.priceFc.toLocaleString()} FC`}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card marketplace-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="market-head-title">
            <Store size={18} strokeWidth={1.9} className="text-gold" />
            <div>
              <h2>{t('mkt.title')}</h2>
              <span className="modal-sub">
                {t('mkt.subtitle')} · <strong>{profile.coins.toLocaleString()} FC</strong>
              </span>
            </div>
          </div>
          <div className="market-head-actions">
            <button
              type="button"
              className="btn-icon-sm"
              onClick={() => loadAll()}
              disabled={loading}
              aria-label="Refresh"
            >
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
            </button>
            <button type="button" className="btn-icon-sm" onClick={onClose} aria-label={t('common.close')}>
              <X size={15} />
            </button>
          </div>
        </div>

        {claimedNotice && claimedNotice.count > 0 && (
          <div className="market-claimed-banner">
            <PackageCheck size={15} />
            <span>
              {t('mkt.claimedBanner', {
                count: claimedNotice.count,
                coins: claimedNotice.totalCoins.toLocaleString(),
              })}
            </span>
            {onDismissClaimedNotice && (
              <button type="button" onClick={onDismissClaimedNotice} aria-label="Dismiss">
                <X size={13} />
              </button>
            )}
          </div>
        )}

        {(() => {
          const pendingIncomingLive = Math.max(
            incomingOffers.filter((o) => o.status === 'pending').length,
            loading ? incomingOffersCount : 0
          );
          return (
            <div className="market-tabs" role="tablist">
              <button
                type="button"
                className={`market-tab ${tab === 'market' ? 'active' : ''}`}
                onClick={() => setTab('market')}
              >
                <Store size={13} /> {t('mkt.tabMarket')}
                <span className="market-tab-badge">{activeListings.length}</span>
              </button>
              <button
                type="button"
                className={`market-tab ${tab === 'offers' ? 'active' : ''} ${
                  pendingIncomingLive > 0 ? 'has-pending' : ''
                }`}
                onClick={() => setTab('offers')}
              >
                <ArrowLeftRight size={13} /> {t('mkt.tabOffers')}
                {pendingIncomingLive > 0 ? (
                  <span className="market-tab-badge pending">{pendingIncomingLive}</span>
                ) : (
                  <span className="market-tab-badge">
                    {incomingOffers.length + sentOffers.length}
                  </span>
                )}
              </button>
              {onListOnMarketplace && (
                <button
                  type="button"
                  className={`market-tab ${tab === 'sell' ? 'active' : ''}`}
                  onClick={() => setTab('sell')}
                >
                  <PlusCircle size={13} /> {t('mkt.tabList')}
                </button>
              )}
              <button
                type="button"
                className={`market-tab ${tab === 'mine' ? 'active' : ''}`}
                onClick={() => setTab('mine')}
              >
                <ShoppingBag size={13} /> {t('mkt.tabMine')}
                <span className="market-tab-badge">{myActive.length}</span>
              </button>
              <button
                type="button"
                className={`market-tab ${tab === 'history' ? 'active' : ''}`}
                onClick={() => setTab('history')}
              >
                <History size={13} /> {t('mkt.tabHistory')}
              </button>
            </div>
          );
        })()}

        {(tab === 'market' || tab === 'sell') && (
          <div className="market-filters">
            <div className="market-search-box">
              <Search size={13} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('mkt.searchPlaceholder')}
              />
            </div>
            <div className="market-filter-pills" role="group" aria-label="Filter by type">
              {(['all', 'rod', 'reel', 'braid', 'leader', 'rig', 'lure'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`pill-btn ${kindFilter === k ? 'active' : ''}`}
                  onClick={() => setKindFilter(k)}
                >
                  {k === 'all'
                    ? t('mkt.all')
                    : k === 'rod'
                    ? t('mkt.kindRod')
                    : k === 'reel'
                    ? t('mkt.kindReel')
                    : k === 'braid'
                    ? t('mkt.kindBraid')
                    : k === 'leader'
                    ? t('mkt.kindLeader')
                    : k === 'rig'
                    ? t('mkt.kindRig')
                    : t('mkt.kindLure')}
                </button>
              ))}
            </div>
            <div className="market-filter-pills rarity-row" role="group" aria-label="Filter by rarity">
              {(['all', 'mythic', 'set', 'unique', 'rare'] as const).map((r) => (
                <button
                  key={`rar_${r}`}
                  type="button"
                  className={`pill-btn ${rarityFilter === r ? 'active' : ''}`}
                  onClick={() => setRarityFilter(r)}
                >
                  {r === 'all' ? t('mkt.anyRarity') : translateRarity(r, lang)}
                </button>
              ))}
            </div>
          </div>
        )}

        {loadError && (
          <div className="rpg-feedback err" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span>{loadError}</span>
            <button type="button" className="btn-ghost" style={{ minHeight: 28, padding: '2px 10px', fontSize: '0.68rem' }} onClick={() => loadAll()}>
              Retry
            </button>
          </div>
        )}

        <div className="market-list-scroll">
          {loading ? (
            <div className="market-empty">
              <Loader2 size={20} className="spin" />
              <span>{t('mkt.loading')}</span>
            </div>
          ) : tab === 'market' ? (
            filteredMarket.length === 0 ? (
              <div className="market-empty">
                <Store size={24} />
                <span>{t('mkt.emptyMarket')}</span>
              </div>
            ) : (
              <>
                {filteredMarket.map((l) => renderListingCard(l, 'market'))}
                {hasMoreMarket && (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ width: '100%', marginTop: 8, minHeight: 38 }}
                    disabled={loadingMore}
                    onClick={loadMoreMarket}
                  >
                    {loadingMore ? (
                      <>
                        <Loader2 size={13} className="spin" /> {t('mkt.loading')}
                      </>
                    ) : (
                      t('mkt.loadMore')
                    )}
                  </button>
                )}
              </>
            )
          ) : tab === 'offers' ? (
            (() => {
              const pendingIn = incomingOffers.filter((o) => o.status === 'pending').length;
              const list = offersSubtab === 'incoming' ? incomingOffers : sentOffers;
              const renderOfferStatus = (st: MarketplaceTradeOffer['status']) => {
                const cls =
                  st === 'pending'
                    ? 'pending'
                    : st === 'accepted'
                    ? 'accepted'
                    : st === 'declined'
                    ? 'declined'
                    : 'closed';
                const lbl =
                  st === 'pending'
                    ? t('mkt.statusPending')
                    : st === 'accepted'
                    ? t('mkt.statusAccepted')
                    : st === 'declined'
                    ? t('mkt.statusDeclined')
                    : t('mkt.statusClosed');
                return <span className={`offer-status-pill ${cls}`}>{lbl}</span>;
              };
              const kindLbl = (k: MarketplaceItemSnapshot['kind']) =>
                k === 'rod'
                  ? t('mkt.kindRod')
                  : k === 'reel'
                  ? t('mkt.kindReel')
                  : k === 'braid'
                  ? t('mkt.kindBraid')
                  : k === 'leader'
                  ? t('mkt.kindLeader')
                  : k === 'rig'
                  ? t('mkt.kindRig')
                  : t('mkt.kindLure');
              return (
                <>
                  <div className="offers-subtabs">
                    <button
                      type="button"
                      className={`offers-subtab ${offersSubtab === 'incoming' ? 'active' : ''}`}
                      onClick={() => setOffersSubtab('incoming')}
                    >
                      <Inbox size={13} /> {t('mkt.offersIncoming')} ({incomingOffers.length})
                      {pendingIn > 0 && (
                        <span className="market-tab-badge pending">{pendingIn}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      className={`offers-subtab ${offersSubtab === 'sent' ? 'active' : ''}`}
                      onClick={() => setOffersSubtab('sent')}
                    >
                      <Send size={13} /> {t('mkt.offersSent')} ({sentOffers.length})
                    </button>
                  </div>
                  {list.length === 0 ? (
                    <div className="market-empty">
                      <ArrowLeftRight size={24} />
                      <span>
                        {offersSubtab === 'incoming'
                          ? t('mkt.emptyIncoming')
                          : t('mkt.emptySent')}
                      </span>
                    </div>
                  ) : (
                    list.map((offer) => {
                      const tSnap = offer.listingSnapshot;
                      const tMeta = RARITY_META[tSnap.rarity ?? 'basic'] ?? RARITY_META.basic;
                      const tSet = getGearSetDef(tSnap.setId);
                      const isIn = offersSubtab === 'incoming';
                      const isPending = offer.status === 'pending';
                      const isActing = actingId === offer.id;
                      return (
                        <div
                          key={offer.id}
                          className={`offer-card ${isIn && isPending ? 'pending-in' : ''}`}
                        >
                          <div className="offer-card-head">
                            <div className="offer-who">
                              <strong>
                                {isIn
                                  ? `${t('mkt.from')} ${offer.offererName}`
                                  : `${t('mkt.to')} ${offer.sellerName}`}
                              </strong>
                              <span>
                                {new Date(offer.createdAt).toLocaleString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                                {isPending && (() => {
                                  const hrsLeft = Math.max(
                                    0,
                                    Math.ceil((offer.createdAt + TRADE_OFFER_TTL_MS - Date.now()) / 3600000)
                                  );
                                  return ` · ${hrsLeft}h left`;
                                })()}
                              </span>
                            </div>
                            {renderOfferStatus(offer.status)}
                          </div>

                          <div
                            className="offer-target-ref"
                            style={{ '--target-color': tMeta.color } as React.CSSProperties}
                          >
                            <div className="offer-ref-top">
                              <span>
                                {isIn ? t('mkt.forYourListing') : t('mkt.forListing')}
                              </span>
                              <span>
                                {offer.listingPriceFc <= 0
                                  ? `${t('mkt.tradesOnly')} · 20%: ${offer.listingDirectSellFc.toLocaleString()} FC`
                                  : `${t('mkt.askPrice')}: ${offer.listingPriceFc.toLocaleString()} FC · 20%: ${offer.listingDirectSellFc.toLocaleString()} FC`}
                              </span>
                            </div>
                            <div className="offer-ref-main">
                              <span className="market-kind-pill">{kindLbl(tSnap.kind)}</span>
                              <span
                                className={`rarity-pill rarity-${tSnap.setId ? 'set' : tSnap.rarity ?? 'basic'}`}
                                style={tSnap.setId ? undefined : { color: tMeta.color, borderColor: tMeta.borderColor }}
                              >
                                {tSnap.setId
                                  ? translateRarity('set', lang)
                                  : translateRarity(tSnap.rarity, lang)}
                              </span>
                              {tSet && (
                                <span className="set-name-pill iridescent">
                                  {tSet.shortName}
                                </span>
                              )}
                              <span>{tSnap.itemName}</span>
                            </div>
                          </div>

                          <div className="offer-bundle-box">
                            <div className="offer-ref-top">
                              <span>{isIn ? t('mkt.theyOffer') : t('mkt.youOffered')}</span>
                              <span>
                                {offer.offeredItems.length}{' '}
                                {offer.offeredItems.length === 1 ? 'item' : 'items'}
                              </span>
                            </div>
                            {offer.offeredItems.map((it, idx) => {
                              const iEffRarity = it.setId ? 'set' : it.rarity ?? 'basic';
                              const iMeta = RARITY_META[iEffRarity] ?? RARITY_META.basic;
                              const iSet = getGearSetDef(it.setId);
                              const upgCount = Object.keys(it.upgrades ?? {}).length;
                              const dsVal = it.directSellFc ?? getSnapshotDirectSellFc(it);
                              return (
                                <div key={`${offer.id}_it_${idx}`} className={`offer-bundle-item rarity-${iEffRarity}`}>
                                  <div className="offer-bundle-left">
                                    <div className="market-card-badges">
                                      <span className="market-kind-pill">{kindLbl(it.kind)}</span>
                                      <span
                                        className={`rarity-pill rarity-${iEffRarity}`}
                                        style={iEffRarity === 'set' ? undefined : { color: iMeta.color, borderColor: iMeta.borderColor }}
                                      >
                                        {it.setId
                                          ? translateRarity('set', lang)
                                          : translateRarity(it.rarity, lang)}
                                      </span>
                                      {iSet && (
                                        <span className="set-name-pill iridescent">
                                          {iSet.shortName}
                                        </span>
                                      )}
                                      {upgCount > 0 && (
                                        <span className="market-qty-pill">+{upgCount}/5</span>
                                      )}
                                      {it.qty > 1 && (
                                        <span className="market-qty-pill">×{it.qty}</span>
                                      )}
                                    </div>
                                    <strong className="offer-bundle-name">{it.itemName}</strong>
                                    {((it.stats && it.stats.length > 0) || Boolean(it.mythicPerkId)) && (() => {
                                      const termMythicId =
                                        it.kind === 'rig' || it.kind === 'leader'
                                          ? getMythicStatId(it.stats)
                                          : null;
                                      const mythicId: AnyMythicPerkId | null = it.mythicPerkId ?? termMythicId;
                                      const mythicLoc = mythicId
                                        ? getLocalizedMythicPerk(mythicId, lang)
                                        : null;
                                      return (
                                        <>
                                          <div className="rpg-stat-chips">
                                            {it.mythicPerkId && mythicLoc && (
                                              <span className="rpg-stat-chip mythic-stat">
                                                <Sparkles size={9} strokeWidth={2} />
                                                {mythicLoc.label}
                                              </span>
                                            )}
                                            {(it.stats ?? []).map((st, sIdx) => {
                                              const tier = getBonusHighlightTier(it.kind, st.id);
                                              const isMythic =
                                                tier === 'mythic' ||
                                                Boolean(termMythicId && st.id === termMythicId);
                                              const isExtraRare =
                                                !isMythic && tier === 'extra_rare';
                                              return (
                                                <span
                                                  key={`${offer.id}_it_${idx}_s_${sIdx}`}
                                                  className={`rpg-stat-chip ${isMythic ? 'mythic-stat' : isExtraRare ? 'extra-rare' : ''}`}
                                                >
                                                  {(isMythic || isExtraRare) && (
                                                    <Sparkles size={9} strokeWidth={2} />
                                                  )}
                                                  {renderListingStatLabel(it.kind, st, lang)}
                                                </span>
                                              );
                                            })}
                                          </div>
                                          {mythicLoc && (
                                            <p className="mythic-inline-desc">{mythicLoc.desc}</p>
                                          )}
                                        </>
                                      );
                                    })()}
                                  </div>
                                  <span className="trade-direct-pill">
                                    20%: {dsVal.toLocaleString()}
                                  </span>
                                </div>
                              );
                            })}
                            {offer.offeredFc > 0 && (
                              <div className="offer-fc-chip">
                                <Coins size={13} strokeWidth={2.2} /> +
                                {offer.offeredFc.toLocaleString()} Fish Coins
                              </div>
                            )}
                          </div>

                          <div className="offer-total-bar">
                            <span>{t('mkt.totalDirectValue')}</span>
                            <strong>
                              {offer.totalOfferedDirectSellFc.toLocaleString()} FC
                              {offer.offeredFc > 0
                                ? ` + ${offer.offeredFc.toLocaleString()} FC`
                                : ''}
                            </strong>
                          </div>

                          {isIn && isPending && onAcceptTradeOffer && onDeclineTradeOffer && (
                            <div className="offer-card-actions">
                              <button
                                type="button"
                                className="btn-ghost offer-decline-btn"
                                disabled={isActing || busy}
                                onClick={async () => {
                                  setActingId(offer.id);
                                  try {
                                    await onDeclineTradeOffer(offer);
                                    await loadAll();
                                  } finally {
                                    setActingId(null);
                                  }
                                }}
                              >
                                {t('mkt.decline')}
                              </button>
                              <button
                                type="button"
                                className="btn-gold-pill offer-accept-btn"
                                disabled={isActing || busy}
                                onClick={() => setConfirmAcceptOffer(offer)}
                              >
                                {isActing ? (
                                  <Loader2 size={13} className="spin" />
                                ) : (
                                  <Check size={13} />
                                )}{' '}
                                {t('mkt.acceptTrade')}
                              </button>
                            </div>
                          )}

                          {!isIn && isPending && onCancelTradeOffer && (
                            <div className="offer-card-actions single">
                              <button
                                type="button"
                                className="btn-ghost offer-decline-btn"
                                disabled={isActing || busy}
                                onClick={async () => {
                                  setActingId(offer.id);
                                  try {
                                    await onCancelTradeOffer(offer);
                                    await loadAll();
                                  } finally {
                                    setActingId(null);
                                  }
                                }}
                              >
                                {isActing ? (
                                  <Loader2 size={12} className="spin" />
                                ) : (
                                  <Trash2 size={12} />
                                )}{' '}
                                {t('mkt.withdrawOffer')}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </>
              );
            })()
          ) : tab === 'sell' ? (
            filteredSellItems.length === 0 ? (
              <div className="market-empty">
                <Tag size={24} />
                <span>No matching items in your inventory to list.</span>
              </div>
            ) : (
              filteredSellItems.map((item) => {
                const effRarity = item.setId ? 'set' : item.rarity ?? 'basic';
                const rMeta = RARITY_META[effRarity] ?? RARITY_META.basic;
                const setDef = getGearSetDef(item.setId);
                return (
                  <div
                    key={item.key}
                    className={`market-card rarity-${effRarity}`}
                    style={
                      effRarity === 'set'
                        ? undefined
                        : {
                            borderColor: rMeta.borderColor,
                            background: rMeta.bgTint,
                          }
                    }
                  >
                    <div className="market-card-top">
                      <ItemThumbnail
                        item={item.visualSpec}
                        accentColor={setDef?.accentColor ?? rMeta.color}
                        size="sm"
                      />
                      <div className="market-card-title-col">
                        <div className="market-card-badges">
                          <span className="market-kind-pill">
                            {item.kind === 'rod'
                              ? t('mkt.kindRod')
                              : item.kind === 'reel'
                              ? t('mkt.kindReel')
                              : item.kind === 'braid'
                              ? t('mkt.kindBraid')
                              : item.kind === 'leader'
                              ? t('mkt.kindLeader')
                              : item.kind === 'rig'
                              ? t('mkt.kindRig')
                              : t('mkt.kindLure')}
                          </span>
                          <span
                            className={`rarity-pill rarity-${effRarity}`}
                            style={
                              effRarity === 'set'
                                ? undefined
                                : {
                                    color: rMeta.color,
                                    borderColor: rMeta.borderColor,
                                    background: 'rgba(10,12,20,0.45)',
                                  }
                            }
                          >
                            {item.setId ? translateRarity('set', lang) : translateRarity(item.rarity, lang)}
                          </span>
                          {setDef && (
                            <span className="set-name-pill iridescent">
                              {setDef.shortName}
                            </span>
                          )}
                          {item.locked && (
                            <span className="v15-prot-pill locked">
                              <Lock size={8} /> {t('v15.locked')}
                            </span>
                          )}
                          {item.inPreset && (
                            <span className="v15-prot-pill preset">
                              <Layers size={8} /> {t('v15.inPreset')}
                            </span>
                          )}
                          {item.qty > 1 && <span className="market-qty-pill">×{item.qty}</span>}
                        </div>
                        <strong className="market-item-name">{item.itemName}</strong>
                        <span className="market-item-sub">{item.subtitle}</span>
                      </div>
                      <div className="market-price-col">
                        <span className="market-seller">Suggested</span>
                        <strong className="market-price">
                          <Coins size={12} strokeWidth={2} /> {item.suggestedPriceFc.toLocaleString()}
                        </strong>
                      </div>
                    </div>

                    {(item.stats.length > 0 || Boolean(item.mythicPerkId)) && (() => {
                      const termMythicId =
                        item.kind === 'rig' || item.kind === 'leader'
                          ? getMythicStatId(item.stats)
                          : null;
                      const mythicId: AnyMythicPerkId | null = item.mythicPerkId ?? termMythicId;
                      const mythicLoc = mythicId
                        ? getLocalizedMythicPerk(mythicId, lang)
                        : null;
                      return (
                        <>
                          <div className="rpg-stat-chips" style={{ marginTop: 6 }}>
                            {item.mythicPerkId && mythicLoc && (
                              <span
                                className={`rpg-stat-chip mythic-stat ${
                                  searchTokens.length > 0 &&
                                  (textMatchesAnyToken(mythicLoc.label, searchTokens) ||
                                    textMatchesAnyToken(getLocalizedMythicPerk(item.mythicPerkId, 'en').label, searchTokens))
                                    ? 'search-hit'
                                    : ''
                                }`}
                              >
                                <Sparkles size={9} strokeWidth={2} />
                                {mythicLoc.label}
                              </span>
                            )}
                            {item.stats.map((st, idx) => {
                              const tier = getBonusHighlightTier(item.kind, st.id);
                              const isMythic =
                                tier === 'mythic' || Boolean(termMythicId && st.id === termMythicId);
                              const isExtraRare = !isMythic && tier === 'extra_rare';
                              const lbl = renderListingStatLabel(item.kind, st, lang);
                              const isHit =
                                searchTokens.length > 0 &&
                                (textMatchesAnyToken(lbl, searchTokens) ||
                                  textMatchesAnyToken(renderListingStatLabel(item.kind, st, 'en'), searchTokens));
                              return (
                                <span
                                  key={`${item.key}_st_${idx}`}
                                  className={`rpg-stat-chip ${isMythic ? 'mythic-stat' : isExtraRare ? 'extra-rare' : ''} ${isHit ? 'search-hit' : ''}`}
                                >
                                  {(isMythic || isExtraRare) && (
                                    <Sparkles size={9} strokeWidth={2} />
                                  )}
                                  {lbl}
                                </span>
                              );
                            })}
                          </div>
                          {mythicLoc && (
                            <p className="mythic-inline-desc">{mythicLoc.desc}</p>
                          )}
                        </>
                      );
                    })()}

                    {item.upgradeCount > 0 && (
                      <div className="market-upgrade-note">
                        <Sparkles size={10} /> {t('mkt.upgradesInstalled', { n: item.upgradeCount })}
                      </div>
                    )}

                    <div className="market-card-foot">
                      <span className="market-time">10% listing fee</span>
                      <button
                        type="button"
                        className="btn-gold-pill market-buy-btn"
                        disabled={item.locked || busy || Boolean(actingId)}
                        onClick={() => openListDialog(item)}
                      >
                        {item.locked ? <Lock size={12} /> : <Tag size={12} />}{' '}
                        {item.locked ? t('v15.locked') : t('mkt.tabList')}
                      </button>
                    </div>
                  </div>
                );
              })
            )
          ) : tab === 'mine' ? (
            myActive.length === 0 ? (
              <div className="market-empty">
                <ShoppingBag size={24} />
                <span>{t('mkt.emptyMine')}</span>
                {onListOnMarketplace && (
                  <button
                    type="button"
                    className="btn-gold-pill"
                    style={{ marginTop: 8 }}
                    onClick={() => setTab('sell')}
                  >
                    <PlusCircle size={13} /> List an Item
                  </button>
                )}
              </div>
            ) : (
              myActive.map((l) => renderListingCard(l, 'mine'))
            )
          ) : history.length === 0 ? (
            <div className="market-empty">
              <History size={24} />
              <span>{t('mkt.emptyHistory')}</span>
            </div>
          ) : (
            history.map((l) => renderListingCard(l, 'history'))
          )}
        </div>

        {listingDraft && (() => {
          const parsedPrice = Math.round(Number(listingPriceInput) || 0);
          const validPrice =
            listingTradeOnly ||
            (Number.isFinite(parsedPrice) && parsedPrice >= 10 && parsedPrice <= 5_000_000);
          const feeFc = listingTradeOnly ? 0 : validPrice ? getMarketplaceListingFeeFc(parsedPrice) : 0;
          const canPayFee = listingTradeOnly || profile.coins >= feeFc;
          const isActing = actingId === listingDraft.key;
          return createPortal(
            <div className="sell-confirm-backdrop" onClick={() => !isActing && setListingDraft(null)}>
              <div className="sell-confirm-card" onClick={(e) => e.stopPropagation()}>
                <div className="sell-confirm-head">
                  <strong>List on Marketplace</strong>
                  <button
                    type="button"
                    className="btn-icon-sm"
                    disabled={isActing}
                    onClick={() => setListingDraft(null)}
                  >
                    <X size={14} />
                  </button>
                </div>
                <p className="sell-confirm-body" style={{ marginBottom: 8 }}>
                  <strong>{listingDraft.itemName}</strong> ({listingDraft.subtitle})
                </p>
                <button
                  type="button"
                  className={`market-trade-only-toggle ${listingTradeOnly ? 'active' : ''}`}
                  disabled={isActing}
                  onClick={() => setListingTradeOnly((v) => !v)}
                  aria-pressed={listingTradeOnly}
                >
                  <span className="market-trade-only-toggle-left">
                    <ArrowLeftRight size={13} />
                    <span>{t('mkt.onlyAcceptTrades')}</span>
                  </span>
                  <span className="market-trade-only-toggle-pill" aria-hidden="true">
                    {listingTradeOnly ? <Check size={11} strokeWidth={3} /> : null}
                  </span>
                </button>
                {listingTradeOnly ? (
                  <div className="market-trade-only-hint">{t('mkt.tradesOnlyHint')}</div>
                ) : (
                  <>
                    <div className="market-search-box" style={{ marginBottom: 8 }}>
                      <Coins size={13} />
                      <input
                        type="number"
                        min={10}
                        max={5000000}
                        step={10}
                        value={listingPriceInput}
                        onChange={(e) => setListingPriceInput(e.target.value)}
                        placeholder="Price in FC"
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                      {[1, 1.5, 2].map((mult) => {
                        const p = Math.max(10, Math.round(listingDraft.suggestedPriceFc * mult));
                        return (
                          <button
                            key={mult}
                            type="button"
                            className="pill-btn"
                            style={{ flex: 1 }}
                            onClick={() => setListingPriceInput(String(p))}
                          >
                            {mult}× ({p.toLocaleString()})
                          </button>
                        );
                      })}
                    </div>
                    <div className="sell-confirm-body" style={{ fontSize: '0.72rem', marginBottom: 10 }}>
                      <div>Listing Fee (10%): <strong>{feeFc.toLocaleString()} FC</strong> {!canPayFee && <span style={{ color: '#f87171' }}>(Need more FC)</span>}</div>
                      <div>Payout when sold: <strong>+{validPrice ? parsedPrice.toLocaleString() : '0'} FC</strong></div>
                    </div>
                  </>
                )}
                <div className="sell-confirm-actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={isActing}
                    onClick={() => setListingDraft(null)}
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn-gold-pill"
                    disabled={!validPrice || !canPayFee || isActing || busy}
                    onClick={handleConfirmList}
                  >
                    {isActing ? (
                      <Loader2 size={14} className="spin" />
                    ) : listingTradeOnly ? (
                      <ArrowLeftRight size={14} />
                    ) : (
                      <Check size={14} />
                    )}{' '}
                    {listingTradeOnly
                      ? t('mkt.putForTrade')
                      : `List (${validPrice ? parsedPrice.toLocaleString() : '—'} FC)`}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          );
        })()}

        {tradeDraftListing && onCreateTradeOffer && (
          <TradeOfferModal
            profile={profile}
            listing={tradeDraftListing}
            busy={busy}
            onSubmitOffer={async (params) => {
              const ok = await onCreateTradeOffer(params);
              if (ok) {
                setTradeDraftListing(null);
                setTab('offers');
                setOffersSubtab('sent');
                await loadAll();
              }
              return ok;
            }}
            onClose={() => setTradeDraftListing(null)}
          />
        )}

        {confirmAcceptOffer && onAcceptTradeOffer && createPortal(
          <div
            className="sell-confirm-backdrop"
            onClick={() => !actingId && setConfirmAcceptOffer(null)}
          >
            <div className="sell-confirm-card" onClick={(e) => e.stopPropagation()}>
              <div className="sell-confirm-head">
                <strong>{t('mkt.acceptConfirmTitle')}</strong>
                <button
                  type="button"
                  className="btn-icon-sm"
                  disabled={Boolean(actingId)}
                  onClick={() => setConfirmAcceptOffer(null)}
                >
                  <X size={14} />
                </button>
              </div>
              <div className="sell-confirm-body" style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>{t('mkt.acceptConfirmGive')}: </span>
                  <strong>{confirmAcceptOffer.listingSnapshot.itemName}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>{t('mkt.acceptConfirmReceive')}: </span>
                  <strong>
                    {confirmAcceptOffer.offeredItems.length} items
                    {confirmAcceptOffer.offeredFc > 0
                      ? ` + ${confirmAcceptOffer.offeredFc.toLocaleString()} FC`
                      : ''}
                  </strong>
                  <span style={{ color: '#67e8f9', marginLeft: 6, fontSize: '0.7rem' }}>
                    (20%: {confirmAcceptOffer.totalOfferedDirectSellFc.toLocaleString()} FC)
                  </span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 6,
                    padding: '7px 9px',
                    borderRadius: 8,
                    background: 'var(--amber-bg)',
                    border: '1px solid rgba(245, 158, 11, 0.42)',
                    color: '#fde68a',
                    fontSize: '0.68rem',
                    lineHeight: 1.35,
                  }}
                >
                  <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{t('mkt.acceptConfirmWarn')}</span>
                </div>
              </div>
              <div className="sell-confirm-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={Boolean(actingId)}
                  onClick={() => setConfirmAcceptOffer(null)}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  className="btn-gold-pill"
                  disabled={Boolean(actingId) || busy}
                  onClick={async () => {
                    const target = confirmAcceptOffer;
                    setActingId(target.id);
                    try {
                      const ok = await onAcceptTradeOffer(target);
                      if (ok) {
                        setConfirmAcceptOffer(null);
                        await loadAll();
                      }
                    } finally {
                      setActingId(null);
                    }
                  }}
                >
                  {actingId === confirmAcceptOffer.id ? (
                    <Loader2 size={14} className="spin" />
                  ) : (
                    <Check size={14} />
                  )}{' '}
                  {t('mkt.acceptTrade')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

        {inspectItem && (
          <ItemInfoModal
            item={inspectItem}
            readOnly
            onClose={() => setInspectItem(null)}
          />
        )}

        {confirmBuy && createPortal(
          <div className="sell-confirm-backdrop" onClick={() => !actingId && setConfirmBuy(null)}>
            <div className="sell-confirm-card" onClick={(e) => e.stopPropagation()}>
              <div className="sell-confirm-head">
                <strong>{t('mkt.confirmBuyTitle')}</strong>
                <button
                  type="button"
                  className="btn-icon-sm"
                  disabled={Boolean(actingId)}
                  onClick={() => setConfirmBuy(null)}
                >
                  <X size={14} />
                </button>
              </div>
              <p className="sell-confirm-body">
                {t('mkt.confirmBuyBody', {
                  item: confirmBuy.itemName,
                  seller: confirmBuy.sellerName,
                  price: confirmBuy.priceFc.toLocaleString(),
                })}
              </p>
              <div className="sell-confirm-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={Boolean(actingId)}
                  onClick={() => setConfirmBuy(null)}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  className="btn-gold-pill"
                  disabled={Boolean(actingId) || busy}
                  onClick={handleConfirmBuy}
                >
                  {actingId ? <Loader2 size={14} className="spin" /> : <Check size={14} />}{' '}
                  {t('mkt.buyFor', { price: confirmBuy.priceFc.toLocaleString() })}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
    </div>
  );
};
