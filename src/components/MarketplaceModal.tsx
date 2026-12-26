import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Coins,
  History,
  Loader2,
  PackageCheck,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import {
  GEAR_SETS,
  RARITY_META,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  type RolledBraidStat,
  type RolledLureStat,
  type RolledStat,
} from '../data/rpgItems';
import type { PlayerProfile } from '../engine/economy';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import {
  MARKET_PAGE_SIZE,
  fetchActiveMarketplaceListingsPage,
  fetchPlayerMarketplaceHistory,
  type MarketplaceListing,
} from '../services/marketplaceService';
import { useI18n } from '../i18n/I18nContext';
import { translateRarity } from '../i18n/translations';

export type MarketplaceTab = 'market' | 'mine' | 'history';

interface MarketplaceModalProps {
  profile: PlayerProfile;
  initialTab?: MarketplaceTab;
  busy?: boolean;
  claimedNotice?: { count: number; totalCoins: number } | null;
  onDismissClaimedNotice?: () => void;
  onBuyListing: (listing: MarketplaceListing) => Promise<boolean>;
  onCancelListing: (listing: MarketplaceListing) => Promise<boolean>;
  onClaimSales: () => Promise<void>;
  onClose: () => void;
}

function renderListingStatLabel(
  kind: MarketplaceListing['kind'],
  stat: RolledStat | RolledBraidStat | RolledLureStat,
  lang: 'en' | 'ru' | 'ka'
): string {
  if (kind === 'braid') return formatBraidStatLabel(stat as RolledBraidStat, lang);
  if (kind === 'lure') return formatLureStatLabel(stat as RolledLureStat, lang);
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
  onClaimSales,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const [tab, setTab] = useState<MarketplaceTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeListings, setActiveListings] = useState<MarketplaceListing[]>([]);
  const [marketCursor, setMarketCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMoreMarket, setHasMoreMarket] = useState(false);
  const [myActive, setMyActive] = useState<MarketplaceListing[]>([]);
  const [history, setHistory] = useState<MarketplaceListing[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'rod' | 'reel' | 'braid' | 'lure'>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | 'set' | 'unique' | 'rare' | 'uncommon' | 'basic'>('all');
  const [confirmBuy, setConfirmBuy] = useState<MarketplaceListing | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [marketRes, mineRes] = await Promise.all([
        fetchActiveMarketplaceListingsPage({ pageSize: MARKET_PAGE_SIZE }),
        fetchPlayerMarketplaceHistory(profile.playerId),
      ]);
      setActiveListings(marketRes.items);
      setMarketCursor(marketRes.nextCursor);
      setHasMoreMarket(marketRes.hasMore);
      setMyActive(mineRes.myActive);
      setHistory(mineRes.history);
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

  const filteredMarket = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeListings.filter((l) => {
      if (kindFilter !== 'all' && l.kind !== kindFilter) return false;
      if (rarityFilter !== 'all' && l.rarity !== rarityFilter) return false;
      if (!q) return true;
      const setName = l.setId ? GEAR_SETS[l.setId]?.name.toLowerCase() ?? '' : '';
      return (
        l.itemName.toLowerCase().includes(q) ||
        l.subtitle.toLowerCase().includes(q) ||
        l.sellerName.toLowerCase().includes(q) ||
        setName.includes(q)
      );
    });
  }, [activeListings, kindFilter, rarityFilter, searchQuery]);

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
    const rMeta = RARITY_META[listing.rarity ?? 'basic'] ?? RARITY_META.basic;
    const isMine = listing.sellerId === profile.playerId;
    const canAfford = profile.coins >= listing.priceFc;
    const setDef = listing.setId ? GEAR_SETS[listing.setId] : undefined;
    const isSellerHistory = mode === 'history' && listing.sellerId === profile.playerId;
    const isBuyerHistory = mode === 'history' && listing.buyerId === profile.playerId;

    return (
      <div
        key={listing.id}
        className={`market-card rarity-${listing.rarity}`}
        style={{
          borderColor: rMeta.borderColor,
          background: rMeta.bgTint,
        }}
      >
        <div className="market-card-top">
          <div className="market-card-title-col">
            <div className="market-card-badges">
              <span className="market-kind-pill">
                {listing.kind === 'rod'
                  ? t('mkt.kindRod')
                  : listing.kind === 'reel'
                  ? t('mkt.kindReel')
                  : listing.kind === 'braid'
                  ? t('mkt.kindBraid')
                  : t('mkt.kindLure')}
              </span>
              <span
                className="rarity-pill"
                style={{
                  color: rMeta.color,
                  borderColor: rMeta.borderColor,
                  background: 'rgba(10,12,20,0.45)',
                }}
              >
                {listing.setId ? translateRarity('set', lang) : translateRarity(listing.rarity, lang)}
              </span>
              {setDef && (
                <span className="set-name-pill" style={{ color: setDef.accentColor }}>
                  {setDef.shortName}
                </span>
              )}
              {listing.qty > 1 && <span className="market-qty-pill">×{listing.qty}</span>}
            </div>
            <strong className="market-item-name">{listing.itemName}</strong>
            <span className="market-item-sub">{listing.subtitle}</span>
          </div>
          <div className="market-price-col">
            <strong className="market-price">
              <Coins size={13} strokeWidth={2} /> {listing.priceFc.toLocaleString()}
            </strong>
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

        {listing.stats && listing.stats.length > 0 && (
          <div className="rpg-stat-chips" style={{ marginTop: 6 }}>
            {listing.stats.map((st, idx) => (
              <span key={`${listing.id}_${idx}`} className="rpg-stat-chip">
                {renderListingStatLabel(listing.kind, st, lang)}
              </span>
            ))}
          </div>
        )}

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

        <div className="market-tabs" role="tablist">
          <button
            type="button"
            className={`market-tab ${tab === 'market' ? 'active' : ''}`}
            onClick={() => setTab('market')}
          >
            <Store size={13} /> {t('mkt.tabMarket')} ({activeListings.length})
          </button>
          <button
            type="button"
            className={`market-tab ${tab === 'mine' ? 'active' : ''}`}
            onClick={() => setTab('mine')}
          >
            <ShoppingBag size={13} /> {t('mkt.tabMine')} ({myActive.length})
          </button>
          <button
            type="button"
            className={`market-tab ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
          >
            <History size={13} /> {t('mkt.tabHistory')} ({history.length})
          </button>
        </div>

        {tab === 'market' && (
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
            <div className="market-filter-pills">
              {(['all', 'rod', 'reel', 'braid', 'lure'] as const).map((k) => (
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
                    : t('mkt.kindLure')}
                </button>
              ))}
              {(['all', 'set', 'unique', 'rare'] as const).map((r) => (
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
          ) : tab === 'mine' ? (
            myActive.length === 0 ? (
              <div className="market-empty">
                <ShoppingBag size={24} />
                <span>{t('mkt.emptyMine')}</span>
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

        {confirmBuy && (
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
          </div>
        )}
      </div>
    </div>
  );
};
