import React from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Fish,
  Settings2,
  Smartphone,
  Volume2,
  VolumeX,
  Waves,
  Wrench,
} from 'lucide-react';
import { FISH_ACTIVITY_LEVELS, MAX_LAKE_DEPTH_M } from '../data/tackle';
import type { FishActivityLevel, TackleLoadout } from '../data/tackle';
import type { HookedFish, SetupPhysicsReport } from '../engine/physics';

export interface CatchRecord {
  id: string;
  speciesName: string;
  weightKg: number;
  lureName: string;
  timestamp: string;
}

export interface FishingHudProps {
  loadout: TackleLoadout;
  physics: SetupPhysicsReport;
  activity: FishActivityLevel;
  phase: 'idle' | 'aiming' | 'casting' | 'in_water' | 'bite' | 'fight';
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
  biteSpeciesHint: string | null;
  gyroEnabled: boolean;
  soundEnabled: boolean;
  toastMessage: { text: string; tone: 'info' | 'success' | 'danger' | 'warn' } | null;
  catches: CatchRecord[];
  onOpenSetup: () => void;
  onCycleActivity: () => void;
  onToggleGyro: () => void;
  onToggleSound: () => void;
  onDragChange: (pct: number) => void;
  onRetrieveSpeedChange: (speed: 1 | 2 | 3) => void;
  onAimStep: (deltaRad: number) => void;
  onPrimaryDown: () => void;
  onPrimaryUp: () => void;
  onJigTwitch: () => void;
  onRepairGear: () => void;
}

export const FishingHUD: React.FC<FishingHudProps> = ({
  loadout,
  physics,
  activity,
  phase,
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
  biteSpeciesHint,
  gyroEnabled,
  soundEnabled,
  toastMessage,
  catches,
  onOpenSetup,
  onCycleActivity,
  onToggleGyro,
  onToggleSound,
  onDragChange,
  onRetrieveSpeedChange,
  onAimStep,
  onPrimaryDown,
  onPrimaryUp,
  onJigTwitch,
  onRepairGear,
}) => {
  const [showLog, setShowLog] = React.useState(false);

  const tensionRatio = Math.min(1, tensionKg / Math.max(0.1, physics.effectiveBreakKg));
  const dragKg = Number(((dragPercent / 100) * loadout.reel.maxDragKg).toFixed(1));
  const isCastPhase = phase === 'idle' || phase === 'aiming';
  const gearDisabled = rodBroken || reelDurabilityPct <= 0;

  const maxViewDist = Math.max(25, physics.maxCastDistanceM + 6);
  const activeDist = phase === 'aiming' ? crosshairDistanceM : lureDistanceM;
  const lureX = 12 + Math.min(1, activeDist / maxViewDist) * 176;
  const lureY = 12 + Math.min(1, lureDepthM / MAX_LAKE_DEPTH_M) * 48;
  const bedYAtLure = 12 + Math.min(1, bottomDepthM / MAX_LAKE_DEPTH_M) * 48;

  return (
    <div className="hud-layer">
      <div className="hud-top">
        <button className="hud-btn" onClick={onOpenSetup}>
          <Settings2 size={16} /> Tackle
        </button>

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
        </div>

        <div className="hud-top-right">
          <button
            className="hud-btn"
            onClick={onCycleActivity}
            title="Cycle Fish Activity Level (Passive / Neutral / Active)"
          >
            <Activity size={14} /> {FISH_ACTIVITY_LEVELS[activity].shortLabel}
          </button>
          <button
            className={`hud-btn icon-only ${gyroEnabled ? 'active-green' : ''}`}
            onClick={onToggleGyro}
            title="Toggle Gyroscope Jig/Twitch"
          >
            <Smartphone size={16} />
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
                  <span className="fish-wt">{c.weightKg.toFixed(2)} kg</span>
                  <span className="fish-lure">{c.lureName}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {toastMessage && (
        <div className={`hud-toast ${toastMessage.tone}`}>
          {toastMessage.text}
        </div>
      )}

      {phase === 'bite' && (
        <div className="bite-alert">
          <Activity size={16} /> BITE! ({biteSpeciesHint ?? 'Strike'}) — JIG / REEL TO HOOK!
        </div>
      )}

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

      <div className="hud-mid-row">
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
            <line x1="8" y1="12" x2="192" y2="12" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.6" />
            <path
              d="M 10 16 Q 90 42 192 60 L 192 66 L 10 66 Z"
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
                : gyroEnabled
                ? 'Gyro: ON (Flick to Jig)'
                : 'Gyro: OFF (Use Jig btn)'}
            </span>
          </div>
        </div>

        {(phase === 'in_water' || phase === 'bite' || phase === 'fight') && (
          <div className="tension-card">
            <div className="tension-row">
              <span>Tension</span>
              <span className={tensionRatio > 0.8 ? 'text-rose-400 font-bold' : ''}>
                {tensionKg.toFixed(1)} / {physics.effectiveBreakKg} kg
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

      <div className="hud-bottom">
        <div className="hud-left-controls">
          <div className="aim-group">
            <button
              className="ctrl-btn"
              onClick={() => onAimStep(0.14)}
              aria-label="Aim Left"
              disabled={phase !== 'idle' && phase !== 'aiming'}
            >
              <ChevronLeft size={18} />
            </button>
            <span className="aim-label">AIM</span>
            <button
              className="ctrl-btn"
              onClick={() => onAimStep(-0.14)}
              aria-label="Aim Right"
              disabled={phase !== 'idle' && phase !== 'aiming'}
            >
              <ChevronRight size={18} />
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

        <div className="hud-right-controls">
          <button
            className={`jig-btn ${phase === 'bite' ? 'pulse-bite' : ''}`}
            onPointerDown={(e) => {
              e.preventDefault();
              onJigTwitch();
            }}
            disabled={phase === 'idle' || phase === 'aiming' || phase === 'casting' || gearDisabled}
          >
            <span>JIG</span>
            <small>{gyroEnabled ? 'or Flick' : 'Twitch'}</small>
          </button>

          <button
            className={`primary-action-btn ${isCastPhase ? 'mode-cast' : 'mode-reel'} ${
              phase === 'bite' ? 'pulse-bite' : ''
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
              {phase === 'aiming'
                ? 'RELEASE'
                : isCastPhase
                ? 'CAST'
                : phase === 'fight'
                ? 'REEL!'
                : 'REEL'}
            </span>
            <span className="action-sub">
              {phase === 'aiming'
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
