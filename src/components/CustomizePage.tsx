import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Coins, Disc, Sliders, Sparkles } from 'lucide-react';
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
  getGearSetDef,
  MAX_ITEM_UPGRADES,
  RARITY_META,
  UPGRADE_RARITY_PROMOTE_CHANCE,
  formatStatLabel,
  getGearStatDef,
  getUpgradeCostFc,
  getUpgradeCount,
  getUpgradeSlotsForKind,
  type ItemRarity,
  type OwnedGearInstance,
  type RolledStat,
} from '../data/rpgItems';
import { isItemNew, type NewItemKind, type PlayerProfile } from '../engine/economy';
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
  const [feedback, setFeedback] = useState<{
    text: string;
    tone: 'ok' | 'promote' | 'err';
  } | null>(null);

  const activeInst =
    instances.find((i) => i.instanceId === selectedId) ?? instances[0] ?? null;
  const slots = getUpgradeSlotsForKind(kind);
  const activeSlot = slots.find((s) => s.id === selectedSlotId) ?? slots[0];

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
  const nextCostFc = getUpgradeCostFc(basePriceFc, curUpgrades);
  const rarity = activeInst?.rarity ?? 'basic';
  const meta = RARITY_META[rarity];
  const slotInstalledOptId = activeInst?.upgrades?.[activeSlot.id];
  const canUpgradeMore = curUpgrades < MAX_ITEM_UPGRADES && !slotInstalledOptId;

  const switchKind = (next: 'rod' | 'reel') => {
    setKind(next);
    const list = next === 'rod' ? profile.rodInstances ?? [] : profile.reelInstances ?? [];
    const pref = next === 'rod' ? equippedRodInstanceId : equippedReelInstanceId;
    setSelectedId((pref && list.some((i) => i.instanceId === pref) ? pref : list[0]?.instanceId) ?? '');
    setSelectedSlotId(getUpgradeSlotsForKind(next)[0].id);
    setFeedback(null);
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

  const isEquipped =
    activeInst &&
    ((kind === 'rod' && activeInst.instanceId === equippedRodInstanceId) ||
      (kind === 'reel' && activeInst.instanceId === equippedReelInstanceId));

  return (
    <div className="rpg-page-screen">
      <div className="rpg-page-header">
        <button className="rpg-back-btn" onClick={onBack}>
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
          className={`rpg-tab-btn ${kind === 'rod' ? 'active' : ''}`}
          onClick={() => switchKind('rod')}
        >
          <Sliders size={14} strokeWidth={1.7} /> {t('setup.rods')} ({profile.rodInstances?.length ?? 0})
        </button>
        <button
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
            {/* Horizontal instance selector */}
            <div className="rpg-instance-strip">
              {instances.map((inst) => {
                const spec =
                  kind === 'rod'
                    ? RODS.find((r) => r.id === inst.baseId)
                    : REELS.find((r) => r.id === inst.baseId);
                if (!spec) return null;
                const effRarity = inst.setId ? 'set' : inst.rarity ?? 'basic';
                const rm = RARITY_META[effRarity];
                const upCount = getUpgradeCount(inst);
                const eq =
                  (kind === 'rod' && inst.instanceId === equippedRodInstanceId) ||
                  (kind === 'reel' && inst.instanceId === equippedReelInstanceId);
                const isNew = isItemNew(profile, kind, inst.instanceId);
                return (
                  <button
                    key={inst.instanceId}
                    className={`rpg-inst-card ${activeInst?.instanceId === inst.instanceId ? 'selected' : ''} rarity-${effRarity}`}
                    style={
                      effRarity === 'set'
                        ? undefined
                        : { borderColor: activeInst?.instanceId === inst.instanceId ? rm.color : rm.borderColor }
                    }
                    onClick={() => {
                      setSelectedId(inst.instanceId);
                      setFeedback(null);
                      if (isNew) onMarkItemSeen?.(kind, inst.instanceId);
                    }}
                  >
                    {isNew && <span className="new-item-badge">{t('common.new')}</span>}
                    <div className="rpg-inst-top">
                      <span
                        className={`rarity-pill rarity-${effRarity}`}
                        style={effRarity === 'set' ? undefined : { color: rm.color, borderColor: rm.borderColor }}
                      >
                        {translateRarity(effRarity, lang)}
                      </span>
                      {(() => {
                        const sDef = getGearSetDef(inst.setId);
                        return sDef ? (
                          <span className="set-name-pill iridescent">
                            {sDef.shortName}
                          </span>
                        ) : null;
                      })()}
                      {eq && <span className="rpg-eq-tag">{t('ws.eq')}</span>}
                    </div>
                    <div className="rpg-inst-name">{spec.name}</div>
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

            {activeInst && (() => {
              const bpRarity = activeInst.setId ? 'set' : rarity;
              return (
              <div
                className={`rpg-blueprint-card rarity-${bpRarity}`}
                style={bpRarity === 'set' ? undefined : { borderColor: meta.borderColor, boxShadow: meta.glow }}
              >
                <div className="rpg-bp-head">
                  <div>
                    <div className="rpg-bp-title-row">
                      <span
                        className={`rarity-pill rarity-${bpRarity}`}
                        style={bpRarity === 'set' ? undefined : { color: meta.color, borderColor: meta.borderColor, background: meta.bgTint }}
                      >
                        {translateRarity(bpRarity, lang)}
                      </span>
                      {(() => {
                        const sDef = getGearSetDef(activeInst.setId);
                        return sDef ? (
                          <span className="set-name-pill iridescent">
                            {sDef.name}
                          </span>
                        ) : null;
                      })()}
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

                {/* Rolled Stats */}
                <div className="rpg-stats-box">
                  <div className="rpg-section-label">
                    {t('ws.rolledStats')} ({activeInst.stats.length}/{meta.targetStats})
                    {(rarity === 'basic' || rarity === 'uncommon') && curUpgrades < MAX_ITEM_UPGRADES && (
                      <span className="rpg-promote-hint">
                        {t('ws.promoteHint', { pct: Math.round(UPGRADE_RARITY_PROMOTE_CHANCE * 100) })}
                      </span>
                    )}
                  </div>
                  {activeInst.stats.length === 0 ? (
                    <span className="rpg-muted">{t('ws.noStats')}</span>
                  ) : (
                    <div className="rpg-stat-chips">
                      {activeInst.stats.map((st) => {
                        const def = getGearStatDef(st.id);
                        return (
                          <span
                            key={st.id}
                            className={`rpg-stat-chip ${def?.tier === 'extra_rare' ? 'extra-rare' : ''}`}
                            title={getLocalizedGearStat(st.id, lang).desc}
                          >
                            {def?.tier === 'extra_rare' ? <Sparkles size={10} strokeWidth={2} /> : null}
                            {formatStatLabel(st, lang)}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Active Slot Upgrade Choices */}
                <div className="rpg-slot-panel">
                  <div className="rpg-slot-head">
                    <div>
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
                              className="rpg-fit-btn"
                              disabled={disabled}
                              onClick={() => handleInstall(opt.id)}
                            >
                              {curUpgrades >= MAX_ITEM_UPGRADES
                                ? '5/5'
                                : slotInstalledOptId
                                ? t('ws.filled')
                                : t('ws.fitCost', { cost: nextCostFc })}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              );
            })()}
          </>
        )}
      </div>
    </div>
  );
}
