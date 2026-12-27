import React from 'react';
import { CheckCircle2, Coins, Rotate3d, Sparkles, X } from 'lucide-react';
import { Item3DPreview } from './Item3DPreview';
import type { Item3DVisualSpec } from '../scene/itemModelBuilder';
import {
  GEAR_SETS,
  MAX_ITEM_UPGRADES,
  RARITY_META,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  getBraidStatDef,
  getGearStatDef,
  getLureStatDef,
  getUpgradeSlotsForKind,
  hasLureStat,
  type AggregatedRpgBonuses,
  type GearSetId,
  type ItemRarity,
  type OwnedBraidInstance,
  type OwnedGearInstance,
} from '../data/rpgItems';
import type {
  BraidSpec,
  LeaderSpec,
  LureSpec,
  ReelSpec,
  RigSpec,
  RodSpec,
  WeightSpec,
} from '../data/tackle';
import { getLureColorById } from '../data/lureColors';
import type { OwnedLureStack } from '../engine/economy';
import { useI18n } from '../i18n/I18nContext';
import { translatePowerClass, translateRarity } from '../i18n/translations';
import {
  formatSetPieceLabel,
  formatUpgradePartBonus,
  getLocalizedBraidStat,
  getLocalizedGearStat,
  getLocalizedLureStat,
  getLocalizedSetBonus,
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
      active: boolean;
      refundFc: number;
      onEquip: () => void;
    }
  | {
      kind: 'rig';
      spec: RigSpec;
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
  onClose: () => void;
}

export const ItemInfoModal: React.FC<ItemInfoModalProps> = ({
  item,
  rpgBonuses,
  onClose,
}) => {
  const { lang, t } = useI18n();

  const rarity: ItemRarity =
    item.kind === 'rod' || item.kind === 'reel' || item.kind === 'braid'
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
  const setDef = setId ? GEAR_SETS[setId] : undefined;
  const activeSetCount = setId
    ? rpgBonuses?.activeSets.find((s) => s.setId === setId)?.count ?? 0
    : 0;

  let title = '';
  let subtitle = '';
  const specs: Array<{ label: string; value: string; accent?: string }> = [];
  const bonuses: Array<{
    key: string;
    title: string;
    tierLabel: string;
    tierClass: 'std' | 'rare' | 'chase';
    desc: string;
  }> = [];

  if (item.kind === 'rod') {
    const r = item.spec;
    title = `${r.brand} ${r.name}`;
    subtitle = r.variantLabel || translatePowerClass(r.powerLabel, lang);
    specs.push(
      { label: t('info.testRange'), value: `${r.minTestG}–${r.maxTestG} g` },
      { label: t('info.length'), value: `${r.lengthM.toFixed(2)} m` },
      { label: t('info.sensitivity'), value: `${Math.round(r.sensitivity * 100)}%` },
      { label: t('info.rarity'), value: translateRarity(rarity, lang), accent: rMeta.color }
    );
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
    title = `${rl.brand} ${rl.name}`;
    subtitle = `${t('ws.size')} ${rl.size}`;
    specs.push(
      { label: t('info.maxDrag'), value: `${rl.maxDragKg} kg` },
      { label: t('info.optimalWeight'), value: `≤${rl.optimalMaxWeightG} g` },
      { label: t('info.durability'), value: `${Math.round(item.hpPct)}%` },
      { label: t('info.sensitivity'), value: `${Math.round(rl.sensitivity * 100)}%` }
    );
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
      { label: t('info.breakLoad'), value: `${b.breakKg} kg` },
      { label: t('info.diameter'), value: `${b.diameterMm} mm` },
      { label: t('info.spool'), value: spoolStr }
    );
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
    subtitle = ld.category;
    specs.push(
      { label: t('info.breakLoad'), value: `${ld.breakKg} kg` },
      { label: t('info.pikeCutRisk'), value: `${Math.round(ld.pikeBiteOffChance * 100)}%` },
      { label: t('info.stealthFactor'), value: `×${ld.stealthFactor.toFixed(2)}` }
    );
  } else if (item.kind === 'rig') {
    const rg = item.spec;
    title = rg.name;
    subtitle = t('setup.rigsSinkers');
    specs.push({ label: t('info.rarity'), value: translateRarity('basic', lang) });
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
        className={`modal-card item-info-modal rarity-${rarity}`}
        style={{
          borderColor: rMeta.borderColor,
          boxShadow: `0 22px 60px rgba(0,0,0,0.78), ${rMeta.glow !== 'none' ? rMeta.glow : 'none'}`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="item-info-head">
          <div className="item-info-title-block">
            <div className="item-info-badges">
              <span
                className="rarity-pill"
                style={{
                  color: rMeta.color,
                  borderColor: rMeta.borderColor,
                  background: rMeta.bgTint,
                }}
              >
                {translateRarity(rarity, lang)}
              </span>
              {setDef && (
                <span
                  className="set-name-pill"
                  style={{
                    color: setDef.accentColor,
                    borderColor: `${setDef.accentColor}66`,
                    background: `${setDef.accentColor}18`,
                  }}
                >
                  {setDef.name}
                </span>
              )}
            </div>
            <h3>{title}</h3>
            {subtitle && <span className="item-info-sub">{subtitle}</span>}
          </div>
          <button
            type="button"
            className="btn-icon-sm"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <X size={15} strokeWidth={2} />
          </button>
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

          <div className="item-info-section-label">{t('info.baseSpecs')}</div>
          <div className="item-info-specs-grid">
            {specs.map((sp) => (
              <div key={sp.label} className="item-info-spec-cell">
                <span>{sp.label}</span>
                <strong style={sp.accent ? { color: sp.accent } : undefined}>{sp.value}</strong>
              </div>
            ))}
          </div>

          {(item.kind === 'rod' ||
            item.kind === 'reel' ||
            item.kind === 'braid' ||
            item.kind === 'lure') && (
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
          {item.active ? (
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
          )}
          <button type="button" className="btn-ghost item-info-close-btn" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
