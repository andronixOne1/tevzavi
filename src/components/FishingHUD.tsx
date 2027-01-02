import React from 'react';
import { LiveCountdown } from './LiveCountdown';
import {
  Activity,
  AlertTriangle,
  Anchor,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Dices,
  Fish,
  Flame,
  Gift,
  Layers,
  Lock,
  Map,
  MoreHorizontal,
  Music,
  Radio,
  Scissors,
  Sliders,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Waves,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { LisiMapModal } from './LisiMapModal';
import { ActiveBuffsModal, summarizeActiveBuffs } from './ActiveBuffsModal';
import {
  ZERO_RPG_BONUSES,
  type AggregatedRpgBonuses,
  type OwnedBraidInstance,
  type OwnedGearInstance,
  type OwnedTerminalInstance,
} from '../data/rpgItems';
import {
  countHardcoreLootItems,
  type OwnedLureStack,
  type SnagSeverity,
} from '../engine/economy';
import { LURES, RODS, type FishSpeciesId, type FishingSpot, type TackleLoadout } from '../data/tackle';
import { getPresetIconDef, type TacklePreset } from '../data/presets';
import { PresetIconGlyph } from './PresetIconGlyph';
import { getLakeConfig, getLakeMaxDepthM, type LakeId } from '../data/lakesRegistry';
import type { LisiScannerSnapshot } from '../engine/lisiScanner';
import { computeLineFishFightFactors, getLakeDepth } from '../engine/physics';
import type { FishingTechniqueInfo, HookedFish, SetupPhysicsReport } from '../engine/physics';
import type { GraphicsQuality, LakeScene } from '../scene/LakeScene';
import { useI18n } from '../i18n/I18nContext';
import { LANG_OPTIONS, translateSpeciesName } from '../i18n/translations';
import {
  PARTY_COLOR_SCHEMES,
  getChallengeFormat,
  rankChallengeContenders,
  type PartyDoc,
} from '../services/partyService';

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
  spotX?: number;
  spotZ?: number;
  sampleDepthAt?: (x: number, z: number) => number;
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
  musicEnabled: boolean;
  sfxEnabled: boolean;
  toastMessage: { text: string; tone: 'info' | 'success' | 'danger' | 'warn' } | null;
  catches: CatchRecord[];
  onOpenSetup: () => void;
  onOpenShop: () => void;
  onOpenLeaderboard: () => void;
  onOpenMarketplace?: () => void;
  unclaimedSalesCount?: number;
  presets?: TacklePreset[];
  activePresetId?: string | null;
  onSelectPreset?: (preset: TacklePreset) => void;
  onOpenPresetsPage?: () => void;
  rpgBonuses?: AggregatedRpgBonuses;
  activeRodInstance?: OwnedGearInstance | null;
  activeReelInstance?: OwnedGearInstance | null;
  activeBraidInstance?: OwnedBraidInstance | null;
  activeLeaderInstance?: OwnedTerminalInstance | null;
  activeRigInstance?: OwnedTerminalInstance | null;
  activeLureStack?: OwnedLureStack | null;
  graphicsQuality: GraphicsQuality;
  onChangeGraphicsQuality: (q: GraphicsQuality) => void;
  snagProgress: number;
  snagOverloadPct: number;
  snagSeverity?: SnagSeverity | null;
  onCutSnag: () => void;
  onTeleportSpot: (spot: FishingSpot) => void;
  onRecenterGyro: () => void;
  onShowScannerTip: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onDragChange: (pct: number) => void;
  onRetrieveSpeedChange: (speed: 1 | 2 | 3) => void;
  onMoveInput: (forward: number, strafe: number) => void;
  onPrimaryDown: () => void;
  onPrimaryUp: () => void;
  onCancelCast?: () => void;
  onFightReelBoostChange?: (boost01: number) => void;
  onRepairGear: () => void;
  activeParty?: PartyDoc | null;
  myPlayerId?: string;
  onOpenPartyModal?: () => void;
  partyCatchToast?: { text: string; colorSlot: number } | null;
  challengeCountdownSec?: number | null;
  challengeRemainingMs?: number | null;
  eventBannerInfo?: { title: string; activated: boolean; count: number; remainingLabel: string; targetMs?: number } | null;
  onOpenTimedEvents?: () => void;
  techniqueCue?: { id: number; label: string } | null;
  activeTechnique?: FishingTechniqueInfo | null;
  goldenRingStatus?: {
    catches: number;
    target: number;
    live: boolean;
    timeLeftS: number;
    castActive: boolean;
  } | null;
  lockedSpeciesId?: FishSpeciesId | null;
  onChangeLockedSpecies?: (id: FishSpeciesId | null) => void;
  depthLockM?: number | null;
  onChangeDepthLock?: (depthM: number | null) => void;
  momentumStacks?: number;
  echoBuoyHud?: { chain: number; timeLeftS: number } | null;
  sceneRef?: React.RefObject<LakeScene | null>;
}

interface MultiTouchDragSliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (next: number) => void;
  ariaLabel?: string;
}

const MultiTouchDragSlider: React.FC<MultiTouchDragSliderProps> = ({
  value,
  min = 10,
  max = 100,
  step = 5,
  onChange,
  ariaLabel = 'Drag',
}) => {
  const pointerIdRef = React.useRef<number | null>(null);
  const trackRef = React.useRef<HTMLDivElement | null>(null);

  const updateFromClientX = React.useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const raw = min + frac * (max - min);
      const snapped = Math.max(min, Math.min(max, Math.round(raw / step) * step));
      onChange(snapped);
    },
    [min, max, step, onChange]
  );

  const endPointer = React.useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore release errors on detached pointers
    }
  }, []);

  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(1, max - min)) * 100));

  return (
    <div
      ref={trackRef}
      className="drag-touch-slider"
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture errors on unsupported devices
        }
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        updateFromClientX(e.clientX);
      }}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onLostPointerCapture={endPointer}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          onChange(Math.max(min, value - step));
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          onChange(Math.min(max, value + step));
        }
      }}
    >
      <div className="drag-touch-rail">
        <div className="drag-touch-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="drag-touch-thumb" style={{ left: `${pct}%` }} />
    </div>
  );
};

export const FishingHUD: React.FC<FishingHudProps> = ({
  lakeId = 'lisi_lake',
  onChangeLake,
  loadout,
  spot,
  spotX,
  spotZ,
  sampleDepthAt,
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
  musicEnabled,
  sfxEnabled,
  toastMessage,
  catches,
  onOpenSetup,
  onOpenShop,
  onOpenLeaderboard,
  onOpenMarketplace,
  unclaimedSalesCount = 0,
  presets = [],
  activePresetId = null,
  onSelectPreset,
  onOpenPresetsPage,
  rpgBonuses,
  activeRodInstance = null,
  activeReelInstance = null,
  activeBraidInstance = null,
  activeLeaderInstance = null,
  activeRigInstance = null,
  activeLureStack = null,
  graphicsQuality,
  onChangeGraphicsQuality,
  snagProgress,
  snagOverloadPct,
  snagSeverity = null,
  onCutSnag,
  onTeleportSpot,
  onRecenterGyro,
  onShowScannerTip,
  onToggleMusic,
  onToggleSfx,
  onDragChange,
  onRetrieveSpeedChange,
  onMoveInput,
  onPrimaryDown,
  onPrimaryUp,
  onCancelCast,
  onFightReelBoostChange,
  onRepairGear,
  activeParty = null,
  myPlayerId,
  onOpenPartyModal,
  partyCatchToast = null,
  challengeCountdownSec = null,
  challengeRemainingMs = null,
  eventBannerInfo = null,
  onOpenTimedEvents,
  techniqueCue = null,
  activeTechnique = null,
  goldenRingStatus = null,
  lockedSpeciesId = null,
  onChangeLockedSpecies,
  depthLockM = null,
  onChangeDepthLock,
  momentumStacks = 0,
  echoBuoyHud = null,
  sceneRef,
}) => {
  const { lang, setLang, t } = useI18n();
  const [showLog, setShowLog] = React.useState(false);
  const [showMap, setShowMap] = React.useState(false);
  const [showMoreMenu, setShowMoreMenu] = React.useState(false);
  const [showSonarChart, setShowSonarChart] = React.useState(true);
  const [showPresetPicker, setShowPresetPicker] = React.useState(false);
  const [showBuffsModal, setShowBuffsModal] = React.useState(false);
  const [showPheromonePicker, setShowPheromonePicker] = React.useState(false);
  const [onboardStep, setOnboardStep] = React.useState<0 | 1 | 2 | 3>(() => {
    try {
      return localStorage.getItem('tevzavi_onboard_done_v1') === '1' ? 0 : 1;
    } catch {
      return 0;
    }
  });
  const dismissOnboarding = React.useCallback(() => {
    setOnboardStep(0);
    try {
      localStorage.setItem('tevzavi_onboard_done_v1', '1');
    } catch {
      // ignore
    }
  }, []);
  React.useEffect(() => {
    if (onboardStep === 0) return;
    if (onboardStep === 1 && (phase === 'casting' || phase === 'in_water')) {
      setOnboardStep(2);
    } else if (onboardStep === 2 && phase === 'fight') {
      setOnboardStep(3);
    } else if (onboardStep === 3 && catches.length > 0) {
      dismissOnboarding();
    }
  }, [onboardStep, phase, catches.length, dismissOnboarding]);

  const effectiveRpgBonuses = rpgBonuses ?? ZERO_RPG_BONUSES;
  const buffSummary = React.useMemo(
    () => summarizeActiveBuffs(effectiveRpgBonuses, loadout),
    [effectiveRpgBonuses, loadout]
  );

  React.useEffect(() => {
    if (phase === 'fight' || phase === 'snagged') {
      setShowPresetPicker(false);
    }
  }, [phase]);
  const [showDragDrawer, setShowDragDrawer] = React.useState(false);
  const [fightBoost, setFightBoost] = React.useState(0);
  const [isReelSliding, setIsReelSliding] = React.useState(false);
  const [castCancelSlide, setCastCancelSlide] = React.useState(0);
  const [inCastCancelZone, setInCastCancelZone] = React.useState(false);
  const [castCancelProgress, setCastCancelProgress] = React.useState(0);
  const reelPointerIdRef = React.useRef<number | null>(null);
  const reelStartYRef = React.useRef<number>(0);
  const castCancelledRef = React.useRef<boolean>(false);
  const cancelZoneStartMsRef = React.useRef<number | null>(null);
  const nameplateRefs = React.useRef<Array<HTMLDivElement | null>>([null, null, null]);

  // Lightweight 60fps screen-space projection for up to 3 teammates (zero React re-renders!)
  React.useEffect(() => {
    if (!activeParty || !sceneRef) {
      for (const el of nameplateRefs.current) {
        if (el) el.style.display = 'none';
      }
      return;
    }
    let rafId = 0;
    const syncNames = () => {
      const markers = sceneRef.current?.getProjectedPartyMarkers() ?? [];
      for (let i = 0; i < 3; i++) {
        const el = nameplateRefs.current[i];
        if (!el) continue;
        const m = markers[i];
        if (!m || !m.visible) {
          el.style.display = 'none';
          continue;
        }
        const scheme = PARTY_COLOR_SCHEMES[m.colorSlot] ?? PARTY_COLOR_SCHEMES[0];
        el.style.display = 'flex';
        el.style.transform = `translate3d(${Math.round(m.screenX)}px, ${Math.round(m.screenY)}px, 0) translate(-50%, -100%)`;
        el.classList.toggle('far', m.isFar);
        const dot = el.firstElementChild as HTMLSpanElement | null;
        const txt = el.lastElementChild as HTMLSpanElement | null;
        if (dot) {
          dot.style.background = scheme.jacketHex;
          dot.style.borderColor = scheme.capHex;
        }
        if (txt) {
          txt.textContent = m.isFar ? `${m.name} · ${m.distanceM}m` : m.name;
        }
      }
      rafId = requestAnimationFrame(syncNames);
    };
    rafId = requestAnimationFrame(syncNames);
    return () => cancelAnimationFrame(rafId);
  }, [activeParty, sceneRef]);

  const REEL_SLIDE_DEADZONE_PX = 10;
  const REEL_SLIDE_MAX_PX = 104;
  const REEL_VISUAL_TRAVEL_PX = 86;
  const CAST_CANCEL_THRESHOLD_PX = 42;
  const CAST_CANCEL_HOLD_MS = 1000;
  const CAST_CANCEL_TRAVEL_PX = 54;

  React.useEffect(() => {
    if (phase !== 'fight' && (fightBoost !== 0 || isReelSliding)) {
      setFightBoost(0);
      setIsReelSliding(false);
      onFightReelBoostChange?.(0);
    }
  }, [phase, fightBoost, isReelSliding, onFightReelBoostChange]);

  React.useEffect(() => {
    if (phase !== 'aiming') {
      cancelZoneStartMsRef.current = null;
      if (castCancelSlide !== 0 || inCastCancelZone || castCancelProgress !== 0) {
        setCastCancelSlide(0);
        setInCastCancelZone(false);
        setCastCancelProgress(0);
      }
    }
  }, [phase, castCancelSlide, inCastCancelZone, castCancelProgress]);

  React.useEffect(() => {
    if (phase !== 'aiming' || !inCastCancelZone) return;
    let rafId = 0;
    const step = () => {
      const startedAt = cancelZoneStartMsRef.current;
      if (startedAt === null) return;
      const elapsed = performance.now() - startedAt;
      const progress = Math.min(1, elapsed / CAST_CANCEL_HOLD_MS);
      setCastCancelProgress(progress);
      if (elapsed >= CAST_CANCEL_HOLD_MS) {
        castCancelledRef.current = true;
        cancelZoneStartMsRef.current = null;
        setInCastCancelZone(false);
        setCastCancelSlide(0);
        setCastCancelProgress(0);
        onCancelCast?.();
        return;
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [phase, inCastCancelZone, onCancelCast]);

  const handleEndPrimaryPointer = React.useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (reelPointerIdRef.current === null || e.pointerId !== reelPointerIdRef.current) {
        return;
      }
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore release errors on detached pointers
      }
      reelPointerIdRef.current = null;
      cancelZoneStartMsRef.current = null;
      setInCastCancelZone(false);
      setCastCancelSlide(0);
      setCastCancelProgress(0);
      setFightBoost(0);
      setIsReelSliding(false);
      onFightReelBoostChange?.(0);
      if (castCancelledRef.current) {
        castCancelledRef.current = false;
        return;
      }
      onPrimaryUp();
    },
    [onFightReelBoostChange, onPrimaryUp]
  );

  const displayTensionLimitKg = Number(
    (effectiveRpgBonuses.braidUnbreakable
      ? Math.max(physics.effectiveFightBreakKg, physics.effectiveMaxDragKg)
      : physics.effectiveFightBreakKg
    ).toFixed(1)
  );
  const tensionRatio = Math.min(1, tensionKg / Math.max(0.1, displayTensionLimitKg));
  const isThinLineFight =
    phase === 'fight' && hookedFish
      ? computeLineFishFightFactors(
          hookedFish.lengthCm,
          hookedFish.weightKg,
          loadout.braid.pe,
          loadout.leader.breakKg,
          {
            braidUnbreakable: effectiveRpgBonuses.braidUnbreakable,
            reelMaxDragKg: physics.effectiveMaxDragKg,
          }
        ).isThinLine
      : false;
  const dragKg = Number(((dragPercent / 100) * physics.effectiveMaxDragKg).toFixed(1));
  const dragKgText = effectiveRpgBonuses.mythicDrag50kg
    ? dragPercent >= 100
      ? `${physics.effectiveMaxDragKg}kg`
      : `${dragKg}/${physics.effectiveMaxDragKg}kg`
    : `${dragKg}kg`;
  const isCastPhase = phase === 'idle' || phase === 'aiming';
  const gearDisabled = rodBroken || reelDurabilityPct <= 0;
  const primaryDisabled =
    gearDisabled ||
    phase === 'casting' ||
    Boolean(challengeCountdownSec && challengeCountdownSec > 0);

  // Release any held CAST/REEL pointer immediately if the button becomes disabled mid-hold
  React.useEffect(() => {
    if (!primaryDisabled || reelPointerIdRef.current === null) return;
    reelPointerIdRef.current = null;
    castCancelledRef.current = false;
    cancelZoneStartMsRef.current = null;
    setCastCancelSlide(0);
    setInCastCancelZone(false);
    setCastCancelProgress(0);
    setFightBoost(0);
    setIsReelSliding(false);
    onFightReelBoostChange?.(0);
    onPrimaryUp();
  }, [primaryDisabled, onFightReelBoostChange, onPrimaryUp]);

  // Compute SVG coordinates for the compact water-column side view using LIVE unified bathymetry
  const maxViewDist = Math.max(25, physics.maxCastDistanceM + 6);
  const activeDist = phase === 'aiming' ? crosshairDistanceM : lureDistanceM;
  const originX = spotX ?? spot.x;
  const originZ = spotZ ?? spot.z;
  const activeMaxDepth =
    (scanner.lakeId === lakeId ? scanner.maxDepthM : undefined) ?? getLakeMaxDepthM(lakeId);

  // Sample actual lake-bed depth along the cast ray so the drawn floor matches lure contact pixel-for-pixel!
  const { lakeBedPathD, viewMaxDepth } = React.useMemo(() => {
    const fx = -Math.sin(castYawRad);
    const fz = -Math.cos(castYawRad);
    const samples = 24;
    const rawPts: Array<{ dist: number; depth: number }> = [];
    for (let i = 0; i <= samples; i++) {
      const dist = (i / samples) * maxViewDist;
      const sx = originX + fx * dist;
      const sz = originZ + fz * dist;
      const d = sampleDepthAt ? sampleDepthAt(sx, sz) : getLakeDepth(sx, sz, lakeId);
      rawPts.push({ dist, depth: d });
    }
    if (phase !== 'idle' && phase !== 'aiming' && activeDist >= 0 && activeDist <= maxViewDist) {
      let replaced = false;
      for (const pt of rawPts) {
        if (Math.abs(pt.dist - activeDist) <= 0.4) {
          pt.dist = activeDist;
          pt.depth = bottomDepthM;
          replaced = true;
          break;
        }
      }
      if (!replaced) {
        rawPts.push({ dist: activeDist, depth: bottomDepthM });
        rawPts.sort((a, b) => a.dist - b.dist);
      }
    }
    let maxRayDepth = 0;
    for (const pt of rawPts) {
      if (pt.depth > maxRayDepth) maxRayDepth = pt.depth;
    }
    const maxCap = Math.max(activeMaxDepth, bottomDepthM * 1.18, lureDepthM * 1.15);
    const vMax = Math.max(
      2.5,
      Math.min(maxCap, Math.max(maxRayDepth * 1.18, bottomDepthM * 1.18, lureDepthM * 1.15))
    );
    const pts: string[] = rawPts.map((pt, i) => {
      const sx = (12 + Math.min(1, pt.dist / maxViewDist) * 176).toFixed(1);
      const sy = (12 + Math.min(1, pt.depth / vMax) * 48).toFixed(1);
      return i === 0 ? `M ${sx} ${sy}` : `L ${sx} ${sy}`;
    });
    return {
      lakeBedPathD: `${pts.join(' ')} L 188 66 L 12 66 Z`,
      viewMaxDepth: vMax,
    };
  }, [
    originX,
    originZ,
    castYawRad,
    maxViewDist,
    activeDist,
    phase,
    lakeId,
    activeMaxDepth,
    bottomDepthM,
    lureDepthM,
    sampleDepthAt,
    scanner.lakeId,
    scanner.source,
    scanner.fetchedAt,
  ]);

  const lureX = 12 + Math.min(1, activeDist / maxViewDist) * 176;
  const lureY = 12 + Math.min(1, lureDepthM / viewMaxDepth) * 48;
  const bedYAtLure = 12 + Math.min(1, bottomDepthM / viewMaxDepth) * 48;

  return (
    <div className="hud-layer">
      {/* FLOATING TEAMMATE NAMEPLATES (0 React re-renders; far teammates show name only) */}
      {activeParty && (
        <div className="party-nameplates-layer" aria-hidden="true">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="party-nameplate"
              style={{ display: 'none' }}
              ref={(el) => {
                nameplateRefs.current[idx] = el;
              }}
            >
              <span className="party-nameplate-dot" />
              <span className="party-nameplate-text" />
            </div>
          ))}
        </div>
      )}

      {/* SLEEK SINGLE-ROW TOP BAR */}
      <div className="hud-top">
        <div className="hud-top-left">
          <button className="hud-btn glass" onClick={onOpenSetup} aria-label={t('hud.tackle')}>
            <SlidersHorizontal size={14} strokeWidth={1.7} /> <span className="hud-btn-label">{t('hud.tackle')}</span>
          </button>
          <button
            className="hud-btn glass hud-map-btn"
            onClick={() => setShowMap(true)}
            aria-label={t('hud.map')}
            title={t('hud.map')}
          >
            <Map size={14} strokeWidth={1.7} /> <span className="hud-btn-label">{t('hud.map')}</span>
          </button>
          {activeParty && onOpenPartyModal && (
            <button
              className="hud-btn glass party-pill"
              onClick={onOpenPartyModal}
              aria-label={t('hud.party')}
              title={`${activeParty.name} (${activeParty.code})`}
            >
              <Users size={13} strokeWidth={1.9} className="text-cyan" />{' '}
              <span>{activeParty.memberIds.length}/4</span>
            </button>
          )}
        </div>

        <div className="hud-top-right">
          <button
            className="hud-btn glass fc-hud-btn"
            onClick={onOpenShop}
            title="Open Tackle Shop"
          >
            <Coins size={13} /> {coins.toLocaleString()}
          </button>
          {onOpenMarketplace ? (
            <button
              className={`hud-btn glass icon-only market-btn ${unclaimedSalesCount > 0 ? 'market-shine' : ''}`}
              onClick={onOpenMarketplace}
              aria-label={t('mkt.title')}
              title={t('mkt.title')}
            >
              <Store size={14} strokeWidth={1.9} />
              {unclaimedSalesCount > 0 && <span className="market-dot" aria-hidden="true" />}
            </button>
          ) : (
            <button
              className="hud-btn glass"
              onClick={onShowScannerTip}
              title="Live Lisi Lake Scanner — Tap for weather & finesse tactics"
            >
              <Activity size={13} strokeWidth={1.9} className="text-cyan" /> {scanner.overallActivityScore}%
            </button>
          )}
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
            onClick={() => {
              setShowPresetPicker(false);
              setShowMoreMenu((v) => !v);
            }}
            aria-label={t('hud.moreOptions')}
            title={t('hud.moreOptions')}
          >
            <MoreHorizontal size={16} />
          </button>
        </div>
      </div>

      {/* Presets, Active Buffs & Golden Ring pills directly under Tackle & Map */}
      <div className={`hud-sub-top-row ${showPresetPicker || showPheromonePicker ? 'has-open-popover' : ''}`}>
        {(() => {
          const activePreset = activePresetId
            ? presets.find((p) => p.id === activePresetId) ?? null
            : null;
          const activeIconDef = activePreset ? getPresetIconDef(activePreset.iconId) : null;
          const isLocked = phase !== 'idle';
          return (
            <div className="preset-hud-wrap">
              {showPresetPicker && (
                <div
                  className="preset-hud-scrim"
                  onClick={() => setShowPresetPicker(false)}
                />
              )}
              <button
                type="button"
                className={`preset-hud-btn ${activePreset ? 'matched' : ''} ${showPresetPicker ? 'open' : ''}`}
                style={
                  activeIconDef
                    ? ({ '--preset-color': activeIconDef.color } as React.CSSProperties)
                    : undefined
                }
                onClick={() => {
                  setShowMoreMenu(false);
                  setShowPheromonePicker(false);
                  setShowPresetPicker((v) => !v);
                }}
                aria-expanded={showPresetPicker}
                aria-label={t('preset.title')}
              >
                <span className="preset-hud-icon">
                  {activePreset ? (
                    <PresetIconGlyph iconId={activePreset.iconId} size={13} strokeWidth={2.2} />
                  ) : (
                    <Layers size={13} strokeWidth={2} />
                  )}
                </span>
                <span className="preset-hud-label">
                  {activePreset ? activePreset.name : t('preset.navLabel')}
                </span>
                <span className="preset-hud-chev">
                  {isLocked && <Lock size={10} className="text-amber-400" />}
                  {showPresetPicker ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </span>
              </button>

              {showPresetPicker && (
                <div className="preset-hud-popover" onClick={(e) => e.stopPropagation()}>
                  {isLocked && (
                    <div className="preset-hud-lock-hint">
                      <Lock size={11} /> {t('preset.reelInToSwitch')}
                    </div>
                  )}
                  {presets.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '4px 2px' }}>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                        {t('preset.noPresetsHud')}
                      </span>
                      {onOpenPresetsPage && !isLocked && (
                        <button
                          type="button"
                          className="btn-gold-pill"
                          style={{ minHeight: 34, fontSize: '0.68rem', justifyContent: 'center' }}
                          onClick={() => {
                            setShowPresetPicker(false);
                            onOpenPresetsPage();
                          }}
                        >
                          {t('preset.openPresetsBtn')}
                        </button>
                      )}
                    </div>
                  ) : (
                    presets.map((p) => {
                      const iconDef = getPresetIconDef(p.iconId);
                      const isAct = p.id === activePresetId;
                      const rodName = RODS.find((r) => r.id === p.rodId)?.name ?? p.rodId;
                      const lureName = LURES.find((l) => l.id === p.lureId)?.name ?? p.lureId;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={isLocked}
                          className={`preset-hud-row ${isAct ? 'active' : ''}`}
                          style={{ '--preset-color': iconDef.color } as React.CSSProperties}
                          onClick={() => {
                            if (isLocked) return;
                            onSelectPreset?.(p);
                            setShowPresetPicker(false);
                          }}
                        >
                          <span className="preset-icon-badge sm">
                            <PresetIconGlyph iconId={p.iconId} size={15} strokeWidth={2} />
                          </span>
                          <span className="preset-hud-row-text">
                            <strong>{p.name}</strong>
                            <span>
                              {rodName} · {lureName}
                            </span>
                          </span>
                          {isAct && (
                            <Check
                              size={14}
                              strokeWidth={2.5}
                              style={{ color: iconDef.color, flexShrink: 0 }}
                            />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })()}
        <button
          type="button"
          className={`buffs-hud-btn ${
            buffSummary.hasActiveSet
              ? 'tier-set'
              : buffSummary.hasUniqueTrait
              ? 'tier-mythic'
              : buffSummary.totalBuffCount > 0
              ? 'tier-active'
              : 'tier-empty'
          }`}
          onClick={() => {
            setShowPresetPicker(false);
            setShowPheromonePicker(false);
            setShowBuffsModal(true);
          }}
          aria-label={t('buffs.title')}
        >
          <Sparkles size={13} strokeWidth={2.1} className="buffs-hud-ico" />
          <span className="buffs-hud-label">{t('buffs.shortLabel')}</span>
          <span className="buffs-hud-count">{buffSummary.totalBuffCount}</span>
        </button>
        {goldenRingStatus && (
          <div
            className={`hud-golden-ring-pill ${
              goldenRingStatus.live
                ? 'is-live'
                : goldenRingStatus.castActive
                ? 'is-cast-active'
                : goldenRingStatus.catches >= goldenRingStatus.target
                ? 'is-ready'
                : ''
            }`}
            role="status"
            aria-live="polite"
          >
            <Zap size={12} strokeWidth={2.2} />
            <span>
              {goldenRingStatus.live
                ? t('hud.goldenRingLive', { s: goldenRingStatus.timeLeftS.toFixed(1) })
                : goldenRingStatus.castActive
                ? t('hud.goldenCastActive')
                : goldenRingStatus.catches >= goldenRingStatus.target
                ? t('hud.goldenRingReady')
                : t('hud.goldenRingCharge', {
                    cur: goldenRingStatus.catches,
                    max: goldenRingStatus.target,
                  })}
            </span>
          </div>
        )}
        {effectiveRpgBonuses.mythicReelMomentum && (
          <div className="hud-mythic-pill is-momentum" role="status">
            <Flame size={12} strokeWidth={2.2} />
            <span>{t('hud.momentumStreak', { cur: momentumStacks })}</span>
          </div>
        )}
        {effectiveRpgBonuses.mythicReelEchoSpool && echoBuoyHud && (
          <div className="hud-mythic-pill is-echo" role="status">
            <Radio size={12} strokeWidth={2.2} />
            <span>
              {t('hud.echoChain', {
                c: echoBuoyHud.chain,
                s: Math.max(0, Math.ceil(echoBuoyHud.timeLeftS)),
              })}
            </span>
          </div>
        )}
        {effectiveRpgBonuses.mythicBraidPheromone && onChangeLockedSpecies && (
          <div className="hud-mythic-anchor">
            {showPheromonePicker && (
              <div
                className="preset-hud-scrim"
                onClick={() => setShowPheromonePicker(false)}
              />
            )}
            <button
              type="button"
              data-pointer-action="true"
              className={`hud-mythic-pill is-pheromone ${lockedSpeciesId ? 'active' : ''}`}
              onClick={() => {
                setShowPresetPicker(false);
                setShowMoreMenu(false);
                setShowPheromonePicker((v) => !v);
              }}
              aria-expanded={showPheromonePicker}
            >
              <Fish size={12} strokeWidth={2.2} />
              <span className="hud-mythic-pill-text">
                {lockedSpeciesId
                  ? translateSpeciesName(lockedSpeciesId, lang)
                  : t('hud.pheromoneLock')}
              </span>
              <ChevronDown size={11} />
            </button>
            {showPheromonePicker && (
              <div
                className="hud-pheromone-popover"
                data-pointer-action="true"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className={`hud-pheromone-opt ${!lockedSpeciesId ? 'active' : ''}`}
                  onClick={() => {
                    onChangeLockedSpecies(null);
                    setShowPheromonePicker(false);
                  }}
                >
                  <span>{t('hud.pheromoneAuto')}</span>
                  {!lockedSpeciesId && <Check size={12} />}
                </button>
                {getLakeConfig(lakeId)
                  .allowedSpecies.filter((sp) => sp !== 'goldfish' && sp !== 'santa_carpussy')
                  .map((spId) => (
                    <button
                      key={spId}
                      type="button"
                      className={`hud-pheromone-opt ${lockedSpeciesId === spId ? 'active' : ''}`}
                      onClick={() => {
                        onChangeLockedSpecies(spId);
                        setShowPheromonePicker(false);
                      }}
                    >
                      <span>{translateSpeciesName(spId, lang)}</span>
                      {lockedSpeciesId === spId && <Check size={12} />}
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}
        {effectiveRpgBonuses.mythicBraidDepthLock && onChangeDepthLock && (
          <div
            className={`hud-depth-lock-group ${depthLockM !== null ? 'active' : ''}`}
            data-pointer-action="true"
          >
            <button
              type="button"
              className="hud-depth-lock-toggle"
              onClick={() =>
                onChangeDepthLock(
                  depthLockM !== null ? null : Math.max(0.5, Math.min(getLakeMaxDepthM(lakeId), 3.0))
                )
              }
            >
              <Anchor size={11} strokeWidth={2.2} />
              <span>
                {depthLockM !== null
                  ? t('hud.depthLockOn', { m: depthLockM.toFixed(1) })
                  : t('hud.depthLockAuto')}
              </span>
            </button>
            {depthLockM !== null && (
              <>
                <button
                  type="button"
                  className="hud-depth-lock-step"
                  aria-label="Decrease locked depth"
                  onClick={() =>
                    onChangeDepthLock(Math.max(0.5, Number((depthLockM - 0.5).toFixed(1))))
                  }
                >
                  −
                </button>
                <button
                  type="button"
                  className="hud-depth-lock-step"
                  aria-label="Increase locked depth"
                  onClick={() =>
                    onChangeDepthLock(
                      Math.min(getLakeMaxDepthM(lakeId), Number((depthLockM + 0.5).toFixed(1)))
                    )
                  }
                >
                  +
                </button>
              </>
            )}
          </div>
        )}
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
          <div className="hud-more-grid cols-3">
            <button
              className="hud-more-item"
              onClick={() => {
                setShowMoreMenu(false);
                onShowScannerTip();
              }}
            >
              <Activity size={15} className="text-cyan" /> {scanner.overallActivityScore}%
            </button>
            <button
              className="hud-more-item"
              onClick={() => {
                setShowMoreMenu(false);
                onOpenLeaderboard();
              }}
            >
              <Trophy size={15} className="text-amber-400" /> {t('hud.board')}
            </button>
            <button
              className="hud-more-item"
              onClick={() => {
                setShowMoreMenu(false);
                setShowLog((v) => !v);
              }}
            >
              <Fish size={15} className="text-sky-400" /> {t('hud.log')} ({catches.length})
            </button>
          </div>
          <div className="hud-audio-row">
            <button
              type="button"
              className={`hud-audio-btn music ${musicEnabled ? 'active' : ''}`}
              onClick={onToggleMusic}
            >
              <Music size={14} strokeWidth={1.9} />
              <span>{t('audio.music')}: {musicEnabled ? t('audio.on') : t('audio.off')}</span>
            </button>
            <button
              type="button"
              className={`hud-audio-btn ${sfxEnabled ? 'active' : ''}`}
              onClick={onToggleSfx}
            >
              {sfxEnabled ? <Volume2 size={14} strokeWidth={1.9} /> : <VolumeX size={14} strokeWidth={1.9} />}
              <span>{t('audio.sfx')}: {sfxEnabled ? t('audio.on') : t('audio.off')}</span>
            </button>
          </div>
          <div className="gfx-toggle-row">
            <span className="gfx-toggle-label">
              <Sliders size={11} strokeWidth={1.7} /> {t('common.graphics')}
            </span>
            <div className="gfx-toggle-pills">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  className={`gfx-pill-btn ${graphicsQuality === q ? 'active' : ''}`}
                  onClick={() => onChangeGraphicsQuality(q)}
                >
                  {q === 'medium' ? t('common.med') : q === 'low' ? t('common.low') : t('common.high')}
                </button>
              ))}
            </div>
          </div>
          <div className="lang-toggle-row">
            <span className="gfx-toggle-label">{t('common.language')}</span>
            <div className="gfx-toggle-pills">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  className={`lang-pill-btn ${lang === opt.code ? 'active' : ''}`}
                  onClick={() => setLang(opt.code)}
                >
                  {opt.short}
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
          lockLakeSwitch={Boolean(activeParty)}
          currentSpot={spot}
          onTeleport={onTeleportSpot}
          onClose={() => setShowMap(false)}
        />
      )}

      {/* ACTIVE GEAR BUFFS MODAL */}
      {showBuffsModal && (
        <ActiveBuffsModal
          rpgBonuses={effectiveRpgBonuses}
          loadout={loadout}
          rodInstance={activeRodInstance}
          reelInstance={activeReelInstance}
          braidInstance={activeBraidInstance}
          leaderInstance={activeLeaderInstance}
          rigInstance={activeRigInstance}
          lureStack={activeLureStack}
          onClose={() => setShowBuffsModal(false)}
        />
      )}

      {/* CATCH LOG POPOVER */}
      {showLog && (
        <div className="catch-log-panel">
          <div className="catch-log-head">
            <strong>{t('hud.catchLog')} ({catches.length})</strong>
            <button
              type="button"
              className="btn-icon-sm"
              style={{ width: 24, height: 24 }}
              onClick={() => setShowLog(false)}
              aria-label={t('common.close')}
            >
              <X size={13} strokeWidth={1.8} />
            </button>
          </div>
          {catches.length === 0 ? (
            <p className="empty-log">{t('hud.emptyLog')}</p>
          ) : (
            <ul>
              {catches.slice(0, 10).map((c) => (
                <li key={c.id}>
                  <span className="fish-name">{translateSpeciesName(c.speciesName, lang)}</span>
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

      {/* UNIFIED NON-OVERLAPPING HUD BANNER & NOTIFICATION STACK */}
      <div className="hud-banner-stack" aria-live="polite">
        {/* 1. LIVE CHALLENGE TIMER BAR */}
        {activeParty?.challenge?.status === 'active' &&
          challengeRemainingMs !== null && (() => {
            const ch = activeParty.challenge;
            const fmt = getChallengeFormat(ch);
            const isHc = fmt === 'hardcore';
            const isRl = fmt === 'roulette';
            const hasDrops = isHc || isRl;
            const hcDrops = hasDrops ? countHardcoreLootItems(ch.hardcoreLootPool) : 0;
            const ranked = rankChallengeContenders(ch, activeParty.members);
            const leader = ranked.standings[0];
            const myIdx = ranked.standings.findIndex((s) => s.playerId === myPlayerId);
            const mine = myIdx >= 0 ? ranked.standings[myIdx] : undefined;
            const myRank = myIdx >= 0 ? myIdx + 1 : null;
            const totalSec = Math.max(0, Math.ceil(challengeRemainingMs / 1000));
            const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
            const ss = String(totalSec % 60).padStart(2, '0');
            const scoreTxt = (s: typeof leader) =>
              !s ? '0.0 cm' : ch.ruleMode === 'species' ? `${s.biggestCm.toFixed(1)} cm` : `${s.totalCm.toFixed(1)} cm`;
            return (
              <div className={`challenge-hud-bar ${isHc ? 'hardcore' : isRl ? 'roulette' : ''}`}>
                <div className="ch-hud-top">
                  <div className="ch-hud-left">
                    {isHc ? (
                      <span className="ch-hc-pill">
                        <Flame size={10} /> HC
                      </span>
                    ) : isRl ? (
                      <span className="ch-rl-pill">
                        <Dices size={10} /> RL
                      </span>
                    ) : (
                      <Swords size={13} className="text-amber" />
                    )}
                    <strong>{mm}:{ss}</strong>
                    {!isRl && !isHc && (
                      <span className="ch-hud-rule">
                        {ch.ruleMode === 'species'
                          ? translateSpeciesName(ch.targetSpecies ?? ch.targetSpeciesLabel ?? '', lang)
                          : t('hud.totalCm')}
                      </span>
                    )}
                  </div>
                  <div className="ch-hud-meta">
                    <span className="ch-hud-pot">
                      <Coins size={11} /> {ch.potFc.toLocaleString()}
                    </span>
                    {hasDrops && (
                      <span className="ch-hud-drops">
                        <Gift size={11} /> {hcDrops}
                      </span>
                    )}
                  </div>
                </div>
                {!isRl && (mine || leader) && (
                  <div className="ch-hud-standings">
                    {mine && myRank !== null && (
                      <span className={`ch-hud-mine-badge ${myRank === 1 ? 'leading' : ''}`}>
                        <span className="ch-hud-rank">#{myRank}</span>
                        <span className="ch-hud-you">{t('ch.hcYou')}</span>
                        <strong className="ch-hud-score">{scoreTxt(mine)}</strong>
                      </span>
                    )}
                    {leader && leader.playerId !== myPlayerId && (
                      <span className="ch-hud-lead-badge">
                        <span className="ch-hud-lead-rank">#1</span>
                        <span className="ch-hud-lead-name">{leader.name}</span>
                        <strong className="ch-hud-lead-score">{scoreTxt(leader)}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

        {/* 2. IN-GAME TIMED EVENT PILL */}
        {eventBannerInfo && onOpenTimedEvents && (
          <button
            type="button"
            data-pointer-action="true"
            className={`ev-hud-pill ${eventBannerInfo.activated ? 'live' : ''}`}
            onClick={onOpenTimedEvents}
          >
            <Radio size={11} className={eventBannerInfo.activated ? 'text-emerald-400' : 'text-cyan'} />
            <span>{eventBannerInfo.title}</span>
            <span style={{ opacity: 0.72 }}>·</span>
            <span>
              {eventBannerInfo.activated
                ? eventBannerInfo.targetMs != null
                  ? <LiveCountdown targetMs={eventBannerInfo.targetMs} />
                  : eventBannerInfo.remainingLabel
                : `${eventBannerInfo.count}/3`}
            </span>
          </button>
        )}

        {/* 3. SUBTLE BITE INDICATOR (in addition to rod tip dip & phone haptics) */}
        {phase === 'bite' && (
          <div className="bite-alert">
            <Activity size={16} /> {t('hud.biteAlert')}
          </div>
        )}

        {/* 4. ACTIVE SNAG STRUGGLE LOOP */}
        {phase === 'snagged' && (() => {
          const sev = snagSeverity ?? 'stubborn';
          const canBreakDeadlock =
            effectiveRpgBonuses.braidUnbreakable || effectiveRpgBonuses.snagFreePct >= 15;
          const isDeadlockJammed = sev === 'deadlock' && !canBreakDeadlock;
          const sevLabel =
            sev === 'light'
              ? t('hud.snagLight')
              : sev === 'deadlock'
              ? t('hud.snagDeadlock')
              : t('hud.snagStubborn');
          const salvagePct = Math.round(effectiveRpgBonuses.luckySalvagePct);
          return (
            <div className={`snag-alert snag-struggle sev-${sev}`} data-pointer-action="true">
              <div className="snag-head">
                <Anchor size={15} className="snag-icon" />
                <div className="snag-head-copy">
                  <span className={`snag-sev-badge sev-${sev}`}>{sevLabel}</span>
                  <span className="snag-head-title">{t('hud.snagAlert')}</span>
                </div>
                <button type="button" className="btn-snag-cut" onClick={onCutSnag}>
                  <Scissors size={11} /> {t('hud.cutLine')}
                </button>
              </div>
              <div className="snag-bars">
                <div className="snag-bar-group">
                  <div className="tension-row">
                    <span>{t('hud.freeingProgress')}</span>
                    <span className={isDeadlockJammed ? 'snag-jammed-text' : ''}>
                      {isDeadlockJammed ? t('hud.snagJammedLabel') : `${Math.round(snagProgress * 100)}%`}
                    </span>
                  </div>
                  <div className="bar-track thin">
                    <div
                      className={`bar-fill ${isDeadlockJammed ? 'jammed' : 'ok'}`}
                      style={{ width: `${isDeadlockJammed ? 100 : Math.round(snagProgress * 100)}%` }}
                    />
                  </div>
                </div>
                <div className="snag-bar-group">
                  <div className="tension-row">
                    <span>{t('hud.overloadRisk')}</span>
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
              {(sev === 'deadlock' || sev === 'stubborn') && (
                <div className={`snag-hint ${isDeadlockJammed ? 'is-danger' : ''}`}>
                  {sev === 'deadlock'
                    ? isDeadlockJammed
                      ? t('hud.snagDeadlockLocked')
                      : t('hud.snagDeadlockBonus')
                    : t('hud.snagStubbornHint')}
                  {isDeadlockJammed && salvagePct > 0 && (
                    <span className="snag-salvage-note">
                      {' '}
                      {t('hud.snagSalvageHint', { pct: salvagePct })}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* 5. EVENT / TELEGRAPH TOAST */}
        {toastMessage && (
          <div className={`hud-toast ${toastMessage.tone}`} role="status">
            {toastMessage.text}
          </div>
        )}

        {/* 6. TEAMMATE CATCH POPUP */}
        {partyCatchToast && (
          <div
            className="party-catch-toast"
            style={{
              borderColor:
                (PARTY_COLOR_SCHEMES[partyCatchToast.colorSlot as 0 | 1 | 2 | 3] ??
                  PARTY_COLOR_SCHEMES[0]).badgeColor,
            }}
          >
            <Fish size={13} />
            <span>{partyCatchToast.text}</span>
          </div>
        )}

        {/* 7. LIVE TECHNIQUE RHYTHM PILL */}
        {techniqueCue && (
          <div key={techniqueCue.id} className="hud-technique-pill">
            <Zap size={12} strokeWidth={2.3} /> {techniqueCue.label}
          </div>
        )}
      </div>

      {/* 3-SECOND CHALLENGE COUNTDOWN OVERLAY (CAST LOCKED!) */}
      {challengeCountdownSec !== null && challengeCountdownSec > 0 && (
        <div className="challenge-countdown-overlay" role="alert">
          <div className="challenge-countdown-card">
            <span className="ch-cd-kicker">{t('hud.challengeStarting')}</span>
            <strong className="ch-cd-num">{challengeCountdownSec}</strong>
            <span className="ch-cd-sub">{t('hud.challengeReady')}</span>
          </div>
        </div>
      )}

      {/* 3-STEP FIRST-CAST ONBOARDING BAR */}
      {onboardStep > 0 && (
        <div className="hud-onboard-bar" role="status">
          <div className="hud-onboard-steps" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={`hud-onboard-dot ${
                  onboardStep > n ? 'done' : onboardStep === n ? 'active' : ''
                }`}
              />
            ))}
          </div>
          <span className="hud-onboard-text">
            {onboardStep === 1
              ? t('v15.onboard1')
              : onboardStep === 2
              ? t('v15.onboard2')
              : t('v15.onboard3')}
          </span>
          <button
            type="button"
            className="hud-onboard-skip"
            onClick={dismissOnboarding}
            aria-label={t('common.close')}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* BROKEN GEAR OVERLAY */}
      {gearDisabled && (
        <div className="broken-banner">
          <span>
            {rodBroken
              ? t('hud.rodSnapped', { rod: loadout.rod.name })
              : t('hud.reelStripped', { size: loadout.reel.size })}
          </span>
          <button className="btn-repair" onClick={onRepairGear}>
            <Wrench size={14} /> {t('hud.repairNow')}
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
              <Waves size={12} strokeWidth={1.9} className="text-cyan" />
              {phase === 'aiming'
                ? `${crosshairDistanceM.toFixed(1)}m`
                : phase === 'idle'
                ? t('hud.maxCast', { m: physics.maxCastDistanceM })
                : `${lureDistanceM.toFixed(1)}m`}
            </span>
            <span className="sonar-depth-val">
              {lureDepthM.toFixed(1)}/{bottomDepthM.toFixed(1)}m
              {showSonarChart ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
            </span>
          </button>

          {showSonarChart && (
            <>
            <svg viewBox="0 0 200 68" className="sonar-svg compact">
              <line x1="8" y1="12" x2="192" y2="12" stroke="#22d3ee" strokeWidth="1.2" strokeOpacity="0.65" />
              <path d={lakeBedPathD} fill="rgba(24, 34, 62, 0.34)" stroke="rgba(167, 139, 250, 0.72)" strokeWidth="1" />
              {phase !== 'idle' && (
                <>
                  <line
                    x1="12"
                    y1="6"
                    x2={lureX}
                    y2={phase === 'aiming' ? 12 : lureY}
                    stroke="#f8fafc"
                    strokeWidth="1"
                    strokeDasharray={onBottom ? '3 2' : undefined}
                    strokeOpacity="0.72"
                  />
                  {phase === 'aiming' ? (
                    <circle cx={lureX} cy={12} r="4" fill="none" stroke="#22d3ee" strokeWidth="1.6" />
                  ) : (
                    <>
                      <line
                        x1={lureX}
                        y1={lureY}
                        x2={lureX}
                        y2={bedYAtLure}
                        stroke="#22d3ee"
                        strokeWidth="0.9"
                        strokeDasharray="2 2"
                        strokeOpacity="0.48"
                      />
                      {hookedFish ? (
                        <circle
                          cx={lureX}
                          cy={lureY}
                          r="6.5"
                          fill="none"
                          stroke="#f43f5e"
                          strokeWidth="1.1"
                          opacity="0.78"
                        />
                      ) : phase === 'in_water' ? (
                        <circle
                          cx={lureX}
                          cy={lureY}
                          r="6"
                          fill="none"
                          stroke="#22d3ee"
                          strokeWidth="1"
                          opacity="0.52"
                        />
                      ) : null}
                      <circle
                        cx={lureX}
                        cy={lureY}
                        r="3.5"
                        fill={hookedFish ? '#f43f5e' : onBottom ? '#a78bfa' : '#22d3ee'}
                      />
                    </>
                  )}
                </>
              )}
            </svg>
              <div className="sonar-foot">
                <span className="sonar-foot-status">
                  {phase === 'fight' && hookedFish
                    ? `Fish On · ${hookedFish.distanceM.toFixed(1)}m`
                    : onBottom
                    ? `● ${t('hud.onBottom')}`
                    : phase === 'in_water'
                    ? physics.sinkRateMs > 0.01
                      ? `↓ ${physics.sinkRateMs}m/s`
                      : physics.sinkRateMs < -0.01
                      ? `↑ ${Math.abs(physics.sinkRateMs)}m/s`
                      : `— ${t('hud.suspending')}`
                    : t('hud.flickToJig')}
                </span>
                {activeTechnique && (
                  <span
                    className={`sonar-tech-badge tone-${activeTechnique.tone}`}
                    title={t(`tech.${activeTechnique.id}`)}
                  >
                    {activeTechnique.id === 'mormyshing' ? '✦ ' : ''}
                    {t(`tech.${activeTechnique.id}`)}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* Full Tension & Drag card ONLY during active fight/snag */}
        {(phase === 'fight' || phase === 'snagged') && (
          <div className={`tension-card sleek ${isPumpAndReelDanger ? 'pump-danger' : ''}`}>
            <div className="tension-row">
              <span>
                {t('hud.tension')}
                {physics.shockCushionMultiplier > 1.05 && (
                  <small className="cushion-tag">
                    +{Math.round((physics.shockCushionMultiplier - 1) * 100)}%
                  </small>
                )}
                {isThinLineFight && (
                  <small
                    className="cushion-tag"
                    style={{ color: '#fb7185', borderColor: 'rgba(251,113,133,0.4)' }}
                  >
                    {t('hud.lightLine')}
                  </small>
                )}
              </span>
              <span
                className={
                  tensionRatio > 0.8 && !effectiveRpgBonuses.braidUnbreakable
                    ? 'text-rose-400 font-bold'
                    : ''
                }
              >
                {tensionKg.toFixed(1)}/{displayTensionLimitKg}kg
              </span>
            </div>
            <div className="bar-track">
              <div
                className={`bar-fill ${
                  tensionRatio > 0.82
                    ? effectiveRpgBonuses.braidUnbreakable
                      ? 'warn'
                      : 'danger'
                    : tensionRatio > 0.55
                    ? 'warn'
                    : 'ok'
                }`}
                style={{ width: `${Math.round(tensionRatio * 100)}%` }}
              />
            </div>

            {phase === 'fight' && hookedFish && (
              <div className="fight-status-block">
                <div className="tension-row">
                  <span>{t('hud.fish')}</span>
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
                      ? t('hud.fatiguedPump')
                      : hookedFish.isBursting
                      ? t('hud.burstState')
                      : t('hud.pullState')}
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
                    <AlertTriangle size={11} /> {t('hud.stopReelingLift')}
                  </div>
                ) : isPumpingRod ? (
                  <div className="pump-alert good">
                    <ArrowUp size={11} /> {t('hud.pumpingLowerReel')}
                  </div>
                ) : null}
              </div>
            )}

            {phase === 'fight' && !hookedFish && (
              <div className="fight-status-block">
                <div className="tension-row">
                  <span>{t('hud.onLine')}</span>
                  <span className="text-amber-400 font-bold">{t('hud.lightWeightReelIn')}</span>
                </div>
              </div>
            )}

            <div className={`drag-control ${effectiveRpgBonuses.mythicDrag50kg ? 'mythic-drag' : ''}`}>
              <label>
                {t('hud.dragLabel')} <strong>{dragPercent}%</strong> ({dragKgText})
              </label>
              <MultiTouchDragSlider
                value={dragPercent}
                min={10}
                max={100}
                step={5}
                onChange={onDragChange}
                ariaLabel="Drag"
              />
            </div>
          </div>
        )}

        {/* Compact Drag Pill while retrieving / waiting for bite */}
        {(phase === 'in_water' || phase === 'bite') && (
          <div className="drag-pill-wrap">
            <button
              type="button"
              data-pointer-action="true"
              className={`hud-btn glass drag-pill-btn ${showDragDrawer ? 'active-sky' : ''} ${effectiveRpgBonuses.mythicDrag50kg ? 'mythic-drag' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowDragDrawer((v) => !v);
              }}
              onClick={(e) => {
                if (e.detail === 0) setShowDragDrawer((v) => !v);
              }}
            >
              <Sliders size={12} /> {t('hud.dragLabel')} {dragPercent}% ({dragKgText})
            </button>
            {showDragDrawer && (
              <div className="drag-popover">
                <MultiTouchDragSlider
                  value={dragPercent}
                  min={10}
                  max={100}
                  step={5}
                  onChange={onDragChange}
                  ariaLabel="Drag"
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
                <span className="aim-label">{t('hud.walk')}</span>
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
                  type="button"
                  data-pointer-action="true"
                  className={`spd-btn ${retrieveSpeed === spd ? 'active' : ''}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onRetrieveSpeedChange(spd);
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) onRetrieveSpeedChange(spd);
                  }}
                >
                  {spd}x
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Main Press-and-Hold Cast/Reel Button (slide up to boost during fight, or slide up & hold 1s to cancel cast) */}
        <div className="hud-right-controls">
          <div className={`reel-slider-wrap ${phase === 'fight' ? 'is-fight' : phase === 'aiming' ? 'is-aiming' : ''}`}>
            {phase === 'fight' && (
              <div
                className={`reel-boost-rail ${
                  fightBoost > 0.72 ? 'tier-max' : fightBoost > 0.35 ? 'tier-high' : ''
                }`}
                aria-hidden="true"
              >
                <div className="reel-boost-top-hint">
                  {fightBoost > 0.04 ? `${(1 + fightBoost * 1.15).toFixed(1)}×` : '▲ FAST'}
                </div>
                <div
                  className="reel-boost-fill"
                  style={{ height: `${Math.round(fightBoost * 100)}%` }}
                />
              </div>
            )}
            {phase === 'aiming' && (
              <div className={`cast-cancel-rail ${inCastCancelZone ? 'active' : ''}`} aria-hidden="true">
                <div className="cast-cancel-top-hint">
                  {inCastCancelZone ? 'HOLD' : '▲ CANCEL'}
                </div>
                <div
                  className="cast-cancel-fill"
                  style={{ height: `${Math.round(castCancelProgress * 100)}%` }}
                />
              </div>
            )}
            <button
              className={`primary-action-btn ${isCastPhase ? 'mode-cast' : 'mode-reel'} ${
                phase === 'bite' || phase === 'snagged' ? 'pulse-bite' : ''
              } ${phase === 'fight' ? 'is-fight-slider' : ''} ${
                phase === 'aiming' ? 'is-aim-slider' : ''
              } ${phase === 'aiming' && inCastCancelZone ? 'cast-canceling' : ''} ${
                fightBoost > 0.72 ? 'boost-danger' : fightBoost > 0.32 ? 'boost-warm' : ''
              }`}
              style={
                phase === 'fight'
                  ? { transform: `translateY(${-Math.round(fightBoost * REEL_VISUAL_TRAVEL_PX)}px)` }
                  : phase === 'aiming' && castCancelSlide > 0.01
                  ? { transform: `translateY(${-Math.round(castCancelSlide * CAST_CANCEL_TRAVEL_PX)}px)` }
                  : undefined
              }
              disabled={primaryDisabled}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (reelPointerIdRef.current !== null) return;
                reelPointerIdRef.current = e.pointerId;
                reelStartYRef.current = e.clientY;
                castCancelledRef.current = false;
                cancelZoneStartMsRef.current = null;
                setCastCancelSlide(0);
                setInCastCancelZone(false);
                setCastCancelProgress(0);
                setFightBoost(0);
                setIsReelSliding(false);
                onFightReelBoostChange?.(0);
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore capture errors on unsupported devices
                }
                onPrimaryDown();
              }}
              onPointerMove={(e) => {
                if (reelPointerIdRef.current !== e.pointerId) return;
                if (phase === 'fight') {
                  const dy = Math.max(0, reelStartYRef.current - e.clientY);
                  const nextBoost = Math.max(
                    0,
                    Math.min(1, (dy - REEL_SLIDE_DEADZONE_PX) / REEL_SLIDE_MAX_PX)
                  );
                  setFightBoost(nextBoost);
                  setIsReelSliding(nextBoost > 0.02);
                  onFightReelBoostChange?.(nextBoost);
                } else if (phase === 'aiming' && !castCancelledRef.current) {
                  const dy = Math.max(0, reelStartYRef.current - e.clientY);
                  const slide01 = Math.max(
                    0,
                    Math.min(1, (dy - 8) / (CAST_CANCEL_THRESHOLD_PX + 24))
                  );
                  setCastCancelSlide(slide01);
                  if (dy >= CAST_CANCEL_THRESHOLD_PX) {
                    if (cancelZoneStartMsRef.current === null) {
                      cancelZoneStartMsRef.current = performance.now();
                    }
                    setInCastCancelZone(true);
                  } else {
                    cancelZoneStartMsRef.current = null;
                    setInCastCancelZone(false);
                    setCastCancelProgress(0);
                  }
                }
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                handleEndPrimaryPointer(e);
              }}
              onPointerCancel={handleEndPrimaryPointer}
              onLostPointerCapture={handleEndPrimaryPointer}
            >
              <span className="action-main">
                {phase === 'snagged'
                  ? t('hud.hook')
                  : phase === 'aiming'
                  ? inCastCancelZone
                    ? t('common.cancel')
                    : t('hud.releaseToCast')
                  : isCastPhase
                  ? t('hud.cast')
                  : phase === 'fight'
                  ? fightBoost > 0.72
                    ? t('hud.max')
                    : fightBoost > 0.12
                    ? `${(1 + fightBoost * 1.15).toFixed(1)}×`
                    : t('hud.reel')
                  : t('hud.reel')}
              </span>
              <span className="action-sub">
                {phase === 'snagged'
                  ? t('hud.freeingProgress')
                  : phase === 'aiming'
                  ? inCastCancelZone
                    ? `${t('hud.cancelCast')} ${Math.max(0.1, 1 - castCancelProgress).toFixed(1)}s`
                    : `${crosshairDistanceM.toFixed(0)}m · ${t('hud.slideCancel')}`
                  : isCastPhase
                  ? t('hud.holdToAim')
                  : phase === 'fight'
                  ? fightBoost > 0.72
                    ? t('hud.overloadRisk')
                    : fightBoost > 0.12
                    ? '+Tension'
                    : t('hud.slideBoost')
                  : t('hud.holdToRetrieve')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
