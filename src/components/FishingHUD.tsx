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
  Settings2,
  ShoppingBag,
  Smartphone,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  Wrench,
} from 'lucide-react';
import { LisiMapModal } from './LisiMapModal';
import { MAX_LAKE_DEPTH_M } from '../data/tackle';
import type { FishingSpot, TackleLoadout } from '../data/tackle';
import type { LisiScannerSnapshot } from '../engine/lisiScanner';
import { getLakeDepth } from '../engine/physics';
import type { HookedFish, SetupPhysicsReport } from '../engine/physics';

export interface CatchRecord {
  id: string;
  speciesName: string;
  lengthCm: number;
  weightKg: number;
  lureName: string;
  timestamp: string;
}

export interface FishingHudProps {
  loadout: TackleLoadout;
  spot: FishingSpot;
  castYawRad: number;
  physics: SetupPhysicsReport;
  scanner: LisiScannerSnapshot;
  phase: 'idle' | 'aiming' | 'casting' | 'in_water' | 'bite' | 'fight' | 'snagged';
  coins: number;
  lureQty: number;
  lureDurabilityPct: number;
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
  loadout,
  spot,
  castYawRad,
  physics,
  scanner,
  phase,
  coins,
  lureQty,
  lureDurabilityPct,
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
  biteSpeciesHint,
  soundEnabled,
  toastMessage,
  catches,
  onOpenSetup,
  onOpenShop,
  onOpenLeaderboard,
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

  const tensionRatio = Math.min(1, tensionKg / Math.max(0.1, physics.effectiveFightBreakKg));
  const dragKg = Number(((dragPercent / 100) * loadout.reel.maxDragKg).toFixed(1));
  const isCastPhase = phase === 'idle' || phase === 'aiming';
  const gearDisabled = rodBroken || reelDurabilityPct <= 0;

  // Compute SVG coordinates for the compact water-column side view using REAL bathymetry
  const maxViewDist = Math.max(25, physics.maxCastDistanceM + 6);
  const activeDist = phase === 'aiming' ? crosshairDistanceM : lureDistanceM;
  const lureX = 12 + Math.min(1, activeDist / maxViewDist) * 176;
  const lureY = 12 + Math.min(1, lureDepthM / MAX_LAKE_DEPTH_M) * 48;
  const bedYAtLure = 12 + Math.min(1, bottomDepthM / MAX_LAKE_DEPTH_M) * 48;

  // Sample actual lake-bed depth along the cast ray so the drawn floor matches lure contact pixel-for-pixel!
  const lakeBedPathD = React.useMemo(() => {
    const fx = -Math.sin(castYawRad);
    const fz = -Math.cos(castYawRad);
    const samples = 24;
    const pts: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const frac = i / samples;
      const dist = frac * maxViewDist;
      const d = getLakeDepth(spot.x + fx * dist, spot.z + fz * dist);
      const sx = (12 + frac * 176).toFixed(1);
      const sy = (12 + Math.min(1, d / MAX_LAKE_DEPTH_M) * 48).toFixed(1);
      pts.push(i === 0 ? `M ${sx} ${sy}` : `L ${sx} ${sy}`);
    }
    return `${pts.join(' ')} L 188 66 L 12 66 Z`;
  }, [spot.x, spot.z, castYawRad, maxViewDist]);

  return (
    <div className="hud-layer">
      {/* TOP BAR */}
      <div className="hud-top">
        <div className="hud-top-left">
          <button className="hud-btn" onClick={onOpenSetup}>
            <Settings2 size={16} /> Tackle
          </button>
          <button
            className="hud-btn"
            onClick={() => setShowMap(true)}
            title="Open Lisi Lake Map & Teleport"
          >
            <Map size={15} /> Map
          </button>
        </div>

        <div className="hud-rig-pill">
          <span>{loadout.rod.name}</span>
          <span className="dot">·</span>
          <span>
            {loadout.reel.size} {loadout.gearRatio.code} ({Math.round(reelDurabilityPct)}%)
          </span>
          <span className="dot">·</span>
          <span>{loadout.braid.label}</span>
          <span className="dot">·</span>
          <span>{physics.totalWeightG}g</span>
          <span className="dot">·</span>
          <span>
            ×{lureQty}
            {loadout.lure.category === 'softbait' ? ` (${lureDurabilityPct}%)` : ''}
          </span>
        </div>

        <div className="hud-top-right">
          <button
            className="hud-btn fc-hud-btn"
            onClick={onOpenShop}
            title="Open Tackle Shop"
          >
            <Coins size={13} /> {coins.toLocaleString()} <ShoppingBag size={13} />
          </button>
          <button
            className="hud-btn icon-only"
            onClick={onOpenLeaderboard}
            title="Lisi Lake Leaderboard"
          >
            <Trophy size={15} />
          </button>
          <button
            className="hud-btn"
            onClick={onShowScannerTip}
            title="Live Lisi Lake Scanner — Tap for weather & finesse tactics"
          >
            <Activity size={14} /> {scanner.overallActivityScore}%
          </button>
          <button
            className="hud-btn active-green"
            onClick={onRecenterGyro}
            title="Gyroscope Active — Tap to recenter look-around view"
          >
            <Smartphone size={15} /> GYRO
          </button>
          <button
            className="hud-btn icon-only"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <button className="hud-btn" onClick={() => setShowLog((v) => !v)}>
            <Fish size={15} /> {catches.length}
          </button>
        </div>
      </div>

      {/* ENLARGEABLE LISI LAKE TELEPORT MAP MODAL */}
      {showMap && (
        <LisiMapModal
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
          <Activity size={16} /> BITE! ({biteSpeciesHint ?? 'Strike'}) — FLICK PHONE TO HOOK!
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

      {/* SIDE TELEMETRY: WATER COLUMN & FIGHT TENSION */}
      <div className="hud-mid-row">
        {/* Water-column profile */}
        <div className="sonar-card">
          <div className="sonar-head">
            <span>
              <Waves size={13} />{' '}
              {phase === 'aiming'
                ? `Target: ${crosshairDistanceM.toFixed(1)}m`
                : phase === 'idle'
                ? `Max Cast: ${physics.maxCastDistanceM}m`
                : `Dist: ${lureDistanceM.toFixed(1)}m`}
            </span>
            <span>
              Depth: {lureDepthM.toFixed(1)}m / {bottomDepthM.toFixed(1)}m
            </span>
          </div>
          <svg viewBox="0 0 200 68" className="sonar-svg">
            {/* Water surface */}
            <line x1="8" y1="12" x2="192" y2="12" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.6" />
            {/* Real lake bed bathymetry profile along the cast ray */}
            <path
              d={lakeBedPathD}
              fill="#1e293b"
              stroke="#475569"
              strokeWidth="1"
            />
            {phase !== 'idle' && (
              <>
                <line
                  x1="12"
                  y1="6"
                  x2={lureX}
                  y2={phase === 'aiming' ? 12 : lureY}
                  stroke="#e0f2fe"
                  strokeWidth="1"
                  strokeDasharray={onBottom ? '3 2' : undefined}
                  strokeOpacity="0.7"
                />
                {phase === 'aiming' ? (
                  <circle cx={lureX} cy={12} r="4" fill="none" stroke="#facc15" strokeWidth="1.5" />
                ) : (
                  <>
                    <line
                      x1={lureX}
                      y1={lureY}
                      x2={lureX}
                      y2={bedYAtLure}
                      stroke="#38bdf8"
                      strokeWidth="0.8"
                      strokeDasharray="2 2"
                      strokeOpacity="0.5"
                    />
                    <circle
                      cx={lureX}
                      cy={lureY}
                      r="3.5"
                      fill={hookedFish ? '#ef4444' : onBottom ? '#facc15' : '#38bdf8'}
                    />
                  </>
                )}
              </>
            )}
          </svg>
          <div className="sonar-foot">
            <span>
              {phase === 'fight' && hookedFish
                ? `FIGHT: ${hookedFish.species.name} (${hookedFish.distanceM.toFixed(1)}m)`
                : onBottom
                ? '● ON BOTTOM (Slack)'
                : phase === 'in_water'
                ? physics.sinkRateMs > 0.01
                  ? `↓ Sinking ${physics.sinkRateMs}m/s`
                  : physics.sinkRateMs < -0.01
                  ? `↑ Floating ${Math.abs(physics.sinkRateMs)}m/s`
                  : '— Suspending'
                : 'Flick phone to Jig / Twitch'}
            </span>
          </div>
        </div>

        {/* Tension & Drag Card (visible when line in water or fighting) */}
        {(phase === 'in_water' || phase === 'bite' || phase === 'fight') && (
          <div className={`tension-card ${isPumpAndReelDanger ? 'pump-danger' : ''}`}>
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
                {tensionKg.toFixed(1)} / {physics.effectiveFightBreakKg} kg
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
                  <span>Fish Energy</span>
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
                      ? 'FATIGUED — PUMP!'
                      : hookedFish.isBursting
                      ? 'BURSTING'
                      : 'PULLING'}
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
                    ⚠ STOP REELING WHILE LIFTING ROD!
                  </div>
                ) : isPumpingRod ? (
                  <div className="pump-alert good">
                    ↑ PUMPING ROD — Lower &amp; Reel!
                  </div>
                ) : null}
              </div>
            )}

            <div className="drag-control">
              <label>
                Drag: <strong>{dragPercent}%</strong> ({dragKg}kg)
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
      </div>

      {/* BOTTOM CONTROLS */}
      <div className="hud-bottom">
        {/* Left: Shore Walk Arrows & Retrieve Speed */}
        <div className="hud-left-controls">
          <div className="move-dpad" aria-label="Walk along Lisi Lake shore">
            <button
              className="ctrl-btn dpad-up"
              disabled={phase !== 'idle'}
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
                disabled={phase !== 'idle'}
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
                disabled={phase !== 'idle'}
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
              disabled={phase !== 'idle'}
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

          <div className="speed-group">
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
