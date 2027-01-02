import { useRef, useState } from 'react';
import {
  Anchor,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  KeyRound,
  Sparkles,
} from 'lucide-react';
import { BRAIDS, LEADERS, LURES, REELS, RIGS, RODS } from '../data/tackle';
import {
  getGearSetDef,
  LOOTBOX_SET_PITY_THRESHOLD,
  PLAYSTYLE_LOOTBOXES,
  RARITY_META,
  RARITY_ORDER,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  formatTerminalStatLabel,
  getBraidStatDef,
  getGearStatDef,
  getLureStatDef,
  getMythicStatId,
  getTerminalInstanceSellRefundFc,
  getTerminalStatDef,
  type LootboxCrateId,
  type PlaystyleLootboxSpec,
} from '../data/rpgItems';
import {
  getBraidInstanceSellRefundFc,
  getCrateSetPityCount,
  getGearInstanceSellRefundFc,
  getLureStackSellRefundFc,
  LOOTBOX_KEY_PACKS,
  type LootboxBonusLure,
  type LootboxReward,
  type PlayerProfile,
  type SellableGearKind,
} from '../engine/economy';
import { useI18n } from '../i18n/I18nContext';
import { translateRarity } from '../i18n/translations';
import { getLocalizedMythicPerk, getLocalizedTerminalStat } from '../i18n/bonusTranslations';
import { LootboxViewer3D } from './LootboxViewer3D';
import {
  playErrorSfx,
  playLootboxRevealSfx,
  playLootboxShakeSfx,
  playPurchaseSfx,
} from '../engine/soundEffects';

export type LootboxSellSlot =
  | 'primary'
  | 'bonusLure'
  | 'secondBonusLure'
  | 'bonusTerminal'
  | 'bonusBraid';

export interface LootboxSellTarget {
  slot: LootboxSellSlot;
  kind: SellableGearKind;
  id: string;
  colorId?: string;
  instanceOrStackKey?: string;
  sellAll?: boolean;
}

interface LootboxPageProps {
  profile: PlayerProfile;
  onOpenBox: (crateId: LootboxCrateId) => { reward?: LootboxReward; error?: string };
  onOpenMultipleBoxes?: (
    crateId: LootboxCrateId,
    count: number
  ) => { rewards?: LootboxReward[]; error?: string };
  onBuyKeys: (packId: string) => { ok: boolean; error?: string; addedKeys?: number };
  onEquipReward: (
    reward: LootboxReward,
    equipBonusLure?: boolean,
    opts?: { skipPrimary?: boolean; skipBonusLure?: boolean; skipBonusBraid?: boolean }
  ) => void;
  onSellItems?: (targets: LootboxSellTarget[]) => {
    ok: boolean;
    soldCount: number;
    totalFc: number;
    soldSlots: LootboxSellSlot[];
  };
  onBack: () => void;
}

export function LootboxPage({
  profile,
  onOpenBox,
  onOpenMultipleBoxes,
  onBuyKeys,
  onEquipReward,
  onSellItems,
  onBack,
}: LootboxPageProps) {
  const { lang, t } = useI18n();
  const [activeIdx, setActiveIdx] = useState(0);
  const [openCount, setOpenCount] = useState<number>(1);
  const [openingCrate, setOpeningCrate] = useState<LootboxCrateId | null>(null);
  const [openTrigger, setOpenTrigger] = useState(0);
  const [pendingReward, setPendingReward] = useState<LootboxReward | null>(null);
  const [pendingBatch, setPendingBatch] = useState<LootboxReward[] | null>(null);
  const [reward, setReward] = useState<LootboxReward | null>(null);
  const [batchRewards, setBatchRewards] = useState<LootboxReward[] | null>(null);
  const [selectedBatchIdx, setSelectedBatchIdx] = useState<number>(0);
  const [soldSlots, setSoldSlots] = useState<Set<LootboxSellSlot>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [buyNotice, setBuyNotice] = useState<string | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const keys = profile.lootboxKeys ?? 0;
  const activeCrate: PlaystyleLootboxSpec = PLAYSTYLE_LOOTBOXES[activeIdx] ?? PLAYSTYLE_LOOTBOXES[0];
  const pityCount = getCrateSetPityCount(profile, activeCrate.id);
  const totalOpenCost = activeCrate.keyCost * openCount;

  const selectCrate = (nextIdx: number) => {
    if (openingCrate) return;
    const wrapped = (nextIdx + PLAYSTYLE_LOOTBOXES.length) % PLAYSTYLE_LOOTBOXES.length;
    setActiveIdx(wrapped);
    setOpenCount(1);
    setReward(null);
    setBatchRewards(null);
    setPendingBatch(null);
    setSoldSlots(new Set());
    setPendingReward(null);
    setError(null);
    setOpenTrigger(0);
  };

  const triggerOpen = (crateId: LootboxCrateId, qty = openCount) => {
    if (openingCrate) return;
    setError(null);
    setReward(null);
    setBatchRewards(null);
    setSoldSlots(new Set());
    if (qty > 1 && onOpenMultipleBoxes) {
      const res = onOpenMultipleBoxes(crateId, qty);
      if (!res.rewards || res.rewards.length === 0) {
        playErrorSfx();
        setError(res.error ?? 'Could not open crates.');
        return;
      }
      playLootboxShakeSfx();
      setOpeningCrate(crateId);
      setPendingBatch(res.rewards);
      setPendingReward(res.rewards[0]);
      setOpenTrigger((n) => n + 1);
      return;
    }

    const res = onOpenBox(crateId);
    if (!res.reward) {
      playErrorSfx();
      setError(res.error ?? 'Could not open crate.');
      return;
    }

    playLootboxShakeSfx();
    setOpeningCrate(crateId);
    setPendingBatch(null);
    setPendingReward(res.reward);
    setOpenTrigger((n) => n + 1);
  };

  const handleBurstReveal = () => {
    setOpeningCrate(null);
    if (pendingBatch && pendingBatch.length > 1) {
      const bestIdx = pendingBatch.reduce((best, r, idx) => {
        const score = (x: LootboxReward) =>
          (x.mythicRigDrop ? 100 : 0) + (x.rarity === 'set' ? 50 : x.rarity === 'unique' ? 30 : 10);
        return score(r) > score(pendingBatch[best]) ? idx : best;
      }, 0);
      const top = pendingBatch[bestIdx];
      playLootboxRevealSfx(top.mythicRigDrop || top.rarity === 'set' ? 'unique' : top.rarity);
      setBatchRewards(pendingBatch);
      setSelectedBatchIdx(bestIdx);
      setReward(top);
      setPendingBatch(null);
      setPendingReward(null);
      return;
    }
    if (pendingReward) {
      playLootboxRevealSfx(
        pendingReward.mythicRigDrop || pendingReward.rarity === 'set' ? 'unique' : pendingReward.rarity
      );
      setReward(pendingReward);
      setPendingReward(null);
    }
  };

  const getCrateShortName = (id: LootboxCrateId) =>
    id === 'finesse'
      ? t('lb.crateFinesseShort')
      : id === 'predator'
      ? t('lb.cratePredatorShort')
      : id === 'tackle_master'
      ? t('lb.crateTackleShort')
      : id === 'mythic_vault'
      ? t('lb.crateMythicShort')
      : t('lb.crateWildcardShort');

  const getCrateName = (id: LootboxCrateId) =>
    id === 'finesse'
      ? t('lb.crateFinesseName')
      : id === 'predator'
      ? t('lb.cratePredatorName')
      : id === 'tackle_master'
      ? t('lb.crateTackleName')
      : id === 'mythic_vault'
      ? t('lb.crateMythicName')
      : t('lb.crateWildcardName');

  const getCrateSub = (id: LootboxCrateId) =>
    id === 'finesse'
      ? t('lb.crateFinesseSub')
      : id === 'predator'
      ? t('lb.cratePredatorSub')
      : id === 'tackle_master'
      ? t('lb.crateTackleSub')
      : id === 'mythic_vault'
      ? t('lb.crateMythicSub')
      : t('lb.crateWildcardSub');

  const getCrateFocus = (id: LootboxCrateId) =>
    id === 'finesse'
      ? t('lb.crateFinesseFocus')
      : id === 'predator'
      ? t('lb.cratePredatorFocus')
      : id === 'tackle_master'
      ? t('lb.crateTackleFocus')
      : id === 'mythic_vault'
      ? t('lb.crateMythicFocus')
      : t('lb.crateWildcardFocus');

  const affordable = keys >= totalOpenCost && !openingCrate;

  const computeRewardSellMap = (
    rew: LootboxReward
  ): Partial<Record<LootboxSellSlot, { target: LootboxSellTarget; refundFc: number }>> => {
    const map: Partial<Record<LootboxSellSlot, { target: LootboxSellTarget; refundFc: number }>> = {};
    if (rew.kind === 'rod' && rew.instance) {
      const spec = RODS.find((r) => r.id === rew.baseId);
      const refundFc = spec ? getGearInstanceSellRefundFc(rew.instance, spec.priceFc) : 0;
      if (refundFc > 0) {
        map.primary = {
          target: {
            slot: 'primary',
            kind: 'rod',
            id: rew.baseId,
            instanceOrStackKey: rew.instance.instanceId,
          },
          refundFc,
        };
      }
    } else if (rew.kind === 'reel' && rew.instance) {
      const spec = REELS.find((r) => r.id === rew.baseId);
      const refundFc = spec ? getGearInstanceSellRefundFc(rew.instance, spec.priceFc) : 0;
      if (refundFc > 0) {
        map.primary = {
          target: {
            slot: 'primary',
            kind: 'reel',
            id: rew.baseId,
            instanceOrStackKey: rew.instance.instanceId,
          },
          refundFc,
        };
      }
    } else if (rew.kind === 'braid' && rew.braidInstance) {
      const spec = BRAIDS.find((b) => b.id === rew.baseId);
      const refundFc = spec ? getBraidInstanceSellRefundFc(rew.braidInstance, spec.priceFc) : 0;
      if (refundFc > 0) {
        map.primary = {
          target: {
            slot: 'primary',
            kind: 'braid',
            id: rew.baseId,
            instanceOrStackKey: rew.braidInstance.instanceId,
          },
          refundFc,
        };
      }
    } else if (rew.kind === 'lure' && rew.lureStackKey) {
      const spec = LURES.find((l) => l.id === rew.baseId);
      if (spec) {
        const stack = profile.ownedLures[rew.lureStackKey] ?? {
          lureId: rew.baseId,
          colorId: rew.lureColorId ?? spec.defaultColorId,
          qty: rew.qty,
          durability: 100,
          rarity: rew.rarity,
          stats: rew.lureStats,
          setId: rew.setId,
          stackKey: rew.lureStackKey,
        };
        const refundFc = getLureStackSellRefundFc(stack, spec);
        if (refundFc > 0) {
          map.primary = {
            target: {
              slot: 'primary',
              kind: 'lure',
              id: rew.baseId,
              colorId: rew.lureColorId ?? spec.defaultColorId,
              instanceOrStackKey: rew.lureStackKey,
            },
            refundFc,
          };
        }
      }
    }

    const addLureSlot = (slot: 'bonusLure' | 'secondBonusLure', bonus?: LootboxBonusLure) => {
      if (!bonus) return;
      const spec = LURES.find((l) => l.id === bonus.baseId);
      if (!spec) return;
      const stack = profile.ownedLures[bonus.lureStackKey] ?? {
        lureId: bonus.baseId,
        colorId: bonus.lureColorId,
        qty: bonus.qty,
        durability: 100,
        rarity: bonus.rarity,
        stats: bonus.lureStats,
        setId: bonus.setId,
        stackKey: bonus.lureStackKey,
      };
      const refundFc = getLureStackSellRefundFc(stack, spec);
      if (refundFc > 0) {
        map[slot] = {
          target: {
            slot,
            kind: 'lure',
            id: bonus.baseId,
            colorId: bonus.lureColorId,
            instanceOrStackKey: bonus.lureStackKey,
          },
          refundFc,
        };
      }
    };
    addLureSlot('bonusLure', rew.bonusLure);
    addLureSlot('secondBonusLure', rew.secondBonusLure);

    if (rew.bonusTerminal) {
      const term = rew.bonusTerminal;
      const spec =
        term.kind === 'leader'
          ? LEADERS.find((l) => l.id === term.id)
          : RIGS.find((r) => r.id === term.id);
      if (spec) {
        const unitRefund = getTerminalInstanceSellRefundFc(
          {
            instanceId: term.instanceId,
            baseId: term.id,
            kind: term.kind,
            rarity: term.rarity,
            stats: term.stats,
            qty: term.qty,
            durability: 100,
            weightId: term.weightId,
            weightG: term.weightG,
            obtainedAt: 0,
            source: 'lootbox',
          },
          spec.priceFc,
          spec.packSize
        );
        const batchRefund = unitRefund * Math.max(1, term.qty);
        if (batchRefund > 0) {
          map.bonusTerminal = {
            target: {
              slot: 'bonusTerminal',
              kind: term.kind,
              id: term.id,
              instanceOrStackKey: term.instanceId,
              sellAll: true,
            },
            refundFc: batchRefund,
          };
        }
      }
    }

    if (rew.bonusBraid) {
      const spec = BRAIDS.find((b) => b.id === rew.bonusBraid!.baseId);
      const refundFc = spec
        ? getBraidInstanceSellRefundFc(rew.bonusBraid.braidInstance, spec.priceFc)
        : 0;
      if (refundFc > 0) {
        map.bonusBraid = {
          target: {
            slot: 'bonusBraid',
            kind: 'braid',
            id: rew.bonusBraid.baseId,
            instanceOrStackKey: rew.bonusBraid.braidInstance.instanceId,
          },
          refundFc,
        };
      }
    }
    return map;
  };

  const renderSlotSellControl = (
    slot: LootboxSellSlot,
    entry?: { target: LootboxSellTarget; refundFc: number }
  ) => {
    if (!entry || !onSellItems) return null;
    if (soldSlots.has(slot)) {
      return (
        <div className="loot-item-sell-row">
          <span className="loot-item-sold-pill">
            <Check size={11} strokeWidth={2.5} />{' '}
            {t('lb.soldBadge', { fc: entry.refundFc.toLocaleString() })}
          </span>
        </div>
      );
    }
    return (
      <div className="loot-item-sell-row">
        <button
          type="button"
          className="loot-item-sell-btn"
          onClick={() => {
            const res = onSellItems([entry.target]);
            if (res.ok) {
              setSoldSlots((prev) => {
                const next = new Set(prev);
                for (const s of res.soldSlots) next.add(s);
                return next;
              });
            }
          }}
        >
          <Coins size={11} strokeWidth={2} />{' '}
          {t('lb.sellItem', { fc: entry.refundFc.toLocaleString() })}
        </button>
      </div>
    );
  };

  const rewardSellMap = reward ? computeRewardSellMap(reward) : {};

  const renderBonusLureCard = (
    bonus: LootboxBonusLure,
    labelText: string,
    slotKey: 'bonusLure' | 'secondBonusLure'
  ) => {
    const bonusLureSet = getGearSetDef(bonus.setId);
    const isSold = soldSlots.has(slotKey);
    return (
      <div
        className={`loot-bonus-lure-box rarity-${bonus.rarity} ${isSold ? 'is-sold' : ''}`}
        style={
          bonus.rarity === 'set'
            ? undefined
            : { borderColor: RARITY_META[bonus.rarity].borderColor }
        }
      >
        <div className="loot-bonus-lure-head">
          <span className="loot-bonus-label">
            <Sparkles size={10} strokeWidth={2} /> {labelText}
          </span>
          <span
            className={`rarity-pill rarity-${bonus.rarity}`}
            style={
              bonus.rarity === 'set'
                ? undefined
                : {
                    color: RARITY_META[bonus.rarity].color,
                    borderColor: RARITY_META[bonus.rarity].borderColor,
                    background: RARITY_META[bonus.rarity].bgTint,
                  }
            }
          >
            {translateRarity(bonus.rarity, lang)}
          </span>
          {bonusLureSet && (
            <span className="set-name-pill iridescent">{bonusLureSet.name}</span>
          )}
          {bonus.qty > 1 && (
            <span className="loot-qty-badge">
              ×{bonus.qty} {t('catch.pack')}
            </span>
          )}
        </div>
        <div
          className={
            bonus.rarity === 'set' ? 'loot-bonus-name irid-text' : 'loot-bonus-name'
          }
        >
          {bonus.name}
        </div>
        <div className="loot-reward-sub">{bonus.subtitle}</div>
        {bonus.lureStats.length > 0 && (
          <div className="rpg-stat-chips center" style={{ marginTop: 4 }}>
            {bonus.lureStats.map((ls) => {
              const def = getLureStatDef(ls.id);
              return (
                <span
                  key={ls.id}
                  className={`rpg-stat-chip ${def?.isChase ? 'extra-rare' : ''}`}
                >
                  {def?.isChase ? '✦ ' : ''}
                  {formatLureStatLabel(ls, lang)}
                </span>
              );
            })}
          </div>
        )}
        {renderSlotSellControl(slotKey, rewardSellMap[slotKey])}
      </div>
    );
  };

  return (
    <div className="rpg-page-screen">
      <div className="rpg-page-header">
        <button className="rpg-back-btn" onClick={onBack}>
          <ArrowLeft size={14} strokeWidth={1.8} /> {t('common.back')}
        </button>
        <div className="rpg-header-title">
          <h2>{t('lb.title')}</h2>
          <span>{t('lb.sub')}</span>
        </div>
        <div className="rpg-header-currencies">
          <span className="coin-pill">
            <Coins size={12} strokeWidth={1.8} /> {profile.coins.toLocaleString()}
          </span>
          <span className="key-pill">
            <KeyRound size={12} strokeWidth={1.8} /> {keys}
          </span>
        </div>
      </div>

      <div className="rpg-page-scroll">
        {error && <div className="rpg-feedback err">{error}</div>}
        {buyNotice && <div className="rpg-feedback ok">{buyNotice}</div>}

        {/* HORIZONTAL CAROUSEL WITH BIG 3D LOOTBOX PREVIEW */}
        <div
          className={`loot-carousel-shell tier-${activeCrate.visualTier}`}
          style={{
            borderColor: `${activeCrate.accent}66`,
            boxShadow: `0 18px 46px rgba(0, 0, 0, 0.45), 0 0 28px ${activeCrate.accent}1f`,
          }}
        >
          {/* 4 Playstyle Crate Selector Pills (2x2 on <=420px, 4-col wider) */}
          <div className="loot-carousel-pills" role="tablist" aria-label="Lootbox crates">
            {PLAYSTYLE_LOOTBOXES.map((crate, idx) => {
              const isSelected = idx === activeIdx;
              return (
                <button
                  key={crate.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  disabled={Boolean(openingCrate)}
                  className={`loot-carousel-pill ${isSelected ? 'active' : ''}`}
                  style={
                    isSelected
                      ? {
                          borderColor: crate.accent,
                          color: crate.accent,
                          background: `${crate.accent}1f`,
                        }
                      : undefined
                  }
                  onClick={() => selectCrate(idx)}
                >
                  <span className="loot-pill-dot" style={{ background: crate.accent }} />
                  <span className="loot-pill-name">{getCrateShortName(crate.id)}</span>
                  <span className="loot-pill-cost">
                    <KeyRound size={9} strokeWidth={2.2} /> {crate.keyCost}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Big 3D Showcase Viewport with Left/Right Carousel Chevrons & Touch Swipe */}
          <div
            className="loot-carousel-stage"
            style={{
              background: `radial-gradient(circle at 50% 56%, ${activeCrate.accent}28, rgba(9, 13, 22, 0.88) 72%)`,
            }}
            onTouchStart={(e) => {
              if (openingCrate) return;
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (openingCrate || touchStartXRef.current === null) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
              const dx = endX - touchStartXRef.current;
              touchStartXRef.current = null;
              if (Math.abs(dx) > 42) {
                selectCrate(dx < 0 ? activeIdx + 1 : activeIdx - 1);
              }
            }}
          >
            <button
              type="button"
              className="loot-nav-btn prev"
              aria-label="Previous lootbox"
              disabled={Boolean(openingCrate)}
              onClick={() => selectCrate(activeIdx - 1)}
            >
              <ChevronLeft size={20} strokeWidth={2.2} />
            </button>

            <LootboxViewer3D
              tierId={activeCrate.visualTier}
              openTrigger={openTrigger}
              onBurstReveal={handleBurstReveal}
            />

            <button
              type="button"
              className="loot-nav-btn next"
              aria-label="Next lootbox"
              disabled={Boolean(openingCrate)}
              onClick={() => selectCrate(activeIdx + 1)}
            >
              <ChevronRight size={20} strokeWidth={2.2} />
            </button>

            {openingCrate && (
              <div
                className="loot-opening-badge"
                style={{ borderColor: activeCrate.accent, color: activeCrate.accent }}
              >
                <Sparkles size={12} strokeWidth={2} /> {t('lb.unlocking')}
              </div>
            )}

            <div className="loot-carousel-dots" aria-hidden="true">
              {PLAYSTYLE_LOOTBOXES.map((crate, idx) => (
                <span
                  key={crate.id}
                  className={`loot-dot ${idx === activeIdx ? 'active' : ''}`}
                  style={idx === activeIdx ? { background: crate.accent } : undefined}
                />
              ))}
            </div>
          </div>

          {/* Active Crate Info, Playstyle Focus, Drop Rates, Pity Bar & Open CTA */}
          <div className="loot-carousel-details">
            <div className="loot-tier-head">
              <div>
                <h3 style={{ color: activeCrate.accent }}>{getCrateName(activeCrate.id)}</h3>
                <p>{getCrateSub(activeCrate.id)}</p>
              </div>
              <div className="loot-key-cost">
                <KeyRound size={12} strokeWidth={1.9} /> {activeCrate.keyCost}
              </div>
            </div>

            <div className="loot-focus-row">
              <span
                className="loot-focus-chip"
                style={{ '--crate-accent': activeCrate.accent } as React.CSSProperties}
              >
                <Sparkles size={10} strokeWidth={2.2} /> {getCrateFocus(activeCrate.id)}
              </span>
            </div>

            <div className="loot-rates-row">
              {RARITY_ORDER.filter((r) => activeCrate.rates[r] > 0).map((r) => (
                <span
                  key={r}
                  className="loot-rate-chip"
                  style={{
                    color: RARITY_META[r].color,
                    borderColor: RARITY_META[r].borderColor,
                  }}
                >
                  {translateRarity(r, lang)}{' '}
                  {(activeCrate.rates[r] * 100).toFixed(0)}%
                </span>
              ))}
              <span className="rarity-pill rarity-set">
                {t('lb.setChanceChip', { pct: Math.round(activeCrate.primarySetChance * 100) })}
              </span>
            </div>

            <div className={`loot-pity-bar ${pityCount >= LOOTBOX_SET_PITY_THRESHOLD - 1 ? 'armed' : ''}`}>
              <div className="loot-pity-head">
                <span
                  className={`loot-pity-label ${
                    pityCount >= LOOTBOX_SET_PITY_THRESHOLD - 1 ? 'irid-text' : ''
                  }`}
                >
                  <Sparkles size={11} strokeWidth={2.2} />
                  {pityCount >= LOOTBOX_SET_PITY_THRESHOLD - 1
                    ? t('lb.pityGuaranteedNext')
                    : t('lb.pityLabel')}
                </span>
                <span className="loot-pity-count">
                  {Math.min(pityCount, LOOTBOX_SET_PITY_THRESHOLD - 1)}/{LOOTBOX_SET_PITY_THRESHOLD}
                </span>
              </div>
              <div className="loot-pity-segs" aria-hidden="true">
                {Array.from({ length: LOOTBOX_SET_PITY_THRESHOLD }).map((_, i) => (
                  <span
                    key={i}
                    className={`loot-pity-seg ${
                      i < pityCount
                        ? 'filled'
                        : i === LOOTBOX_SET_PITY_THRESHOLD - 1 &&
                          pityCount >= LOOTBOX_SET_PITY_THRESHOLD - 1
                        ? 'next-guaranteed'
                        : ''
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Open Multiple Quantity Selector (x1 / x3 / x5 / x10) */}
            {onOpenMultipleBoxes && (
              <div className="loot-multi-row" role="group" aria-label={t('lb.openMultiQty')}>
                <span className="loot-multi-label">{t('lb.openMultiQty')}</span>
                <div className="loot-multi-pills">
                  {[1, 3, 5, 10].map((qty) => {
                    const canAffordQty = keys >= activeCrate.keyCost * qty;
                    const active = openCount === qty;
                    return (
                      <button
                        key={qty}
                        type="button"
                        disabled={Boolean(openingCrate) || (qty > 1 && !canAffordQty)}
                        className={`loot-multi-pill ${active ? 'active' : ''}`}
                        style={
                          active
                            ? {
                                borderColor: activeCrate.accent,
                                color: activeCrate.accent,
                                background: `${activeCrate.accent}22`,
                              }
                            : undefined
                        }
                        onClick={() => setOpenCount(qty)}
                      >
                        ×{qty}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              className="loot-open-btn"
              disabled={!affordable}
              style={affordable ? { background: activeCrate.accent, color: '#090d16' } : undefined}
              onClick={() => triggerOpen(activeCrate.id, openCount)}
            >
              {openingCrate === activeCrate.id
                ? t('lb.opening')
                : keys < totalOpenCost
                ? t('lb.needKeys', { n: totalOpenCost })
                : openCount > 1
                ? t('lb.openMultiCost', { count: openCount, n: totalOpenCost })
                : t('lb.openCost', { n: activeCrate.keyCost })}
            </button>
          </div>
        </div>

        {/* Multi-Open Batch Selector Strip (when opening x3 / x5 / x10 crates at once) */}
        {batchRewards && batchRewards.length > 1 && (
          <div className="loot-batch-panel">
            <div className="loot-batch-head">
              <strong>{t('lb.batchTitle', { count: batchRewards.length })}</strong>
              <span>{t('lb.batchItemLabel', { n: selectedBatchIdx + 1 })}</span>
            </div>
            <div className="loot-batch-grid">
              {batchRewards.map((br, idx) => {
                const isSel = idx === selectedBatchIdx;
                const rarColor = br.mythicRigDrop
                  ? '#fb7185'
                  : RARITY_META[br.rarity].color;
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`loot-batch-card ${isSel ? 'selected' : ''} ${
                      br.mythicRigDrop ? 'has-mythic' : ''
                    }`}
                    style={{ borderColor: isSel ? rarColor : `${rarColor}66` }}
                    onClick={() => {
                      setSelectedBatchIdx(idx);
                      setReward(br);
                      setSoldSlots(new Set());
                    }}
                  >
                    <span className="loot-batch-num">#{idx + 1}</span>
                    <span className="loot-batch-rar" style={{ color: rarColor }}>
                      {br.mythicRigDrop
                        ? 'MYTHIC'
                        : translateRarity(br.rarity, lang)}
                    </span>
                    <span className="loot-batch-name">{br.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Revealed Reward Card (pops right after the 3D lootbox bursts open!) */}
        {reward && (
          <div
            className={`loot-reveal-stage revealed rarity-${reward.mythicRigDrop ? 'mythic' : reward.rarity}`}
            style={
              reward.rarity === 'set' && !reward.mythicRigDrop
                ? undefined
                : {
                    borderColor: reward.mythicRigDrop ? '#fb7185' : RARITY_META[reward.rarity].color,
                    boxShadow: reward.mythicRigDrop
                      ? '0 0 32px rgba(244, 63, 94, 0.45)'
                      : RARITY_META[reward.rarity].glow,
                  }
            }
          >
            {reward.mythicRigDrop && (() => {
              const mLoc = getLocalizedMythicPerk(reward.mythicRigDrop.perkId, lang);
              return (
                <div className="loot-mythic-jackpot-banner">
                  <Sparkles size={14} strokeWidth={2.2} />
                  <strong>{t('lb.mythicDropBanner')}</strong>
                  <span>{reward.mythicRigDrop.name}</span>
                  <span>· {mLoc.label}</span>
                </div>
              );
            })()}
            <div className="loot-reward-card">
              {(() => {
                const primarySetId =
                  reward.setId ?? reward.instance?.setId ?? reward.braidInstance?.setId;
                const primarySet = getGearSetDef(primarySetId);
                return (
              <div className="loot-reward-top">
                <span
                  className={`rarity-pill rarity-${reward.rarity}`}
                  style={
                    reward.rarity === 'set'
                      ? undefined
                      : {
                          color: RARITY_META[reward.rarity].color,
                          borderColor: RARITY_META[reward.rarity].borderColor,
                          background: RARITY_META[reward.rarity].bgTint,
                        }
                  }
                >
                  {translateRarity(reward.rarity, lang)}{' '}
                  {reward.kind === 'rod'
                    ? t('lb.kindRod')
                    : reward.kind === 'reel'
                    ? t('lb.kindReel')
                    : reward.kind === 'braid'
                    ? t('setup.lines')
                    : t('lb.kindLure')}
                </span>
                {primarySet && (
                  <span className="set-name-pill iridescent">{primarySet.name}</span>
                )}
                {reward.pityTriggered && (
                  <span className="loot-pity-trigger-pill">
                    <Sparkles size={10} strokeWidth={2.2} /> {t('lb.setPityTag')}
                  </span>
                )}
                {reward.qty > 1 && (
                  <span className="loot-qty-badge">
                    ×{reward.qty} {t('catch.pack')}
                  </span>
                )}
              </div>
                );
              })()}
              <h3
                className={`${reward.rarity === 'set' ? 'irid-text' : ''} ${
                  soldSlots.has('primary') ? 'loot-primary-sold' : ''
                }`}
              >
                {reward.name}
              </h3>
              <p className={`loot-reward-sub ${soldSlots.has('primary') ? 'loot-primary-sold' : ''}`}>
                {reward.subtitle}
              </p>

              {reward.instance && reward.instance.stats.length > 0 && (
                <div className="rpg-stat-chips center">
                  {reward.instance.stats.map((st) => {
                    const def = getGearStatDef(st.id);
                    return (
                      <span
                        key={st.id}
                        className={`rpg-stat-chip ${def?.tier === 'extra_rare' ? 'extra-rare' : ''}`}
                      >
                        {def?.tier === 'extra_rare' ? <Sparkles size={10} strokeWidth={2} /> : null}
                        {formatStatLabel(st, lang)}
                      </span>
                    );
                  })}
                </div>
              )}

              {reward.braidStats && reward.braidStats.length > 0 && (
                <div className="rpg-stat-chips center">
                  {reward.braidStats.map((bs) => {
                    const def = getBraidStatDef(bs.id);
                    return (
                      <span
                        key={bs.id}
                        className={`rpg-stat-chip ${def?.tier !== 'standard' ? 'extra-rare' : ''}`}
                      >
                        {def?.tier !== 'standard' ? <Sparkles size={10} strokeWidth={2} /> : null}
                        {formatBraidStatLabel(bs, lang)}
                      </span>
                    );
                  })}
                </div>
              )}

              {reward.lureStats && reward.lureStats.length > 0 && (
                <div className="rpg-stat-chips center">
                  {reward.lureStats.map((ls) => {
                    const def = getLureStatDef(ls.id);
                    return (
                      <span
                        key={ls.id}
                        className={`rpg-stat-chip ${def?.isChase ? 'extra-rare' : ''}`}
                      >
                        {def?.isChase ? <Sparkles size={10} strokeWidth={2} /> : null}
                        {formatLureStatLabel(ls, lang)}
                      </span>
                    );
                  })}
                </div>
              )}

              {reward.rarity === 'basic' && (
                <div className="rpg-muted">{t('lb.standardNote')}</div>
              )}

              {renderSlotSellControl('primary', rewardSellMap.primary)}

              {(reward.bonusLure || reward.secondBonusLure) && (
                <div className="loot-bonus-stack">
                  {reward.bonusLure &&
                    renderBonusLureCard(reward.bonusLure, t('lb.complimentaryLure'), 'bonusLure')}
                  {reward.secondBonusLure &&
                    renderBonusLureCard(reward.secondBonusLure, t('lb.bonusLure2'), 'secondBonusLure')}
                </div>
              )}

              {reward.bonusTerminal && (() => {
                const term = reward.bonusTerminal;
                const rMeta = RARITY_META[term.rarity] ?? RARITY_META.basic;
                const mythicStatId = term.rarity === 'mythic' ? getMythicStatId(term.stats) : null;
                const mythicLoc = mythicStatId ? getLocalizedTerminalStat(mythicStatId, lang) : null;
                return (
                  <div
                    className={`loot-bonus-terminal-chip rarity-${term.rarity} ${
                      soldSlots.has('bonusTerminal') ? 'is-sold' : ''
                    }`}
                    style={
                      term.rarity !== 'basic'
                        ? { borderColor: rMeta.borderColor, background: rMeta.bgTint }
                        : undefined
                    }
                  >
                    <div className="loot-bonus-terminal-top">
                      <Anchor size={12} strokeWidth={2.1} style={{ color: rMeta.color, flexShrink: 0 }} />
                      <span
                        className={`rarity-pill rarity-${term.rarity}`}
                        style={{
                          color: rMeta.color,
                          borderColor: rMeta.borderColor,
                          background: rMeta.bgTint,
                        }}
                      >
                        {translateRarity(term.rarity, lang)}
                      </span>
                      <strong>
                        +{term.qty}× {term.weightG && term.weightG > 0 ? `${term.weightG}g ` : ''}{term.name}
                      </strong>
                    </div>
                    {term.stats && term.stats.length > 0 && (
                      <div className="rpg-stat-chips center">
                        {term.stats.map((st) => {
                          const def = getTerminalStatDef(st.id);
                          const isMythic = def?.tier === 'mythic';
                          const isSpecial = def?.tier === 'chase' || def?.tier === 'rare';
                          return (
                            <span
                              key={st.id}
                              className={`rpg-stat-chip ${isMythic ? 'mythic-stat' : isSpecial ? 'extra-rare' : ''}`}
                            >
                              {isMythic || isSpecial ? <Sparkles size={9} /> : null}
                              {formatTerminalStatLabel(st, lang)}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {mythicLoc && (
                      <p className="mythic-inline-desc">{mythicLoc.desc}</p>
                    )}
                    {renderSlotSellControl('bonusTerminal', rewardSellMap.bonusTerminal)}
                  </div>
                );
              })()}

              {reward.bonusBraid && (() => {
                const bonusBraidSetId =
                  reward.bonusBraid.setId ?? reward.bonusBraid.braidInstance?.setId;
                const bonusBraidSet = getGearSetDef(bonusBraidSetId);
                return (
                <div
                  className={`loot-bonus-lure-box rarity-${reward.bonusBraid.rarity} ${
                    soldSlots.has('bonusBraid') ? 'is-sold' : ''
                  }`}
                  style={
                    reward.bonusBraid.rarity === 'set'
                      ? undefined
                      : { borderColor: RARITY_META[reward.bonusBraid.rarity].borderColor }
                  }
                >
                  <div className="loot-bonus-lure-head">
                    <span className="loot-bonus-label">
                      <Sparkles size={10} strokeWidth={2} /> {t('lb.complimentaryLine')}
                    </span>
                    <span
                      className={`rarity-pill rarity-${reward.bonusBraid.rarity}`}
                      style={
                        reward.bonusBraid.rarity === 'set'
                          ? undefined
                          : {
                              color: RARITY_META[reward.bonusBraid.rarity].color,
                              borderColor: RARITY_META[reward.bonusBraid.rarity].borderColor,
                              background: RARITY_META[reward.bonusBraid.rarity].bgTint,
                            }
                      }
                    >
                      {translateRarity(reward.bonusBraid.rarity, lang)}
                    </span>
                    {bonusBraidSet && (
                      <span className="set-name-pill iridescent">{bonusBraidSet.name}</span>
                    )}
                  </div>
                  <div
                    className={
                      reward.bonusBraid.rarity === 'set'
                        ? 'loot-bonus-name irid-text'
                        : 'loot-bonus-name'
                    }
                  >
                    {reward.bonusBraid.name}
                  </div>
                  <div className="loot-reward-sub">{reward.bonusBraid.subtitle}</div>
                  {reward.bonusBraid.braidStats.length > 0 && (
                    <div className="rpg-stat-chips center" style={{ marginTop: 4 }}>
                      {reward.bonusBraid.braidStats.map((bs) => {
                        const def = getBraidStatDef(bs.id);
                        return (
                          <span
                            key={bs.id}
                            className={`rpg-stat-chip ${def?.tier !== 'standard' ? 'extra-rare' : ''}`}
                          >
                            {def?.tier !== 'standard' ? '✦ ' : ''}
                            {formatBraidStatLabel(bs, lang)}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {renderSlotSellControl('bonusBraid', rewardSellMap.bonusBraid)}
                </div>
                );
              })()}

              {(() => {
                const allPresentSlots: LootboxSellSlot[] = ['primary'];
                if (reward.bonusLure) allPresentSlots.push('bonusLure');
                if (reward.secondBonusLure) allPresentSlots.push('secondBonusLure');
                if (reward.bonusTerminal) allPresentSlots.push('bonusTerminal');
                if (reward.bonusBraid) allPresentSlots.push('bonusBraid');

                const remainingSellable = (
                  Object.values(rewardSellMap) as Array<{
                    target: LootboxSellTarget;
                    refundFc: number;
                  }>
                ).filter((entry) => entry && !soldSlots.has(entry.target.slot));
                const totalRemainingFc = remainingSellable.reduce(
                  (sum, entry) => sum + entry.refundFc,
                  0
                );
                const canEquipPrimary = !soldSlots.has('primary');
                const canEquipBonusLure = Boolean(reward.bonusLure && !soldSlots.has('bonusLure'));
                const canEquipBonusBraid = Boolean(
                  reward.bonusBraid && !soldSlots.has('bonusBraid')
                );
                const canEquipAny = canEquipPrimary || canEquipBonusLure || canEquipBonusBraid;

                return (
                  <div className="loot-reward-actions">
                    {canEquipAny && (
                      <button
                        className="rpg-equip-btn"
                        onClick={() => {
                          onEquipReward(reward, canEquipBonusLure || canEquipBonusBraid, {
                            skipPrimary: !canEquipPrimary,
                            skipBonusLure: !canEquipBonusLure,
                            skipBonusBraid: !canEquipBonusBraid,
                          });
                          setReward(null);
                          setSoldSlots(new Set());
                        }}
                      >
                        {canEquipPrimary && canEquipBonusLure
                          ? t('lb.equipBoth')
                          : t('lb.equipNow')}
                      </button>
                    )}
                    {canEquipPrimary && canEquipBonusLure && (
                      <button
                        className="rpg-secondary-btn"
                        onClick={() => {
                          onEquipReward(reward, false, {
                            skipPrimary: false,
                            skipBonusLure: true,
                            skipBonusBraid: true,
                          });
                          setReward(null);
                          setSoldSlots(new Set());
                        }}
                      >
                        {t('lb.equipGear')}
                      </button>
                    )}
                    {onSellItems && remainingSellable.length > 0 && totalRemainingFc > 0 && (
                      <button
                        type="button"
                        className="loot-sell-all-btn"
                        onClick={() => {
                          const res = onSellItems(remainingSellable.map((e) => e.target));
                          if (!res.ok) return;
                          const nextSold = new Set(soldSlots);
                          for (const s of res.soldSlots) nextSold.add(s);
                          const allItemsSold = allPresentSlots.every((s) => nextSold.has(s));
                          if (allItemsSold) {
                            setReward(null);
                            setSoldSlots(new Set());
                          } else {
                            setSoldSlots(nextSold);
                          }
                        }}
                      >
                        <Coins size={12} strokeWidth={2} />{' '}
                        {t('lb.sellAll', { fc: totalRemainingFc.toLocaleString() })}
                      </button>
                    )}
                    <button
                      className="rpg-secondary-btn"
                      onClick={() => {
                        setReward(null);
                        setSoldSlots(new Set());
                      }}
                    >
                      {canEquipAny ? t('lb.keep') : t('lb.done')}
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* Compact Buy Keys Strip */}
        <div className="loot-key-shop-strip">
          <div className="loot-key-shop-head">
            <span>{t('shop.buyKeys')}</span>
            <span className="rpg-muted">{t('lb.packsSave')}</span>
          </div>
          <div className="loot-key-pack-grid">
            {LOOTBOX_KEY_PACKS.map((pack) => {
              const canAfford = profile.coins >= pack.priceFc;
              return (
                <button
                  key={pack.id}
                  type="button"
                  className="loot-key-pack-btn"
                  disabled={!canAfford}
                  onClick={() => {
                    setError(null);
                    const res = onBuyKeys(pack.id);
                    if (!res.ok) {
                      playErrorSfx();
                      setError(res.error ?? 'Could not buy keys.');
                      setBuyNotice(null);
                    } else {
                      playPurchaseSfx();
                      setBuyNotice(
                        t('lb.boughtKeys', {
                          label: `${pack.qty} ${pack.qty === 1 ? t('lb.keySingle') : t('lb.keysPlural')}`,
                          qty: pack.qty,
                        })
                      );
                      window.setTimeout(() => setBuyNotice(null), 2400);
                    }
                  }}
                >
                  {pack.badge && (
                    <span className="key-pack-badge">
                      {/best/i.test(pack.badge)
                        ? t('lb.bestValue')
                        : /pop/i.test(pack.badge)
                        ? t('lb.popular')
                        : pack.badge}
                    </span>
                  )}
                  <span className="key-pack-qty">
                    <KeyRound size={12} strokeWidth={1.9} /> {pack.qty}{' '}
                    {pack.qty === 1 ? t('lb.keySingle') : t('lb.keysPlural')}
                  </span>
                  <span className="key-pack-price">{pack.priceFc.toLocaleString()} FC</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
