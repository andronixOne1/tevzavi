import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Award, Coins, MapPin, RotateCcw, Ruler, Scale, Thermometer, Waves } from 'lucide-react';
import type { BaseSpeciesId, FishSpeciesId } from '../data/tackle';
import {
  createAnimatedFishInstance,
  type AnimatedFishInstance,
} from '../scene/fishAssetLoader';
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
  onSell: () => void;
  onRelease: () => void;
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

const SHOWCASE_LEN_BY_SPECIES: Record<BaseSpeciesId, number> = {
  wels_catfish: 3.35,
  pike: 3.1,
  grass_carp: 3.0,
  zander: 2.95,
  common_carp: 2.8,
  european_chub: 2.65,
  perch: 2.5,
  crucian_carp: 2.45,
  common_roach: 2.35,
};

export const CatchShowcaseModal: React.FC<CatchShowcaseModalProps> = ({
  fish,
  onSell,
  onRelease,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const dragYawRef = useRef(0);
  const pointerDownRef = useRef<number | null>(null);
  const lastXRef = useRef(0);
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(240, container.clientWidth);
    const height = Math.max(210, container.clientHeight);

    const hasPrey = Boolean(fish.ambushPrey);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(0, hasPrey ? 0.28 : 0.3, hasPrey ? 4.95 : 4.3);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.appendChild(renderer.domElement);

    // Rich 3-point studio lighting to highlight wet scales & bump relief
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#1e293b', 1.2);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff4dd', 2.6);
    keyLight.position.set(3.8, 4.5, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.65);
    rimLight.position.set(-4.2, 1.8, -3.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#fde68a', 0.85);
    fillLight.position.set(-2.5, -2.0, 2.8);
    scene.add(fillLight);

    const showcaseGroup = new THREE.Group();
    scene.add(showcaseGroup);

    let realFish: AnimatedFishInstance | null = null;
    let preyFish: AnimatedFishInstance | null = null;
    let disposed = false;
    setModelStatus('loading');

    const targetShowcaseLen = SHOWCASE_LEN_BY_SPECIES[fish.baseSpecies] ?? 2.6;
    if (fish.ambushPrey) {
      const preyLen = Math.max(
        0.85,
        Math.min(1.55, targetShowcaseLen * (fish.ambushPrey.lengthCm / Math.max(1, fish.lengthCm)))
      );
      Promise.all([
        createAnimatedFishInstance(fish.baseSpecies, targetShowcaseLen, true),
        createAnimatedFishInstance(fish.ambushPrey.baseSpecies, preyLen, true),
      ])
        .then(([predInst, preyInst]) => {
          if (disposed) {
            predInst.dispose();
            preyInst.dispose();
            return;
          }
          realFish = predInst;
          preyFish = preyInst;
          predInst.root.position.set(0.08, 0.36, -0.15);
          preyInst.root.position.set(-0.18, -0.46, 0.22);
          predInst.playMode('idle', 1.0);
          preyInst.playMode('idle', 1.15);
          showcaseGroup.add(predInst.root, preyInst.root);
          setModelStatus('ready');
        })
        .catch((err) => {
          console.error('[Tevzavi] Failed to load double-catch FBX fish models:', err);
          if (!disposed) setModelStatus('error');
        });
    } else {
      createAnimatedFishInstance(fish.baseSpecies, targetShowcaseLen, true)
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          realFish = inst;
          inst.playMode('idle', 1.0);
          showcaseGroup.add(inst.root);
          setModelStatus('ready');
        })
        .catch((err) => {
          console.error('[Tevzavi] Failed to load FBX fish model:', err);
          if (!disposed) setModelStatus('error');
        });
    }

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      showcaseGroup.rotation.y = t * 0.55 + dragYawRef.current;
      showcaseGroup.rotation.z = Math.sin(t * 1.4) * 0.04;
      showcaseGroup.position.y = Math.sin(t * 2.0) * 0.05;
      if (realFish) realFish.update(dt);
      if (preyFish) preyFish.update(dt);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      realFish?.dispose();
      preyFish?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [fish.baseSpecies, fish.ambushPrey?.baseSpecies, fish.lengthCm, fish.ambushPrey?.lengthCm]);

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
                <span className="ambush-badge">⚡ DOUBLE CATCH · PREDATOR AMBUSH</span>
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

        {/* High-Quality Auto-Rotating 3D Fish Viewer with Golden Eclipse Halo */}
        <div
          ref={mountRef}
          className="catch-3d-stage"
          onPointerDown={(e) => {
            pointerDownRef.current = e.pointerId;
            lastXRef.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (pointerDownRef.current !== e.pointerId) return;
            dragYawRef.current += (e.clientX - lastXRef.current) * 0.012;
            lastXRef.current = e.clientX;
          }}
          onPointerUp={() => {
            pointerDownRef.current = null;
          }}
          onPointerCancel={() => {
            pointerDownRef.current = null;
          }}
        >
          <div className="stage-eclipse-halo" aria-hidden="true" />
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
            <div className="catch-bonus-head">✦ BONUS LOOT RECEIVED</div>
            {(bonus.keysFound > 0 || bonus.doubledPayout) && (
              <div className="catch-bonus-row">
                {bonus.keysFound > 0 && (
                  <span className="catch-bonus-key-pill">
                    🔑 +{bonus.keysFound} Lootbox Key{bonus.keysFound > 1 ? 's' : ''} added
                  </span>
                )}
                {bonus.doubledPayout && (
                  <span className="catch-bonus-key-pill">🪙 2× PAYOUT!</span>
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
                          {def?.isChase ? '✦ ' : ''}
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
          <button className="btn-gold-pill catch-sell-btn" onClick={onSell}>
            <Coins size={15} strokeWidth={1.6} /> {prey ? 'SELL BOTH' : 'SELL'} +{fish.sellPriceFc} FC
            {fish.recordBonusPct && fish.recordBonusPct > 0 && fish.recordRank && (
              <span className="catch-bonus-tag">
                0{fish.recordRank} +{fish.recordBonusPct}%
              </span>
            )}
          </button>
          <button className="btn-ghost catch-release-btn" onClick={onRelease}>
            <RotateCcw size={14} strokeWidth={1.6} /> Release
          </button>
        </div>
      </div>
    </div>
  );
};
