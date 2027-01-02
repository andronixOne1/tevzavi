import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Disc,
  Fish,
  Layers,
  Lock,
  Pencil,
  Plus,
  Shield,
  Sliders,
  Trash2,
  Waves,
  X,
} from 'lucide-react';
import {
  BRAIDS,
  LEADERS,
  LURES,
  REEL_GEAR_RATIOS,
  REELS,
  RIGS,
  RODS,
  type TackleLoadout,
} from '../data/tackle';
import {
  getAnyMythicPerkId,
  getGearSetDef,
  getMythicStatId,
  isMythicTerminalInstance,
  RARITY_META,
  type ItemRarity,
} from '../data/rpgItems';
import { getLureColorById } from '../data/lureColors';
import {
  MAX_TACKLE_PRESETS,
  PRESET_ICONS,
  getFirstAvailablePresetIconId,
  getPresetIconDef,
  type PresetIconId,
  type TacklePreset,
} from '../data/presets';
import {
  enforceSingleMythicLoadout,
  getLeaderStockQty,
  getOwnedLureStacks,
  getRigStockQty,
  inspectPresetMissingSlots,
  isItemNew,
  makeLureStackKey,
  type PlayerProfile,
} from '../engine/economy';
import { useI18n } from '../i18n/I18nContext';
import { translatePowerClass, translateRarity, translateRodAction } from '../i18n/translations';
import { getLocalizedMythicPerk, getLocalizedTerminalStat } from '../i18n/bonusTranslations';
import { ROD_ACTION_SHORT } from '../data/rodAction';
import { PresetIconGlyph } from './PresetIconGlyph';
import {
  compareBraids,
  compareLures,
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

interface PresetsPanelProps {
  profile: PlayerProfile;
  loadout: TackleLoadout;
  rodInstanceId?: string;
  reelInstanceId?: string;
  braidInstanceId?: string;
  leaderInstanceId?: string;
  rigInstanceId?: string;
  lureStackKey?: string;
  activePresetId?: string | null;
  onSavePreset: (preset: TacklePreset) => { ok: boolean; error?: string };
  onDeletePreset: (presetId: string) => void;
  onApplyPreset: (preset: TacklePreset) => void;
}

type EditorSlotId = 'rod' | 'reel' | 'braid' | 'leader' | 'lure' | null;

export const PresetsPanel: React.FC<PresetsPanelProps> = ({
  profile,
  loadout,
  rodInstanceId,
  reelInstanceId,
  braidInstanceId,
  leaderInstanceId,
  rigInstanceId,
  lureStackKey,
  activePresetId,
  onSavePreset,
  onDeletePreset,
  onApplyPreset,
}) => {
  const { lang, t } = useI18n();
  const presets = useMemo(() => profile.presets ?? [], [profile.presets]);
  const [editing, setEditing] = useState<TacklePreset | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [openSlot, setOpenSlot] = useState<EditorSlotId>(null);
  const [loadedFlash, setLoadedFlash] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lureSort, setLureSort] = useState<LureSortState>(() => loadLureSortState());
  const handleLureSortChange = (next: LureSortState) => {
    setLureSort(next);
    saveLureSortState(next);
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
  const [braidSort, setBraidSort] = useState<BraidSortState>(() => loadBraidSortState());
  const handleBraidSortChange = (next: BraidSortState) => {
    setBraidSort(next);
    saveBraidSortState(next);
  };

  const ownedStacks = useMemo(() => getOwnedLureStacks(profile), [profile]);
  const sortedOwnedLureStacks = useMemo(
    () =>
      ownedStacks
        .map((stack) => ({ stack, spec: LURES.find((l) => l.id === stack.lureId) }))
        .filter((x): x is { stack: (typeof ownedStacks)[number]; spec: (typeof LURES)[number] } =>
          Boolean(x.spec)
        )
        .sort((a, b) =>
          compareLures(
            a.spec,
            b.spec,
            lureSort,
            a.stack.colorId,
            b.stack.colorId,
            a.stack,
            b.stack
          )
        ),
    [ownedStacks, lureSort]
  );
  const ownedLeaders = useMemo(
    () => LEADERS.filter((l) => l.id === 'none' || getLeaderStockQty(profile, l.id) > 0),
    [profile]
  );
  const ownedSoftRigs = useMemo(
    () => RIGS.filter((r) => r.requiresSoftbait && getRigStockQty(profile, r.id) > 0),
    [profile]
  );

  const buildDraftFromCurrent = (
    id: string,
    iconId: PresetIconId,
    name = ''
  ): TacklePreset => ({
    id,
    name,
    iconId,
    rodId: loadout.rod.id,
    rodInstanceId,
    reelId: loadout.reel.id,
    reelInstanceId,
    gearRatioId: loadout.gearRatio.id,
    braidId: loadout.braid.id,
    braidInstanceId,
    leaderId: loadout.leader.id,
    leaderInstanceId,
    lureId: loadout.lure.id,
    lureColorId: loadout.lureColorId,
    lureStackKey: lureStackKey ?? makeLureStackKey(loadout.lure.id, loadout.lureColorId),
    rigId: loadout.rig.id,
    rigInstanceId,
    weightId: loadout.weight.id,
    updatedAt: Date.now(),
  });

  const openCreateEditor = () => {
    if (presets.length >= MAX_TACKLE_PRESETS) return;
    const iconId = getFirstAvailablePresetIconId(presets);
    const id = `preset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    setEditing(
      buildDraftFromCurrent(
        id,
        iconId,
        t('preset.defaultName', { n: presets.length + 1 })
      )
    );
    setEditorError(null);
    setOpenSlot(null);
    setLoadedFlash(false);
  };

  const openEditEditor = (preset: TacklePreset) => {
    setEditing({ ...preset });
    setEditorError(null);
    setOpenSlot(null);
    setLoadedFlash(false);
  };

  const usedByOtherIconMap = useMemo(() => {
    const m = new Map<PresetIconId, string>();
    if (!editing) return m;
    for (const p of presets) {
      if (p.id !== editing.id) {
        m.set(p.iconId, p.name);
      }
    }
    return m;
  }, [presets, editing]);

  const handleLoadCurrentIntoDraft = () => {
    if (!editing) return;
    setEditing((cur) =>
      cur
        ? {
            ...buildDraftFromCurrent(cur.id, cur.iconId, cur.name),
          }
        : null
    );
    setLoadedFlash(true);
    window.setTimeout(() => setLoadedFlash(false), 1200);
  };

  const handleSave = () => {
    if (!editing) return;
    const trimmed = editing.name.trim();
    if (!trimmed) {
      setEditorError(t('preset.nameRequired'));
      return;
    }
    if (usedByOtherIconMap.has(editing.iconId)) {
      setEditorError(t('preset.iconTaken'));
      return;
    }
    const res = onSavePreset({
      ...editing,
      name: trimmed.slice(0, 22),
      updatedAt: Date.now(),
    });
    if (!res.ok) {
      setEditorError(res.error ?? 'Could not save preset.');
      return;
    }
    setEditing(null);
    setEditorError(null);
  };

  const getRodLabel = (rodId: string, instId?: string) => {
    const inst = instId ? profile.rodInstances?.find((i) => i.instanceId === instId) : undefined;
    const spec = RODS.find((r) => r.id === (inst?.baseId ?? rodId));
    return { name: spec ? `${spec.brand} ${spec.name}` : rodId, rarity: (inst?.setId ? 'set' : inst?.rarity ?? 'basic') as ItemRarity, setId: inst?.setId, spec };
  };
  const getReelLabel = (reelId: string, ratioId: string, instId?: string) => {
    const inst = instId ? profile.reelInstances?.find((i) => i.instanceId === instId) : undefined;
    const spec = REELS.find((r) => r.id === (inst?.baseId ?? reelId));
    const ratio = REEL_GEAR_RATIOS.find((g) => g.id === ratioId) ?? REEL_GEAR_RATIOS[0];
    return { name: spec ? `${spec.name} ${ratio.code}` : reelId, rarity: (inst?.setId ? 'set' : inst?.rarity ?? 'basic') as ItemRarity, setId: inst?.setId, spec, ratio };
  };
  const getBraidLabel = (braidId: string, instId?: string) => {
    const inst = instId ? profile.braidInstances?.find((i) => i.instanceId === instId) : undefined;
    const spec = BRAIDS.find((b) => b.id === (inst?.baseId ?? braidId));
    return { name: spec ? `${spec.label} #${spec.pe}` : braidId, rarity: (inst?.setId ? 'set' : inst?.rarity ?? 'basic') as ItemRarity, spec };
  };
  const getLeaderLabel = (leaderId: string) => {
    const spec = LEADERS.find((l) => l.id === leaderId);
    return spec?.name ?? leaderId;
  };
  const getLureLabel = (lureId: string, colorId: string, stackKey?: string) => {
    const stack =
      (stackKey ? profile.ownedLures[stackKey] : undefined) ??
      profile.ownedLures[makeLureStackKey(lureId, colorId)];
    const spec = LURES.find((l) => l.id === (stack?.lureId ?? lureId));
    const col = getLureColorById(stack?.colorId ?? colorId, spec?.category);
    return {
      name: spec ? `${spec.name}` : lureId,
      colorShort: col.shortName,
      colorHex: col.primaryHex,
      colorHex2: col.secondaryHex,
      rarity: (stack?.setId ? 'set' : stack?.rarity ?? 'basic') as ItemRarity,
      spec,
      stack,
    };
  };

  return (
    <>
      <section className="card">
        <div className="card-head">
          <h2>
            <Layers size={15} className="inline-mr" /> {t('preset.title')}
          </h2>
          <span
            className="meta-pill"
            style={
              presets.length >= MAX_TACKLE_PRESETS
                ? { color: '#fde68a', borderColor: 'rgba(245, 158, 11, 0.35)' }
                : undefined
            }
          >
            {presets.length} / {MAX_TACKLE_PRESETS}
          </span>
        </div>

        {presets.length === 0 ? (
          <div className="empty-folder-box">
            <Layers size={26} style={{ color: 'var(--accent-bright)' }} />
            <p>{t('preset.emptyHint')}</p>
            <button type="button" className="btn-gold-pill" onClick={openCreateEditor}>
              <Plus size={14} strokeWidth={2.2} /> {t('preset.saveCurrentCta')}
            </button>
          </div>
        ) : (
          <div className="preset-list">
            {presets.map((p) => {
              const iconDef = getPresetIconDef(p.iconId);
              const isEquipped = activePresetId === p.id;
              const missing = inspectPresetMissingSlots(profile, p);
              const r = getRodLabel(p.rodId, p.rodInstanceId);
              const rl = getReelLabel(p.reelId, p.gearRatioId, p.reelInstanceId);
              const b = getBraidLabel(p.braidId, p.braidInstanceId);
              const ldName = getLeaderLabel(p.leaderId);
              const lr = getLureLabel(p.lureId, p.lureColorId, p.lureStackKey);
              const isConfirmDel = confirmDeleteId === p.id;

              return (
                <div
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  className={`preset-card ${isEquipped ? 'equipped' : ''}`}
                  style={{ '--preset-color': iconDef.color } as React.CSSProperties}
                  onClick={() => {
                    setConfirmDeleteId(null);
                    onApplyPreset(p);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onApplyPreset(p);
                    }
                  }}
                >
                  <span className="preset-icon-badge">
                    <PresetIconGlyph iconId={p.iconId} size={20} strokeWidth={2} />
                  </span>

                  <div className="preset-card-body">
                    <div className="preset-card-title-row">
                      <span className="preset-card-name">{p.name}</span>
                      {isEquipped && (
                        <span className="preset-equipped-pill">{t('common.equipped')}</span>
                      )}
                      {!isEquipped && missing.length > 0 && (
                        <span
                          className="preset-equipped-pill"
                          style={{
                            color: '#fde68a',
                            background: 'rgba(245, 158, 11, 0.16)',
                            borderColor: 'rgba(245, 158, 11, 0.42)',
                          }}
                        >
                          <AlertTriangle size={9} style={{ marginRight: 3, verticalAlign: -1 }} />
                          {t('preset.missingGear')}
                        </span>
                      )}
                    </div>
                    <span className="preset-gear-line">
                      {r.name} · {rl.name}
                    </span>
                    <span className="preset-gear-line muted">
                      {b.name} · {ldName} · {lr.name} ({lr.colorShort})
                    </span>
                  </div>

                  <div
                    className="preset-card-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="btn-icon-sm preset-act-btn"
                      aria-label={t('preset.editPreset')}
                      title={t('preset.editPreset')}
                      onClick={() => {
                        setConfirmDeleteId(null);
                        openEditEditor(p);
                      }}
                    >
                      <Pencil size={14} strokeWidth={1.9} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon-sm preset-act-btn danger"
                      aria-label={isConfirmDel ? t('preset.confirmDelete') : 'Delete'}
                      title={isConfirmDel ? t('preset.confirmDelete') : 'Delete'}
                      style={
                        isConfirmDel
                          ? {
                              width: 'auto',
                              padding: '0 8px',
                              fontSize: '0.62rem',
                              background: 'rgba(244, 63, 94, 0.22)',
                              borderColor: 'rgba(244, 63, 94, 0.55)',
                              color: '#fda4af',
                            }
                          : undefined
                      }
                      onClick={() => {
                        if (isConfirmDel) {
                          setConfirmDeleteId(null);
                          onDeletePreset(p.id);
                        } else {
                          setConfirmDeleteId(p.id);
                        }
                      }}
                    >
                      {isConfirmDel ? (
                        t('preset.confirmDelete')
                      ) : (
                        <Trash2 size={14} strokeWidth={1.9} />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}

            {presets.length < MAX_TACKLE_PRESETS ? (
              <button type="button" className="preset-add-slot" onClick={openCreateEditor}>
                <Plus size={15} strokeWidth={2.2} />{' '}
                {t('preset.newPreset')} ({presets.length}/{MAX_TACKLE_PRESETS})
              </button>
            ) : (
              <p className="card-desc" style={{ textAlign: 'center', marginTop: 2 }}>
                {t('preset.maxReached')}
              </p>
            )}
          </div>
        )}
      </section>

      {editing && (() => {
        const draftIconDef = getPresetIconDef(editing.iconId);
        const rodInfo = getRodLabel(editing.rodId, editing.rodInstanceId);
        const reelInfo = getReelLabel(editing.reelId, editing.gearRatioId, editing.reelInstanceId);
        const braidInfo = getBraidLabel(editing.braidId, editing.braidInstanceId);
        const leaderName = getLeaderLabel(editing.leaderId);
        const lureInfo = getLureLabel(editing.lureId, editing.lureColorId, editing.lureStackKey);
        const rarityDot = (rarity: ItemRarity) => (
          <span
            className={`preset-rarity-dot rarity-${rarity}`}
            style={{ '--rarity-color': RARITY_META[rarity]?.color ?? '#94a3b8' } as React.CSSProperties}
          />
        );
        const canSave = editing.name.trim().length > 0 && !usedByOtherIconMap.has(editing.iconId);

        return createPortal(
          <div
            className="modal-backdrop preset-editor-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => setEditing(null)}
          >
            <div
              className="modal-card preset-editor-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <h2>
                  {presets.some((p) => p.id === editing.id)
                    ? t('preset.editPreset')
                    : t('preset.newPreset')}
                </h2>
                <button
                  type="button"
                  className="btn-icon-sm"
                  onClick={() => setEditing(null)}
                  aria-label={t('common.close')}
                >
                  <X size={15} />
                </button>
              </div>

              <div className="preset-editor-body">
                {/* NAME + LOAD CURRENT */}
                <div>
                  <div className="preset-editor-section-head">
                    <span className="field-label">{t('preset.nameLabel')}</span>
                    <button
                      type="button"
                      className="btn-shop"
                      style={
                        loadedFlash
                          ? {
                              padding: '5px 11px',
                              minHeight: 30,
                              fontSize: '0.68rem',
                              background: 'rgba(34, 197, 94, 0.2)',
                              borderColor: 'rgba(34, 197, 94, 0.5)',
                              color: '#86efac',
                            }
                          : { padding: '5px 11px', minHeight: 30, fontSize: '0.68rem' }
                      }
                      onClick={handleLoadCurrentIntoDraft}
                    >
                      {loadedFlash ? <Check size={12} /> : <Copy size={12} />}{' '}
                      {loadedFlash ? t('preset.loaded') : t('preset.loadCurrent')}
                    </button>
                  </div>
                  <div className="preset-name-row">
                    <span
                      className="preset-icon-badge"
                      style={{ width: 38, height: 38, borderRadius: 11, '--preset-color': draftIconDef.color } as React.CSSProperties}
                    >
                      <PresetIconGlyph iconId={editing.iconId} size={19} strokeWidth={2} />
                    </span>
                    <input
                      type="text"
                      className="text-input"
                      maxLength={22}
                      value={editing.name}
                      placeholder={t('preset.namePlaceholder')}
                      onChange={(e) => {
                        setEditing((cur) => (cur ? { ...cur, name: e.target.value } : null));
                        setEditorError(null);
                      }}
                    />
                  </div>
                </div>

                {/* 20 DISTINCT COLORED ICONS PICKER */}
                <div>
                  <div className="preset-editor-section-head">
                    <span className="field-label">{t('preset.badgeIcon')}</span>
                    <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                      {t('preset.uniqueHint')}
                    </span>
                  </div>
                  <div className="preset-icon-grid">
                    {PRESET_ICONS.map((ic) => {
                      const isSel = editing.iconId === ic.id;
                      const ownerName = usedByOtherIconMap.get(ic.id);
                      const inUse = Boolean(ownerName);
                      return (
                        <button
                          key={ic.id}
                          type="button"
                          disabled={inUse}
                          aria-disabled={inUse}
                          title={inUse ? t('preset.inUseBy', { name: ownerName! }) : ic.id}
                          className={`preset-icon-opt ${isSel ? 'selected' : ''} ${inUse ? 'in-use' : ''}`}
                          style={
                            {
                              '--preset-color': ic.color,
                              '--preset-bg': ic.bg,
                            } as React.CSSProperties
                          }
                          onClick={() => {
                            if (inUse) return;
                            setEditing((cur) => (cur ? { ...cur, iconId: ic.id } : null));
                            setEditorError(null);
                          }}
                        >
                          <PresetIconGlyph iconId={ic.id} size={20} strokeWidth={1.9} />
                          {isSel && (
                            <span className="preset-icon-check">
                              <Check size={10} strokeWidth={3} />
                            </span>
                          )}
                          {inUse && (
                            <span className="preset-icon-lock">
                              <Lock size={9} strokeWidth={2.4} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5-SLOT GEAR PICKER ACCORDION */}
                <div className="preset-slot-list">
                  {/* 1. ROD */}
                  <div className={`preset-slot-card ${openSlot === 'rod' ? 'open' : ''}`}>
                    <button
                      type="button"
                      className="preset-slot-trigger"
                      onClick={() => setOpenSlot((s) => (s === 'rod' ? null : 'rod'))}
                    >
                      <div className="preset-slot-meta">
                        <span className="preset-slot-kicker">
                          <Sliders size={10} /> {t('preset.slotRod')}
                        </span>
                        <span className="preset-slot-val">
                          {rarityDot(rodInfo.rarity)}
                          <span>{rodInfo.name}</span>
                        </span>
                      </div>
                      {openSlot === 'rod' ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                    {openSlot === 'rod' && (
                      <div className="preset-slot-drawer">
                        <RodSortBar value={rodSort} onChange={handleRodSortChange} compact />
                        <div className="preset-slot-options">
                          {(profile.rodInstances ?? [])
                            .map((inst) => ({ inst, sp: RODS.find((x) => x.id === inst.baseId) }))
                            .filter((x): x is { inst: NonNullable<typeof profile.rodInstances>[number]; sp: (typeof RODS)[number] } => Boolean(x.sp))
                            .sort((a, b) =>
                              compareRods(
                                a.sp,
                                b.sp,
                                rodSort,
                                a.inst.instanceId,
                                b.inst.instanceId,
                                a.inst,
                                b.inst
                              )
                            )
                            .map(({ inst, sp }) => {
                            const act = editing.rodInstanceId === inst.instanceId;
                            const isNew = isItemNew(profile, 'rod', inst.instanceId);
                            const rodMythic = getAnyMythicPerkId(inst);
                            const rodMythicLoc = rodMythic ? getLocalizedMythicPerk(rodMythic, lang) : null;
                            return (
                              <button
                                key={inst.instanceId}
                                type="button"
                                className={`select-chip compact rarity-${inst.setId ? 'set' : inst.rarity} ${act ? 'active' : ''}`}
                                onClick={() => {
                                  setEditing((cur) => {
                                    if (!cur) return null;
                                    const enforced = enforceSingleMythicLoadout(
                                      profile,
                                      { ...loadout, rod: sp },
                                      {
                                        rodInstanceId: inst.instanceId,
                                        reelInstanceId: cur.reelInstanceId,
                                        braidInstanceId: cur.braidInstanceId,
                                        leaderInstanceId: cur.leaderInstanceId,
                                        rigInstanceId: cur.rigInstanceId,
                                      },
                                      'rod'
                                    );
                                    return {
                                      ...cur,
                                      rodId: sp.id,
                                      rodInstanceId: enforced.ids.rodInstanceId,
                                      reelId: enforced.loadout.reel.id,
                                      reelInstanceId: enforced.ids.reelInstanceId,
                                      braidId: enforced.loadout.braid.id,
                                      braidInstanceId: enforced.ids.braidInstanceId,
                                      leaderId: enforced.loadout.leader.id,
                                      leaderInstanceId: enforced.ids.leaderInstanceId,
                                      rigId: enforced.loadout.rig.id,
                                      rigInstanceId: enforced.ids.rigInstanceId,
                                    };
                                  });
                                  setOpenSlot(null);
                                }}
                              >
                                <div className="lure-chip-top">
                                  <span className="chip-title inline-icon">
                                    {rarityDot(inst.setId ? 'set' : inst.rarity)} {sp.brand} {sp.name}
                                  </span>
                                  {isNew && <span className="new-item-badge inline">{t('common.new')}</span>}
                                  <span
                                    className={`rod-action-pill compact action-${sp.action}`}
                                    title={translateRodAction(sp.action, lang)}
                                  >
                                    <span className="rod-act-code">{ROD_ACTION_SHORT[sp.action]}</span>
                                  </span>
                                  <span
                                    className={`rarity-mini-tag rarity-${inst.setId ? 'set' : inst.rarity}`}
                                    style={inst.setId ? undefined : { color: RARITY_META[inst.rarity].color }}
                                  >
                                    {getGearSetDef(inst.setId)
                                      ? `${translateRarity('set', lang)} · ${getGearSetDef(inst.setId)?.shortName}`
                                      : translateRarity(inst.rarity, lang)}
                                  </span>
                                </div>
                                {rodMythicLoc && (
                                  <div className="mini-stat-chip mythic-stat" style={{ marginTop: 3 }}>
                                    {rodMythicLoc.label}
                                  </div>
                                )}
                                <div className="chip-sub">
                                  {translatePowerClass(sp.powerLabel, lang)} ({sp.minTestG}–{sp.maxTestG}g)
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2. REEL */}
                  <div className={`preset-slot-card ${openSlot === 'reel' ? 'open' : ''}`}>
                    <button
                      type="button"
                      className="preset-slot-trigger"
                      onClick={() => setOpenSlot((s) => (s === 'reel' ? null : 'reel'))}
                    >
                      <div className="preset-slot-meta">
                        <span className="preset-slot-kicker">
                          <Disc size={10} /> {t('preset.slotReel')}
                        </span>
                        <span className="preset-slot-val">
                          {rarityDot(reelInfo.rarity)}
                          <span>{reelInfo.name}</span>
                        </span>
                      </div>
                      {openSlot === 'reel' ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                    {openSlot === 'reel' && (
                      <div className="preset-slot-drawer">
                        <div className="tab-row">
                          {REEL_GEAR_RATIOS.map((gr) => (
                            <button
                              key={gr.id}
                              type="button"
                              className={`tab-btn ${editing.gearRatioId === gr.id ? 'active' : ''}`}
                              onClick={() =>
                                setEditing((cur) => (cur ? { ...cur, gearRatioId: gr.id } : null))
                              }
                            >
                              {gr.code}
                            </button>
                          ))}
                        </div>
                        <ReelSortBar value={reelSort} onChange={handleReelSortChange} compact />
                        <div className="preset-slot-options">
                          {(profile.reelInstances ?? [])
                            .map((inst) => ({ inst, sp: REELS.find((x) => x.id === inst.baseId) }))
                            .filter((x): x is { inst: NonNullable<typeof profile.reelInstances>[number]; sp: (typeof REELS)[number] } => Boolean(x.sp))
                            .sort((a, b) =>
                              compareReels(
                                a.sp,
                                b.sp,
                                reelSort,
                                a.inst.instanceId,
                                b.inst.instanceId,
                                a.inst,
                                b.inst
                              )
                            )
                            .map(({ inst, sp }) => {
                            const act = editing.reelInstanceId === inst.instanceId;
                            const isNew = isItemNew(profile, 'reel', inst.instanceId);
                            const reelMythic = getAnyMythicPerkId(inst);
                            const reelMythicLoc = reelMythic ? getLocalizedMythicPerk(reelMythic, lang) : null;
                            return (
                              <button
                                key={inst.instanceId}
                                type="button"
                                className={`select-chip compact rarity-${inst.setId ? 'set' : inst.rarity} ${act ? 'active' : ''}`}
                                onClick={() => {
                                  setEditing((cur) => {
                                    if (!cur) return null;
                                    const enforced = enforceSingleMythicLoadout(
                                      profile,
                                      { ...loadout, reel: sp },
                                      {
                                        rodInstanceId: cur.rodInstanceId,
                                        reelInstanceId: inst.instanceId,
                                        braidInstanceId: cur.braidInstanceId,
                                        leaderInstanceId: cur.leaderInstanceId,
                                        rigInstanceId: cur.rigInstanceId,
                                      },
                                      'reel'
                                    );
                                    return {
                                      ...cur,
                                      rodId: enforced.loadout.rod.id,
                                      rodInstanceId: enforced.ids.rodInstanceId,
                                      reelId: sp.id,
                                      reelInstanceId: enforced.ids.reelInstanceId,
                                      braidId: enforced.loadout.braid.id,
                                      braidInstanceId: enforced.ids.braidInstanceId,
                                      leaderId: enforced.loadout.leader.id,
                                      leaderInstanceId: enforced.ids.leaderInstanceId,
                                      rigId: enforced.loadout.rig.id,
                                      rigInstanceId: enforced.ids.rigInstanceId,
                                    };
                                  });
                                  setOpenSlot(null);
                                }}
                              >
                                <div className="lure-chip-top">
                                  <span className="chip-title inline-icon">
                                    {rarityDot(inst.setId ? 'set' : inst.rarity)} {sp.brand} {sp.name}
                                  </span>
                                  {isNew && <span className="new-item-badge inline">{t('common.new')}</span>}
                                  <span
                                    className={`rarity-mini-tag rarity-${inst.setId ? 'set' : inst.rarity}`}
                                    style={inst.setId ? undefined : { color: RARITY_META[inst.rarity].color }}
                                  >
                                    {getGearSetDef(inst.setId)
                                      ? `${translateRarity('set', lang)} · ${getGearSetDef(inst.setId)?.shortName}`
                                      : translateRarity(inst.rarity, lang)}
                                  </span>
                                </div>
                                {reelMythicLoc && (
                                  <div className="mini-stat-chip mythic-stat" style={{ marginTop: 3 }}>
                                    {reelMythicLoc.label}
                                  </div>
                                )}
                                <div className="chip-sub">
                                  {sp.size} · {t('hud.drag')} {sp.maxDragKg}kg
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3. BRAID */}
                  <div className={`preset-slot-card ${openSlot === 'braid' ? 'open' : ''}`}>
                    <button
                      type="button"
                      className="preset-slot-trigger"
                      onClick={() => setOpenSlot((s) => (s === 'braid' ? null : 'braid'))}
                    >
                      <div className="preset-slot-meta">
                        <span className="preset-slot-kicker">
                          <Waves size={10} /> {t('preset.slotBraid')}
                        </span>
                        <span className="preset-slot-val">
                          {rarityDot(braidInfo.rarity)}
                          <span>{braidInfo.name}</span>
                        </span>
                      </div>
                      {openSlot === 'braid' ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                    {openSlot === 'braid' && (
                      <div className="preset-slot-drawer">
                        <BraidSortBar value={braidSort} onChange={handleBraidSortChange} compact />
                        <div className="preset-slot-options">
                          {(profile.braidInstances ?? [])
                            .map((inst) => ({ inst, sp: BRAIDS.find((x) => x.id === inst.baseId) }))
                            .filter((x): x is { inst: NonNullable<typeof profile.braidInstances>[number]; sp: (typeof BRAIDS)[number] } => Boolean(x.sp))
                            .sort((a, b) =>
                              compareBraids(
                                a.sp,
                                b.sp,
                                braidSort,
                                a.inst.instanceId,
                                b.inst.instanceId,
                                a.inst,
                                b.inst
                              )
                            )
                            .map(({ inst, sp }) => {
                            const act = editing.braidInstanceId === inst.instanceId;
                            const isNew = isItemNew(profile, 'braid', inst.instanceId);
                            const braidMythic = getAnyMythicPerkId(inst);
                            const braidMythicLoc = braidMythic ? getLocalizedMythicPerk(braidMythic, lang) : null;
                            return (
                              <button
                                key={inst.instanceId}
                                type="button"
                                className={`select-chip compact rarity-${inst.setId ? 'set' : inst.rarity} ${act ? 'active' : ''}`}
                                onClick={() => {
                                  setEditing((cur) => {
                                    if (!cur) return null;
                                    const enforced = enforceSingleMythicLoadout(
                                      profile,
                                      { ...loadout, braid: sp },
                                      {
                                        rodInstanceId: cur.rodInstanceId,
                                        reelInstanceId: cur.reelInstanceId,
                                        braidInstanceId: inst.instanceId,
                                        leaderInstanceId: cur.leaderInstanceId,
                                        rigInstanceId: cur.rigInstanceId,
                                      },
                                      'braid'
                                    );
                                    return {
                                      ...cur,
                                      rodId: enforced.loadout.rod.id,
                                      rodInstanceId: enforced.ids.rodInstanceId,
                                      reelId: enforced.loadout.reel.id,
                                      reelInstanceId: enforced.ids.reelInstanceId,
                                      braidId: sp.id,
                                      braidInstanceId: enforced.ids.braidInstanceId,
                                      leaderId: enforced.loadout.leader.id,
                                      leaderInstanceId: enforced.ids.leaderInstanceId,
                                      rigId: enforced.loadout.rig.id,
                                      rigInstanceId: enforced.ids.rigInstanceId,
                                    };
                                  });
                                  setOpenSlot(null);
                                }}
                              >
                                <div className="lure-chip-top">
                                  <span className="chip-title inline-icon">
                                    {rarityDot(inst.setId ? 'set' : inst.rarity)} {sp.brand} {sp.label}
                                  </span>
                                  {isNew && <span className="new-item-badge inline">{t('common.new')}</span>}
                                  <span
                                    className={`rarity-mini-tag rarity-${inst.setId ? 'set' : inst.rarity}`}
                                    style={inst.setId ? undefined : { color: RARITY_META[inst.rarity].color }}
                                  >
                                    {getGearSetDef(inst.setId)
                                      ? `${translateRarity('set', lang)} · ${getGearSetDef(inst.setId)?.shortName}`
                                      : translateRarity(inst.rarity, lang)}
                                  </span>
                                </div>
                                {braidMythicLoc && (
                                  <div className="mini-stat-chip mythic-stat" style={{ marginTop: 3 }}>
                                    {braidMythicLoc.label}
                                  </div>
                                )}
                                <div className="chip-sub">
                                  PE #{sp.pe} · {sp.breakKg}kg
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 4. LEADER */}
                  <div className={`preset-slot-card ${openSlot === 'leader' ? 'open' : ''}`}>
                    <button
                      type="button"
                      className="preset-slot-trigger"
                      onClick={() => setOpenSlot((s) => (s === 'leader' ? null : 'leader'))}
                    >
                      <div className="preset-slot-meta">
                        <span className="preset-slot-kicker">
                          <Shield size={10} /> {t('preset.slotLeader')}
                        </span>
                        <span className="preset-slot-val">
                          <span>{leaderName}</span>
                          {(() => {
                            const lq = getLeaderStockQty(profile, editing.leaderId);
                            const isInf = editing.leaderId === 'none';
                            return (
                              <span className={`term-stock-pill xs ${isInf ? 'inf' : lq <= 0 ? 'empty' : lq <= 1 ? 'low' : ''}`}>
                                {isInf ? '∞' : `×${lq}`}
                              </span>
                            );
                          })()}
                        </span>
                      </div>
                      {openSlot === 'leader' ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                    {openSlot === 'leader' && (
                      <div className="preset-slot-drawer">
                        <div className="preset-slot-options">
                          {(() => {
                            const directLd = LEADERS.find((l) => l.id === 'none')!;
                            const instRows = (profile.leaderInstances ?? [])
                              .filter((i) => i.qty > 0)
                              .map((inst) => ({ inst, ld: LEADERS.find((l) => l.id === inst.baseId) }))
                              .filter((x): x is { inst: NonNullable<typeof profile.leaderInstances>[number]; ld: (typeof LEADERS)[number] } => Boolean(x.ld));
                            const rows: Array<{ key: string; ld: (typeof LEADERS)[number]; inst?: NonNullable<typeof profile.leaderInstances>[number] }> = [
                              { key: 'none', ld: directLd },
                              ...(instRows.length > 0
                                ? instRows.map((x) => ({ key: x.inst.instanceId, ld: x.ld, inst: x.inst }))
                                : ownedLeaders.filter((l) => l.id !== 'none').map((ld) => ({ key: ld.id, ld }))),
                            ];
                            return rows.map(({ key, ld, inst }) => {
                              const newKey = inst?.instanceId ?? ld.id;
                              const isNew = ld.id !== 'none' && isItemNew(profile, 'leader', newKey);
                              const lq = inst ? inst.qty : getLeaderStockQty(profile, ld.id);
                              const isInf = ld.id === 'none';
                              const mythicStatId =
                                inst?.rarity === 'mythic' ? getMythicStatId(inst.stats) : null;
                              const mythicLoc = mythicStatId
                                ? getLocalizedTerminalStat(mythicStatId, lang)
                                : null;
                              const act = inst && editing.leaderInstanceId
                                ? editing.leaderInstanceId === inst.instanceId
                                : editing.leaderId === ld.id && (!inst || !editing.leaderInstanceId);
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  className={`select-chip compact ${act ? 'active' : ''} ${inst && inst.rarity !== 'basic' ? `rarity-${inst.rarity}` : ''}`}
                                  onClick={() => {
                                    setEditing((cur) => {
                                      if (!cur) return null;
                                      const pickedMythic = isMythicTerminalInstance(inst);
                                      const curRigInst = cur.rigInstanceId
                                        ? profile.rigInstances?.find((i) => i.instanceId === cur.rigInstanceId)
                                        : undefined;
                                      if (pickedMythic && isMythicTerminalInstance(curRigInst)) {
                                        const safeRig = profile.rigInstances?.find(
                                          (i) =>
                                            i.qty > 0 &&
                                            !isMythicTerminalInstance(i) &&
                                            RIGS.some((r) => r.id === i.baseId && r.requiresSoftbait)
                                        );
                                        return {
                                          ...cur,
                                          leaderId: ld.id,
                                          leaderInstanceId: inst?.instanceId,
                                          rigId: safeRig?.baseId ?? 'direct',
                                          rigInstanceId: safeRig?.instanceId,
                                          weightId: safeRig?.weightId ?? 'w_0',
                                        };
                                      }
                                      return { ...cur, leaderId: ld.id, leaderInstanceId: inst?.instanceId };
                                    });
                                    setOpenSlot(null);
                                  }}
                                >
                                  <div className="lure-chip-top">
                                    <span className="chip-title">
                                      {inst && inst.rarity !== 'basic' ? rarityDot(inst.rarity) : null} {ld.name}
                                      {mythicLoc ? ` · ${mythicLoc.short}` : ''}
                                    </span>
                                    {isNew && <span className="new-item-badge inline">{t('common.new')}</span>}
                                    <span className={`term-stock-pill xs ${isInf ? 'inf' : lq <= 1 ? 'low' : ''}`}>
                                      {isInf ? '∞' : `×${lq}`}
                                    </span>
                                  </div>
                                  <div className="chip-sub">
                                    {ld.breakKg}kg · {t('setup.pikeCut', { pct: Math.round(ld.pikeBiteOffChance * 100) })}
                                  </div>
                                  {mythicLoc && (
                                    <div className="chip-sub mythic-inline-desc">{mythicLoc.desc}</div>
                                  )}
                                </button>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 5. LURE (+ RIG & WEIGHT if softbait) */}
                  <div className={`preset-slot-card ${openSlot === 'lure' ? 'open' : ''}`}>
                    <button
                      type="button"
                      className="preset-slot-trigger"
                      onClick={() => setOpenSlot((s) => (s === 'lure' ? null : 'lure'))}
                    >
                      <div className="preset-slot-meta">
                        <span className="preset-slot-kicker">
                          <Fish size={10} /> {t('preset.slotLure')}
                        </span>
                        <span className="preset-slot-val">
                          <span
                            className="mini-color-dot"
                            style={{
                              background: `linear-gradient(135deg, ${lureInfo.colorHex}, ${lureInfo.colorHex2})`,
                            }}
                          />
                          {rarityDot(lureInfo.rarity)}
                          <span>
                            {lureInfo.name} ({lureInfo.colorShort})
                          </span>
                        </span>
                      </div>
                      {openSlot === 'lure' ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                    {openSlot === 'lure' && (
                      <div className="preset-slot-drawer">
                        <LureSortBar value={lureSort} onChange={handleLureSortChange} compact />
                        <div className="preset-slot-options">
                          {sortedOwnedLureStacks.map(({ stack: st, spec: sp }) => {
                            const sKey = st.stackKey || makeLureStackKey(sp.id, st.colorId);
                            const col = getLureColorById(st.colorId, sp.category);
                            const rar = st.setId ? 'set' : st.rarity ?? 'basic';
                            const act = editing.lureStackKey
                              ? editing.lureStackKey === sKey
                              : editing.lureId === sp.id && editing.lureColorId === st.colorId;
                            return (
                              <button
                                key={sKey}
                                type="button"
                                className={`select-chip compact rarity-${rar} ${act ? 'active' : ''}`}
                                onClick={() => {
                                  const ownedInsts = (profile.rigInstances ?? []).filter(
                                    (i) => i.qty > 0 && RIGS.some((r) => r.id === i.baseId && r.requiresSoftbait)
                                  );
                                  setEditing((cur) => {
                                    if (!cur) return null;
                                    if (!sp.supportsRig) {
                                      return {
                                        ...cur,
                                        lureId: sp.id,
                                        lureColorId: st.colorId,
                                        lureStackKey: sKey,
                                        rigId: 'direct',
                                        rigInstanceId: undefined,
                                        weightId: 'w_0',
                                      };
                                    }
                                    const curLeaderInst = cur.leaderInstanceId
                                      ? profile.leaderInstances?.find((i) => i.instanceId === cur.leaderInstanceId)
                                      : undefined;
                                    const leaderIsMythic = isMythicTerminalInstance(curLeaderInst);
                                    const pickedRigInst =
                                      (cur.rigInstanceId
                                        ? ownedInsts.find(
                                            (i) =>
                                              i.instanceId === cur.rigInstanceId &&
                                              (!leaderIsMythic || !isMythicTerminalInstance(i))
                                          )
                                        : undefined) ??
                                      (leaderIsMythic
                                        ? ownedInsts.find((i) => !isMythicTerminalInstance(i))
                                        : undefined) ??
                                      ownedInsts[0];
                                    const nextRigId =
                                      pickedRigInst?.baseId ??
                                      (cur.rigId && ownedSoftRigs.some((r) => r.id === cur.rigId)
                                        ? cur.rigId
                                        : ownedSoftRigs[0]?.id ?? 'direct');
                                    const nextWeightId =
                                      pickedRigInst?.weightId ??
                                      (cur.weightId && cur.weightId !== 'w_0' ? cur.weightId : 'w_0');
                                    return {
                                      ...cur,
                                      lureId: sp.id,
                                      lureColorId: st.colorId,
                                      lureStackKey: sKey,
                                      rigId: nextRigId,
                                      rigInstanceId: pickedRigInst?.instanceId,
                                      weightId: nextWeightId,
                                    };
                                  });
                                }}
                              >
                                <div className="lure-chip-top">
                                  <span className="chip-title inline-icon">
                                    <span
                                      className="mini-color-dot"
                                      style={{
                                        background: `linear-gradient(135deg, ${col.primaryHex}, ${col.secondaryHex})`,
                                      }}
                                    />
                                    {rarityDot(rar)} {sp.name}
                                  </span>
                                  {isItemNew(profile, 'lure', sKey) && (
                                    <span className="new-item-badge inline">{t('common.new')}</span>
                                  )}
                                  <span className="chip-sub">×{st.qty}</span>
                                </div>
                                <div className="chip-sub">
                                  {col.shortName} · {sp.weightG}g · {sp.lengthMm}mm
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        {lureInfo.spec?.supportsRig && (
                          <>
                            {(profile.rigInstances && profile.rigInstances.length > 0) ? (
                              <div className="tab-row" style={{ flexWrap: 'wrap' }}>
                                {[...profile.rigInstances]
                                  .filter((i) => i.qty > 0)
                                  .map((inst) => ({ inst, rg: RIGS.find((r) => r.id === inst.baseId && r.requiresSoftbait) }))
                                  .filter((x): x is { inst: NonNullable<typeof profile.rigInstances>[number]; rg: (typeof RIGS)[number] } => Boolean(x.rg))
                                  .sort((a, b) => ((a.inst.weightG ?? Infinity) - (b.inst.weightG ?? Infinity)) || a.rg.name.localeCompare(b.rg.name))
                                  .map(({ inst, rg }) => {
                                    const mythicStatId =
                                      inst.rarity === 'mythic' ? getMythicStatId(inst.stats) : null;
                                    const mythicLoc = mythicStatId
                                      ? getLocalizedTerminalStat(mythicStatId, lang)
                                      : null;
                                    return (
                                      <button
                                        key={inst.instanceId}
                                        type="button"
                                        className={`tab-btn ${
                                          (editing.rigInstanceId
                                            ? editing.rigInstanceId === inst.instanceId
                                            : editing.rigId === rg.id &&
                                              (!editing.weightId || editing.weightId === inst.weightId))
                                            ? 'active'
                                            : ''
                                        }`}
                                        onClick={() =>
                                          setEditing((cur) => {
                                            if (!cur) return null;
                                            const pickedMythic = isMythicTerminalInstance(inst);
                                            const curLeaderInst = cur.leaderInstanceId
                                              ? profile.leaderInstances?.find((i) => i.instanceId === cur.leaderInstanceId)
                                              : undefined;
                                            if (pickedMythic && isMythicTerminalInstance(curLeaderInst)) {
                                              const safeLeader = profile.leaderInstances?.find(
                                                (i) => i.qty > 0 && !isMythicTerminalInstance(i)
                                              );
                                              return {
                                                ...cur,
                                                leaderId: safeLeader?.baseId ?? 'none',
                                                leaderInstanceId: safeLeader?.instanceId,
                                                rigId: rg.id,
                                                rigInstanceId: inst.instanceId,
                                                ...(inst.weightId ? { weightId: inst.weightId } : {}),
                                              };
                                            }
                                            return {
                                              ...cur,
                                              rigId: rg.id,
                                              rigInstanceId: inst.instanceId,
                                              ...(inst.weightId ? { weightId: inst.weightId } : {}),
                                            };
                                          })
                                        }
                                      >
                                        {inst.weightG && inst.weightG > 0 ? `${inst.weightG}g ` : ''}
                                        {inst.rarity !== 'basic' ? rarityDot(inst.rarity) : null}{' '}
                                        {rg.name}
                                        {mythicLoc ? ` · ${mythicLoc.short}` : ''}
                                        <span className="preset-tab-qty">×{inst.qty}</span>
                                      </button>
                                    );
                                  })}
                              </div>
                            ) : ownedSoftRigs.length > 0 && (
                              <div className="tab-row" style={{ flexWrap: 'wrap' }}>
                                {ownedSoftRigs.map((rg) => {
                                  const rq = getRigStockQty(profile, rg.id);
                                  return (
                                    <button
                                      key={rg.id}
                                      type="button"
                                      className={`tab-btn ${editing.rigId === rg.id ? 'active' : ''}`}
                                      onClick={() =>
                                        setEditing((cur) => (cur ? { ...cur, rigId: rg.id } : null))
                                      }
                                    >
                                      {rg.name}
                                      <span className="preset-tab-qty">×{rq}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {editorError && <div className="rpg-feedback err">{editorError}</div>}
              </div>

              <div className="preset-editor-foot">
                <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  className="btn-gold-pill preset-save-btn"
                  disabled={!canSave}
                  onClick={handleSave}
                >
                  <Check size={14} strokeWidth={2.4} /> {t('preset.saveBtn')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}
    </>
  );
};
