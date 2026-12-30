import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Coins,
  Disc,
  GitMerge,
  RefreshCw,
  Sliders,
  Sparkles,
  Star,
} from 'lucide-react';
import { REELS, RODS } from '../data/tackle';
import { Workshop3DPreview } from './Workshop3DPreview';
import { useI18n } from '../i18n/I18nContext';
import { translateRarity, translateRodAction } from '../i18n/translations';
import { ROD_ACTION_SHORT } from '../data/rodAction';
import {
  formatUpgradePartBonus,
  getLocalizedGearStat,
  getLocalizedUpgradeSlot,
} from '../i18n/bonusTranslations';
import {
  getDuplicateFuseCostFc,
  getEffectiveGearRarity,
  getGearSetDef,
  getGearStatDef,
  getStatRerollCostFc,
  getTemperStatStep,
  getUpgradeCostFc,
  getUpgradeCount,
  getUpgradeSlotsForKind,
  formatStatLabel,
  MASTERWORK_STAT_BONUS_PCT,
  MAX_ITEM_UPGRADES,
  MAX_TEMPER_LEVEL,
  RARITY_META,
  UPGRADE_RARITY_PROMOTE_CHANCE,
  type ItemRarity,
  type OwnedGearInstance,
  type RolledStat,
} from '../data/rpgItems';
import {
  isItemLocked,
  isItemNew,
  type NewItemKind,
  type PlayerProfile,
} from '../engine/economy';
import {
  playEquipSfx,
  playErrorSfx,
  playWorkshopInstallSfx,
  playWorkshopPromoteSfx,
} from '../engine/soundEffects';
import {
  compareReels,
  compareRods,
  loadReelSortState,
  loadRodSortState,
  saveReelSortState,
  saveRodSortState,
  type ReelSortState,
  type RodSortState,
} from '../data/lureSort';
import { ReelSortBar, RodSortBar } from './LureSortBar';

interface CustomizePageProps {
  profile: PlayerProfile;
  initialKind?: 'rod' | 'reel';
  equippedRodInstanceId?: string;
  equippedReelInstanceId?: string;
  onUpgrade: (
    kind: 'rod' | 'reel',
    instanceId: string,
    slotId: string,
    optionId: string
  ) => {
    ok: boolean;
    promoted?: boolean;
    newRarity?: ItemRarity;
    newStat?: RolledStat;
    error?: string;
  };
  onRerollStat: (
    kind: 'rod' | 'reel',
    instanceId: string,
    statIndex: number
  ) => {
    ok: boolean;
    newStat?: RolledStat;
    costFc?: number;
    error?: string;
  };
  onFuseDuplicate: (
    kind: 'rod' | 'reel',
    targetInstanceId: string,
    donorInstanceId: string
  ) => {
    ok: boolean;
    newTemperLevel?: number;
    refundFc?: number;
    costFc?: number;
    error?: string;
  };
  onEquipInstance: (kind: 'rod' | 'reel', instanceId: string) => void;
  onMarkItemSeen?: (kind: NewItemKind, idOrKey: string) => void;
  onBack: () => void;
}

export function CustomizePage({
  profile,
  initialKind = 'rod',
  equippedRodInstanceId,
  equippedReelInstanceId,
  onUpgrade,
  onRerollStat,
  onFuseDuplicate,
  onEquipInstance,
  onMarkItemSeen,
  onBack,
}: CustomizePageProps) {
  const { lang, t } = useI18n();
  const [kind, setKind] = useState<'rod' | 'reel'>(initialKind);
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
  const instances = useMemo<OwnedGearInstance[]>(() => {
    if (kind === 'rod') {
      return [...(profile.rodInstances ?? [])].sort((a, b) => {
        const ra = RODS.find((r) => r.id === a.baseId);
        const rb = RODS.find((r) => r.id === b.baseId);
        if (!ra || !rb) return 0;
        return compareRods(ra, rb, rodSort, a.instanceId, b.instanceId, a, b);
      });
    }
    return [...(profile.reelInstances ?? [])].sort((a, b) => {
      const ra = REELS.find((r) => r.id === a.baseId);
      const rb = REELS.find((r) => r.id === b.baseId);
      if (!ra || !rb) return 0;
      return compareReels(ra, rb, reelSort, a.instanceId, b.instanceId, a, b);
    });
  }, [kind, profile.rodInstances, profile.reelInstances, rodSort, reelSort]);

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (kind === 'rod' && equippedRodInstanceId) return equippedRodInstanceId;
    if (kind === 'reel' && equippedReelInstanceId) return equippedReelInstanceId;
    return instances[0]?.instanceId ?? '';
  });
  const [selectedSlotId, setSelectedSlotId] = useState<string>(() =>
    getUpgradeSlotsForKind(initialKind)[0].id
  );
  const [selectedStatIdx, setSelectedStatIdx] = useState<number | null>(null);
  const [selectedDonorId, setSelectedDonorId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    text: string;
    tone: 'ok' | 'promote' | 'err';
  } | null>(null);
  const [fusionFeedback, setFusionFeedback] = useState<{
    text: string;
    tone: 'ok' | 'promote' | 'err';
  } | null>(null);

  const activeInst =
    instances.find((i) => i.instanceId === selectedId) ?? instances[0] ?? null;
  const slots = getUpgradeSlotsForKind(kind);
  const activeSlot = slots.find((s) => s.id === selectedSlotId) ?? slots[0];
  const equippedId =
    kind === 'rod' ? equippedRodInstanceId : equippedReelInstanceId;

  const baseRod =
    kind === 'rod' && activeInst ? RODS.find((r) => r.id === activeInst.baseId) : undefined;
  const baseReel =
    kind === 'reel' && activeInst ? REELS.find((r) => r.id === activeInst.baseId) : undefined;
  const basePriceFc = baseRod?.priceFc ?? baseReel?.priceFc ?? 200;
  const baseName = baseRod?.name ?? baseReel?.name ?? 'Gear';
  const baseSub = baseRod
    ? `${baseRod.brand} · ${baseRod.variantLabel} · ${baseRod.shopSource}`
    : baseReel
    ? `${baseReel.brand} · ${t('ws.size')} ${baseReel.size} · ${baseReel.shopSource}`
    : '';

  const curUpgrades = activeInst ? getUpgradeCount(activeInst) : 0;
  const isMasterwork = curUpgrades >= MAX_ITEM_UPGRADES;
  const nextCostFc = getUpgradeCostFc(basePriceFc, curUpgrades);
  const effRarity: ItemRarity = activeInst ? getEffectiveGearRarity(activeInst) : 'basic';
  const meta = RARITY_META[effRarity];
  const slotInstalledOptId = activeInst?.upgrades?.[activeSlot.id];
  const canUpgradeMore = curUpgrades < MAX_ITEM_UPGRADES && !slotInstalledOptId;

  const curTemper = Math.max(0, activeInst?.temperLevel ?? 0);
  const rerollCostFc = getStatRerollCostFc(effRarity);
  const fuseCostFc = getDuplicateFuseCostFc(effRarity, curTemper);

  const dupCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const inst of instances) {
      const er = getEffectiveGearRarity(inst);
      if (er === 'basic') continue;
      if (inst.instanceId === equippedId) continue;
      if (isItemLocked(profile, kind, inst.instanceId)) continue;
      const key = `${inst.baseId}::${er}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [equippedId, instances, kind, profile]);

  const eligibleDonors = useMemo(() => {
    if (!activeInst || effRarity === 'basic' || curTemper >= MAX_TEMPER_LEVEL) {
      return [];
    }
    return instances.filter((inst) => {
      if (inst.instanceId === activeInst.instanceId) return false;
      if (inst.instanceId === equippedId) return false;
      if (isItemLocked(profile, kind, inst.instanceId)) return false;
      return inst.baseId === activeInst.baseId && getEffectiveGearRarity(inst) === effRarity;
    });
  }, [activeInst, curTemper, effRarity, equippedId, instances, kind, profile]);

  const activeDonor =
    eligibleDonors.find((d) => d.instanceId === selectedDonorId) ?? null;

  const switchKind = (next: 'rod' | 'reel') => {
    setKind(next);
    const list = next === 'rod' ? profile.rodInstances ?? [] : profile.reelInstances ?? [];
    const pref = next === 'rod' ? equippedRodInstanceId : equippedReelInstanceId;
    setSelectedId((pref && list.some((i) => i.instanceId === pref) ? pref : list[0]?.instanceId) ?? '');
    setSelectedSlotId(getUpgradeSlotsForKind(next)[0].id);
    setSelectedStatIdx(null);
    setSelectedDonorId(null);
    setFeedback(null);
    setFusionFeedback(null);
  };

  const handleInstall = (optionId: string) => {
    if (!activeInst) return;
    const res = onUpgrade(kind, activeInst.instanceId, activeSlot.id, optionId);
    if (!res.ok) {
      playErrorSfx();
      setFeedback({ text: res.error ?? t('ws.upgradeFailed'), tone: 'err' });
      return;
    }
    if (res.promoted && res.newRarity && res.newStat) {
      playWorkshopPromoteSfx();
      setFeedback({
        text: t('ws.promoted', {
          rarity: translateRarity(res.newRarity, lang).toUpperCase(),
          stat: formatStatLabel(res.newStat, lang),
        }),
        tone: 'promote',
      });
    } else {
      playWorkshopInstallSfx();
      setFeedback({
        text: t('ws.installedUpgrade', {
          slot: getLocalizedUpgradeSlot(kind, activeSlot.id, lang).label,
          count: curUpgrades + 1,
          max: MAX_ITEM_UPGRADES,
        }),
        tone: 'ok',
      });
    }
  };

  const handleReroll = () => {
    if (!activeInst || selectedStatIdx === null) return;
    const res = onRerollStat(kind, activeInst.instanceId, selectedStatIdx);
    if (!res.ok) {
      playErrorSfx();
      setFeedback({ text: res.error ?? t('ws.upgradeFailed'), tone: 'err' });
      return;
    }
    playWorkshopInstallSfx();
    if (res.newStat) {
      setFeedback({
        text: t('ws.rerolled', { stat: formatStatLabel(res.newStat, lang) }),
        tone: 'ok',
      });
    }
  };

  const handleFuse = () => {
    if (!activeInst || !activeDonor) return;
    const res = onFuseDuplicate(kind, activeInst.instanceId, activeDonor.instanceId);
    if (!res.ok) {
      playErrorSfx();
      setFusionFeedback({ text: res.error ?? t('ws.upgradeFailed'), tone: 'err' });
      return;
    }
    playWorkshopPromoteSfx();
    setSelectedDonorId(null);
    setFusionFeedback({
      text: t('ws.fuseSuccess', { rank: res.newTemperLevel ?? curTemper + 1 }),
      tone: 'promote',
    });
  };

  const isEquipped =
    activeInst &&
    ((kind === 'rod' && activeInst.instanceId === equippedRodInstanceId) ||
      (kind === 'reel' && activeInst.instanceId === equippedReelInstanceId));

  return (
    <div className="rpg-page-screen">
      <div className="rpg-page-header">
        <button type="button" className="rpg-back-btn" onClick={onBack}>
          <ArrowLeft size={14} strokeWidth={1.8} /> {t('common.back')}
        </button>
        <div className="rpg-header-title">
          <h2>{t('ws.title')}</h2>
          <span>{t('ws.sub')}</span>
        </div>
        <div className="rpg-header-currencies">
          <span className="coin-pill">
            <Coins size={12} strokeWidth={1.8} /> {profile.coins.toLocaleString()} FC
          </span>
        </div>
      </div>

      <div className="rpg-tab-row">
        <button
          type="button"
          className={`rpg-tab-btn ${kind === 'rod' ? 'active' : ''}`}
          onClick={() => switchKind('rod')}
        >
          <Sliders size={14} strokeWidth={1.7} /> {t('setup.rods')} ({profile.rodInstances?.length ?? 0})
        </button>
        <button
          type="button"
          className={`rpg-tab-btn ${kind === 'reel' ? 'active' : ''}`}
          onClick={() => switchKind('reel')}
        >
          <Disc size={14} strokeWidth={1.7} /> {t('setup.reels')} ({profile.reelInstances?.length ?? 0})
        </button>
      </div>

      <div className="rpg-page-scroll">
        {instances.length === 0 ? (
          <div className="rpg-empty-card">
            <p>{t('ws.noGear', { kind: kind === 'rod' ? t('ws.rodWord') : t('ws.reelWord') })}</p>
          </div>
        ) : (
          <>
            {kind === 'rod' ? (
              <RodSortBar value={rodSort} onChange={handleRodSortChange} compact />
            ) : (
              <ReelSortBar value={reelSort} onChange={handleReelSortChange} compact />
            )}
            {/* Horizontal instance selector (flex-shrink: 0 so it never collapses!) */}
            <div className="rpg-instance-strip">
              {instances.map((inst) => {
                const rodSpec = kind === 'rod' ? RODS.find((r) => r.id === inst.baseId) : undefined;
                const reelSpec = kind === 'reel' ? REELS.find((r) => r.id === inst.baseId) : undefined;
                const spec = rodSpec ?? reelSpec;
                if (!spec) return null;
                const cardRarity = getEffectiveGearRarity(inst);
                const rm = RARITY_META[cardRarity];
                const upCount = getUpgradeCount(inst);
                const instTemper = Math.max(0, inst.temperLevel ?? 0);
                const eq = inst.instanceId === equippedId;
                const isNew = isItemNew(profile, kind, inst.instanceId);
                const isSel = activeInst?.instanceId === inst.instanceId;
                const groupKey = `${inst.baseId}::${cardRarity}`;
                const totalFreeSame = dupCountMap.get(groupKey) ?? 0;
                const selfCountsAsFree = !eq && !isItemLocked(profile, kind, inst.instanceId);
                const hasFuseDup =
                  cardRarity !== 'basic' &&
                  instTemper < MAX_TEMPER_LEVEL &&
                  (selfCountsAsFree ? totalFreeSame >= 2 : totalFreeSame >= 1);
                const specSub = rodSpec
                  ? `${rodSpec.minTestG}–${rodSpec.maxTestG}g`
                  : reelSpec
                  ? `${reelSpec.size}`
                  : '';

                return (
                  <button
                    key={inst.instanceId}
                    type="button"
                    className={`rpg-inst-card ${isSel ? 'selected' : ''} rarity-${cardRarity}`}
                    style={
                      cardRarity === 'set'
                        ? undefined
                        : { borderColor: isSel ? rm.color : rm.borderColor }
                    }
                    onClick={() => {
                      setSelectedId(inst.instanceId);
                      setSelectedStatIdx(null);
                      setSelectedDonorId(null);
                      setFeedback(null);
                      setFusionFeedback(null);
                      if (isNew) onMarkItemSeen?.(kind, inst.instanceId);
                    }}
                  >
                    {isNew && <span className="new-item-badge">{t('common.new')}</span>}
                    <div className="rpg-inst-top">
                      <span
                        className={`rarity-pill rarity-${cardRarity}`}
                        style={cardRarity === 'set' ? undefined : { color: rm.color, borderColor: rm.borderColor }}
                      >
                        {translateRarity(cardRarity, lang)}
                      </span>
                      {eq ? (
                        <span className="rpg-eq-tag">{t('ws.eq')}</span>
                      ) : hasFuseDup ? (
                        <span className="rpg-fuse-mini-tag">{t('ws.fuseBadge')}</span>
                      ) : null}
                    </div>
                    <div className="rpg-inst-name">{spec.name}</div>
                    <div className="rpg-inst-sub">
                      <span>{specSub}</span>
                      {instTemper > 0 && (
                        <span className="rpg-temper-mini">★{instTemper}</span>
                      )}
                      {(() => {
                        const sDef = getGearSetDef(inst.setId);
                        return sDef ? (
                          <span className="rpg-set-mini">{sDef.shortName}</span>
                        ) : null;
                      })()}
                    </div>
                    <div className="rpg-inst-pips">
                      {Array.from({ length: MAX_ITEM_UPGRADES }).map((_, idx) => (
                        <span key={idx} className={`upg-pip ${idx < upCount ? 'filled' : ''}`} />
                      ))}
                      <span className="upg-count">{upCount}/5</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeInst && (
              <div
                className={`rpg-blueprint-card rarity-${effRarity}`}
                style={effRarity === 'set' ? undefined : { borderColor: meta.borderColor, boxShadow: meta.glow }}
              >
                <div className="rpg-bp-head">
                  <div className="rpg-bp-head-copy">
                    <div className="rpg-bp-title-row">
                      <span
                        className={`rarity-pill rarity-${effRarity}`}
                        style={effRarity === 'set' ? undefined : { color: meta.color, borderColor: meta.borderColor, background: meta.bgTint }}
                      >
                        {translateRarity(effRarity, lang)}
                      </span>
                      {(() => {
                        const sDef = getGearSetDef(activeInst.setId);
                        return sDef ? (
                          <span className="set-name-pill iridescent">
                            {sDef.name}
                          </span>
                        ) : null;
                      })()}
                      {curTemper > 0 && (
                        <span className="rpg-temper-pill">
                          <Star size={10} fill="currentColor" /> {curTemper}/{MAX_TEMPER_LEVEL}
                        </span>
                      )}
                      {baseRod && (
                        <span className={`rod-action-pill action-${baseRod.action}`}>
                          <span className="rod-act-code">{ROD_ACTION_SHORT[baseRod.action]}</span>
                          <span className="rod-act-name">{translateRodAction(baseRod.action, lang)}</span>
                        </span>
                      )}
                      <h3>{baseName}</h3>
                    </div>
                    <p className="rpg-bp-sub">{baseSub}</p>
                  </div>
                  {!isEquipped && (
                    <button
                      type="button"
                      className="rpg-equip-btn"
                      onClick={() => {
                        playEquipSfx();
                        onEquipInstance(kind, activeInst.instanceId);
                      }}
                    >
                      {t('common.equip')}
                    </button>
                  )}
                </div>

                {/* Real 3D Rod / Reel preview with 5 clickable upgrade pins overlaid */}
                <div className="rpg-svg-stage workshop-3d-stage">
                  <Workshop3DPreview
                    kind={kind}
                    rodSpec={baseRod}
                    reelSpec={baseReel}
                    instance={activeInst}
                    rarityColor={meta.color}
                  />
                  <div className="workshop-pin-overlay">
                    {slots.map((slot) => {
                      const installed = Boolean(activeInst.upgrades?.[slot.id]);
                      const isSel = activeSlot.id === slot.id;
                      const slotLabel = getLocalizedUpgradeSlot(kind, slot.id, lang).label;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          className={`workshop-pin-btn ${isSel ? 'active' : ''} ${installed ? 'installed' : ''}`}
                          style={{
                            left: `${slot.svgPos.x}%`,
                            top: `${(slot.svgPos.y / 72) * 100}%`,
                          }}
                          title={slotLabel}
                          aria-label={slotLabel}
                          onClick={() => {
                            setSelectedSlotId(slot.id);
                            setFeedback(null);
                          }}
                        >
                          {installed ? <Check size={9} strokeWidth={3} /> : <span className="workshop-pin-dot" />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="rpg-slot-pills">
                    {slots.map((slot) => {
                      const installed = Boolean(activeInst.upgrades?.[slot.id]);
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          className={`rpg-slot-pill ${activeSlot.id === slot.id ? 'active' : ''} ${installed ? 'installed' : ''}`}
                          onClick={() => {
                            setSelectedSlotId(slot.id);
                            setFeedback(null);
                          }}
                        >
                          {installed ? <Check size={11} strokeWidth={2.2} /> : null}
                          {getLocalizedUpgradeSlot(kind, slot.id, lang).label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Rolled Stats + Masterwork 5/5 + Tap-to-Reroll */}
                <div className="rpg-stats-box">
                  <div className="rpg-section-label">
                    <span>
                      {t('ws.rolledStats')} ({activeInst.stats.length}/{meta.targetStats})
                    </span>
                    {isMasterwork ? (
                      <span className="rpg-mw-badge">
                        <Sparkles size={10} /> {t('ws.masterworkActive')}
                      </span>
                    ) : effRarity === 'basic' || effRarity === 'uncommon' ? (
                      <span className="rpg-promote-hint">
                        {t('ws.promoteHint', { pct: Math.round(UPGRADE_RARITY_PROMOTE_CHANCE * 100) })}
                      </span>
                    ) : activeInst.stats.length > 0 ? (
                      <span className="rpg-promote-hint">
                        {t('ws.masterworkHint')}
                      </span>
                    ) : null}
                  </div>
                  {activeInst.stats.length === 0 ? (
                    <span className="rpg-muted">{t('ws.noStats')}</span>
                  ) : (
                    <>
                      <div className="rpg-stat-chips">
                        {activeInst.stats.map((st, idx) => {
                          const def = getGearStatDef(st.id);
                          const isSelected = selectedStatIdx === idx;
                          const canReroll = effRarity !== 'basic';
                          const mwBoosted = isMasterwork
                            ? Math.max(st.value + 1, Math.round(st.value * (1 + MASTERWORK_STAT_BONUS_PCT / 100)))
                            : st.value;
                          return (
                            <button
                              key={`${st.id}-${idx}`}
                              type="button"
                              disabled={!canReroll}
                              aria-pressed={isSelected}
                              className={`rpg-stat-chip is-btn ${def?.tier === 'extra_rare' ? 'extra-rare' : ''} ${isSelected ? 'selected' : ''}`}
                              title={getLocalizedGearStat(st.id, lang).desc}
                              onClick={() => {
                                setSelectedStatIdx(isSelected ? null : idx);
                                setFeedback(null);
                              }}
                            >
                              {def?.tier === 'extra_rare' ? <Sparkles size={10} strokeWidth={2} /> : null}
                              <span>
                                {formatStatLabel({ id: st.id, value: mwBoosted }, lang)}
                                {isMasterwork ? ' ★' : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {effRarity !== 'basic' && (
                        <div className="rpg-reroll-bar">
                          {selectedStatIdx !== null && activeInst.stats[selectedStatIdx] ? (
                            <>
                              <span className="rpg-reroll-copy">
                                {getLocalizedGearStat(activeInst.stats[selectedStatIdx].id, lang).label}
                              </span>
                              <button
                                type="button"
                                className="rpg-reroll-btn"
                                disabled={profile.coins < rerollCostFc}
                                onClick={handleReroll}
                              >
                                <RefreshCw size={12} />{' '}
                                {t('ws.rerollBtn', { cost: rerollCostFc.toLocaleString() })}
                              </button>
                            </>
                          ) : (
                            <span className="rpg-muted">{t('ws.rerollHint')}</span>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Duplicate Fusion / Tempering (same model + same rarity) */}
                {effRarity !== 'basic' && activeInst.stats.length > 0 && (
                  <div className="rpg-fusion-box">
                    <div className="rpg-fusion-head">
                      <div className="rpg-fusion-title">
                        <GitMerge size={14} className="text-amber-400" />
                        <span>{t('ws.fuseTitle')}</span>
                      </div>
                      <span className={`rpg-temper-rank-pill ${curTemper >= MAX_TEMPER_LEVEL ? 'maxed' : ''}`}>
                        {curTemper >= MAX_TEMPER_LEVEL
                          ? t('ws.fuseMaxed')
                          : `★${curTemper}/${MAX_TEMPER_LEVEL}`}
                      </span>
                    </div>
                    <p className="rpg-fusion-sub">{t('ws.fuseSub')}</p>

                    {fusionFeedback && (
                      <div className={`rpg-feedback ${fusionFeedback.tone}`}>
                        {fusionFeedback.text}
                      </div>
                    )}

                    {curTemper < MAX_TEMPER_LEVEL && (
                      <>
                        <div className="rpg-fusion-preview">
                          {activeInst.stats.map((st, idx) => {
                            const step = getTemperStatStep(st.id, st.value);
                            const loc = getLocalizedGearStat(st.id, lang);
                            return (
                              <div key={`${st.id}-prev-${idx}`} className="rpg-fusion-prev-row">
                                <span className="rpg-fusion-prev-name">{loc.short}</span>
                                <span className="rpg-fusion-prev-val">
                                  +{st.value}% <ArrowRight size={10} />{' '}
                                  <strong>+{step.nextValue}%</strong>
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {eligibleDonors.length === 0 ? (
                          <div className="rpg-muted">{t('ws.fuseNoDupes')}</div>
                        ) : (
                          <div className="rpg-donor-section">
                            <span className="rpg-donor-label">{t('ws.fuseSelectDonor')}</span>
                            <div className="rpg-donor-list">
                              {eligibleDonors.map((donor) => {
                                const isSel = activeDonor?.instanceId === donor.instanceId;
                                const refund = Math.round((donor.investedUpgradeFc ?? 0) * 0.5);
                                return (
                                  <button
                                    key={donor.instanceId}
                                    type="button"
                                    aria-pressed={isSel}
                                    className={`rpg-donor-card ${isSel ? 'selected' : ''}`}
                                    onClick={() => {
                                      setSelectedDonorId(isSel ? null : donor.instanceId);
                                      setFusionFeedback(null);
                                    }}
                                  >
                                    <div className="rpg-donor-stats">
                                      {donor.stats.map((st, idx) => (
                                        <span key={`${st.id}-d-${idx}`} className="rpg-donor-chip">
                                          {formatStatLabel(st, lang)}
                                        </span>
                                      ))}
                                    </div>
                                    <div className="rpg-donor-meta">
                                      <span>{getUpgradeCount(donor)}/5</span>
                                      {refund > 0 && (
                                        <span className="rpg-donor-refund">
                                          {t('ws.fuseRefund', { fc: refund.toLocaleString() })}
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                            {activeDonor && (
                              <button
                                type="button"
                                className="rpg-fuse-btn"
                                disabled={profile.coins < fuseCostFc}
                                onClick={handleFuse}
                              >
                                <GitMerge size={13} />{' '}
                                {t('ws.fuseConfirm', { cost: fuseCostFc.toLocaleString() })}
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Active Slot Upgrade Choices (cheaper FC tuning) */}
                <div className="rpg-slot-panel">
                  <div className="rpg-slot-head">
                    <div className="rpg-slot-head-copy">
                      <h4>{getLocalizedUpgradeSlot(kind, activeSlot.id, lang).label}</h4>
                      <p>{getLocalizedUpgradeSlot(kind, activeSlot.id, lang).desc}</p>
                    </div>
                    <div className="rpg-cost-badge">
                      {slotInstalledOptId
                        ? t('ws.installed')
                        : curUpgrades >= MAX_ITEM_UPGRADES
                        ? t('ws.maxed')
                        : `${nextCostFc.toLocaleString()} FC`}
                    </div>
                  </div>

                  {feedback && (
                    <div className={`rpg-feedback ${feedback.tone}`}>{feedback.text}</div>
                  )}

                  <div className="rpg-part-grid">
                    {activeSlot.options.map((opt) => {
                      const isInstalled = slotInstalledOptId === opt.id;
                      const disabled = !canUpgradeMore || profile.coins < nextCostFc;
                      return (
                        <div
                          key={opt.id}
                          className={`rpg-part-card ${isInstalled ? 'installed' : ''}`}
                        >
                          <div className="rpg-part-info">
                            <span className="rpg-part-name">{opt.label}</span>
                            <span className="rpg-part-bonus">{formatUpgradePartBonus(opt.bonus, lang)}</span>
                          </div>
                          {isInstalled ? (
                            <span className="rpg-installed-tag">
                              {t('ws.fitted')} <Check size={12} strokeWidth={2.2} />
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="rpg-fit-btn"
                              disabled={disabled}
                              onClick={() => handleInstall(opt.id)}
                            >
                              {curUpgrades >= MAX_ITEM_UPGRADES
                                ? '5/5'
                                : slotInstalledOptId
                                ? t('ws.filled')
                                : t('ws.fitCost', { cost: nextCostFc.toLocaleString() })}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
