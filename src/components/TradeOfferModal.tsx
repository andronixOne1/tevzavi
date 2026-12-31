import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  Check,
  Coins,
  Layers,
  Loader2,
  Lock,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { ItemThumbnail } from './ItemThumbnail';
import type { Item3DVisualSpec } from '../scene/itemModelBuilder';
import { BRAIDS, LEADERS, LURES, REELS, RIGS, RODS } from '../data/tackle';
import { getLureColorById } from '../data/lureColors';
import {
  getGearSetDef,
  MAX_ITEM_UPGRADES,
  RARITY_META,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  formatTerminalStatLabel,
  getBonusHighlightTier,
  getMythicStatId,
  getTerminalInstanceSellRefundFc,
  type ItemRarity,
  type RolledBraidStat,
  type RolledLureStat,
  type RolledStat,
  type RolledTerminalStat,
} from '../data/rpgItems';
import {
  getBraidInstanceSellRefundFc,
  getGearInstanceSellRefundFc,
  getOwnedLureStacks,
  getPresetUsedKeys,
  getSnapshotDirectSellFc,
  isItemLocked,
  isItemNew,
  makeItemLockKey,
  type MarketplaceItemKind,
  type PlayerProfile,
  type TradeOfferItemPick,
} from '../engine/economy';
import type { MarketplaceListing } from '../services/marketplaceService';
import { useI18n } from '../i18n/I18nContext';
import { translateRarity } from '../i18n/translations';
import { getLocalizedTerminalStat } from '../i18n/bonusTranslations';
import {
  buildMarketplaceSearchText,
  matchesAllTokens,
  normalizeSearchTokens,
  textMatchesAnyToken,
} from '../utils/inventorySearch';

const MAX_TRADE_ITEMS = 8;

interface TradeableInventoryRow {
  key: string;
  kind: MarketplaceItemKind;
  baseId: string;
  instanceOrStackKey: string;
  colorId?: string;
  itemName: string;
  subtitle: string;
  rarity: ItemRarity;
  setId?: string;
  qty: number;
  directSellFc: number;
  stats: Array<RolledStat | RolledBraidStat | RolledLureStat | RolledTerminalStat>;
  upgradeCount: number;
  locked: boolean;
  inPreset: boolean;
  isNew: boolean;
  visualSpec: Item3DVisualSpec;
}

interface TradeOfferModalProps {
  profile: PlayerProfile;
  listing: MarketplaceListing;
  busy?: boolean;
  onSubmitOffer: (params: {
    listing: MarketplaceListing;
    items: TradeOfferItemPick[];
    offeredFc: number;
  }) => Promise<boolean>;
  onClose: () => void;
}

function renderStat(
  kind: MarketplaceItemKind,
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

export const TradeOfferModal: React.FC<TradeOfferModalProps> = ({
  profile,
  listing,
  busy = false,
  onSubmitOffer,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [fcInput, setFcInput] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | MarketplaceItemKind>('all');
  const [submitting, setSubmitting] = useState(false);

  const inventoryRows = useMemo<TradeableInventoryRow[]>(() => {
    const out: TradeableInventoryRow[] = [];
    const presetKeys = getPresetUsedKeys(profile);
    for (const inst of profile.rodInstances ?? []) {
      const spec = RODS.find((r) => r.id === inst.baseId);
      if (!spec) continue;
      out.push({
        key: `rod:${inst.instanceId}`,
        kind: 'rod',
        baseId: inst.baseId,
        instanceOrStackKey: inst.instanceId,
        itemName: spec.name,
        subtitle: `${spec.brand} · ${spec.variantLabel}`,
        rarity: inst.rarity ?? 'basic',
        setId: inst.setId,
        qty: 1,
        directSellFc: getGearInstanceSellRefundFc(inst, spec.priceFc),
        stats: inst.stats ?? [],
        upgradeCount: Object.keys(inst.upgrades ?? {}).length,
        locked: isItemLocked(profile, 'rod', inst.instanceId),
        inPreset: presetKeys.has(makeItemLockKey('rod', inst.instanceId)),
        isNew: isItemNew(profile, 'rod', inst.instanceId),
        visualSpec: { kind: 'rod', spec, instance: inst },
      });
    }
    for (const inst of profile.reelInstances ?? []) {
      const spec = REELS.find((r) => r.id === inst.baseId);
      if (!spec) continue;
      out.push({
        key: `reel:${inst.instanceId}`,
        kind: 'reel',
        baseId: inst.baseId,
        instanceOrStackKey: inst.instanceId,
        itemName: spec.name,
        subtitle: `${spec.brand} · Size ${spec.size}`,
        rarity: inst.rarity ?? 'basic',
        setId: inst.setId,
        qty: 1,
        directSellFc: getGearInstanceSellRefundFc(inst, spec.priceFc),
        stats: inst.stats ?? [],
        upgradeCount: Object.keys(inst.upgrades ?? {}).length,
        locked: isItemLocked(profile, 'reel', inst.instanceId),
        inPreset: presetKeys.has(makeItemLockKey('reel', inst.instanceId)),
        isNew: isItemNew(profile, 'reel', inst.instanceId),
        visualSpec: { kind: 'reel', spec, instance: inst },
      });
    }
    for (const inst of profile.braidInstances ?? []) {
      const spec = BRAIDS.find((b) => b.id === inst.baseId);
      if (!spec) continue;
      out.push({
        key: `braid:${inst.instanceId}`,
        kind: 'braid',
        baseId: inst.baseId,
        instanceOrStackKey: inst.instanceId,
        itemName: `${spec.brand} ${spec.label}`,
        subtitle: `PE #${spec.pe} · ${Math.round(inst.remainingLengthM)}/${inst.maxLengthM}m`,
        rarity: inst.rarity ?? 'basic',
        setId: inst.setId,
        qty: 1,
        directSellFc: getBraidInstanceSellRefundFc(inst, spec.priceFc),
        stats: inst.stats ?? [],
        upgradeCount: 0,
        locked: isItemLocked(profile, 'braid', inst.instanceId),
        inPreset: presetKeys.has(makeItemLockKey('braid', inst.instanceId)),
        isNew: isItemNew(profile, 'braid', inst.instanceId),
        visualSpec: { kind: 'braid', spec },
      });
    }
    for (const st of getOwnedLureStacks(profile)) {
      const spec = LURES.find((l) => l.id === st.lureId);
      if (!spec || st.qty <= 0) continue;
      const col = getLureColorById(st.colorId, spec.category);
      const sKey = st.stackKey ?? `${st.lureId}::${st.colorId}`;
      const qty = spec.category === 'softbait' ? st.qty : 1;
      out.push({
        key: `lure:${sKey}`,
        kind: 'lure',
        baseId: st.lureId,
        instanceOrStackKey: sKey,
        colorId: st.colorId,
        itemName: spec.name,
        subtitle: `${col.name}${qty > 1 ? ` · ×${qty}` : ''}`,
        rarity: st.rarity ?? 'basic',
        setId: st.setId,
        qty,
        directSellFc: getSnapshotDirectSellFc({
          kind: 'lure',
          baseId: spec.id,
          rarity: st.rarity ?? 'basic',
          qty,
        }),
        stats: st.stats ?? [],
        upgradeCount: 0,
        locked: isItemLocked(profile, 'lure', sKey),
        inPreset: presetKeys.has(makeItemLockKey('lure', sKey)),
        isNew: isItemNew(profile, 'lure', sKey),
        visualSpec: { kind: 'lure', spec, colorId: st.colorId },
      });
    }
    for (const inst of profile.leaderInstances ?? []) {
      if (inst.qty <= 0 || inst.baseId === 'none') continue;
      const spec = LEADERS.find((l) => l.id === inst.baseId);
      if (!spec) continue;
      out.push({
        key: `leader:${inst.instanceId}`,
        kind: 'leader',
        baseId: inst.baseId,
        instanceOrStackKey: inst.instanceId,
        itemName: spec.name,
        subtitle: `${spec.breakKg}kg · ${spec.diameterMm}mm · ×${inst.qty}`,
        rarity: inst.rarity ?? 'basic',
        qty: inst.qty,
        directSellFc:
          getTerminalInstanceSellRefundFc(inst, spec.priceFc, spec.packSize) * inst.qty,
        stats: inst.stats ?? [],
        upgradeCount: 0,
        locked: isItemLocked(profile, 'leader', inst.instanceId),
        inPreset: presetKeys.has(makeItemLockKey('leader', inst.instanceId)),
        isNew: isItemNew(profile, 'leader', inst.instanceId),
        visualSpec: { kind: 'leader', spec },
      });
    }
    for (const inst of profile.rigInstances ?? []) {
      if (inst.qty <= 0 || inst.baseId === 'direct') continue;
      const spec = RIGS.find((r) => r.id === inst.baseId);
      if (!spec) continue;
      out.push({
        key: `rig:${inst.instanceId}`,
        kind: 'rig',
        baseId: inst.baseId,
        instanceOrStackKey: inst.instanceId,
        itemName: spec.name,
        subtitle: `${inst.weightG && inst.weightG > 0 ? `${inst.weightG}g · ` : ''}×${inst.qty}`,
        rarity: inst.rarity ?? 'basic',
        qty: inst.qty,
        directSellFc:
          getTerminalInstanceSellRefundFc(inst, spec.priceFc, spec.packSize) * inst.qty,
        stats: inst.stats ?? [],
        upgradeCount: 0,
        locked: isItemLocked(profile, 'rig', inst.instanceId),
        inPreset: presetKeys.has(makeItemLockKey('rig', inst.instanceId)),
        isNew: isItemNew(profile, 'rig', inst.instanceId),
        visualSpec: { kind: 'rig', spec },
      });
    }
    return out;
  }, [profile]);

  const searchTokens = useMemo(() => normalizeSearchTokens(searchQuery), [searchQuery]);

  const filteredRows = useMemo(() => {
    return inventoryRows.filter((row) => {
      if (kindFilter !== 'all' && row.kind !== kindFilter) return false;
      if (searchTokens.length === 0) return true;
      const hay = buildMarketplaceSearchText({
        kind: row.kind,
        itemName: row.itemName,
        subtitle: row.subtitle,
        rarity: row.setId ? 'set' : row.rarity,
        setId: row.setId,
        stats: row.stats,
        lang,
      });
      return matchesAllTokens(hay, searchTokens);
    });
  }, [inventoryRows, kindFilter, searchTokens, lang]);

  const selectedRows = useMemo(
    () => inventoryRows.filter((r) => selectedKeys.includes(r.key)),
    [inventoryRows, selectedKeys]
  );

  const offeredFc = Math.max(0, Math.round(Number(fcInput) || 0));
  const exceedsBalance = offeredFc > profile.coins;
  const totalSelectedDirectFc = selectedRows.reduce((sum, r) => sum + r.directSellFc, 0);
  const totalOfferCombinedFc = totalSelectedDirectFc + offeredFc;
  const targetDirectFc = getSnapshotDirectSellFc(listing);
  const deltaFc = totalOfferCombinedFc - targetDirectFc;
  const canSubmit =
    !busy &&
    !submitting &&
    !exceedsBalance &&
    (selectedRows.length > 0 || offeredFc > 0);

  const toggleItem = (key: string) => {
    setSelectedKeys((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (prev.length >= MAX_TRADE_ITEMS) return prev;
      return [...prev, key];
    });
  };

  const addQuickFc = (amt: number) => {
    const next = Math.min(profile.coins, Math.max(0, offeredFc + amt));
    setFcInput(next > 0 ? String(next) : '');
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const picks: TradeOfferItemPick[] = selectedRows.map((r) => ({
        kind: r.kind,
        baseId: r.baseId,
        instanceOrStackKey: r.instanceOrStackKey,
        colorId: r.colorId,
      }));
      const ok = await onSubmitOffer({ listing, items: picks, offeredFc });
      if (ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const targetMeta = RARITY_META[listing.rarity ?? 'basic'] ?? RARITY_META.basic;
  const isTradeOnly = Boolean(listing.tradeOnly) || listing.priceFc <= 0;
  const targetSet = getGearSetDef(listing.setId);

  const kindLabel = (k: MarketplaceItemKind) =>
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

  const footSummary =
    selectedRows.length > 0 && offeredFc > 0
      ? t('mkt.offeringSummary', {
          items: selectedRows.length,
          fc: offeredFc.toLocaleString(),
        })
      : selectedRows.length > 0
      ? t('mkt.offeringItemsOnly', { items: selectedRows.length })
      : offeredFc > 0
      ? t('mkt.offeringFcOnly', { fc: offeredFc.toLocaleString() })
      : t('mkt.pickItemsOrFc');

  return createPortal(
    <div
      className="modal-backdrop trade-composer-backdrop"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="modal-card trade-composer-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div className="map-modal-title">
            <ArrowLeftRight size={17} strokeWidth={2.1} className="text-violet" />
            <div>
              <h2>{t('mkt.offerTrade')}</h2>
              <span>
                {t('mkt.to')} {listing.sellerName}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="btn-icon-sm"
            disabled={submitting}
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <X size={15} />
          </button>
        </div>

        {/* Pinned Target + Live 20% Direct Sell Valuation Strip */}
        <div className="trade-sticky-summary">
          <div
            className={`trade-target-box rarity-${listing.setId ? 'set' : listing.rarity ?? 'basic'}`}
            style={{ '--target-color': targetMeta.color } as React.CSSProperties}
          >
            <div className="trade-target-left">
              <div className="market-card-badges">
                <span className="market-kind-pill">{kindLabel(listing.kind)}</span>
                <span
                  className={`rarity-pill rarity-${listing.setId ? 'set' : listing.rarity ?? 'basic'}`}
                  style={listing.setId ? undefined : { color: targetMeta.color, borderColor: targetMeta.borderColor }}
                >
                  {listing.setId
                    ? translateRarity('set', lang)
                    : translateRarity(listing.rarity, lang)}
                </span>
                {targetSet && (
                  <span className="set-name-pill iridescent">
                    {targetSet.shortName}
                  </span>
                )}
              </div>
              <strong className="trade-target-name">{listing.itemName}</strong>
              {listing.stats && listing.stats.length > 0 && (() => {
                const mythicId =
                  listing.kind === 'rig' || listing.kind === 'leader'
                    ? getMythicStatId(listing.stats)
                    : null;
                const mythicLoc = mythicId
                  ? getLocalizedTerminalStat(mythicId, lang)
                  : null;
                return (
                  <>
                    <div className="rpg-stat-chips">
                      {listing.stats.slice(0, 4).map((st, idx) => {
                        const tier = getBonusHighlightTier(listing.kind, st.id);
                        const isMythic =
                          tier === 'mythic' || Boolean(mythicId && st.id === mythicId);
                        const isExtraRare = !isMythic && tier === 'extra_rare';
                        return (
                          <span
                            key={`tg_${idx}`}
                            className={`rpg-stat-chip ${isMythic ? 'mythic-stat' : isExtraRare ? 'extra-rare' : ''}`}
                          >
                            {(isMythic || isExtraRare) && <Sparkles size={9} strokeWidth={2} />}
                            {renderStat(listing.kind, st, lang)}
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
            <div className="trade-target-right">
              {isTradeOnly ? (
                <strong className="market-price trade-only">
                  <ArrowLeftRight size={12} strokeWidth={2.1} /> {t('mkt.tradesOnly')}
                </strong>
              ) : (
                <strong className="market-price">
                  <Coins size={12} strokeWidth={2} /> {listing.priceFc.toLocaleString()}
                </strong>
              )}
              <span className="trade-direct-pill">
                {t('mkt.directSell20')}: {targetDirectFc.toLocaleString()} FC
              </span>
            </div>
          </div>

          <div className="trade-val-strip">
            <div className="trade-val-col">
              <span className="trade-val-kicker">{t('mkt.yourOfferDirect')}</span>
              <strong className="trade-val-num">
                {totalSelectedDirectFc.toLocaleString()} FC
              </strong>
              <span className={`trade-val-sub ${offeredFc > 0 ? 'gold' : ''}`}>
                {offeredFc > 0
                  ? `+ ${offeredFc.toLocaleString()} FC`
                  : `${selectedRows.length}/${MAX_TRADE_ITEMS}`}
              </span>
            </div>
            <span
              className={`trade-val-delta ${
                totalOfferCombinedFc === 0 ? '' : deltaFc >= 0 ? 'good' : 'low'
              }`}
            >
              {totalOfferCombinedFc === 0
                ? '—'
                : deltaFc >= 0
                ? `+${deltaFc.toLocaleString()} FC`
                : `${deltaFc.toLocaleString()} FC`}
            </span>
            <div className="trade-val-col right">
              <span className="trade-val-kicker">{t('mkt.targetDirect')}</span>
              <strong className="trade-val-num">{targetDirectFc.toLocaleString()} FC</strong>
              <span className="trade-val-sub">
                {isTradeOnly
                  ? t('mkt.tradesOnly')
                  : `${t('mkt.askPrice')}: ${listing.priceFc.toLocaleString()} FC`}
              </span>
            </div>
          </div>
        </div>

        {/* Scrollable FC + Multi-Select Inventory Picker */}
        <div className="trade-composer-scroll">
          <div className="trade-fc-block">
            <div className="trade-sec-head">
              <span className="field-label">{t('mkt.addFishCoins')}</span>
              <span
                className="market-seller"
                style={exceedsBalance ? { color: '#fb7185', fontWeight: 700 } : undefined}
              >
                {t('mkt.balance')}: {profile.coins.toLocaleString()} FC
              </span>
            </div>
            <div className="market-search-box">
              <Coins size={14} className="text-gold" />
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={5000000}
                value={fcInput}
                onChange={(e) => setFcInput(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="trade-fc-chips">
              <button
                type="button"
                className="trade-fc-chip"
                disabled={profile.coins <= offeredFc}
                onClick={() => addQuickFc(500)}
              >
                +500
              </button>
              <button
                type="button"
                className="trade-fc-chip"
                disabled={profile.coins <= offeredFc}
                onClick={() => addQuickFc(2500)}
              >
                +2.5k
              </button>
              <button
                type="button"
                className="trade-fc-chip"
                disabled={profile.coins <= offeredFc}
                onClick={() => addQuickFc(10000)}
              >
                +10k
              </button>
              <button
                type="button"
                className="trade-fc-chip clear"
                disabled={offeredFc === 0}
                onClick={() => setFcInput('')}
              >
                {t('mkt.clear')}
              </button>
            </div>
          </div>

          <div className="trade-inv-section">
            <div className="trade-sec-head">
              <span className="field-label">{t('mkt.selectItems')}</span>
              <span
                className="meta-pill"
                style={
                  selectedRows.length >= MAX_TRADE_ITEMS
                    ? { color: '#fde68a', borderColor: 'rgba(245,158,11,0.5)' }
                    : undefined
                }
              >
                {selectedRows.length} / {MAX_TRADE_ITEMS}
              </span>
            </div>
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
              {(['all', 'rod', 'reel', 'braid', 'leader', 'rig', 'lure'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`pill-btn ${kindFilter === k ? 'active' : ''}`}
                  onClick={() => setKindFilter(k)}
                >
                  {k === 'all' ? t('mkt.all') : kindLabel(k)}
                </button>
              ))}
            </div>
            <div className="trade-inv-list">
              {filteredRows.map((row) => {
                const isSelected = selectedKeys.includes(row.key);
                const disabled = row.locked || (!isSelected && selectedKeys.length >= MAX_TRADE_ITEMS);
                const effRarity = row.setId ? 'set' : row.rarity ?? 'basic';
                const rMeta = RARITY_META[effRarity] ?? RARITY_META.basic;
                const setDef = getGearSetDef(row.setId);
                return (
                  <button
                    key={row.key}
                    type="button"
                    disabled={disabled}
                    className={`trade-inv-row rarity-${effRarity} ${isSelected ? 'selected' : ''}`}
                    onClick={() => toggleItem(row.key)}
                  >
                    <span className="trade-check-box" aria-hidden="true">
                      {row.locked ? <Lock size={11} /> : isSelected ? <Check size={13} strokeWidth={3} /> : null}
                    </span>
                    <ItemThumbnail item={row.visualSpec} accentColor={setDef?.accentColor ?? rMeta.color} size="sm" />
                    <div className="trade-inv-body">
                      <div className="market-card-badges">
                        <span className="market-kind-pill">{kindLabel(row.kind)}</span>
                        <span
                          className={`rarity-pill rarity-${effRarity}`}
                          style={effRarity === 'set' ? undefined : { color: rMeta.color, borderColor: rMeta.borderColor }}
                        >
                          {row.setId
                            ? translateRarity('set', lang)
                            : translateRarity(row.rarity, lang)}
                        </span>
                        {setDef && (
                          <span className="set-name-pill iridescent">
                            {setDef.shortName}
                          </span>
                        )}
                        {row.isNew && (
                          <span className="new-item-badge inline">{t('common.new')}</span>
                        )}
                        {row.locked && (
                          <span className="v15-prot-pill locked">
                            <Lock size={8} /> {t('v15.locked')}
                          </span>
                        )}
                        {row.inPreset && (
                          <span className="v15-prot-pill preset">
                            <Layers size={8} /> {t('v15.inPreset')}
                          </span>
                        )}
                        {row.upgradeCount > 0 && (
                          <span className="market-qty-pill">
                            +{row.upgradeCount}/{MAX_ITEM_UPGRADES}
                          </span>
                        )}
                      </div>
                      <strong className="trade-inv-name">{row.itemName}</strong>
                      <span className="trade-inv-sub">{row.subtitle}</span>
                      {row.stats.length > 0 && (() => {
                        const mythicId =
                          row.kind === 'rig' || row.kind === 'leader'
                            ? getMythicStatId(row.stats)
                            : null;
                        const mythicLoc = mythicId
                          ? getLocalizedTerminalStat(mythicId, lang)
                          : null;
                        return (
                          <>
                            <div className="rpg-stat-chips" style={{ marginTop: 2 }}>
                              {row.stats.slice(0, 4).map((st, idx) => {
                                const tier = getBonusHighlightTier(row.kind, st.id);
                                const isMythic =
                                  tier === 'mythic' || Boolean(mythicId && st.id === mythicId);
                                const isExtraRare = !isMythic && tier === 'extra_rare';
                                const lbl = renderStat(row.kind, st, lang);
                                const isHit =
                                  searchTokens.length > 0 &&
                                  (textMatchesAnyToken(lbl, searchTokens) ||
                                    textMatchesAnyToken(renderStat(row.kind, st, 'en'), searchTokens));
                                return (
                                  <span
                                    key={`${row.key}_s_${idx}`}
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
                    </div>
                    <div className="trade-inv-val">
                      <span>{t('mkt.directSell20')}</span>
                      <strong>{row.directSellFc.toLocaleString()}</strong>
                      {row.upgradeCount > 0 && (
                        <Sparkles size={10} style={{ color: '#7dd3fc' }} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Pinned Footer */}
        <div className="trade-composer-foot">
          <span className="trade-foot-summary">{footSummary}</span>
          <div className="trade-foot-btns">
            <button
              type="button"
              className="btn-ghost"
              disabled={submitting}
              onClick={onClose}
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="btn-gold-pill"
              disabled={!canSubmit}
              onClick={handleSubmit}
              style={{ justifyContent: 'center' }}
            >
              {submitting ? <Loader2 size={13} className="spin" /> : <Send size={13} />}{' '}
              {t('mkt.sendTradeOffer')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
