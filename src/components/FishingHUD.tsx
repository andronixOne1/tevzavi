import React from 'react';
import {
  Activity,
  Anchor,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Fish,
  Map,
  MoreHorizontal,
  Settings2,
  Sliders,
  Smartphone,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  Wrench,
} from 'lucide-react';
import { LisiMapModal } from './LisiMapModal';
import type { FishingSpot, TackleLoadout } from '../data/tackle';
import { getLakeMaxDepthM, type LakeId } from '../data/lakesRegistry';
import type { LisiScannerSnapshot } from '../engine/lisiScanner';
import { getLakeDepth } from '../engine/physics';
import type { HookedFish, SetupPhysicsReport } from '../engine/physics';
import type { GraphicsQuality } from '../scene/LakeScene';

export interface CatchRecord {
  id: string;
  speciesName: string;
  lengthCm: number;
  weightKg: number;
  lureName: string;
  timestamp: string;
}

export interface FishingHudProps {
  lakeId?: LakeId;
  onChangeLake?: (lakeId: LakeId) => void;
  loadout: TackleLoadout;
  spot: FishingSpot;
  castYawRad: number;
  physics: SetupPhysicsReport;
  scanner: LisiScannerSnapshot;
  phase: 'idle' | 'aiming' | 'casting' | 'in_water' | 'bite' | 'fight' | 'snagged';
  coins: number;
  lureQty: number;
  lureDurabilityPct: number;
  sinkerQty?: number;
  crosshairDistanceM: number;
  lureDistanceM: number;
  lureDepthM: number;
  bottomDepthM: number;
  onBottom: boolean;
  tensionKg: number;
  dragPercent: number;
  retrieveSpeed: 1 | 2 | 3;
  reelDurabilityPct: number;
  rodBroken: boolean;
  hookedFish: HookedFish | null;
  isPumpingRod: boolean;
  isPumpAndReelDanger: boolean;
  biteSpeciesHint: string | null;
  soundEnabled: boolean;
  toastMessage: { text: string; tone: 'info' | 'success' | 'danger' | 'warn' } | null;
  catches: CatchRecord[];
  onOpenSetup: () => void;
  onOpenShop: () => void;
  onOpenLeaderboard: () => void;
  graphicsQuality: GraphicsQuality;
  onChangeGraphicsQuality: (q: GraphicsQuality) => void;
  snagProgress: number;
  snagOverloadPct: number;
  onCutSnag: () => void;
  onTeleportSpot: (spot: FishingSpot) => void;
  onRecenterGyro: () => void;
  onShowScannerTip: () => void;
  onToggleSound: () => void;
  onDragChange: (pct: number) => void;
  onRetrieveSpeedChange: (speed: 1 | 2 | 3) => void;
  onMoveInput: (forward: number, strafe: number) => void;
  onPrimaryDown: () => void;
  onPrimaryUp: () => void;
  onRepairGear: () => void;
}

export const FishingHUD: React.FC<FishingHudProps> = ({
  lakeId = 'lisi_lake',
  onChangeLake,
  loadout,
  spot,
  castYawRad,
  physics,
  scanner,
  phase,
  coins,
  lureQty,
  lureDurabilityPct,
  sinkerQty = 0,
  crosshairDistanceM,
  lureDistanceM,
  lureDepthM,
  bottomDepthM,
  onBottom,
  tensionKg,
  dragPercent,
  retrieveSpeed,
  reelDurabilityPct,
  rodBroken,
  hookedFish,
  isPumpingRod,
  isPumpAndReelDanger,
  biteSpeciesHint: _biteSpeciesHint,
  soundEnabled,
  toastMessage,
  catches,
  onOpenSetup,
  onOpenShop,
  onOpenLeaderboard,
  graphicsQuality,
  onChangeGraphicsQuality,
  snagProgress,
  snagOverloadPct,
  onCutSnag,
  onTeleportSpot,
  onRecenterGyro,
  onShowScannerTip,
  onToggleSound,
  onDragChange,
  onRetrieveSpeedChange,
  onMoveInput,
  onPrimaryDown,
  onPrimaryUp,
  onRepairGear,
}) => {
  const [showLog, setShowLog] = React.useState(false);
  const [showMap, setShowMap] = React.useState(false);
  const [showMoreMenu, setShowMoreMenu] = React.useState(false);
  const [showSonarChart, setShowSonarChart] = React.useState(true);
  const [showDragDrawer, setShowDragDrawer] = React.useState(false);

  const tensionRatio = Math.min(1, tensionKg / Math.max(0.1, physics.effectiveFightBreakKg));
  const dragKg = Number(((dragPercent / 100) * loadout.reel.maxDragKg).toFixed(1));
  const isCastPhase = phase === 'idle' || phase === 'aiming';
  const gearDisabled = rodBroken || reelDurabilityPct <= 0;

  // Compute SVG coordinates for the compact water-column side view using LIVE scanner bathymetry
  const maxViewDist = Math.max(25, physics.maxCastDistanceM + 6);
  const activeDist = phase === 'aiming' ? crosshairDistanceM : lureDistanceM;
  const activeMaxDepth = scanner.maxDepthM ?? getLakeMaxDepthM(lakeId);

  // Sample actual lake-bed depth along the cast ray so the drawn floor matches lure contact pixel-for-pixel!
  const { lakeBedPathD, viewMaxDepth } = React.useMemo(() => {
    const fx = -Math.sin(castYawRad);
    const fz = -Math.cos(castYawRad);
    const samples = 24;
    const depths: number[] = [];
    let maxRayDepth = 0;
    for (let i = 0; i <= samples; i++) {
      const frac = i / samples;
      const dist = frac * maxViewDist;
      const d = getLakeDepth(spot.x + fx * dist, spot.z + fz * dist, lakeId);
      depths.push(d);
      if (d > maxRayDepth) maxRayDepth = d;
    }
    const vMax = Math.max(
      2.5,
      Math.min(activeMaxDepth, Math.max(maxRayDepth * 1.2, bottomDepthM * 1.18, lureDepthM * 1.15))
    );
    const pts: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const frac = i / samples;
      const sx = (12 + frac * 176).toFixed(1);
      const sy = (12 + Math.min(1, depths[i] / vMax) * 48).toFixed(1);
      pts.push(i === 0 ? `M ${sx} ${sy}` : `L ${sx} ${sy}`);
    }
    return {
      lakeBedPathD: `${pts.join(' ')} L 188 66 L 12 66 Z`,
      viewMaxDepth: vMax,
    };
  }, [
    spot.x,
    spot.z,
    castYawRad,
    maxViewDist,
    lakeId,
    activeMaxDepth,
    bottomDepthM,
    lureDepthM,
    scanner.source,
    scanner.fetchedAt,
  ]);

  const lureX = 12 + Math.min(1, activeDist / maxViewDist) * 176;
  const lureY = 12 + Math.min(1, lureDepthM / viewMaxDepth) * 48;
  const bedYAtLure = 12 + Math.min(1, bottomDepthM / viewMaxDepth) * 48;

  return (
    <div className="hud-layer">
      {/* SLEEK SINGLE-ROW TOP BAR */}
      <div className="hud-top">
        <div className="hud-top-left">
          <button className="hud-btn glass" onClick={onOpenSetup}>
            <Settings2 size={15} /> Tackle
          </button>
          <button
            className="hud-btn glass"
            onClick={() => setShowMap(true)}
            title="Open Lisi Lake Map & Teleport"
          >
            <Map size={15} /> Map
          </button>
        </div>

        <div className="hud-top-right">
          <button
            className="hud-btn glass fc-hud-btn"
            onClick={onOpenShop}
            title="Open Tackle Shop"
          >
            <Coins size={13} /> {coins.toLocaleString()}
          </button>
          <button
            className="hud-btn glass"
            onClick={onShowScannerTip}
            title="Live Lisi Lake Scanner — Tap for weather & finesse tactics"
          >
            <Activity size={13} strokeWidth={1.6} className="text-gold" /> {scanner.overallActivityScore}%
          </button>
          <button
            className="hud-btn glass icon-only"
            onClick={onRecenterGyro}
            aria-label="Recenter gyroscope"
            title="Recenter gyroscope"
          >
            <Smartphone size={15} className="text-emerald-400" />
          </button>
          <button
            className={`hud-btn glass icon-only ${showMoreMenu ? 'active-sky' : ''}`}
            onClick={() => setShowMoreMenu((v) => !v)}
            aria-label="More options"
            title="More options (Rig, Board, Audio, Log)"
          >
            <MoreHorizontal size={16} />
          </button>
        </div>
      </div>

      {/* COMPACT POPOVER MENU */}
      {showMoreMenu && (
        <div className="hud-more-popover" onClick={(e) => e.stopPropagation()}>
          <div className="hud-more-rig">
            <strong>{loadout.rod.name}</strong>
            <span>
              {loadout.reel.size} {loadout.gearRatio.code} ({Math.round(reelDurabilityPct)}%) ·{' '}
              {loadout.braid.label} · {physics.totalWeightG}g
            </span>
            <span>
              {loadout.lure.name} ×{lureQty}
              {loadout.lure.category === 'softbait' ? ` (${lureDurabilityPct}%)` : ''}
              {loadout.lure.supportsRig && loadout.weight.grams > 0
                ? ` · ${loadout.weight.label} ×${sinkerQty}`
                : ''}
            </span>
          </div>
          <div className="hud-more-grid">
            <button
              className="hud-more-item"
              onClick={() => {
                setShowMoreMenu(false);
                onOpenLeaderboard();
              }}
            >
              <Trophy size={15} className="text-amber-400" /> Board
            </button>
            <button
              className="hud-more-item"
              onClick={() => {
                onToggleSound();
              }}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              {soundEnabled ? 'Sound On' : 'Muted'}
            </button>
            <button
              className="hud-more-item"
              onClick={() => {
                setShowMoreMenu(false);
                setShowLog((v) => !v);
              }}
            >
              <Fish size={15} className="text-sky-400" /> Log ({catches.length})
            </button>
          </div>
          <div className="gfx-toggle-row">
            <span className="gfx-toggle-label">Graphics</span>
            <div className="gfx-toggle-pills">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  className={`gfx-pill-btn ${graphicsQuality === q ? 'active' : ''}`}
                  onClick={() => onChangeGraphicsQuality(q)}
                >
                  {q === 'medium' ? 'Med' : q === 'low' ? 'Low' : 'High'}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ENLARGEABLE MULTI-LAKE TELEPORT MAP MODAL */}
      {showMap && (
        <LisiMapModal
          lakeId={lakeId}
          onChangeLake={onChangeLake}
          currentSpot={spot}
          onTeleport={onTeleportSpot}
          onClose={() => setShowMap(false)}
        />
      )}

      {/* CATCH LOG POPOVER */}
      {showLog && (
        <div className="catch-log-panel">
          <div className="catch-log-head">
            <strong>Catch Log ({catches.length})</strong>
            <button onClick={() => setShowLog(false)}>✕</button>
          </div>
          {catches.length === 0 ? (
            <p className="empty-log">No fish landed yet. Cast out and jig/retrieve!</p>
          ) : (
            <ul>
              {catches.slice(0, 10).map((c) => (
                <li key={c.id}>
                  <span className="fish-name">{c.speciesName}</span>
                  <span className="fish-wt">
                    {Number(c.lengthCm).toFixed(1)} cm · {c.weightKg.toFixed(2)} kg
                  </span>
                  <span className="fish-lure">{c.lureName}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* EVENT / TELEGRAPH TOAST */}
      {toastMessage && (
        <div className={`hud-toast ${toastMessage.tone}`}>
          {toastMessage.text}
        </div>
      )}

      {/* SUBTLE BITE INDICATOR (in addition to rod tip dip & phone haptics) */}
      {phase === 'bite' && (
        <div className="bite-alert">
          <Activity size={16} /> BITE! — FLICK PHONE TO HOOK!
        </div>
      )}

      {/* ACTIVE SNAG STRUGGLE LOOP */}
      {phase === 'snagged' && (
        <div className="snag-alert snag-struggle">
          <div className="snag-head">
            <Anchor size={16} />
            <span>SNAGGED! Pull phone &amp; tap/hold REEL to pop free</span>
            <button className="btn-snag-cut" onClick={onCutSnag}>
              Cut Line
            </button>
          </div>
          <div className="snag-bars">
            <div className="snag-bar-group">
              <div className="tension-row">
                <span>Freeing Progress</span>
                <span>{Math.round(snagProgress * 100)}%</span>
              </div>
              <div className="bar-track thin">
                <div
                  className="bar-fill ok"
                  style={{ width: `${Math.round(snagProgress * 100)}%` }}
                />
              </div>
            </div>
            <div className="snag-bar-group">
              <div className="tension-row">
                <span>Overload Risk</span>
                <span className={snagOverloadPct > 70 ? 'text-rose-400 font-bold' : ''}>
                  {Math.round(snagOverloadPct)}%
                </span>
              </div>
              <div className="bar-track thin">
                <div
                  className={`bar-fill ${
                    snagOverloadPct > 70 ? 'danger' : snagOverloadPct > 35 ? 'warn' : 'ok'
                  }`}
                  style={{ width: `${Math.round(snagOverloadPct)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BROKEN GEAR OVERLAY */}
      {gearDisabled && (
        <div className="broken-banner">
          <span>
            {rodBroken
              ? `${loadout.rod.name} rod snapped!`
              : `Reel ${loadout.reel.size} gears stripped!`}
          </span>
          <button className="btn-repair" onClick={onRepairGear}>
            <Wrench size={14} /> Repair Now
          </button>
        </div>
      )}

      {/* STREAMLINED SIDE TELEMETRY RAIL */}
      <div className="hud-mid-row">
        {/* Compact collapsible depth/sonar pill */}
        <div className={`sonar-card sleek ${showSonarChart ? '' : 'collapsed'}`}>
          <button
            type="button"
            className="sonar-head-btn"
            onClick={() => setShowSonarChart((v) => !v)}
          >
            <span className="inline-icon">
              <Waves size={12} strokeWidth={1.6} className="text-gold" />
              {phase === 'aiming'
                ? `${crosshairDistanceM.toFixed(1)}m`
                : phase === 'idle'
                ? `Max ${physics.maxCastDistanceM}m`
                : `${lureDistanceM.toFixed(1)}m`}
            </span>
            <span className="sonar-depth-val">
              {lureDepthM.toFixed(1)}/{bottomDepthM.toFixed(1)}m
            </span>
          </button>

          {showSonarChart && (
            <>
            <svg viewBox="0 0 200 68" className="sonar-svg compact">
              <line x1="8" y1="12" x2="192" y2="12" stroke="#d4a853" strokeWidth="1" strokeOpacity="0.55" />
              <path d={lakeBedPathD} fill="#14161b" stroke="rgba(212,168,83,0.35)" strokeWidth="1" />
              {phase !== 'idle' && (
                <>
                  <line
                    x1="12"
                    y1="6"
                    x2={lureX}
                    y2={phase === 'aiming' ? 12 : lureY}
                    stroke="#f3f1eb"
                    strokeWidth="1"
                    strokeDasharray={onBottom ? '3 2' : undefined}
                    strokeOpacity="0.7"
                  />
                  {phase === 'aiming' ? (
                    <circle cx={lureX} cy={12} r="4" fill="none" stroke="#f2c97d" strokeWidth="1.5" />
                  ) : (
                    <>
                      <line
                        x1={lureX}
                        y1={lureY}
                        x2={lureX}
                        y2={bedYAtLure}
                        stroke="#d4a853"
                        strokeWidth="0.8"
                        strokeDasharray="2 2"
                        strokeOpacity="0.45"
                      />
                      <circle
                        cx={lureX}
                        cy={lureY}
                        r="3.5"
                        fill={hookedFish ? '#d95c5c' : onBottom ? '#f2c97d' : '#d4a853'}
                      />
                    </>
                  )}
                </>
              )}
            </svg>
              <div className="sonar-foot">
                <span>
                  {phase === 'fight' && hookedFish
                    ? `Fish On · ${hookedFish.distanceM.toFixed(1)}m`
                    : onBottom
                    ? '● On Bottom'
                    : phase === 'in_water'
                    ? physics.sinkRateMs > 0.01
                      ? `↓ ${physics.sinkRateMs}m/s`
                      : physics.sinkRateMs < -0.01
                      ? `↑ ${Math.abs(physics.sinkRateMs)}m/s`
                      : '— Suspending'
                    : 'Flick to Jig'}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Full Tension & Drag card ONLY during active fight/snag */}
        {(phase === 'fight' || phase === 'snagged') && (
          <div className={`tension-card sleek ${isPumpAndReelDanger ? 'pump-danger' : ''}`}>
            <div className="tension-row">
              <span>
                Tension
                {physics.shockCushionMultiplier > 1.05 && (
                  <small className="cushion-tag">
                    +{Math.round((physics.shockCushionMultiplier - 1) * 100)}%
                  </small>
                )}
              </span>
              <span className={tensionRatio > 0.8 ? 'text-rose-400 font-bold' : ''}>
                {tensionKg.toFixed(1)}/{physics.effectiveFightBreakKg}kg
              </span>
            </div>
            <div className="bar-track">
              <div
                className={`bar-fill ${
                  tensionRatio > 0.82 ? 'danger' : tensionRatio > 0.55 ? 'warn' : 'ok'
                }`}
                style={{ width: `${Math.round(tensionRatio * 100)}%` }}
              />
            </div>

            {phase === 'fight' && hookedFish && (
              <div className="fight-status-block">
                <div className="tension-row">
                  <span>Fish</span>
                  <span
                    className={
                      hookedFish.isFatigued
                        ? 'text-emerald-400 font-bold'
                        : hookedFish.isBursting
                        ? 'text-rose-400 font-bold'
                        : 'text-amber-400'
                    }
                  >
                    {hookedFish.isFatigued
                      ? 'FATIGUED · PUMP'
                      : hookedFish.isBursting
                      ? 'BURST'
                      : 'PULL'}
                  </span>
                </div>
                <div className="bar-track thin">
                  <div
                    className={`bar-fill ${
                      hookedFish.isFatigued ? 'ok' : hookedFish.isBursting ? 'danger' : 'warn'
                    }`}
                    style={{ width: `${Math.round(hookedFish.stamina * 100)}%` }}
                  />
                </div>
                {isPumpAndReelDanger ? (
                  <div className="pump-alert danger">
                    ⚠ STOP REELING WHILE LIFTING!
                  </div>
                ) : isPumpingRod ? (
                  <div className="pump-alert good">
                    ↑ PUMPING — Lower &amp; Reel
                  </div>
                ) : null}
              </div>
            )}

            {phase === 'fight' && !hookedFish && (
              <div className="fight-status-block">
                <div className="tension-row">
                  <span>On Line</span>
                  <span className="text-amber-400 font-bold">LIGHT WEIGHT · REEL IN</span>
                </div>
              </div>
            )}

            <div className="drag-control">
              <label>
                Drag <strong>{dragPercent}%</strong> ({dragKg}kg)
              </label>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={dragPercent}
                onChange={(e) => onDragChange(Number(e.target.value))}
              />
            </div>
          </div>
        )}

        {/* Compact Drag Pill while retrieving / waiting for bite */}
        {(phase === 'in_water' || phase === 'bite') && (
          <div className="drag-pill-wrap">
            <button
              type="button"
              className={`hud-btn glass drag-pill-btn ${showDragDrawer ? 'active-sky' : ''}`}
              onClick={() => setShowDragDrawer((v) => !v)}
            >
              <Sliders size={12} /> Drag {dragPercent}% ({dragKg}kg)
            </button>
            {showDragDrawer && (
              <div className="drag-popover">
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={dragPercent}
                  onChange={(e) => onDragChange(Number(e.target.value))}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM CONTEXTUAL CONTROLS */}
      <div className="hud-bottom">
        {/* Left: Walk D-pad ONLY when idle; Speed 1x/2x/3x ONLY when line is active */}
        <div className="hud-left-controls">
          {phase === 'idle' ? (
            <div className="move-dpad" aria-label="Walk along Lisi Lake shore">
              <button
                className="ctrl-btn dpad-up"
                aria-label="Walk Forward"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onMoveInput(1, 0);
                }}
                onPointerUp={() => onMoveInput(0, 0)}
                onPointerLeave={() => onMoveInput(0, 0)}
                onPointerCancel={() => onMoveInput(0, 0)}
              >
                <ChevronUp size={18} />
              </button>
              <div className="dpad-mid">
                <button
                  className="ctrl-btn"
                  aria-label="Walk Left"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onMoveInput(0, -1);
                  }}
                  onPointerUp={() => onMoveInput(0, 0)}
                  onPointerLeave={() => onMoveInput(0, 0)}
                  onPointerCancel={() => onMoveInput(0, 0)}
                >
                  <ChevronLeft size={18} />
                </button>
                <span className="aim-label">WALK</span>
                <button
                  className="ctrl-btn"
                  aria-label="Walk Right"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onMoveInput(0, 1);
                  }}
                  onPointerUp={() => onMoveInput(0, 0)}
                  onPointerLeave={() => onMoveInput(0, 0)}
                  onPointerCancel={() => onMoveInput(0, 0)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
              <button
                className="ctrl-btn dpad-down"
                aria-label="Walk Backward"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onMoveInput(-1, 0);
                }}
                onPointerUp={() => onMoveInput(0, 0)}
                onPointerLeave={() => onMoveInput(0, 0)}
                onPointerCancel={() => onMoveInput(0, 0)}
              >
                <ChevronDown size={18} />
              </button>
            </div>
          ) : (
            <div className="speed-group glass">
              {([1, 2, 3] as const).map((spd) => (
                <button
                  key={spd}
                  className={`spd-btn ${retrieveSpeed === spd ? 'active' : ''}`}
                  onClick={() => onRetrieveSpeedChange(spd)}
                >
                  {spd}x
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Main Press-and-Hold Cast/Reel Button (Gyroscope is the only way to jig/twitch!) */}
        <div className="hud-right-controls">
          <button
            className={`primary-action-btn ${isCastPhase ? 'mode-cast' : 'mode-reel'} ${
              phase === 'bite' || phase === 'snagged' ? 'pulse-bite' : ''
            }`}
            disabled={gearDisabled || phase === 'casting'}
            onPointerDown={(e) => {
              e.preventDefault();
              onPrimaryDown();
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              onPrimaryUp();
            }}
            onPointerCancel={() => onPrimaryUp()}
            onPointerLeave={() => {
              if (!isCastPhase) onPrimaryUp();
            }}
          >
            <span className="action-main">
              {phase === 'snagged'
                ? 'PULL!'
                : phase === 'aiming'
                ? 'RELEASE'
                : isCastPhase
                ? 'CAST'
                : phase === 'fight'
                ? 'REEL!'
                : 'REEL'}
            </span>
            <span className="action-sub">
              {phase === 'snagged'
                ? 'Free snag'
                : phase === 'aiming'
                ? `${crosshairDistanceM.toFixed(0)}m`
                : isCastPhase
                ? 'Hold to aim'
                : 'Hold to retrieve'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
