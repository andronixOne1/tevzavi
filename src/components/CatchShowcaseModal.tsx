import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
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
import type { BaseSpeciesId, FishSpeciesId } from '../data/tackle';
import type { LakeScene } from '../scene/LakeScene';
import {
  RARITY_META,
  formatLureStatLabel,
  getLureStatDef,
  type ItemRarity,
  type RolledLureStat,
} from '../data/rpgItems';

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
    lengthCm: number;
    weightKg: number;
    sellPriceFc: number;
  };
  recordBonusPct?: number;
  recordRank?: 1 | 2 | 3 | null;
  challengePotMode?: boolean;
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
      stats: RolledLureStat[];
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
};

export const CatchShowcaseModal: React.FC<CatchShowcaseModalProps> = ({
  fish,
  sceneRef,
  onSell,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragYawRef = useRef(0);
  const pointerDownRef = useRef<number | null>(null);
  const lastXRef = useRef(0);
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');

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
  const hasBonus = Boolean(
    bonus && (bonus.keysFound > 0 || bonus.doubledPayout || bonus.bonusLure)
  );
  const bonusColor = bonus?.bonusLure
    ? RARITY_META[bonus.bonusLure.rarity].color
    : prey
    ? '#f97316'
    : '#f59e0b';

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
                  <Zap size={10} strokeWidth={2.2} /> DOUBLE CATCH · PREDATOR AMBUSH
                </span>
              )}
              <h2 className="display-modal-title lg">
                {prey ? `${fish.speciesName} + ${prey.speciesName}` : fish.speciesName}
              </h2>
              {fish.isTrophy && (
                <span className="trophy-badge">
                  <Award size={11} strokeWidth={1.6} /> TROPHY
                </span>
              )}
            </div>
            <span className="catch-sci">
              {prey
                ? `${SCIENTIFIC_NAME[fish.baseSpecies]} × ${SCIENTIFIC_NAME[prey.baseSpecies]}`
                : SCIENTIFIC_NAME[fish.baseSpecies]}
            </span>
          </div>
          <span className="catch-time-pill">{fish.timestamp}</span>
        </div>

        {prey && (
          <div className="ambush-callout">
            Ambush on the retrieve! This <strong>{fish.lengthCm.toFixed(1)} cm {fish.speciesName}</strong> clamped
            onto your hooked <strong>{prey.lengthCm.toFixed(1)} cm {prey.speciesName}</strong> — and you landed
            <strong> BOTH</strong>!
          </div>
        )}

        {/* High-Quality Auto-Rotating 3D Fish Viewer (rendered via shared single WebGL context) */}
        <div
          className="catch-3d-stage"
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
              ? 'Loading 3D model...'
              : modelStatus === 'error'
              ? '3D model unavailable'
              : 'Drag to inspect'}
          </span>
        </div>

        {/* Animated Bonus Loot Drops Received With Catch */}
        {hasBonus && bonus && (
          <div className="catch-bonus-card">
            <div className="catch-bonus-head">
              <Sparkles size={11} strokeWidth={2} /> BONUS LOOT RECEIVED
            </div>
            {(bonus.keysFound > 0 || bonus.doubledPayout) && (
              <div className="catch-bonus-row">
                {bonus.keysFound > 0 && (
                  <span className="catch-bonus-key-pill">
                    <KeyRound size={11} strokeWidth={2} /> +{bonus.keysFound} Lootbox Key{bonus.keysFound > 1 ? 's' : ''} added
                  </span>
                )}
                {bonus.doubledPayout && (
                  <span className="catch-bonus-key-pill">
                    <Coins size={11} strokeWidth={2} /> 2× PAYOUT!
                  </span>
                )}
              </div>
            )}
            {bonus.bonusLure && (
              <div
                className="catch-bonus-lure-row"
                style={{
                  borderColor: RARITY_META[bonus.bonusLure.rarity].borderColor,
                  background: RARITY_META[bonus.bonusLure.rarity].bgTint,
                }}
              >
                <div className="catch-bonus-lure-top">
                  <span
                    className="rarity-pill"
                    style={{
                      color: RARITY_META[bonus.bonusLure.rarity].color,
                      borderColor: RARITY_META[bonus.bonusLure.rarity].borderColor,
                    }}
                  >
                    {RARITY_META[bonus.bonusLure.rarity].label}
                  </span>
                  <strong>{bonus.bonusLure.name}</strong>
                  <span className="catch-bonus-lure-meta">
                    {bonus.bonusLure.colorName}
                    {bonus.bonusLure.qty > 1 ? ` · ×${bonus.bonusLure.qty} Pack` : ''}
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
          </div>
        )}

        {/* Key Measurements */}
        {prey ? (
          <div className="double-catch-grid">
            <div className="double-catch-fish-box pred">
              <span className="double-catch-role">PREDATOR</span>
              <strong>{fish.speciesName}</strong>
              <span className="double-catch-stats">
                {fish.lengthCm.toFixed(1)} cm · {fish.weightKg.toFixed(2)} kg
              </span>
              <span className="double-catch-fc">
                +{(fish.predatorSellPriceFc ?? fish.sellPriceFc - prey.sellPriceFc)} FC
              </span>
            </div>
            <div className="double-catch-fish-box prey">
              <span className="double-catch-role">HOOKED PREY</span>
              <strong>{prey.speciesName}</strong>
              <span className="double-catch-stats">
                {prey.lengthCm.toFixed(1)} cm · {prey.weightKg.toFixed(2)} kg
              </span>
              <span className="double-catch-fc">+{prey.sellPriceFc} FC</span>
            </div>
            <div className="catch-metric-box double-catch-depth">
              <span className="stat-label inline-icon">
                <Waves size={11} /> Depth
              </span>
              <strong className="catch-metric-val">{fish.depthM.toFixed(1)} m</strong>
            </div>
          </div>
        ) : (
          <div className="catch-metrics-row">
            <div className="catch-metric-box">
              <span className="stat-label inline-icon">
                <Ruler size={11} /> Length
              </span>
              <strong className="catch-metric-val">{fish.lengthCm.toFixed(1)} cm</strong>
            </div>
            <div className="catch-metric-box">
              <span className="stat-label inline-icon">
                <Scale size={11} /> Weight
              </span>
              <strong className="catch-metric-val text-emerald-400">
                {fish.weightKg.toFixed(2)} kg
              </strong>
            </div>
            <div className="catch-metric-box">
              <span className="stat-label inline-icon">
                <Waves size={11} /> Depth
              </span>
              <strong className="catch-metric-val">{fish.depthM.toFixed(1)} m</strong>
            </div>
          </div>
        )}

        {/* Full Tackle & Lisi Lake Details */}
        <div className="catch-details-grid">
          <div className="catch-detail-item">
            <span>Lure &amp; Color</span>
            <strong>
              {fish.lureName} · {fish.colorName} ({fish.rigName})
            </strong>
          </div>
          <div className="catch-detail-item">
            <span>Rod &amp; Reel</span>
            <strong>
              {fish.rodName} · {fish.reelName}
            </strong>
          </div>
          <div className="catch-detail-item">
            <span>Line &amp; Leader</span>
            <strong>
              {fish.braidLabel} · {fish.leaderName}
            </strong>
          </div>
          <div className="catch-detail-item">
            <span className="inline-icon">
              <MapPin size={10} /> Spot &amp; Conditions
            </span>
            <strong>
              {fish.spotLabel} ·{' '}
              <Thermometer size={10} style={{ display: 'inline', verticalAlign: -1 }} />
              {fish.waterTempC}°C {fish.weatherLabel}
            </strong>
          </div>
        </div>

        <div className="catch-action-row">
          {fish.challengePotMode ? (
            <button className="btn-gold-pill catch-sell-btn catch-save-pot-btn" onClick={onSell}>
              <Trophy size={15} strokeWidth={1.8} /> SAVE TO POT (+{fish.sellPriceFc} FC)
            </button>
          ) : (
            <button className="btn-gold-pill catch-sell-btn" onClick={onSell}>
              <Coins size={15} strokeWidth={1.6} /> {prey ? 'SELL BOTH' : 'SELL'} +{fish.sellPriceFc} FC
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
