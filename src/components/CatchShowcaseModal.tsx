import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  ChevronsDown,
  Coins,
  KeyRound,
  MapPin,
  Ruler,
  Scale,
  Sparkles,
  Thermometer,
  Trophy,
  Waves,
  Zap,
} from 'lucide-react';
import type { BaseSpeciesId, FishSizeCategory, FishSpeciesId } from '../data/tackle';
import type { LakeScene } from '../scene/LakeScene';
import type { CatchLootDropEntry, GoldfishLootDropEntry } from '../engine/economy';
import {
  getGearSetDef,
  RARITY_META,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  getLureStatDef,
  type AnyMythicPerkId,
  type GearSetId,
  type ItemRarity,
  type RolledLureStat,
} from '../data/rpgItems';
import { getLocalizedMythicPerk } from '../i18n/bonusTranslations';
import { useI18n } from '../i18n/I18nContext';
import { translateRarity, translateSpeciesName, translateWeatherCondition } from '../i18n/translations';

export interface CaughtFishDetails {
  speciesId: FishSpeciesId;
  speciesName: string;
  baseSpecies: BaseSpeciesId;
  lengthCm: number;
  weightKg: number;
  sellPriceFc: number;
  predatorSellPriceFc?: number;
  ambushPrey?: {
    speciesId: FishSpeciesId;
    speciesName: string;
    baseSpecies: BaseSpeciesId;
    sizeCategory?: FishSizeCategory;
    lengthCm: number;
    weightKg: number;
    sellPriceFc: number;
    isTandem?: boolean;
  };
  recordBonusPct?: number;
  recordRank?: 1 | 2 | 3 | null;
  challengePotMode?: boolean;
  sizeCategory?: FishSizeCategory;
  isTrophy: boolean;
  lureName: string;
  colorName: string;
  rigName: string;
  rodName: string;
  reelName: string;
  braidLabel: string;
  leaderName: string;
  spotLabel: string;
  depthM: number;
  waterTempC: number;
  weatherLabel: string;
  timestamp: string;
  bonusDrops?: {
    keysFound: number;
    doubledPayout?: boolean;
    bonusLure?: {
      name: string;
      colorName: string;
      qty: number;
      rarity: ItemRarity;
      setId?: GearSetId;
      stats: RolledLureStat[];
    };
    goldfishBundle?: GoldfishLootDropEntry[];
    giantDrops?: CatchLootDropEntry[];
    specimenDrops?: CatchLootDropEntry[];
    mythicRigDrop?: {
      kind?: 'rig' | 'leader' | 'rod' | 'reel' | 'braid';
      rigId: string;
      name: string;
      weightG: number;
      perkId: AnyMythicPerkId;
      instanceId: string;
    };
  };
}

interface CatchShowcaseModalProps {
  fish: CaughtFishDetails;
  sceneRef: React.RefObject<LakeScene | null>;
  onSell: () => void;
}

const SCIENTIFIC_NAME: Record<BaseSpeciesId, string> = {
  perch: 'Perca fluviatilis',
  pike: 'Esox lucius',
  zander: 'Sander lucioperca',
  common_carp: 'Cyprinus carpio',
  crucian_carp: 'Carassius carassius',
  grass_carp: 'Ctenopharyngodon idella',
  european_chub: 'Squalius cephalus',
  common_roach: 'Rutilus rutilus',
  wels_catfish: 'Silurus glanis',
  tench: 'Tinca tinca',
  brown_trout: 'Salmo trutta',
  asp: 'Leuciscus aspius',
  goldfish: 'Carassius auratus',
  santa_carpussy: 'Cyprinus sanctus',
};

export const CatchShowcaseModal: React.FC<CatchShowcaseModalProps> = ({
  fish,
  sceneRef,
  onSell,
}) => {
  const { lang, t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragYawRef = useRef(0);
  const pointerDownRef = useRef<number | null>(null);
  const lastXRef = useRef(0);
  const jackpotScrollRef = useRef<HTMLDivElement | null>(null);
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [jackpotAtBottom, setJackpotAtBottom] = useState(false);

  useEffect(() => {
    dragYawRef.current = 0;
    const scene = sceneRef.current;
    const canvas = canvasRef.current;
    if (!scene || !canvas) {
      setModelStatus('error');
      return;
    }

    setModelStatus('loading');
    scene.startCatchShowcase(
      canvas,
      fish.baseSpecies,
      fish.lengthCm,
      fish.ambushPrey
        ? {
            baseSpecies: fish.ambushPrey.baseSpecies,
            lengthCm: fish.ambushPrey.lengthCm,
          }
        : undefined,
      setModelStatus
    );

    return () => {
      scene.stopCatchShowcase();
    };
  }, [sceneRef, fish.baseSpecies, fish.ambushPrey?.baseSpecies, fish.lengthCm, fish.ambushPrey?.lengthCm]);

  const bonus = fish.bonusDrops;
  const prey = fish.ambushPrey;
  const isGoldfishJackpot = Boolean(bonus?.goldfishBundle && bonus.goldfishBundle.length > 0);
  const isGiantBonus = Boolean(bonus?.giantDrops && bonus.giantDrops.length > 0);
  const isSpecimenBonus = Boolean(bonus?.specimenDrops && bonus.specimenDrops.length > 0);
  const dropBundle = isGoldfishJackpot
    ? bonus!.goldfishBundle!
    : isGiantBonus
    ? bonus!.giantDrops!
    : isSpecimenBonus
    ? bonus!.specimenDrops!
    : null;
  const hasDropBundle = Boolean(dropBundle && dropBundle.length > 0);
  const hasBonus = Boolean(
    bonus &&
      (bonus.keysFound > 0 ||
        bonus.doubledPayout ||
        bonus.bonusLure ||
        hasDropBundle ||
        Boolean(bonus.mythicRigDrop))
  );
  const bonusColor = isGoldfishJackpot
    ? '#f59e0b'
    : (isGiantBonus || isSpecimenBonus) && dropBundle
    ? dropBundle[0].setId
      ? '#22d3ee'
      : RARITY_META[dropBundle[0].rarity].color
    : bonus?.bonusLure
    ? RARITY_META[bonus.bonusLure.rarity].color
    : prey
    ? '#f97316'
    : '#f59e0b';

  useEffect(() => {
    const el = jackpotScrollRef.current;
    if (!hasDropBundle || !el) {
      setJackpotAtBottom(true);
      return;
    }
    const raf = requestAnimationFrame(() => {
      setJackpotAtBottom(el.scrollHeight <= el.clientHeight + 8);
    });
    return () => cancelAnimationFrame(raf);
  }, [hasDropBundle, dropBundle?.length]);

  return (
    <div className="catch-modal-backdrop" onClick={onSell}>
      <div
        className={`catch-modal-card ${hasBonus ? 'has-bonus' : ''} ${prey ? 'double-catch' : ''}`}
        style={
          hasBonus || prey
            ? ({ '--bonus-accent': bonusColor } as React.CSSProperties)
            : undefined
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="catch-modal-head">
          <div>
            <div className="catch-title-row">
              {prey && (
                <span className="ambush-badge">
                  <Zap size={10} strokeWidth={2.2} /> {t('catch.doubleCatch')}
                </span>
              )}
              <h2 className="display-modal-title lg">
                {prey
                  ? `${translateSpeciesName(fish.speciesId, lang)} + ${translateSpeciesName(prey.speciesId, lang)}`
                  : fish.sizeCategory === 'trophy' &&
                    (fish.speciesId === 'big_perch' || fish.speciesId === 'large_pike')
                  ? translateSpeciesName(fish.baseSpecies, lang)
                  : translateSpeciesName(fish.speciesId, lang)}
              </h2>
              {fish.isTrophy || fish.sizeCategory === 'trophy' ? (
                <span className="trophy-badge">
                  <Award size={11} strokeWidth={1.6} /> {t('catch.trophy')}
                </span>
              ) : fish.sizeCategory === 'big' &&
                fish.speciesId !== 'big_perch' &&
                fish.speciesId !== 'large_pike' ? (
                <span className="big-size-badge">
                  {t('catch.bigSize')}
                </span>
              ) : null}
            </div>
            <span className="catch-sci">
              {prey
                ? `${SCIENTIFIC_NAME[fish.baseSpecies]} × ${SCIENTIFIC_NAME[prey.baseSpecies]}`
                : SCIENTIFIC_NAME[fish.baseSpecies]}
            </span>
          </div>
          <span className="catch-time-pill">{fish.timestamp}</span>
        </div>

        <div className="catch-modal-scroll">
        {prey && (
          <div className="ambush-callout">
            {prey.isTandem
              ? t('catch.tandemCatch', {
                  prey: `${prey.lengthCm.toFixed(1)}cm ${translateSpeciesName(prey.speciesId, lang)}`,
                })
              : t('catch.ambushCallout', {
                  predLen: fish.lengthCm.toFixed(1),
                  pred: translateSpeciesName(fish.speciesId, lang),
                  preyLen: prey.lengthCm.toFixed(1),
                  prey: translateSpeciesName(prey.speciesId, lang),
                })}
          </div>
        )}

        {/* High-Quality Auto-Rotating 3D Fish Viewer (rendered via shared single WebGL context) */}
        <div
          className={`catch-3d-stage ${hasDropBundle || Boolean(bonus?.mythicRigDrop) ? 'compact-jackpot' : ''}`}
          onPointerDown={(e) => {
            pointerDownRef.current = e.pointerId;
            lastXRef.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (pointerDownRef.current !== e.pointerId) return;
            dragYawRef.current += (e.clientX - lastXRef.current) * 0.012;
            lastXRef.current = e.clientX;
            sceneRef.current?.setCatchShowcaseYaw(dragYawRef.current);
          }}
          onPointerUp={() => {
            pointerDownRef.current = null;
          }}
          onPointerCancel={() => {
            pointerDownRef.current = null;
          }}
        >
          <canvas ref={canvasRef} className="catch-3d-canvas" />
          <div className="stage-eclipse-halo" aria-hidden="true" />
          <span className="stage-reticle tl" aria-hidden="true" />
          <span className="stage-reticle tr" aria-hidden="true" />
          <span className="stage-reticle bl" aria-hidden="true" />
          <span className="stage-reticle br" aria-hidden="true" />
          <span className="catch-3d-hint">
            {modelStatus === 'loading'
              ? t('catch.loadingModel')
              : modelStatus === 'error'
              ? t('catch.modelUnavailable')
              : t('catch.dragInspect')}
          </span>
        </div>

        {/* Animated Bonus Loot Drops Received With Catch */}
        {hasBonus && bonus && (
          <div className={`catch-bonus-card ${hasDropBundle ? 'is-jackpot' : ''}`}>
            <div className="catch-bonus-head-bar">
              <span className="catch-bonus-head">
                <Sparkles size={11} strokeWidth={2} />{' '}
                {isGoldfishJackpot
                  ? t('catch.goldfishJackpot')
                  : isGiantBonus
                  ? t('catch.giantDrops')
                  : isSpecimenBonus
                  ? t('catch.specimenDrops')
                  : t('catch.bonusLoot')}
              </span>
              {hasDropBundle && dropBundle && (
                <span className="jackpot-count-pill">
                  {t('catch.dropsCount', { n: dropBundle.length })}
                </span>
              )}
            </div>
            {bonus.mythicRigDrop && (() => {
              const loc = getLocalizedMythicPerk(bonus.mythicRigDrop.perkId, lang);
              const kind = bonus.mythicRigDrop.kind;
              const isRigDrop = !kind || kind === 'rig';
              const dropTitleKey =
                kind === 'rod'
                  ? 'catch.mythicRodDrop'
                  : kind === 'reel'
                  ? 'catch.mythicReelDrop'
                  : kind === 'braid'
                  ? 'catch.mythicBraidDrop'
                  : kind === 'leader'
                  ? 'catch.mythicLeaderDrop'
                  : 'catch.mythicDrop';
              return (
                <div className="mythic-drop-card rarity-mythic">
                  <div className="mythic-drop-head">
                    <span className="rarity-pill rarity-mythic">{translateRarity('mythic', lang)}</span>
                    <span className="mythic-drop-title">
                      {t(dropTitleKey)}
                    </span>
                  </div>
                  <strong className="mythic-drop-name mythic-text">
                    {isRigDrop && bonus.mythicRigDrop.weightG > 0
                      ? `${bonus.mythicRigDrop.weightG}g `
                      : ''}
                    {bonus.mythicRigDrop.name}
                  </strong>
                  <span className="mythic-drop-perk">
                    <Sparkles size={11} strokeWidth={2.2} /> {loc.label}
                  </span>
                  <p className="mythic-drop-desc">{loc.desc}</p>
                </div>
              );
            })()}
            {(bonus.keysFound > 0 || bonus.doubledPayout) && (
              <div className="catch-bonus-row">
                {bonus.keysFound > 0 && (
                  <span className="catch-bonus-key-pill">
                    <KeyRound size={11} strokeWidth={2} />{' '}
                    {t(bonus.keysFound > 1 ? 'catch.keysAdded' : 'catch.keyAdded', {
                      n: bonus.keysFound,
                    })}
                  </span>
                )}
                {bonus.doubledPayout && (
                  <span className="catch-bonus-key-pill">
                    <Coins size={11} strokeWidth={2} /> {t('catch.doublePayout')}
                  </span>
                )}
              </div>
            )}
            {bonus.bonusLure && (
              <div
                className={`catch-bonus-lure-row rarity-${bonus.bonusLure.rarity}`}
                style={
                  bonus.bonusLure.rarity === 'set'
                    ? undefined
                    : {
                        borderColor: RARITY_META[bonus.bonusLure.rarity].borderColor,
                        background: RARITY_META[bonus.bonusLure.rarity].bgTint,
                      }
                }
              >
                <div className="catch-bonus-lure-top">
                  <span
                    className={`rarity-pill rarity-${bonus.bonusLure.rarity}`}
                    style={
                      bonus.bonusLure.rarity === 'set'
                        ? undefined
                        : {
                            color: RARITY_META[bonus.bonusLure.rarity].color,
                            borderColor: RARITY_META[bonus.bonusLure.rarity].borderColor,
                          }
                    }
                  >
                    {translateRarity(bonus.bonusLure.rarity, lang)}
                  </span>
                  {(() => {
                    const bSet = getGearSetDef(bonus.bonusLure.setId);
                    return bSet ? (
                      <span className="set-name-pill iridescent">
                        {bSet.name}
                      </span>
                    ) : null;
                  })()}
                  <strong>{bonus.bonusLure.name}</strong>
                  <span className="catch-bonus-lure-meta">
                    {bonus.bonusLure.colorName}
                    {bonus.bonusLure.qty > 1 ? ` · ×${bonus.bonusLure.qty} ${t('catch.pack')}` : ''}
                  </span>
                </div>
                {bonus.bonusLure.stats.length > 0 && (
                  <div className="rpg-stat-chips center">
                    {bonus.bonusLure.stats.map((ls) => {
                      const def = getLureStatDef(ls.id);
                      return (
                        <span
                          key={ls.id}
                          className={`rpg-stat-chip ${def?.isChase ? 'extra-rare' : ''}`}
                        >
                          {def?.isChase ? <Sparkles size={9} strokeWidth={2} /> : null}
                          {formatLureStatLabel(ls)}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {hasDropBundle && dropBundle && (
              <div className="jackpot-tray-wrap">
                <div
                  ref={jackpotScrollRef}
                  className="jackpot-drops-scroll"
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    setJackpotAtBottom(el.scrollTop + el.clientHeight >= el.scrollHeight - 8);
                  }}
                >
                  {dropBundle.map((entry, idx) => {
                    const effRarity = entry.setId ? 'set' : entry.rarity ?? 'unique';
                    const rMeta = RARITY_META[effRarity] ?? RARITY_META.unique;
                    const setDef = getGearSetDef(entry.setId);
                    const kindLabel =
                      entry.kind === 'rod'
                        ? t('mkt.kindRod')
                        : entry.kind === 'reel'
                        ? t('mkt.kindReel')
                        : entry.kind === 'braid'
                        ? t('mkt.kindBraid')
                        : entry.kind === 'softbait'
                        ? t('mkt.kindSoftbait')
                        : entry.kind === 'hardbait'
                        ? t('mkt.kindHardbait')
                        : t('mkt.kindSpoon');
                    return (
                      <div
                        key={`gf_${idx}_${entry.name}`}
                        className={`jackpot-drop-row rarity-${effRarity}`}
                        style={
                          effRarity === 'set'
                            ? undefined
                            : ({
                                '--drop-color': rMeta.color,
                                borderColor: rMeta.borderColor,
                                background: rMeta.bgTint,
                              } as React.CSSProperties)
                        }
                      >
                        <div className="jackpot-drop-top">
                          <span className="jackpot-drop-idx">#{idx + 1}</span>
                          <div className="jackpot-drop-name-col">
                            <strong>{entry.name}</strong>
                            <span>{entry.subtitle}</span>
                          </div>
                          <div className="jackpot-drop-pills">
                            <span className="market-kind-pill">{kindLabel}</span>
                            <span
                              className={`rarity-pill rarity-${effRarity}`}
                              style={
                                effRarity === 'set'
                                  ? undefined
                                  : {
                                      color: rMeta.color,
                                      borderColor: rMeta.borderColor,
                                    }
                              }
                            >
                              {entry.setId
                                ? translateRarity('set', lang)
                                : translateRarity(entry.rarity, lang)}
                            </span>
                            {setDef && (
                              <span className="set-name-pill iridescent">
                                {setDef.name}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="rpg-stat-chips">
                          {entry.gearStats?.map((gs) => (
                            <span key={gs.id} className="rpg-stat-chip extra-rare">
                              {formatStatLabel(gs, lang)}
                            </span>
                          ))}
                          {entry.braidStats?.map((bs) => (
                            <span key={bs.id} className="rpg-stat-chip extra-rare">
                              {formatBraidStatLabel(bs, lang)}
                            </span>
                          ))}
                          {entry.lureStats?.map((ls) => {
                            const def = getLureStatDef(ls.id);
                            return (
                              <span
                                key={ls.id}
                                className={`rpg-stat-chip ${def?.isChase ? 'extra-rare' : ''}`}
                              >
                                {def?.isChase ? <Sparkles size={9} strokeWidth={2} /> : null}
                                {formatLureStatLabel(ls, lang)}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {dropBundle.length > 2 && !jackpotAtBottom && (
                  <div className="jackpot-scroll-fade" aria-hidden="true">
                    <span className="jackpot-scroll-hint">
                      <ChevronsDown size={11} strokeWidth={2.4} />{' '}
                      {t('catch.swipeAllDrops', { n: dropBundle.length })}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Key Measurements */}
        {prey ? (
          <div className="double-catch-grid">
            <div className="double-catch-fish-box pred">
              <span className="double-catch-role">{t('catch.predator')}</span>
              <strong>{translateSpeciesName(fish.speciesId, lang)}</strong>
              <span className="double-catch-stats">
                {fish.lengthCm.toFixed(1)} cm · {fish.weightKg.toFixed(2)} kg
              </span>
              <span className="double-catch-fc">
                +{(fish.predatorSellPriceFc ?? fish.sellPriceFc - prey.sellPriceFc)} FC
              </span>
            </div>
            <div className="double-catch-fish-box prey">
              <span className="double-catch-role">{t('catch.hookedPrey')}</span>
              <strong>{translateSpeciesName(prey.speciesId, lang)}</strong>
              <span className="double-catch-stats">
                {prey.lengthCm.toFixed(1)} cm · {prey.weightKg.toFixed(2)} kg
              </span>
              <span className="double-catch-fc">+{prey.sellPriceFc} FC</span>
            </div>
            <div className="catch-metric-box double-catch-depth">
              <span className="stat-label inline-icon">
                <Waves size={11} /> {t('catch.depth')}
              </span>
              <strong className="catch-metric-val">{fish.depthM.toFixed(1)} m</strong>
            </div>
          </div>
        ) : (
          <div className="catch-metrics-row">
            <div className="catch-metric-box">
              <span className="stat-label inline-icon">
                <Ruler size={11} /> {t('catch.length')}
              </span>
              <strong className="catch-metric-val">{fish.lengthCm.toFixed(1)} cm</strong>
            </div>
            <div className="catch-metric-box">
              <span className="stat-label inline-icon">
                <Scale size={11} /> {t('catch.weight')}
              </span>
              <strong className="catch-metric-val text-emerald-400">
                {fish.weightKg.toFixed(2)} kg
              </strong>
            </div>
            <div className="catch-metric-box">
              <span className="stat-label inline-icon">
                <Waves size={11} /> {t('catch.depth')}
              </span>
              <strong className="catch-metric-val">{fish.depthM.toFixed(1)} m</strong>
            </div>
          </div>
        )}

        {/* Full Tackle & Lisi Lake Details */}
        <div className="catch-details-grid">
          <div className="catch-detail-item">
            <span>{t('catch.lureColor')}</span>
            <strong>
              {fish.lureName} · {fish.colorName} ({fish.rigName})
            </strong>
          </div>
          <div className="catch-detail-item">
            <span>{t('catch.rodReel')}</span>
            <strong>
              {fish.rodName} · {fish.reelName}
            </strong>
          </div>
          <div className="catch-detail-item">
            <span>{t('catch.lineLeader')}</span>
            <strong>
              {fish.braidLabel} · {fish.leaderName}
            </strong>
          </div>
          <div className="catch-detail-item">
            <span className="inline-icon">
              <MapPin size={10} /> {t('catch.spotCond')}
            </span>
            <strong>
              {fish.spotLabel} ·{' '}
              <Thermometer size={10} style={{ display: 'inline', verticalAlign: -1 }} />
              {fish.waterTempC}°C {translateWeatherCondition(fish.weatherLabel, lang)}
            </strong>
          </div>
        </div>

        </div>

        <div className="catch-action-row pinned">
          {fish.challengePotMode ? (
            <button className="btn-gold-pill catch-sell-btn catch-save-pot-btn" onClick={onSell}>
              <Trophy size={15} strokeWidth={1.8} /> {t('catch.savePotBtn', { price: fish.sellPriceFc })}
            </button>
          ) : (
            <button className="btn-gold-pill catch-sell-btn" onClick={onSell}>
              <Coins size={15} strokeWidth={1.6} /> {prey ? t('catch.sellBothBtn') : t('catch.sellBtn')} +{fish.sellPriceFc} FC
              {fish.recordBonusPct && fish.recordBonusPct > 0 && fish.recordRank && (
                <span className="catch-bonus-tag">
                  0{fish.recordRank} +{fish.recordBonusPct}%
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
