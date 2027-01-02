import React from 'react';
import { CheckCircle2, Coins, Layers, Lock, LockOpen, Rotate3d, Sparkles, X } from 'lucide-react';
import { Item3DPreview } from './Item3DPreview';
import type { Item3DVisualSpec } from '../scene/itemModelBuilder';
import {
  getAnyMythicPerkId,
  getGearSetDef,
  MAX_ITEM_UPGRADES,
  MAX_TEMPER_LEVEL,
  MAX_TEMPER_LEVEL_SOVEREIGN,
  RARITY_META,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  formatTerminalStatLabel,
  getBraidStatDef,
  getGearStatDef,
  getLureStatDef,
  getMythicStatId,
  getTerminalStatDef,
  getUpgradeSlotsForKind,
  hasLureStat,
  hasTerminalStat,
  type AggregatedRpgBonuses,
  type GearSetId,
  type ItemRarity,
  type OwnedBraidInstance,
  type OwnedGearInstance,
  type OwnedTerminalInstance,
} from '../data/rpgItems';
import type {
  BraidSpec,
  LeaderSpec,
  LureSpec,
  ReelSpec,
  RigSpec,
  RodSpec,
  TackleLoadout,
  WeightSpec,
} from '../data/tackle';
import { getLureColorById } from '../data/lureColors';
import type { OwnedLureStack } from '../engine/economy';
import { useI18n } from '../i18n/I18nContext';
import {
  formatLeaderBonuses,
  formatRigBonuses,
  translateLeaderCategory,
  translateLeaderDesc,
  translatePowerClass,
  translateRarity,
  translateRigDesc,
  translateRodAction,
} from '../i18n/translations';
import {
  ROD_ACTION_CURVE,
  ROD_ACTION_SHORT,
  getRodActionHighlightPills,
} from '../data/rodAction';
import {
  formatSetPieceLabel,
  formatUpgradePartBonus,
  getLocalizedBraidStat,
  getLocalizedGearStat,
  getLocalizedLureStat,
  getLocalizedMythicPerk,
  getLocalizedSetBonus,
  getLocalizedTerminalStat,
  getLocalizedUpgradeSlot,
} from '../i18n/bonusTranslations';

export type InspectableInventoryItem =
  | {
      kind: 'rod';
      spec: RodSpec;
      instance?: OwnedGearInstance;
      active: boolean;
      refundFc: number;
      onEquip: () => void;
    }
  | {
      kind: 'reel';
      spec: ReelSpec;
      instance?: OwnedGearInstance;
      hpPct: number;
      active: boolean;
      refundFc: number;
      onEquip: () => void;
    }
  | {
      kind: 'braid';
      spec: BraidSpec;
      instance?: OwnedBraidInstance;
      active: boolean;
      refundFc: number;
      onEquip: () => void;
    }
  | {
      kind: 'lure';
      spec: LureSpec;
      stack: OwnedLureStack;
      active: boolean;
      refundFc: number;
      onEquip: () => void;
    }
  | {
      kind: 'leader';
      spec: LeaderSpec;
      instance?: OwnedTerminalInstance;
      qty?: number;
      durability?: number;
      active: boolean;
      refundFc: number;
      onEquip: () => void;
    }
  | {
      kind: 'rig';
      spec: RigSpec;
      instance?: OwnedTerminalInstance;
      qty?: number;
      durability?: number;
      active: boolean;
      refundFc: number;
      onEquip: () => void;
    }
  | {
      kind: 'weight';
      spec: WeightSpec;
      qty: number;
      active: boolean;
      refundFc: number;
      onEquip: () => void;
    };

interface ItemInfoModalProps {
  item: InspectableInventoryItem;
  rpgBonuses?: AggregatedRpgBonuses;
  isLocked?: boolean;
  inPreset?: boolean;
  onToggleLock?: () => void;
  equippedLoadout?: TackleLoadout;
  readOnly?: boolean;
  onClose: () => void;
}

export const ItemInfoModal: React.FC<ItemInfoModalProps> = ({
  item,
  rpgBonuses,
  isLocked = false,
  inPreset = false,
  onToggleLock,
  equippedLoadout,
  readOnly = false,
  onClose,
}) => {
  const { lang, t } = useI18n();

  const rarity: ItemRarity =
    item.kind === 'rod' ||
    item.kind === 'reel' ||
    item.kind === 'braid' ||
    item.kind === 'leader' ||
    item.kind === 'rig'
      ? item.instance?.rarity ?? 'basic'
      : item.kind === 'lure'
      ? item.stack.rarity ?? 'basic'
      : 'basic';

  const setId: GearSetId | undefined =
    item.kind === 'rod' || item.kind === 'reel' || item.kind === 'braid'
      ? item.instance?.setId
      : item.kind === 'lure'
      ? item.stack.setId
      : undefined;

  const rMeta = RARITY_META[rarity] ?? RARITY_META.basic;
  const setDef = getGearSetDef(setId);
  const activeSetCount = setId
    ? rpgBonuses?.activeSets.find((s) => s.setId === setId)?.count ?? 0
    : 0;

  let title = '';
  let subtitle = '';
  const specs: Array<{ label: string; value: string; accent?: string; delta?: string; deltaPos?: boolean }> = [];
  const bonuses: Array<{
    key: string;
    title: string;
    tierLabel: string;
    tierClass: 'std' | 'rare' | 'chase' | 'mythic';
    desc: string;
  }> = [];

  if (item.kind === 'rod') {
    const r = item.spec;
    const eqR = equippedLoadout && !item.active ? equippedLoadout.rod : undefined;
    const sensDelta = eqR ? Math.round((r.sensitivity - eqR.sensitivity) * 100) : 0;
    const lenDelta = eqR ? Number((r.lengthM - eqR.lengthM).toFixed(2)) : 0;
    title = `${r.brand} ${r.name}`;
    subtitle = r.variantLabel || translatePowerClass(r.powerLabel, lang);
    specs.push(
      { label: t('info.testRange'), value: `${r.minTestG}–${r.maxTestG} g` },
      {
        label: t('info.length'),
        value: `${r.lengthM.toFixed(2)} m`,
        delta: eqR && lenDelta !== 0 ? `${lenDelta > 0 ? '+' : ''}${lenDelta}m` : undefined,
        deltaPos: lenDelta > 0,
      },
      {
        label: t('info.sensitivity'),
        value: `${Math.round(r.sensitivity * 100)}%`,
        delta: eqR && sensDelta !== 0 ? `${sensDelta > 0 ? '+' : ''}${sensDelta}%` : undefined,
        deltaPos: sensDelta > 0,
      },
      { label: t('info.rarity'), value: translateRarity(rarity, lang), accent: rMeta.color }
    );
    if ((item.instance?.temperLevel ?? 0) > 0) {
      const cap =
        (item.instance?.temperLevel ?? 0) > MAX_TEMPER_LEVEL
          ? MAX_TEMPER_LEVEL_SOVEREIGN
          : MAX_TEMPER_LEVEL;
      specs.push({ label: t('ws.temperRank'), value: `★${item.instance?.temperLevel}/${cap}`, accent: '#fbbf24' });
    }
    const rodMythicId = item.instance ? getAnyMythicPerkId(item.instance) : null;
    if (rodMythicId) {
      const mLoc = getLocalizedMythicPerk(rodMythicId, lang);
      bonuses.push({
        key: `mythic_${rodMythicId}`,
        title: mLoc.label,
        tierLabel: t('info.tierMythic'),
        tierClass: 'mythic',
        desc: mLoc.desc,
      });
    }
    for (const st of item.instance?.stats ?? []) {
      const def = getGearStatDef(st.id);
      const loc = getLocalizedGearStat(st.id, lang);
      const isExtra = def?.tier === 'extra_rare';
      bonuses.push({
        key: st.id,
        title: `${formatStatLabel(st, lang)} — ${loc.label}`,
        tierLabel: isExtra ? t('info.tierExtraRare') : t('info.tierStandard'),
        tierClass: isExtra ? 'rare' : 'std',
        desc: loc.desc,
      });
    }
  } else if (item.kind === 'reel') {
    const rl = item.spec;
    const eqRl = equippedLoadout && !item.active ? equippedLoadout.reel : undefined;
    const dragDelta = eqRl ? Number((rl.maxDragKg - eqRl.maxDragKg).toFixed(1)) : 0;
    const sensDelta = eqRl ? Math.round((rl.sensitivity - eqRl.sensitivity) * 100) : 0;
    title = `${rl.brand} ${rl.name}`;
    subtitle = `${t('ws.size')} ${rl.size}`;
    specs.push(
      {
        label: t('info.maxDrag'),
        value: `${rl.maxDragKg} kg`,
        delta: eqRl && dragDelta !== 0 ? `${dragDelta > 0 ? '+' : ''}${dragDelta}kg` : undefined,
        deltaPos: dragDelta > 0,
      },
      { label: t('info.optimalWeight'), value: `≤${rl.optimalMaxWeightG} g` },
      { label: t('info.durability'), value: `${Math.round(item.hpPct)}%` },
      {
        label: t('info.sensitivity'),
        value: `${Math.round(rl.sensitivity * 100)}%`,
        delta: eqRl && sensDelta !== 0 ? `${sensDelta > 0 ? '+' : ''}${sensDelta}%` : undefined,
        deltaPos: sensDelta > 0,
      }
    );
    if ((item.instance?.temperLevel ?? 0) > 0) {
      const cap =
        item.instance?.mythicPerkId === 'mythic_reel_sovereign_amp'
          ? MAX_TEMPER_LEVEL_SOVEREIGN
          : MAX_TEMPER_LEVEL;
      specs.push({ label: t('ws.temperRank'), value: `★${item.instance?.temperLevel}/${Math.max(cap, item.instance?.temperLevel ?? 0)}`, accent: '#fbbf24' });
    }
    const reelMythicId = item.instance ? getAnyMythicPerkId(item.instance) : null;
    if (reelMythicId) {
      const mLoc = getLocalizedMythicPerk(reelMythicId, lang);
      bonuses.push({
        key: `mythic_${reelMythicId}`,
        title: mLoc.label,
        tierLabel: t('info.tierMythic'),
        tierClass: 'mythic',
        desc: mLoc.desc,
      });
    }
    for (const st of item.instance?.stats ?? []) {
      const def = getGearStatDef(st.id);
      const loc = getLocalizedGearStat(st.id, lang);
      const isExtra = def?.tier === 'extra_rare';
      bonuses.push({
        key: st.id,
        title: `${formatStatLabel(st, lang)} — ${loc.label}`,
        tierLabel: isExtra ? t('info.tierExtraRare') : t('info.tierStandard'),
        tierClass: isExtra ? 'rare' : 'std',
        desc: loc.desc,
      });
    }
  } else if (item.kind === 'braid') {
    const b = item.spec;
    const eqB = equippedLoadout && !item.active ? equippedLoadout.braid : undefined;
    const brkDelta = eqB ? Number((b.breakKg - eqB.breakKg).toFixed(1)) : 0;
    const isInf = Boolean(item.instance?.stats.some((s) => s.id === 'braid_infinite_spool'));
    const spoolStr = isInf
      ? '∞ m'
      : item.instance
      ? `${Math.round(item.instance.remainingLengthM)}/${item.instance.maxLengthM} m`
      : `${b.spoolLengthM} m`;
    title = `${b.brand} ${b.label}`;
    subtitle = `PE #${b.pe}`;
    specs.push(
      { label: t('info.peRating'), value: `#${b.pe}` },
      {
        label: t('info.breakLoad'),
        value: `${b.breakKg} kg`,
        delta: eqB && brkDelta !== 0 ? `${brkDelta > 0 ? '+' : ''}${brkDelta}kg` : undefined,
        deltaPos: brkDelta > 0,
      },
      { label: t('info.diameter'), value: `${b.diameterMm} mm` },
      { label: t('info.spool'), value: spoolStr }
    );
    const braidMythicId = item.instance ? getAnyMythicPerkId(item.instance) : null;
    if (braidMythicId) {
      const mLoc = getLocalizedMythicPerk(braidMythicId, lang);
      bonuses.push({
        key: `mythic_${braidMythicId}`,
        title: mLoc.label,
        tierLabel: t('info.tierMythic'),
        tierClass: 'mythic',
        desc: mLoc.desc,
      });
    }
    for (const st of item.instance?.stats ?? []) {
      const def = getBraidStatDef(st.id);
      const loc = getLocalizedBraidStat(st.id, lang);
      const tierClass =
        def?.tier === 'chase' ? 'chase' : def?.tier === 'rare' ? 'rare' : 'std';
      bonuses.push({
        key: st.id,
        title: formatBraidStatLabel(st, lang),
        tierLabel:
          tierClass === 'chase'
            ? t('info.tierChase')
            : tierClass === 'rare'
            ? t('info.tierExtraRare')
            : t('info.tierStandard'),
        tierClass,
        desc: loc.desc,
      });
    }
  } else if (item.kind === 'lure') {
    const l = item.spec;
    const col = getLureColorById(item.stack.colorId, l.category);
    const isInf = hasLureStat(item.stack.stats, 'lure_cannot_lose');
    title = l.name;
    subtitle = `${l.brand} · ${col.name}`;
    specs.push(
      { label: t('info.weight'), value: `${l.weightG} g` },
      { label: t('info.length'), value: `${l.lengthMm} mm` },
      { label: t('info.quantity'), value: `×${item.stack.qty}` },
      {
        label: t('info.color'),
        value: col.shortName,
        accent: col.primaryHex,
      }
    );
    if (l.category === 'softbait') {
      specs.push({
        label: t('info.durability'),
        value: isInf ? '∞' : `${item.stack.durability}%`,
      });
    }
    for (const ls of item.stack.stats ?? []) {
      const def = getLureStatDef(ls.id);
      const loc = getLocalizedLureStat(ls.id, lang);
      const tierClass = def?.uniqueOnly ? 'chase' : def?.isChase ? 'rare' : 'std';
      bonuses.push({
        key: ls.id,
        title: def?.isBoolean
          ? loc.label
          : `${formatLureStatLabel(ls, lang)} — ${loc.label}`,
        tierLabel:
          tierClass === 'chase'
            ? t('info.tierChase')
            : tierClass === 'rare'
            ? t('info.tierExtraRare')
            : t('info.tierStandard'),
        tierClass,
        desc: loc.desc,
      });
    }
  } else if (item.kind === 'leader') {
    const ld = item.spec;
    title = ld.name;
    subtitle = translateLeaderCategory(ld.category, lang);
    specs.push(
      { label: t('info.breakLoad'), value: `${ld.breakKg} kg` },
      { label: t('info.pikeCutRisk'), value: `${Math.round(ld.pikeBiteOffChance * 100)}%` },
      { label: t('info.stealthFactor'), value: `×${ld.stealthFactor.toFixed(2)}` }
    );
    if (ld.id !== 'none') {
      specs.push(
        { label: t('info.stock'), value: `×${item.qty ?? item.instance?.qty ?? 1}` },
        { label: t('info.packSize'), value: `×${ld.packSize}` }
      );
    } else {
      specs.push({ label: t('info.stock'), value: '∞' });
    }
    for (const ts of item.instance?.stats ?? []) {
      const def = getTerminalStatDef(ts.id);
      const loc = getLocalizedTerminalStat(ts.id, lang);
      const tierClass: 'std' | 'rare' | 'chase' | 'mythic' =
        def?.tier === 'mythic'
          ? 'mythic'
          : def?.tier === 'chase'
          ? 'chase'
          : def?.tier === 'rare'
          ? 'rare'
          : 'std';
      bonuses.push({
        key: ts.id,
        title: def?.isBoolean ? loc.label : `${formatTerminalStatLabel(ts, lang)} — ${loc.label}`,
        tierLabel:
          tierClass === 'mythic'
            ? t('info.tierMythic')
            : tierClass === 'chase'
            ? t('info.tierChase')
            : tierClass === 'rare'
            ? t('info.tierExtraRare')
            : t('info.tierStandard'),
        tierClass,
        desc: loc.desc,
      });
    }
  } else if (item.kind === 'rig') {
    const rg = item.spec;
    const builtInG = item.instance?.weightG;
    title = builtInG && builtInG > 0 ? `${builtInG}g ${rg.name}` : rg.name;
    subtitle = t('setup.rigsSinkers');
    if (builtInG && builtInG > 0) {
      specs.push({ label: t('info.builtInWeight'), value: `${builtInG} g`, accent: '#67e8f9' });
    }
    if (rg.id !== 'direct') {
      specs.push(
        { label: t('info.stock'), value: `×${item.qty ?? item.instance?.qty ?? 1}` },
        { label: t('info.packSize'), value: `×${rg.packSize}` }
      );
    } else {
      specs.push({ label: t('info.stock'), value: '∞' });
    }
    for (const ts of item.instance?.stats ?? []) {
      const def = getTerminalStatDef(ts.id);
      const loc = getLocalizedTerminalStat(ts.id, lang);
      const tierClass: 'std' | 'rare' | 'chase' | 'mythic' =
        def?.tier === 'mythic'
          ? 'mythic'
          : def?.tier === 'chase'
          ? 'chase'
          : def?.tier === 'rare'
          ? 'rare'
          : 'std';
      bonuses.push({
        key: ts.id,
        title: def?.isBoolean ? loc.label : `${formatTerminalStatLabel(ts, lang)} — ${loc.label}`,
        tierLabel:
          tierClass === 'mythic'
            ? t('info.tierMythic')
            : tierClass === 'chase'
            ? t('info.tierChase')
            : tierClass === 'rare'
            ? t('info.tierExtraRare')
            : t('info.tierStandard'),
        tierClass,
        desc: loc.desc,
      });
    }
    specs.push({ label: t('info.weight'), value: `${rg.hardwareWeightG} g` });
  } else if (item.kind === 'weight') {
    const w = item.spec;
    title = w.label;
    subtitle = t('setup.sinkerWeights');
    specs.push(
      { label: t('info.weight'), value: `${w.grams} g` },
      { label: t('info.quantity'), value: `×${item.qty}` }
    );
  }

  const installedUpgrades: Array<{ slotLabel: string; partLabel: string; bonusText: string }> = [];
  if ((item.kind === 'rod' || item.kind === 'reel') && item.instance?.upgrades) {
    const slots = getUpgradeSlotsForKind(item.kind);
    for (const [slotId, optId] of Object.entries(item.instance.upgrades)) {
      const slot = slots.find((s) => s.id === slotId);
      const opt = slot?.options.find((o) => o.id === optId);
      if (!slot || !opt) continue;
      installedUpgrades.push({
        slotLabel: getLocalizedUpgradeSlot(item.kind, slot.id, lang).label,
        partLabel: opt.label,
        bonusText: formatUpgradePartBonus(opt.bonus, lang),
      });
    }
  }

  const stageAccent = setDef?.accentColor ?? rMeta.color;
  const visualSpec: Item3DVisualSpec =
    item.kind === 'rod'
      ? { kind: 'rod', spec: item.spec, instance: item.instance }
      : item.kind === 'reel'
      ? { kind: 'reel', spec: item.spec, instance: item.instance }
      : item.kind === 'braid'
      ? { kind: 'braid', spec: item.spec }
      : item.kind === 'lure'
      ? { kind: 'lure', spec: item.spec, colorId: item.stack.colorId }
      : item.kind === 'leader'
      ? { kind: 'leader', spec: item.spec }
      : item.kind === 'rig'
      ? { kind: 'rig', spec: item.spec }
      : { kind: 'weight', spec: item.spec };

  return (
    <div
      className="modal-backdrop item-info-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`modal-card item-info-modal rarity-${setId ? 'set' : rarity}`}
        style={
          setId || rarity === 'set'
            ? undefined
            : {
                borderColor: rMeta.borderColor,
                boxShadow: `0 22px 60px rgba(0,0,0,0.78), ${rMeta.glow !== 'none' ? rMeta.glow : 'none'}`,
              }
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="item-info-head">
          <div className="item-info-title-block">
            <div className="item-info-badges">
              <span
                className={`rarity-pill rarity-${setId ? 'set' : rarity}`}
                style={
                  setId || rarity === 'set'
                    ? undefined
                    : {
                        color: rMeta.color,
                        borderColor: rMeta.borderColor,
                        background: rMeta.bgTint,
                      }
                }
              >
                {translateRarity(setId ? 'set' : rarity, lang)}
              </span>
              {setDef && (
                <span className="set-name-pill iridescent">
                  {setDef.name}
                </span>
              )}
              {item.active && !readOnly && (
                <span className="v15-prot-pill equipped">{t('v15.equipped')}</span>
              )}
              {inPreset && !readOnly && (
                <span className="v15-prot-pill preset">
                  <Layers size={9} /> {t('v15.inPreset')}
                </span>
              )}
              {isLocked && !readOnly && (
                <span className="v15-prot-pill locked">
                  <Lock size={9} /> {t('v15.locked')}
                </span>
              )}
            </div>
            <h3 className={rarity === 'mythic' ? 'mythic-text' : undefined}>{title}</h3>
            {subtitle && <span className="item-info-sub">{subtitle}</span>}
          </div>
          <div className="item-info-head-actions">
            {onToggleLock &&
              !readOnly &&
              (item.kind === 'rod' ||
                item.kind === 'reel' ||
                item.kind === 'braid' ||
                item.kind === 'lure' ||
                item.kind === 'leader' ||
                item.kind === 'rig') && (
                <button
                  type="button"
                  className={`btn-icon-sm item-lock-btn ${isLocked ? 'locked' : ''}`}
                  onClick={onToggleLock}
                  title={isLocked ? t('v15.unlock') : t('v15.lock')}
                  aria-label={isLocked ? t('v15.unlock') : t('v15.lock')}
                >
                  {isLocked ? <Lock size={14} /> : <LockOpen size={14} />}
                </button>
              )}
            <button
              type="button"
              className="btn-icon-sm"
              onClick={onClose}
              aria-label={t('common.close')}
            >
              <X size={15} strokeWidth={2} />
            </button>
          </div>
        </div>

        <div className="item-info-scroll">
          <div
            className="item-info-3d-stage"
            style={{ '--item-accent': stageAccent } as React.CSSProperties}
          >
            <Item3DPreview item={visualSpec} accentColor={stageAccent} />
            <div className="item-info-3d-halo" aria-hidden="true" />
            <span className="stage-reticle tl" aria-hidden="true" />
            <span className="stage-reticle tr" aria-hidden="true" />
            <span className="stage-reticle bl" aria-hidden="true" />
            <span className="stage-reticle br" aria-hidden="true" />
            <span className="item-info-3d-hint">
              <Rotate3d size={11} strokeWidth={2} /> {t('info.dragInspect3d')}
            </span>
          </div>

          <div className="item-info-section-label">
            {t('info.baseSpecs')}
            {equippedLoadout && !item.active && (item.kind === 'rod' || item.kind === 'reel' || item.kind === 'braid') && (
              <span className="spec-compare-sub">
                {' '}· vs{' '}
                {item.kind === 'rod'
                  ? equippedLoadout.rod.name
                  : item.kind === 'reel'
                  ? equippedLoadout.reel.name
                  : equippedLoadout.braid.label}
              </span>
            )}
          </div>
          <div className="item-info-specs-grid">
            {specs.map((sp) => (
              <div key={sp.label} className="item-info-spec-cell">
                <span>{sp.label}</span>
                <strong style={sp.accent ? { color: sp.accent } : undefined}>
                  {sp.value}
                  {sp.delta && (
                    <span className={`spec-delta ${sp.deltaPos ? 'pos' : 'neg'}`}>
                      {sp.delta}
                    </span>
                  )}
                </strong>
              </div>
            ))}
          </div>

          {item.kind === 'rod' && (() => {
            const act = item.spec.action;
            const curve = ROD_ACTION_CURVE[act];
            return (
              <div className={`rod-action-card action-${act}`}>
                <div className="rod-action-card-head">
                  <div className="rod-action-card-title">
                    <span className="rod-action-kicker">{t('rodAction.label')}</span>
                    <div className="rod-action-heading">
                      <span>{translateRodAction(act, lang)}</span>
                      <span className="rod-action-code-tag">{ROD_ACTION_SHORT[act]}</span>
                    </div>
                  </div>
                  <div className="rod-curve-box" aria-hidden="true">
                    <svg viewBox="0 0 96 34" className="rod-curve-svg">
                      <line x1="6" y1="8" x2="88" y2="8" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" strokeDasharray="2 2" />
                      <line x1="4" y1="8" x2="14" y2="8" stroke="rgba(248,250,252,0.75)" strokeWidth="3.2" strokeLinecap="round" />
                      <path d={curve.path} fill="none" stroke="var(--act-color)" strokeWidth="2.2" strokeLinecap="round" />
                      <circle cx={curve.hingeX} cy={curve.hingeY} r="2.4" fill="var(--act-color)" />
                    </svg>
                  </div>
                </div>
                <p className="rod-action-desc">{t(`rodAction.desc.${act}`)}</p>
                <div className="rod-tech-pills">
                  {getRodActionHighlightPills(act, t).map((p) => (
                    <span key={p.key} className={`rod-tech-pill ${p.kind === 'fight' ? 'fight' : ''}`}>
                      {p.kind === 'tech' ? '✦ ' : ''}{p.label}
                    </span>
                  ))}
                </div>
              </div>
            );
          })()}

          {((item.kind === 'leader' && item.spec.id !== 'none') ||
            (item.kind === 'rig' && item.spec.id !== 'direct')) && (() => {
            const isIndest =
              ((item.kind === 'rig' || item.kind === 'leader') && item.instance?.rarity === 'mythic') ||
              hasTerminalStat(item.instance?.stats, 'term_indestructible');
            const durPct = isIndest
              ? 100
              : Math.round(Math.max(0, Math.min(100, item.durability ?? item.instance?.durability ?? 100)));
            const durTier = isIndest ? 'indestructible' : durPct > 60 ? 'ok' : durPct > 25 ? 'warn' : 'danger';
            return (
              <div className="term-info-dur-card">
                <div className="term-info-dur-head">
                  <span>{t('info.activeDurability')}</span>
                  <span className={`term-dur-pct ${durTier}`}>{isIndest ? '∞' : `${durPct}%`}</span>
                </div>
                <div className="term-dur-track lg">
                  <div className={`term-dur-fill ${durTier}`} style={{ width: `${durPct}%` }} />
                </div>
                {!isIndest && <span className="term-info-dur-note">{t('info.autoReplaceHint')}</span>}
              </div>
            );
          })()}

          {(item.kind === 'rod' || item.kind === 'reel' || item.kind === 'braid') && (() => {
            const gearMythicId = item.instance ? getAnyMythicPerkId(item.instance) : null;
            if (!gearMythicId) return null;
            const mLoc = getLocalizedMythicPerk(gearMythicId, lang);
            return (
              <p className="item-info-desc mythic-desc">
                <Sparkles size={11} aria-hidden="true" />{' '}
                <strong>{mLoc.label}:</strong> {mLoc.desc}
                <span className="mythic-limit-note">{t('info.oneMythicRule')}</span>
              </p>
            );
          })()}

          {(item.kind === 'leader' || item.kind === 'rig') && (() => {
            const desc =
              item.kind === 'leader'
                ? translateLeaderDesc(item.spec.id, item.spec.description, lang)
                : translateRigDesc(item.spec.id, item.spec.description, lang);
            const mythicStatId =
              item.kind === 'rig' || item.kind === 'leader'
                ? getMythicStatId(item.instance?.stats)
                : null;
            const mythicLoc = mythicStatId
              ? getLocalizedTerminalStat(mythicStatId, lang)
              : null;
            const bonusLabels =
              item.kind === 'leader'
                ? formatLeaderBonuses(item.spec, t)
                : formatRigBonuses(item.spec, t);
            return (
              <>
                {mythicLoc && (
                  <p className="item-info-desc mythic-desc">
                    <Sparkles size={11} aria-hidden="true" />{' '}
                    <strong>{mythicLoc.label}:</strong> {mythicLoc.desc}
                    <span className="mythic-limit-note">{t('info.oneMythicRule')}</span>
                  </p>
                )}
                <p className="item-info-desc">{desc}</p>
                {bonusLabels.length > 0 && (
                  <div className="item-info-section">
                    <div className="chip-rpg-stats term-shop-bonuses">
                      {bonusLabels.map((lbl, idx) => (
                        <span key={idx} className="mini-stat-chip innate">{lbl}</span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            );
          })()}

          {(item.kind === 'rod' ||
            item.kind === 'reel' ||
            item.kind === 'braid' ||
            item.kind === 'lure' ||
            item.kind === 'leader' ||
            item.kind === 'rig') && (
            <div className="item-info-section">
              <div className="item-info-section-label">
                <Sparkles size={11} /> {t('info.bonuses')} ({bonuses.length})
              </div>
              {bonuses.length === 0 ? (
                <p className="item-info-empty">{t('info.noBonuses')}</p>
              ) : (
                <div className="item-info-bonus-list">
                  {bonuses.map((b) => (
                    <div key={b.key} className={`item-info-bonus-row ${b.tierClass}`}>
                      <div className="item-info-bonus-top">
                        <strong>{b.title}</strong>
                        <span className={`item-info-bonus-tier ${b.tierClass}`}>
                          {b.tierLabel}
                        </span>
                      </div>
                      <p className="item-info-bonus-desc">{b.desc}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {installedUpgrades.length > 0 && (
            <div className="item-info-section">
              <div className="item-info-section-label">
                {t('info.installedUpgrades')} ({installedUpgrades.length}/{MAX_ITEM_UPGRADES})
              </div>
              <div className="item-info-bonus-list">
                {installedUpgrades.map((u, idx) => (
                  <div key={`${u.slotLabel}_${idx}`} className="item-info-bonus-row upgrade">
                    <div className="item-info-bonus-top">
                      <strong>
                        {u.slotLabel} · {u.partLabel}
                      </strong>
                    </div>
                    <p className="item-info-bonus-desc accent">{u.bonusText}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {setDef && setId && (
            <div className="item-info-section">
              <div className="item-info-section-label">
                {t('info.setBonuses')} ·{' '}
                <span style={{ color: setDef.accentColor }}>
                  {setDef.name} ({activeSetCount}/4)
                </span>
              </div>
              <div className="active-set-row" style={{ borderColor: `${setDef.accentColor}66` }}>
                <div className="active-set-tiers">
                  <span className={activeSetCount >= 2 ? 'unlocked' : 'locked'}>
                    {formatSetPieceLabel(2, lang)}: {getLocalizedSetBonus(setId, 'two', lang)}
                  </span>
                  <span className={activeSetCount >= 3 ? 'unlocked' : 'locked'}>
                    {formatSetPieceLabel(3, lang)}: {getLocalizedSetBonus(setId, 'three', lang)}
                  </span>
                  <span className={activeSetCount >= 4 ? 'unlocked' : 'locked'}>
                    {formatSetPieceLabel(4, lang)}: {getLocalizedSetBonus(setId, 'four', lang)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {item.refundFc > 0 && (
            <div className="item-info-sell-strip">
              <span>{t('info.sellValue')}</span>
              <strong>
                <Coins size={12} /> +{item.refundFc.toLocaleString()} FC
              </strong>
            </div>
          )}
        </div>

        <div className="item-info-foot">
          {!readOnly &&
            (item.active ? (
              <span className="item-info-equipped-pill">
                <CheckCircle2 size={14} /> {t('info.equippedNow')}
              </span>
            ) : (
              <button
                type="button"
                className="btn-gold-pill item-info-equip-btn"
                onClick={() => {
                  item.onEquip();
                  onClose();
                }}
              >
                {t('info.equipItem')}
              </button>
            ))}
          <button
            type="button"
            className="btn-ghost item-info-close-btn"
            style={readOnly ? { flex: 1, justifyContent: 'center' } : undefined}
            onClick={onClose}
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
