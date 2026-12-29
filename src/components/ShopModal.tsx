import React, { useState } from 'react';
import {
  Anchor,
  Check,
  Coins,
  Disc,
  Fish,
  KeyRound,
  Layers,
  Shield,
  ShoppingBag,
  Sliders,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import {
  BRAIDS,
  LEADERS,
  LURES,
  REELS,
  RIGS,
  RODS,
  WEIGHTS,
  type LureSpec,
} from '../data/tackle';
import { getColorsForCategory, getLureColorById } from '../data/lureColors';
import { ROD_ACTION_SHORT } from '../data/rodAction';
import {
  formatLeaderBonuses,
  formatRigBonuses,
  translateLeaderDesc,
  translateRigDesc,
  translateRodAction,
} from '../i18n/translations';
import {
  LOOTBOX_KEY_PACKS,
  SINKER_PACK_SIZE,
  STARTER_BUNDLES,
  addBraidInstance,
  addGearInstance,
  addLeaderToInventory,
  addLureToInventory,
  addRigToInventory,
  addWeightToInventory,
  computeBundleRemainingCost,
  getBraidRefillCostFc,
  getLeaderStockQty,
  getRigStockQty,
  getWeightStockQty,
  hasPlayableLoadout,
  makeLureStackKey,
  purchaseLootboxKeys,
  refillBraidInstance,
  type PlayerProfile,
  type StarterBundleId,
} from '../engine/economy';
import { useI18n } from '../i18n/I18nContext';
import { playErrorSfx, playPurchaseSfx } from '../engine/soundEffects';
import {
  compareBraids,
  compareReels,
  compareRods,
  loadBraidSortState,
  loadLureSortState,
  loadReelSortState,
  loadRodSortState,
  saveBraidSortState,
  saveLureSortState,
  saveReelSortState,
  saveRodSortState,
  type BraidSortState,
  type LureSortState,
  type ReelSortState,
  type RodSortState,
} from '../data/lureSort';
import { BraidSortBar, LureSortBar, ReelSortBar, RodSortBar } from './LureSortBar';
import { ItemThumbnail } from './ItemThumbnail';

type ShopTab = 'rods' | 'reels' | 'braids' | 'leaders' | 'softbaits' | 'hardbaits' | 'spoons' | 'terminal' | 'keys';

interface ShopModalProps {
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
  onBuyStarterBundle?: (bundleId: StarterBundleId) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  profile,
  onUpdateProfile,
  onBuyStarterBundle,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const [tab, setTab] = useState<ShopTab>('rods');
  const [lureSort, setLureSort] = useState<LureSortState>(() => loadLureSortState());
  const handleLureSortChange = (next: LureSortState) => {
    setLureSort(next);
    saveLureSortState(next);
  };
  const [braidSort, setBraidSort] = useState<BraidSortState>(() => loadBraidSortState());
  const handleBraidSortChange = (next: BraidSortState) => {
    setBraidSort(next);
    saveBraidSortState(next);
  };
  const [rodSort, setRodSort] = useState<RodSortState>(() => loadRodSortState());
  const handleRodSortChange = (next: RodSortState) => {
    setRodSort(next);
    saveRodSortState(next);
  };
  const [reelSort, setReelSort] = useState<ReelSortState>(() => loadReelSortState());
  const handleReelSortChange = (next: ReelSortState) => {
    setReelSort(next);
    saveReelSortState(next);
  };
  const shopRodSort: RodSortState = rodSort.by === 'rarity' ? { by: 'price', dir: 'asc' } : rodSort;
  const shopReelSort: ReelSortState = reelSort.by === 'rarity' ? { by: 'size', dir: 'asc' } : reelSort;
  const shopBraidSort: BraidSortState = braidSort.by === 'rarity' ? { by: 'pe', dir: 'asc' } : braidSort;
  const shopLureSort: LureSortState = lureSort.by === 'rarity' ? { by: 'weight', dir: 'asc' } : lureSort;
  const [selectedColorByLure, setSelectedColorByLure] = useState<Record<string, string>>({});
  const [selectedLureByGroup, setSelectedLureByGroup] = useState<Record<string, string>>({});
  const [selectedRodByGroup, setSelectedRodByGroup] = useState<Record<string, string>>({});
  const [selectedReelByGroup, setSelectedReelByGroup] = useState<Record<string, string>>({});
  const [selectedWeightId, setSelectedWeightId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const playable = hasPlayableLoadout(profile);

  const rodGroups = React.useMemo(() => {
    const map = new Map<string, typeof RODS>();
    for (const r of RODS) {
      const list = map.get(r.modelGroup) ?? [];
      list.push(r);
      map.set(r.modelGroup, list);
    }
    return Array.from(map.entries())
      .map(([modelGroup, variants]) => ({
        modelGroup,
        variants: [...variants].sort((a, b) =>
          shopRodSort.by === 'test'
            ? a.maxTestG - b.maxTestG || a.minTestG - b.minTestG || a.priceFc - b.priceFc
            : a.priceFc - b.priceFc || a.maxTestG - b.maxTestG || a.lengthM - b.lengthM
        ),
      }))
      .sort((a, b) =>
        compareRods(a.variants[0], b.variants[0], shopRodSort, a.modelGroup, b.modelGroup)
      );
  }, [shopRodSort]);

  const reelGroups = React.useMemo(() => {
    const map = new Map<string, typeof REELS>();
    for (const r of REELS) {
      const list = map.get(r.modelGroup) ?? [];
      list.push(r);
      map.set(r.modelGroup, list);
    }
    return Array.from(map.entries())
      .map(([modelGroup, variants]) => ({
        modelGroup,
        variants: [...variants].sort((a, b) =>
          shopReelSort.by === 'size'
            ? a.size - b.size || a.priceFc - b.priceFc
            : a.priceFc - b.priceFc || a.size - b.size
        ),
      }))
      .sort((a, b) =>
        compareReels(a.variants[0], b.variants[0], shopReelSort, a.modelGroup, b.modelGroup)
      );
  }, [shopReelSort]);

  const showNotice = (msg: string) => {
    if (/^Need |^Not enough|^Could not|^Already/i.test(msg)) {
      playErrorSfx();
    } else if (/^Bought |^Refilled /i.test(msg)) {
      playPurchaseSfx();
    }
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const getChosenColorId = (lure: LureSpec): string =>
    selectedColorByLure[lure.modelGroup] ?? selectedColorByLure[lure.id] ?? lure.defaultColorId;

  const buyRod = (id: string, priceFc: number, name: string) => {
    if (profile.coins < priceFc) {
      showNotice(`Need ${priceFc - profile.coins} more FC!`);
      return;
    }
    const added = addGearInstance(
      { ...profile, coins: profile.coins - priceFc },
      'rod',
      id,
      { rarity: 'basic', source: 'shop' }
    );
    onUpdateProfile(added.profile);
    showNotice(`Bought ${name}!`);
  };

  const buyReel = (id: string, priceFc: number, name: string) => {
    if (profile.coins < priceFc) {
      showNotice(`Need ${priceFc - profile.coins} more FC!`);
      return;
    }
    const added = addGearInstance(
      { ...profile, coins: profile.coins - priceFc },
      'reel',
      id,
      { rarity: 'basic', source: 'shop' }
    );
    onUpdateProfile(added.profile);
    showNotice(`Bought ${name}!`);
  };

  const buyBraid = (id: string, priceFc: number, label: string) => {
    const existing =
      (profile.braidInstances ?? []).find(
        (b) =>
          b.baseId === id &&
          !b.stats.some((s) => s.id === 'braid_infinite_spool') &&
          b.remainingLengthM < b.maxLengthM - 1
      ) ?? (profile.braidInstances ?? []).find((b) => b.baseId === id);
    if (
      existing &&
      !existing.stats.some((s) => s.id === 'braid_infinite_spool') &&
      existing.remainingLengthM < existing.maxLengthM - 1
    ) {
      const res = refillBraidInstance(profile, existing.instanceId);
      if (res.error) {
        showNotice(res.error);
        return;
      }
      onUpdateProfile(res.profile);
      showNotice(`Refilled ${label} (+${res.refilledM}m) for ${res.costFc.toLocaleString()} FC!`);
      return;
    }
    if (profile.coins < priceFc) {
      showNotice(`Need ${priceFc - profile.coins} more FC!`);
      return;
    }
    const added = addBraidInstance(
      { ...profile, coins: profile.coins - priceFc },
      id,
      { rarity: 'basic', stats: [], source: 'shop' }
    );
    onUpdateProfile(added.profile);
    showNotice(`Bought ${label} (${added.instance.maxLengthM}m spool)!`);
  };

  const buyLeader = (id: string, priceFc: number, name: string, packSize: number) => {
    if (id === 'none') return;
    if (profile.coins < priceFc) {
      showNotice(`Need ${priceFc - profile.coins} more FC!`);
      return;
    }
    const next = addLeaderToInventory(
      { ...profile, coins: profile.coins - priceFc },
      id,
      packSize
    );
    onUpdateProfile(next);
    const total = getLeaderStockQty(next, id);
    showNotice(`Bought ${packSize}× ${name}! (In bag: ×${total})`);
  };

  const buyLure = (lure: LureSpec) => {
    if (profile.coins < lure.priceFc) {
      showNotice(`Need ${lure.priceFc - profile.coins} more FC!`);
      return;
    }
    const colorId = getChosenColorId(lure);
    const color = getLureColorById(colorId, lure.category);
    const updated = addLureToInventory(
      { ...profile, coins: profile.coins - lure.priceFc },
      lure.id,
      colorId,
      lure.packSize
    );
    onUpdateProfile(updated);
    showNotice(
      lure.packSize > 1
        ? `Bought ${lure.packSize}-pack ${lure.name} (${color.shortName})!`
        : `Bought ${lure.name} (${color.shortName})!`
    );
  };

  const buyRig = (id: string, priceFc: number, name: string, packSize: number) => {
    if (id === 'direct') return;
    if (profile.coins < priceFc) {
      showNotice(`Need ${priceFc - profile.coins} more FC!`);
      return;
    }
    const next = addRigToInventory(
      { ...profile, coins: profile.coins - priceFc },
      id,
      packSize
    );
    onUpdateProfile(next);
    const total = getRigStockQty(next, id);
    showNotice(`Bought ${packSize}× ${name}! (In bag: ×${total})`);
  };

  const buyWeight = (id: string, priceFc: number, label: string) => {
    if (profile.coins < priceFc) {
      showNotice(`Need ${priceFc - profile.coins} more FC!`);
      return;
    }
    const next = addWeightToInventory(
      { ...profile, coins: profile.coins - priceFc },
      id,
      SINKER_PACK_SIZE
    );
    onUpdateProfile(next);
    const total = getWeightStockQty(next, id);
    showNotice(`Bought ${SINKER_PACK_SIZE}× ${label} sinkers! (In bag: ×${total})`);
  };

  const buyKeyPack = (packId: string) => {
    const res = purchaseLootboxKeys(profile, packId);
    if (res.error) {
      showNotice(res.error);
      return;
    }
    onUpdateProfile(res.profile);
    const total = res.profile.lootboxKeys ?? 0;
    showNotice(`Bought ${res.addedKeys}× Lootbox Key${res.addedKeys === 1 ? '' : 's'}! (Total: ${total})`);
  };

  const renderLureTab = (category: 'softbait' | 'hardbait' | 'spoon') => {
    const map = new Map<string, LureSpec[]>();
    for (const l of LURES) {
      if (l.category !== category) continue;
      const list = map.get(l.modelGroup) ?? [];
      list.push(l);
      map.set(l.modelGroup, list);
    }
    const dirMul = shopLureSort.dir === 'asc' ? 1 : -1;
    const groups = Array.from(map.entries())
      .map(([modelGroup, variants]) => ({
        modelGroup,
        variants: [...variants].sort((a, b) =>
          shopLureSort.by === 'size'
            ? a.lengthMm - b.lengthMm || a.weightG - b.weightG || a.priceFc - b.priceFc
            : shopLureSort.by === 'weight'
            ? a.weightG - b.weightG || a.lengthMm - b.lengthMm || a.priceFc - b.priceFc
            : a.lengthMm - b.lengthMm || a.weightG - b.weightG || a.priceFc - b.priceFc
        ),
      }))
      .sort((a, b) => {
        const cmpGroup = () =>
          a.modelGroup.localeCompare(b.modelGroup, undefined, { numeric: true, sensitivity: 'base' });
        if (shopLureSort.by === 'name') {
          return cmpGroup() * dirMul;
        }
        const metricOf = (vs: LureSpec[], key: 'lengthMm' | 'weightG') =>
          shopLureSort.dir === 'asc'
            ? Math.min(...vs.map((v) => v[key]))
            : Math.max(...vs.map((v) => v[key]));
        if (shopLureSort.by === 'size') {
          const d = metricOf(a.variants, 'lengthMm') - metricOf(b.variants, 'lengthMm');
          if (d !== 0) return d * dirMul;
          return metricOf(a.variants, 'weightG') - metricOf(b.variants, 'weightG') || cmpGroup();
        }
        const d = metricOf(a.variants, 'weightG') - metricOf(b.variants, 'weightG');
        if (d !== 0) return d * dirMul;
        return metricOf(a.variants, 'lengthMm') - metricOf(b.variants, 'lengthMm') || cmpGroup();
      });
    const colors = getColorsForCategory(category);
    return (
      <>
      <LureSortBar value={shopLureSort} onChange={handleLureSortChange} showRarity={false} />
      <div className="shop-items-grid">
        {groups.map(({ modelGroup, variants }) => {
          const chosenId = selectedLureByGroup[modelGroup] ?? variants[0].id;
          const lure = variants.find((v) => v.id === chosenId) ?? variants[0];
          const chosenColorId = getChosenColorId(lure);
          const chosenColor = getLureColorById(chosenColorId, category);
          const stackKey = makeLureStackKey(lure.id, chosenColorId);
          const ownedQty = profile.ownedLures[stackKey]?.qty ?? 0;
          const canAfford = profile.coins >= lure.priceFc;
          const depthTag =
            lure.targetRunDepthM === 0.05
              ? ' · topwater'
              : lure.targetRunDepthM
              ? ` · ${lure.targetRunDepthM}m`
              : '';

          return (
            <div key={modelGroup} className="shop-item-card">
              <div className="shop-item-top">
                <ItemThumbnail
                  item={{ kind: 'lure', spec: lure, colorId: chosenColorId }}
                  accentColor="#38bdf8"
                  size="sm"
                />
                <div>
                  <div className="shop-item-title">
                    <strong>{modelGroup}</strong>
                    <span className={`source-badge src-${lure.shopSource.replace('.', '').toLowerCase()}`}>
                      {lure.shopSource}
                    </span>
                  </div>
                  <div className="shop-item-meta">
                    {lure.weightG}g · {lure.lengthMm}mm · {lure.buoyancy.replace('_', ' ')}
                    {depthTag}
                    {lure.packSize > 1 ? ` · ${t('setup.packOf', { n: lure.packSize })}` : ''}
                  </div>
                </div>
                {ownedQty > 0 && (
                  <span className="owned-qty-pill">{t('shop.ownQty', { n: ownedQty })}</span>
                )}
              </div>

              {variants.length > 1 && (
                <div className="variant-pill-row" role="group" aria-label={`${modelGroup} sizes`}>
                  {variants.map((v) => {
                    const vOwned = Object.values(profile.ownedLures).some(
                      (st) => st.lureId === v.id && st.qty > 0
                    );
                    const active = v.id === lure.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        className={`variant-pill ${active ? 'active' : ''} ${vOwned ? 'owned' : ''}`}
                        onClick={() =>
                          setSelectedLureByGroup((prev) => ({ ...prev, [modelGroup]: v.id }))
                        }
                      >
                        {v.variantLabel}
                        {vOwned ? ' ✓' : ''}
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="shop-item-desc">{lure.description}</p>

              {/* Color Selector */}
              <div className="color-picker-row">
                {colors.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`color-swatch-btn ${chosenColorId === c.id ? 'active' : ''}`}
                    style={{
                      background: `linear-gradient(135deg, ${c.primaryHex} 55%, ${c.secondaryHex} 100%)`,
                    }}
                    title={`${c.name}: ${c.hint}`}
                    onClick={() =>
                      setSelectedColorByLure((prev) => ({ ...prev, [modelGroup]: c.id }))
                    }
                  />
                ))}
              </div>
              <div className="color-hint-line">
                <strong>{chosenColor.name}:</strong> {chosenColor.hint}
              </div>

              <button
                className={`btn-buy ${canAfford ? '' : 'disabled'}`}
                onClick={() => buyLure(lure)}
              >
                <Coins size={14} />
                {t('common.buy')} · {lure.priceFc.toLocaleString()} {t('common.coins')}
              </button>
            </div>
          );
        })}
      </div>
      </>
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card shop-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <ShoppingBag size={17} strokeWidth={1.6} className="text-gold" />
            <h3 className="display-modal-title">{t('shop.title')}</h3>
            <span className="fc-balance-pill">
              <Coins size={13} /> {profile.coins.toLocaleString()} FC
            </span>
          </div>
        <button type="button" className="btn-icon-sm" onClick={onClose} title={t('common.close')}>
          <X size={15} strokeWidth={1.6} />
        </button>
        </div>

        {!playable.ready && (
          <div className="shop-starter-guide stacked">
            <div className="starter-guide-head">
              <Sparkles size={14} />
              <span>
                <strong>{t('shop.quickStart')}</strong> —{' '}
                <strong>{playable.missing.join(', ')}</strong>
              </span>
            </div>
            {onBuyStarterBundle && (
              <div className="starter-bundle-row">
                {STARTER_BUNDLES.map((b) => {
                  const cost = computeBundleRemainingCost(profile, b);
                  const canAfford = profile.coins >= cost;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={`starter-bundle-btn ${canAfford ? '' : 'disabled'}`}
                      style={{ borderColor: b.accent }}
                      disabled={!canAfford}
                      onClick={() => onBuyStarterBundle(b.id)}
                    >
                      <strong style={{ color: b.accent }}>{b.title}</strong>
                      <span>{b.subtitle}</span>
                      <span className="starter-bundle-price">
                        <Coins size={12} /> {cost.toLocaleString()} FC
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {toast && <div className="shop-toast">{toast}</div>}

        <div className="shop-tabs-bar">
          {(
            [
              { id: 'rods', label: t('setup.rods'), icon: Sliders },
              { id: 'reels', label: t('setup.reels'), icon: Disc },
              { id: 'braids', label: t('setup.lines'), icon: Waves },
              { id: 'leaders', label: t('setup.leaders'), icon: Shield },
              { id: 'softbaits', label: t('setup.softbaits'), icon: Fish },
              { id: 'hardbaits', label: t('setup.hardbaits'), icon: Layers },
              { id: 'spoons', label: t('setup.spoons'), icon: Sparkles },
              { id: 'terminal', label: t('setup.rigsSinkers'), icon: Anchor },
              { id: 'keys', label: t('shop.keysTab'), icon: KeyRound },
            ] as Array<{
              id: ShopTab;
              label: string;
              icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
            }>
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`shop-tab-btn ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
            >
              <Icon size={12} strokeWidth={1.8} /> {label}
            </button>
          ))}
        </div>

        <div className="shop-scroll-body">
          {tab === 'rods' && (
            <>
            <RodSortBar value={shopRodSort} onChange={handleRodSortChange} showRarity={false} />
            <div className="shop-items-grid">
              {rodGroups.map(({ modelGroup, variants }) => {
                const chosenId = selectedRodByGroup[modelGroup] ?? variants[0].id;
                const r = variants.find((v) => v.id === chosenId) ?? variants[0];
                const ownedCount = (profile.rodInstances ?? []).filter((i) => i.baseId === r.id).length;
                const canAfford = profile.coins >= r.priceFc;
                return (
                  <div key={modelGroup} className={`shop-item-card ${ownedCount > 0 ? 'owned' : ''}`}>
                    <div className="shop-item-top">
                      <ItemThumbnail
                        item={{ kind: 'rod', spec: r }}
                        accentColor="#a78bfa"
                        size="sm"
                      />
                      <div>
                        <div className="shop-item-title">
                          <strong>{modelGroup}</strong>
                          <span className={`rod-action-pill action-${r.action}`}>
                            <span className="rod-act-code">{ROD_ACTION_SHORT[r.action]}</span>
                            <span className="rod-act-name">{translateRodAction(r.action, lang)}</span>
                          </span>
                          <span className={`source-badge src-${r.shopSource.replace('.', '').toLowerCase()}`}>
                            {r.shopSource}
                          </span>
                        </div>
                        <div className="shop-item-meta">
                          {r.powerLabel} · {r.minTestG}–{r.maxTestG} g · {r.lengthM.toFixed(2)} m · Sens{' '}
                          {Math.round(r.sensitivity * 100)}%
                          {!r.canFeelBottomTap ? ' · No Floor Tap' : ' · Floor Tap OK'}
                        </div>
                      </div>
                      <span className={`tier-pill tier-${r.tier}`}>{r.tier}</span>
                    </div>

                    {variants.length > 1 && (
                      <div className="variant-pill-row" role="group" aria-label={`${modelGroup} variants`}>
                        {variants.map((v) => {
                          const vOwned = profile.ownedRods.includes(v.id);
                          const active = v.id === r.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              className={`variant-pill ${active ? 'active' : ''} ${vOwned ? 'owned' : ''}`}
                              onClick={() =>
                                setSelectedRodByGroup((prev) => ({ ...prev, [modelGroup]: v.id }))
                              }
                            >
                              {v.variantLabel}
                              {vOwned ? ' ✓' : ''}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <p className="shop-item-desc">{r.description}</p>
                    <button
                      className={`btn-buy ${canAfford ? '' : 'disabled'}`}
                      onClick={() => buyRod(r.id, r.priceFc, `${r.brand} ${r.name}`)}
                    >
                      <Coins size={14} />{' '}
                      {ownedCount > 0
                        ? `Buy Copy (Own ×${ownedCount}) · ${r.priceFc.toLocaleString()} FC`
                        : `${r.priceFc.toLocaleString()} FC`}
                    </button>
                  </div>
                );
              })}
            </div>
            </>
          )}

          {tab === 'reels' && (
            <>
            <ReelSortBar value={shopReelSort} onChange={handleReelSortChange} showRarity={false} />
            <div className="shop-items-grid">
              {reelGroups.map(({ modelGroup, variants }) => {
                const chosenId = selectedReelByGroup[modelGroup] ?? variants[0].id;
                const r = variants.find((v) => v.id === chosenId) ?? variants[0];
                const ownedCount = (profile.reelInstances ?? []).filter((i) => i.baseId === r.id).length;
                const canAfford = profile.coins >= r.priceFc;
                return (
                  <div key={modelGroup} className={`shop-item-card ${ownedCount > 0 ? 'owned' : ''}`}>
                    <div className="shop-item-top">
                      <ItemThumbnail
                        item={{ kind: 'reel', spec: r }}
                        accentColor="#22d3ee"
                        size="sm"
                      />
                      <div>
                        <div className="shop-item-title">
                          <strong>{modelGroup}</strong>
                          <span className={`source-badge src-${r.shopSource.replace('.', '').toLowerCase()}`}>
                            {r.shopSource}
                          </span>
                        </div>
                        <div className="shop-item-meta">
                          Size {r.size} · Max ≤{r.optimalMaxWeightG} g · Drag {r.maxDragKg} kg · Sens{' '}
                          {Math.round(r.sensitivity * 100)}%
                        </div>
                      </div>
                      <span className={`tier-pill tier-${r.tier}`}>{r.tier}</span>
                    </div>

                    {variants.length > 1 && (
                      <div className="variant-pill-row" role="group" aria-label={`${modelGroup} sizes`}>
                        {variants.map((v) => {
                          const vOwned = profile.ownedReels.includes(v.id);
                          const active = v.id === r.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              className={`variant-pill ${active ? 'active' : ''} ${vOwned ? 'owned' : ''}`}
                              onClick={() =>
                                setSelectedReelByGroup((prev) => ({ ...prev, [modelGroup]: v.id }))
                              }
                            >
                              {v.variantLabel}
                              {vOwned ? ' ✓' : ''}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <p className="shop-item-desc">{r.description}</p>
                    <button
                      className={`btn-buy ${canAfford ? '' : 'disabled'}`}
                      onClick={() => buyReel(r.id, r.priceFc, `${r.brand} ${r.name}`)}
                    >
                      <Coins size={14} />{' '}
                      {ownedCount > 0
                        ? `Buy Copy (Own ×${ownedCount}) · ${r.priceFc.toLocaleString()} FC`
                        : `${r.priceFc.toLocaleString()} FC`}
                    </button>
                  </div>
                );
              })}
            </div>
            </>
          )}

          {tab === 'braids' && (
            <>
            <BraidSortBar value={shopBraidSort} onChange={handleBraidSortChange} showRarity={false} />
            <div className="shop-items-grid">
              {[...BRAIDS]
                .sort((a, b) => compareBraids(a, b, shopBraidSort, a.id, b.id))
                .map((b) => {
                const inst =
                  (profile.braidInstances ?? []).find(
                    (x) =>
                      x.baseId === b.id &&
                      !x.stats.some((s) => s.id === 'braid_infinite_spool') &&
                      x.remainingLengthM < x.maxLengthM - 1
                  ) ?? (profile.braidInstances ?? []).find((x) => x.baseId === b.id);
                const isInfSpool = Boolean(
                  inst?.stats.some((s) => s.id === 'braid_infinite_spool')
                );
                const owned = Boolean(inst) || profile.ownedBraids.includes(b.id);
                const needsRefill = Boolean(
                  inst && !isInfSpool && inst.remainingLengthM < inst.maxLengthM - 1
                );
                const refillCost = inst ? getBraidRefillCostFc(inst) : b.priceFc;
                const activeCost = needsRefill ? refillCost : b.priceFc;
                const canAfford = profile.coins >= activeCost;
                return (
                  <div key={b.id} className={`shop-item-card ${owned ? 'owned' : ''}`}>
                    <div className="shop-item-top">
                      <ItemThumbnail
                        item={{ kind: 'braid', spec: b }}
                        accentColor="#2dd4bf"
                        size="sm"
                      />
                      <div>
                        <div className="shop-item-title">
                          <strong>{b.brand} {b.label}</strong>
                          <span className={`source-badge src-${b.shopSource.replace('.', '').toLowerCase()}`}>
                            {b.shopSource}
                          </span>
                        </div>
                        <div className="shop-item-meta">
                          PE #{b.pe} · {b.diameterMm}mm · {b.breakKg}kg ·{' '}
                          {isInfSpool
                            ? '∞ m'
                            : inst
                            ? `${Math.round(inst.remainingLengthM)}/${inst.maxLengthM}m`
                            : `${b.spoolLengthM}m`}{' '}
                          · Sens {Math.round(b.sensitivity * 100)}%
                        </div>
                      </div>
                      <span className={`tier-pill tier-${b.tier}`}>{b.tier}</span>
                    </div>
                    <button
                      className={`btn-buy ${owned && !needsRefill ? 'owned-btn' : canAfford ? '' : 'disabled'}`}
                      disabled={owned && !needsRefill}
                      onClick={() => buyBraid(b.id, b.priceFc, `${b.brand} ${b.label}`)}
                    >
                      {needsRefill ? (
                        <>
                          <Coins size={14} /> Refill ({refillCost.toLocaleString()} FC)
                        </>
                      ) : owned ? (
                        <>
                          <Check size={14} /> Full ({isInfSpool ? '∞ m' : `${inst?.maxLengthM ?? b.spoolLengthM}m`})
                        </>
                      ) : (
                        <>
                          <Coins size={14} /> {b.priceFc.toLocaleString()} FC
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
            </>
          )}

          {tab === 'leaders' && (
            <div className="shop-items-grid">
              {[...LEADERS]
                .filter((l) => l.priceFc > 0)
                .sort((a, b) => a.priceFc - b.priceFc)
                .map((l) => {
                const qty = getLeaderStockQty(profile, l.id);
                const canAfford = profile.coins >= l.priceFc;
                const bonusLabels = formatLeaderBonuses(l, t);
                return (
                  <div key={l.id} className={`shop-item-card ${qty > 0 ? 'owned' : ''}`}>
                    <div className="shop-item-top">
                      <ItemThumbnail
                        item={{ kind: 'leader', spec: l }}
                        accentColor={l.pikeBiteOffChance === 0 ? '#22c55e' : '#38bdf8'}
                        size="sm"
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="shop-item-title">
                          <strong>{l.name}</strong>
                          <span className="shop-pack-pill">×{l.packSize}</span>
                          <span className={`source-badge src-${l.shopSource.replace('.', '').toLowerCase()}`}>
                            {l.shopSource}
                          </span>
                        </div>
                        <div className="shop-item-meta">
                          {t('shop.leaderBreak', { kg: l.breakKg })} ·{' '}
                          {l.category === 'string_steel'
                            ? t('setup.spooksSmall')
                            : t('shop.leaderStealth', { pct: Math.round(l.stealthFactor * 100) })}{' '}
                          · {t('setup.pikeCut', { pct: Math.round(l.pikeBiteOffChance * 100) })}
                        </div>
                      </div>
                      {qty > 0 && (
                        <span className={`owned-qty-pill ${qty <= 1 ? 'low' : ''}`}>
                          {t('shop.inBag', { n: qty })}
                        </span>
                      )}
                    </div>
                    {bonusLabels.length > 0 && (
                      <div className="chip-rpg-stats term-shop-bonuses">
                        {bonusLabels.map((lbl, idx) => (
                          <span key={idx} className="mini-stat-chip">{lbl}</span>
                        ))}
                      </div>
                    )}
                    <p className="shop-item-desc">{translateLeaderDesc(l.id, l.description, lang)}</p>
                    <button
                      className={`btn-buy ${canAfford ? '' : 'disabled'}`}
                      onClick={() => buyLeader(l.id, l.priceFc, l.name, l.packSize)}
                    >
                      <Coins size={14} /> {t('shop.buyTermPack', { n: l.packSize })} · {l.priceFc.toLocaleString()} FC
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'softbaits' && renderLureTab('softbait')}
          {tab === 'hardbaits' && renderLureTab('hardbait')}
          {tab === 'spoons' && renderLureTab('spoon')}

          {tab === 'terminal' && (
            <div className="shop-terminal-wrap">
              <h4 className="shop-subhead">{t('shop.softbaitRigs')}</h4>
              <div className="shop-items-grid">
                {RIGS.filter((r) => r.priceFc > 0)
                  .sort((a, b) => a.priceFc - b.priceFc)
                  .map((r) => {
                  const qty = getRigStockQty(profile, r.id);
                  const canAfford = profile.coins >= r.priceFc;
                  const bonusLabels = formatRigBonuses(r, t);
                  return (
                    <div key={r.id} className={`shop-item-card ${qty > 0 ? 'owned' : ''}`}>
                      <div className="shop-item-top">
                        <ItemThumbnail
                          item={{ kind: 'rig', spec: r }}
                          accentColor="#a78bfa"
                          size="sm"
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="shop-item-title">
                            <strong>{r.name}</strong>
                            <span className="shop-pack-pill">×{r.packSize}</span>
                          </div>
                        </div>
                        {qty > 0 && (
                          <span className={`owned-qty-pill ${qty <= 1 ? 'low' : ''}`}>
                            {t('shop.inBag', { n: qty })}
                          </span>
                        )}
                      </div>
                      {bonusLabels.length > 0 && (
                        <div className="chip-rpg-stats term-shop-bonuses">
                          {bonusLabels.map((lbl, idx) => (
                            <span key={idx} className="mini-stat-chip">{lbl}</span>
                          ))}
                        </div>
                      )}
                      <p className="shop-item-desc">{translateRigDesc(r.id, r.description, lang)}</p>
                      <button
                        className={`btn-buy ${canAfford ? '' : 'disabled'}`}
                        onClick={() => buyRig(r.id, r.priceFc, r.name, r.packSize)}
                      >
                        <Coins size={14} /> {t('shop.buyTermPack', { n: r.packSize })} · {r.priceFc.toLocaleString()} FC
                      </button>
                    </div>
                  );
                })}
              </div>

              <h4 className="shop-subhead" style={{ marginTop: '1rem' }}>
                {t('shop.sinkersSubhead', { n: SINKER_PACK_SIZE })}
              </h4>
              <div className="shop-weights-grid">
                {WEIGHTS.filter((w) => w.priceFc > 0)
                  .sort((a, b) => a.priceFc - b.priceFc || a.grams - b.grams)
                  .map((w) => {
                  const qty = getWeightStockQty(profile, w.id);
                  const selected = selectedWeightId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      className={`weight-shop-btn ${qty > 0 ? 'has-stock' : ''} ${
                        selected ? 'active' : ''
                      }`}
                      onClick={() => setSelectedWeightId(w.id)}
                    >
                      <strong>{w.label}</strong>
                      <span>{qty > 0 ? `×${qty} · ${w.priceFc} FC` : `${w.priceFc} FC`}</span>
                    </button>
                  );
                })}
              </div>
              {(() => {
                const chosen = WEIGHTS.find((w) => w.id === selectedWeightId);
                const qty = chosen ? getWeightStockQty(profile, chosen.id) : 0;
                const canBuy = Boolean(chosen && profile.coins >= chosen.priceFc);
                return (
                  <div style={{ marginTop: '0.75rem' }}>
                    <button
                      className={`btn-buy full ${canBuy ? '' : 'disabled'}`}
                      disabled={!chosen || !canBuy}
                      onClick={() => {
                        if (!chosen) return;
                        buyWeight(chosen.id, chosen.priceFc, chosen.label);
                      }}
                    >
                      <Coins size={14} />
                      {!chosen
                        ? 'Choose a Sinker Weight Above'
                        : `Buy ${SINKER_PACK_SIZE}× ${chosen.label} Sinkers · ${chosen.priceFc} FC${
                            qty > 0 ? ` (Have ×${qty})` : ''
                          }`}
                    </button>
                  </div>
                );
              })()}
            </div>
          )}

          {tab === 'keys' && (
            <div className="shop-terminal-wrap">
              <div className="shop-subhead" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{t('shop.lootboxKeys')}</span>
                <span className="key-pill">
                  <KeyRound size={12} strokeWidth={1.8} /> {profile.lootboxKeys ?? 0}
                </span>
              </div>
              <div className="shop-items-grid">
                {[...LOOTBOX_KEY_PACKS]
                  .sort((a, b) => a.priceFc - b.priceFc)
                  .map((pack) => {
                    const canAfford = profile.coins >= pack.priceFc;
                    const perKey = Math.round(pack.priceFc / pack.qty);
                    return (
                      <div key={pack.id} className="shop-item-card">
                        <div className="shop-item-top">
                          <div>
                            <div className="shop-item-title">
                              <strong className="inline-icon">
                                <KeyRound size={13} strokeWidth={1.9} className="text-gold" /> {pack.label}
                              </strong>
                              {pack.badge && <span className="key-pack-badge inline">{pack.badge}</span>}
                            </div>
                            <div className="shop-item-meta">
                              {perKey.toLocaleString()} FC / key · Opens any crate tier
                            </div>
                          </div>
                        </div>
                        <button
                          className={`btn-buy ${canAfford ? '' : 'disabled'}`}
                          disabled={!canAfford}
                          onClick={() => buyKeyPack(pack.id)}
                        >
                          <Coins size={14} /> Buy {pack.label} · {pack.priceFc.toLocaleString()} FC
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
