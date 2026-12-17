import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ShieldAlert, Smartphone, Vibrate } from 'lucide-react';
import {
  BRAIDS,
  LEADERS,
  LURES,
  PRESET_SPOTS,
  REEL_GEAR_RATIOS,
  REELS,
  RIGS,
  RODS,
  WEIGHTS,
} from './data/tackle';
import type {
  FishingSpot,
  FishSpeciesSpec,
  TackleLoadout,
} from './data/tackle';
import {
  computeDistanceHapticFactor,
  computeRodBendLoad,
  createHookedFish,
  evaluateFishBite,
  evaluateHooksetSuccess,
  evaluateSetup,
  getLakeDepth,
  isInsideLake,
} from './engine/physics';
import type { HookedFish } from './engine/physics';
import {
  fetchLiveLisiScanner,
  getDefaultLisiSnapshot,
} from './engine/lisiScanner';
import type { LisiScannerSnapshot } from './engine/lisiScanner';
import {
  playDragClickAudio,
  setSoundEnabled,
  triggerBiteHaptic,
  triggerBottomTapHaptic,
  triggerCatchHaptic,
  triggerFishHeadShakeHaptic,
  triggerFishPullDragHaptic,
  triggerJigFlickHaptic,
  triggerSnapHaptic,
  triggerSplashHaptic,
  unlockAudioAndHaptics,
} from './engine/haptics';
import { GyroController } from './engine/gyro';
import { LakeScene } from './scene/LakeScene';
import type { SceneVisualState } from './scene/LakeScene';
import { TackleSetup } from './components/TackleSetup';
import { FishingHUD } from './components/FishingHUD';
import type { CatchRecord } from './components/FishingHUD';
import { CatchShowcaseModal } from './components/CatchShowcaseModal';
import type { CaughtFishDetails } from './components/CatchShowcaseModal';
import './App.css';

type GamePhase = 'idle' | 'aiming' | 'casting' | 'in_water' | 'bite' | 'fight';

const INITIAL_LOADOUT: TackleLoadout = {
  rod: RODS.find((r) => r.id === 'sh_soare_xr_ul') ?? RODS[0],
  reel: REELS.find((r) => r.id === 'sh_vanford_2000') ?? REELS[0],
  gearRatio: REEL_GEAR_RATIOS.find((g) => g.id === 'std')!,
  braid: BRAIDS.find((b) => b.id === 'vr_finesse_03') ?? BRAIDS[0],
  leader: LEADERS.find((l) => l.id === 'fluoro_thin')!,
  lure: LURES.find((l) => l.id === 'sb_finesse_shad')!,
  rig: RIGS.find((r) => r.id === 'jighead')!,
  weight: WEIGHTS.find((w) => w.grams === 3.5)!,
};

function getMaxWaterDistanceAlongRay(spot: FishingSpot, yaw: number): number {
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  let maxWater = 6;
  let enteredWater = false;
  for (let d = 2; d <= 165; d += 2) {
    const inside = isInsideLake(spot.x + fx * d, spot.z + fz * d, 2.0);
    if (inside) {
      enteredWater = true;
      maxWater = d;
    } else if (enteredWater) {
      break;
    }
  }
  return Math.max(4, maxWater);
}

export default function App() {
  const [gyroGate, setGyroGate] = useState<'prompt' | 'checking' | 'granted' | 'denied'>('prompt');
  const [gyroError, setGyroError] = useState<string | null>(null);
  const [screen, setScreen] = useState<'setup' | 'fishing'>('setup');
  const [loadout, setLoadout] = useState<TackleLoadout>(INITIAL_LOADOUT);
  const [spot, setSpot] = useState<FishingSpot>(PRESET_SPOTS[0]);
  const [scanner, setScanner] = useState<LisiScannerSnapshot>(() => getDefaultLisiSnapshot());
  const [scannerLoading, setScannerLoading] = useState(false);
  const activity = scanner.overallLevel;

  const [rodBroken, setRodBroken] = useState(false);
  const [reelDurability, setReelDurability] = useState<Record<string, number>>(() =>
    Object.fromEntries(REELS.map((r) => [r.id, 100]))
  );

  const [dragPercent, setDragPercent] = useState(45);
  const [retrieveSpeed, setRetrieveSpeed] = useState<1 | 2 | 3>(2);
  const [soundOn, setSoundOn] = useState(true);
  const [catches, setCatches] = useState<CatchRecord[]>([]);
  const [caughtShowcase, setCaughtShowcase] = useState<CaughtFishDetails | null>(null);
  const [toast, setToast] = useState<{
    text: string;
    tone: 'info' | 'success' | 'danger' | 'warn';
  } | null>(null);

  const [hudState, setHudState] = useState<{
    phase: GamePhase;
    crosshairDistanceM: number;
    lureDistanceM: number;
    lureDepthM: number;
    bottomDepthM: number;
    onBottom: boolean;
    tensionKg: number;
    hookedFish: HookedFish | null;
    biteSpeciesHint: string | null;
    isPumpingRod: boolean;
    isPumpAndReelDanger: boolean;
    castYawRad: number;
  }>({
    phase: 'idle',
    crosshairDistanceM: 8,
    lureDistanceM: 0,
    lureDepthM: 0,
    bottomDepthM: 0.6,
    onBottom: false,
    tensionKg: 0,
    hookedFish: null,
    biteSpeciesHint: null,
    isPumpingRod: false,
    isPumpAndReelDanger: false,
    castYawRad: PRESET_SPOTS[0].facingYaw,
  });

  const physics = useMemo(() => evaluateSetup(loadout, activity), [loadout, activity]);

  const simRef = useRef({
    phase: 'idle' as GamePhase,
    aimYawOffsetRad: 0,
    castGyroYaw: 0,
    primaryHeld: false,
    crosshairDistanceM: 6,
    crosshairDir: 1,
    castStartDist: 0,
    castTargetDist: 20,
    castProgress: 0,
    lureDistanceM: 0,
    lureDepthM: 0,
    lureVelY: 0,
    bottomDepthM: 0.6,
    onBottom: false,
    wasOnBottom: false,
    pauseDurationS: 0,
    recentJigEnergy: 0,
    lastJigStrength: 0.5,
    rodPitchImpulse: 0,
    rodRollImpulse: 0,
    rodBendLoad: 0,
    rodLateralLoad: 0,
    rodShakeAmplitude: 0,
    tipBiteDip: 0,
    splashPulse: 0,
    tensionKg: 0,
    biteTimer: 0,
    biteWindowMaxS: 1.8,
    biteCooldownS: 0,
    biteSpecies: null as FishSpeciesSpec | null,
    hookedFish: null as HookedFish | null,
    fishHeadingYaw: 0,
    prevLureX: 0,
    prevLureZ: 0,
    lastDragAudioMs: 0,
    lastPullHapticMs: 0,
    nextHeadShakeTimer: 0.45,
    headShakeActiveTimer: 0,
    gyroPitch: 0,
    prevGyroPitch: 0,
    gyroRoll: 0,
    gyroYaw: 0,
    gyroPitchRateDegS: 0,
    rodLiftPower: 0,
    pumpSlackTimer: 0,
    overloadDurationS: 0,
    isPumpingRod: false,
    isPumpAndReelDanger: false,
    swipePointerId: null as number | null,
    swipeLastX: 0,
  });

  const sceneContainerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<LakeScene | null>(null);
  const gyroRef = useRef<GyroController | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const latestPropsRef = useRef({
    loadout,
    spot,
    activity,
    scanner,
    physics,
    dragPercent,
    retrieveSpeed,
    rodBroken,
    reelDurability,
  });
  latestPropsRef.current = {
    loadout,
    spot,
    activity,
    scanner,
    physics,
    dragPercent,
    retrieveSpeed,
    rodBroken,
    reelDurability,
  };

  const refreshLiveScanner = useCallback(async () => {
    setScannerLoading(true);
    const snap = await fetchLiveLisiScanner();
    setScanner(snap);
    setScannerLoading(false);
  }, []);

  useEffect(() => {
    refreshLiveScanner();
  }, [refreshLiveScanner]);

  const showToast = useCallback(
    (text: string, tone: 'info' | 'success' | 'danger' | 'warn' = 'info', durationMs = 3400) => {
      setToast({ text, tone });
      if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = window.setTimeout(() => setToast(null), durationMs);
    },
    []
  );

  const resetToIdle = useCallback(() => {
    const s = simRef.current;
    s.phase = 'idle';
    s.primaryHeld = false;
    s.lureDistanceM = 0;
    s.lureDepthM = 0;
    s.lureVelY = 0;
    s.onBottom = false;
    s.wasOnBottom = false;
    s.tensionKg = 0;
    s.biteSpecies = null;
    s.biteCooldownS = 0;
    s.hookedFish = null;
    s.tipBiteDip = 0;
    s.rodBendLoad = 0;
    s.rodLateralLoad = 0;
    s.rodShakeAmplitude = 0;
    s.headShakeActiveTimer = 0;
    s.rodLiftPower = 0;
    s.pumpSlackTimer = 0;
    s.overloadDurationS = 0;
    s.isPumpingRod = false;
    s.isPumpAndReelDanger = false;
  }, []);

  const hookFishFromBite = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'bite' || !s.biteSpecies) return;
    const { loadout: ld, activity: actLvl, scanner: scSnap, physics: ph } = latestPropsRef.current;

    const remainingFrac = s.biteTimer / Math.max(0.5, s.biteWindowMaxS);
    const strikeCheck = evaluateHooksetSuccess(
      s.biteSpecies,
      ld,
      actLvl,
      scSnap,
      remainingFrac
    );

    if (!strikeCheck.hooked) {
      const effSens = ph.tackleSensitivity * computeDistanceHapticFactor(s.lureDistanceM);
      triggerJigFlickHaptic(0.5, effSens);
      s.phase = 'in_water';
      s.biteSpecies = null;
      s.tipBiteDip = 0;
      s.rodPitchImpulse = 0.45;
      s.biteCooldownS = 2.8 + Math.random() * 1.8;
      showToast(strikeCheck.missMessage, 'info', 2600);
      return;
    }

    const fish = createHookedFish(
      s.biteSpecies,
      ld.lure.lengthMm,
      Math.max(4, s.lureDistanceM),
      Math.max(0.5, s.lureDepthM)
    );
    s.hookedFish = fish;
    s.phase = 'fight';
    s.biteSpecies = null;
    s.rodPitchImpulse = 0.75;
    s.splashPulse = 0.85;
    const effSens = ph.tackleSensitivity * computeDistanceHapticFactor(s.lureDistanceM);
    triggerBiteHaptic('strike', effSens);
    showToast(`Fish on! ${fish.species.name} hooked — manage your drag!`, 'warn', 2400);
  }, [showToast]);

  const applyJigImpulse = useCallback(
    (strength = 0.85, lateral = 0, isHardStrike = false) => {
      const s = simRef.current;
      const { physics: ph } = latestPropsRef.current;
      if (s.phase === 'bite') {
        hookFishFromBite();
        return;
      }
      if (s.phase !== 'in_water') return;

      const distFactor = computeDistanceHapticFactor(s.lureDistanceM);
      triggerJigFlickHaptic(strength, ph.tackleSensitivity * distFactor);
      s.lastJigStrength = strength;
      s.rodPitchImpulse = Math.min(1.1, (isHardStrike ? 0.8 : 0.55) * strength);
      s.rodRollImpulse = Math.max(-1, Math.min(1, lateral * 0.9));
      s.recentJigEnergy = Math.min(1.85, s.recentJigEnergy + 0.95 * strength);

      const hopVel = (2.15 + 0.85 * strength) * ph.jigEfficiency;
      s.lureVelY = Math.max(s.lureVelY, hopVel);
      s.lureDistanceM = Math.max(1.2, s.lureDistanceM - 0.35 * strength * ph.jigEfficiency);
      s.onBottom = false;
      s.wasOnBottom = false;
      if (s.lureDepthM < 0.35) {
        s.splashPulse = 0.7;
      }
    },
    [hookFishFromBite]
  );

  useEffect(() => {
    if (screen !== 'fishing' || !sceneContainerRef.current) return;
    const lakeScene = new LakeScene(sceneContainerRef.current);
    sceneRef.current = lakeScene;
    gyroRef.current?.recenter();
    resetToIdle();

    return () => {
      lakeScene.dispose();
      sceneRef.current = null;
    };
  }, [screen, resetToIdle]);

  const handleRecenterGyro = useCallback(() => {
    gyroRef.current?.recenter();
    simRef.current.gyroYaw = 0;
    simRef.current.gyroPitch = 0;
    simRef.current.gyroRoll = 0;
    showToast('Gyroscope view recentered', 'info', 1400);
  }, [showToast]);

  useEffect(() => {
    return () => {
      gyroRef.current?.disable();
    };
  }, []);

  const handleRequestGyroAccess = useCallback(async () => {
    setGyroGate('checking');
    setGyroError(null);
    unlockAudioAndHaptics();

    if (!gyroRef.current) {
      gyroRef.current = new GyroController({
        onJigImpulse: (strength, lateral, isHardStrike) =>
          applyJigImpulse(strength, lateral, isHardStrike),
        onTiltUpdate: (pitch, roll, yaw, pitchRateDegS) => {
          simRef.current.gyroPitch = pitch;
          simRef.current.gyroRoll = roll;
          simRef.current.gyroYaw = yaw;
          simRef.current.gyroPitchRateDegS = pitchRateDegS;
        },
      });
    }

    const res = await gyroRef.current.enableAndVerify();
    if (res.ok) {
      setGyroGate('granted');
    } else {
      setGyroError(
        res.reason ?? 'Gyroscope access was declined. Tevzavi cannot be played without motion sensors.'
      );
      setGyroGate('denied');
    }
  }, [applyJigImpulse]);

  const handleToggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      return next;
    });
  }, []);

  const handlePrimaryDown = useCallback(() => {
    const s = simRef.current;
    const { rodBroken: broken, reelDurability: rDur, loadout: ld } = latestPropsRef.current;
    if (broken || (rDur[ld.reel.id] ?? 100) <= 0) return;

    s.primaryHeld = true;
    if (s.phase === 'idle') {
      s.phase = 'aiming';
      s.crosshairDistanceM = 4;
      s.crosshairDir = 1;
    } else if (s.phase === 'bite') {
      hookFishFromBite();
    }
  }, [hookFishFromBite]);

  const handlePrimaryUp = useCallback(() => {
    const s = simRef.current;
    s.primaryHeld = false;

    if (s.phase === 'aiming') {
      const { loadout: ld, physics: ph } = latestPropsRef.current;

      setReelDurability((prev) => {
        const cur = prev[ld.reel.id] ?? 100;
        const next = Math.max(0, Number((cur - ph.reelWearPerCast).toFixed(2)));
        if (cur > 0 && next <= 0) {
          triggerSnapHaptic();
          showToast(
            `REEL BROKEN! ${ld.reel.name} gears stripped from heavy loads (${ph.totalWeightG}g).`,
            'danger',
            4500
          );
        }
        return { ...prev, [ld.reel.id]: next };
      });

      if (ph.rodBreakChanceOnCast > 0 && Math.random() < ph.rodBreakChanceOnCast) {
        setRodBroken(true);
        triggerSnapHaptic();
        resetToIdle();
        showToast(
          `ROD SNAPPED! ${ld.rod.name} (${ld.rod.minTestG}–${ld.rod.maxTestG}g) overloaded with ${ph.totalWeightG}g!`,
          'danger',
          5000
        );
        return;
      }

      if (ph.braidSnapChanceOnCast > 0 && Math.random() < ph.braidSnapChanceOnCast) {
        triggerSnapHaptic();
        resetToIdle();
        showToast(
          `LINE CRACK-OFF! ${ld.braid.label} (${ld.braid.breakKg}kg) snapped casting ${ph.totalWeightG}g!`,
          'danger',
          4500
        );
        return;
      }

      s.castGyroYaw = s.gyroYaw;
      s.phase = 'casting';
      s.castStartDist = 1.0;
      s.castTargetDist = s.crosshairDistanceM;
      s.castProgress = 0;
      s.rodPitchImpulse = -0.6;
    }
  }, [resetToIdle, showToast]);

  const handleAimStep = useCallback((deltaRad: number) => {
    const s = simRef.current;
    s.aimYawOffsetRad = Math.max(-1.05, Math.min(1.05, s.aimYawOffsetRad + deltaRad));
  }, []);

  const handleCanvasPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const s = simRef.current;
    if (s.phase !== 'idle' && s.phase !== 'aiming') return;
    s.swipePointerId = e.pointerId;
    s.swipeLastX = e.clientX;
  }, []);

  const handleCanvasPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const s = simRef.current;
    if (s.swipePointerId !== e.pointerId) return;
    if (s.phase !== 'idle' && s.phase !== 'aiming') return;
    const dx = e.clientX - s.swipeLastX;
    s.swipeLastX = e.clientX;
    const sensitivity = 0.0048;
    s.aimYawOffsetRad = Math.max(-1.05, Math.min(1.05, s.aimYawOffsetRad + dx * sensitivity));
  }, []);

  const handleCanvasPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const s = simRef.current;
    if (s.swipePointerId === e.pointerId) {
      s.swipePointerId = null;
    }
  }, []);

  const handleRepairGear = useCallback(() => {
    setRodBroken(false);
    setReelDurability((prev) => ({ ...prev, [loadout.reel.id]: 100 }));
    showToast('Gear repaired and ready!', 'success', 2000);
  }, [loadout.reel.id, showToast]);

  const handleTeleportSpot = useCallback(
    (nextSpot: FishingSpot) => {
      resetToIdle();
      simRef.current.aimYawOffsetRad = 0;
      setSpot(nextSpot);
      showToast(`Teleported to ${nextSpot.label}`, 'success', 2200);
    },
    [resetToIdle, showToast]
  );

  useEffect(() => {
    if (screen !== 'fishing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'ArrowLeft') {
        handleAimStep(0.12);
      } else if (e.key === 'ArrowRight') {
        handleAimStep(-0.12);
      } else if (e.key === 'c' || e.key === 'C' || e.key === 'r' || e.key === 'R') {
        handlePrimaryDown();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'c' || e.key === 'C' || e.key === 'r' || e.key === 'R') {
        handlePrimaryUp();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [screen, handleAimStep, handlePrimaryDown, handlePrimaryUp]);

  useEffect(() => {
    if (screen !== 'fishing') return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = simRef.current;
      const {
        loadout: ld,
        spot: sp,
        activity: actLvl,
        scanner: scSnap,
        physics: ph,
        dragPercent: dragPct,
        retrieveSpeed: retSpd,
        rodBroken: broken,
      } = latestPropsRef.current;

      const isPreCast = s.phase === 'idle' || s.phase === 'aiming';
      const activeCastYawOffset = isPreCast
        ? Math.max(-1.2, Math.min(1.2, s.aimYawOffsetRad + s.gyroYaw))
        : Math.max(-1.2, Math.min(1.2, s.aimYawOffsetRad + s.castGyroYaw));
      const lookYawOffsetRad = isPreCast ? 0 : s.gyroYaw - s.castGyroYaw;
      const totalYaw = sp.facingYaw + activeCastYawOffset;
      const fx = -Math.sin(totalYaw);
      const fz = -Math.cos(totalYaw);
      const maxLakeRay = getMaxWaterDistanceAlongRay(sp, totalYaw);
      const maxAllowedCast = Math.min(ph.maxCastDistanceM, maxLakeRay);

      const pitchDeltaRate = Math.max(0, (s.gyroPitch - s.prevGyroPitch) / Math.max(0.008, dt));
      s.prevGyroPitch = s.gyroPitch;
      const gyroUpRate = Math.max(0, s.gyroPitchRateDegS / 65);
      const instantLift = Math.max(pitchDeltaRate * 1.15, gyroUpRate);
      const heldLift = s.gyroPitch > 0.24 ? Math.min(0.7, (s.gyroPitch - 0.24) * 1.4) : 0;
      const targetLift = Math.min(1.25, Math.max(instantLift, heldLift));
      const liftEaseRate = s.phase === 'fight' ? 3.4 : 9.0;
      s.rodLiftPower += (targetLift - s.rodLiftPower) * Math.min(1, dt * liftEaseRate);
      s.pumpSlackTimer = Math.max(0, s.pumpSlackTimer - dt);

      s.rodPitchImpulse *= Math.exp(-7.5 * dt);
      s.rodRollImpulse *= Math.exp(-7.5 * dt);
      s.recentJigEnergy = Math.max(0, s.recentJigEnergy - dt * 0.65);
      s.splashPulse = Math.max(0, s.splashPulse - dt * 1.6);

      const lateralAngle = s.hookedFish ? s.hookedFish.lateralAngleRad : 0;
      const lureYaw = totalYaw + lateralAngle;
      const lfx = -Math.sin(lureYaw);
      const lfz = -Math.cos(lureYaw);
      const lureWorldX = sp.x + lfx * s.lureDistanceM;
      const lureWorldZ = sp.z + lfz * s.lureDistanceM;
      s.bottomDepthM = getLakeDepth(lureWorldX, lureWorldZ);

      let lureWorldY = -s.lureDepthM;
      let lureVisible = false;
      let lineSlack = 0;

      if (s.phase === 'aiming') {
        const oscSpeed = Math.max(14, maxAllowedCast * 0.85);
        s.crosshairDistanceM += s.crosshairDir * oscSpeed * dt;
        if (s.crosshairDistanceM >= maxAllowedCast) {
          s.crosshairDistanceM = maxAllowedCast;
          s.crosshairDir = -1;
        } else if (s.crosshairDistanceM <= 3.0) {
          s.crosshairDistanceM = 3.0;
          s.crosshairDir = 1;
        }
        s.rodPitchImpulse = 0.45;
        s.rodBendLoad = Math.min(0.45, ph.totalWeightG / (ld.rod.maxTestG * 1.4));
        const aimX = sp.x + fx * s.crosshairDistanceM;
        const aimZ = sp.z + fz * s.crosshairDistanceM;
        s.bottomDepthM = getLakeDepth(aimX, aimZ);
      } else if (s.phase === 'casting') {
        lureVisible = true;
        const flightDuration = Math.max(0.45, Math.min(1.5, s.castTargetDist / 38));
        s.castProgress += dt / flightDuration;
        if (s.castProgress >= 1) {
          s.castProgress = 1;
          s.lureDistanceM = s.castTargetDist;
          s.lureDepthM = 0.08;
          s.lureVelY = 0;
          s.phase = 'in_water';
          s.splashPulse = 1.0;
          triggerSplashHaptic(ph.totalWeightG, computeDistanceHapticFactor(s.castTargetDist));
        } else {
          s.lureDistanceM =
            s.castStartDist + (s.castTargetDist - s.castStartDist) * s.castProgress;
          const arcHeight = Math.min(11, s.castTargetDist * 0.16);
          lureWorldY = 1.5 * (1 - s.castProgress) + 4 * s.castProgress * (1 - s.castProgress) * arcHeight;
        }
        s.rodBendLoad = 0.18 * (1 - s.castProgress);
      } else if (s.phase === 'in_water' || s.phase === 'bite') {
        lureVisible = true;

        const isReeling = s.primaryHeld && s.phase === 'in_water';
        if (isReeling) {
          s.pauseDurationS = 0;
          const speedMult = retSpd === 1 ? 0.62 : retSpd === 2 ? 1.12 : 1.72;
          const retrieveMs = (ph.effectiveRetrieveCmPerTurn / 100) * 1.8 * speedMult;
          s.lureDistanceM = Math.max(0, s.lureDistanceM - retrieveMs * dt);

          if (ld.lure.targetRunDepthM !== undefined) {
            const targetD = Math.min(ld.lure.targetRunDepthM, Math.max(0.05, s.bottomDepthM - 0.12));
            s.lureDepthM += (targetD - s.lureDepthM) * Math.min(1, dt * 2.4);
            s.lureVelY = 0;
          } else {
            const liftRate = Math.max(0.22, 0.42 + speedMult * 0.55 - Math.max(0, ph.sinkRateMs) * 0.42);
            s.lureDepthM = Math.max(0.08, s.lureDepthM - liftRate * dt);
            s.lureVelY = Math.max(s.lureVelY, liftRate * 0.65);
          }
          s.onBottom = false;
          s.wasOnBottom = false;
          s.tensionKg = Math.min(0.6, 0.04 + ph.totalWeightG * 0.008 * speedMult);
          s.rodBendLoad = Math.min(0.35, 0.06 + (ph.totalWeightG / ld.rod.maxTestG) * 0.18);
          lineSlack = 0.04;
        } else {
          s.pauseDurationS += dt;
          const maxLureDepth = Math.max(0.1, s.bottomDepthM - ld.rig.bottomHoverM);
          const targetVelY = -ph.sinkRateMs;
          const velBlend = s.lureVelY > 0 ? 2.25 : 2.6;
          s.lureVelY += (targetVelY - s.lureVelY) * Math.min(1, dt * velBlend);
          s.lureDepthM -= s.lureVelY * dt;

          if (s.lureDepthM <= 0.04) {
            s.lureDepthM = 0.04;
            if (s.lureVelY > 0) s.lureVelY = 0;
          }
          if (s.lureDepthM >= maxLureDepth) {
            s.lureDepthM = maxLureDepth;
            if (s.lureVelY < 0) s.lureVelY = 0;
            s.onBottom = true;
            if (!s.wasOnBottom && ph.sinkRateMs > 0.05) {
              const effSens = ph.tackleSensitivity * computeDistanceHapticFactor(s.lureDistanceM);
              triggerBottomTapHaptic(ph.totalWeightG, effSens, ph.canFeelBottomTap);
            }
          } else {
            s.onBottom = false;
          }
          s.wasOnBottom = s.onBottom;
          s.tensionKg = s.onBottom ? 0.01 : Math.min(0.15, ph.totalWeightG * 0.004);
          s.rodBendLoad = s.onBottom ? 0.02 : Math.min(0.16, (ph.totalWeightG / ld.rod.maxTestG) * 0.08);
          lineSlack = s.onBottom ? 0.85 : 0.25;
        }

        lureWorldY = -s.lureDepthM;

        if (s.lureDistanceM <= 1.15 && s.phase === 'in_water') {
          resetToIdle();
        } else if (s.phase === 'in_water') {
          s.biteCooldownS = Math.max(0, s.biteCooldownS - dt);
          const struck =
            s.biteCooldownS <= 0
              ? evaluateFishBite(
                  ld,
                  ph,
                  actLvl,
                  scSnap,
                  retSpd,
                  s.pauseDurationS,
                  s.lastJigStrength,
                  s.lureDepthM,
                  s.bottomDepthM,
                  isReeling,
                  s.recentJigEnergy,
                  s.lureDistanceM,
                  lureWorldX,
                  lureWorldZ,
                  dt
                )
              : null;
          if (struck) {
            s.phase = 'bite';
            s.biteSpecies = struck;
            const winS = struck.biteStyle === 'nibble' ? 2.1 : struck.biteStyle === 'thump' ? 1.6 : 1.75;
            s.biteTimer = winS;
            s.biteWindowMaxS = winS;
            const effSens = ph.tackleSensitivity * computeDistanceHapticFactor(s.lureDistanceM);
            triggerBiteHaptic(struck.biteStyle, effSens);
          }
        } else if (s.phase === 'bite') {
          s.biteTimer -= dt;
          const freq = s.biteSpecies?.biteStyle === 'nibble' ? 24 : 14;
          s.tipBiteDip = 0.45 + 0.55 * Math.abs(Math.sin(now * 0.001 * freq));
          s.rodBendLoad = Math.max(s.rodBendLoad, 0.22);
          lineSlack = 0.02;

          if (s.biteTimer <= 0) {
            s.phase = 'in_water';
            s.biteSpecies = null;
            s.tipBiteDip = 0;
            s.biteCooldownS = 3.2 + Math.random() * 2.0;
            showToast('Missed the bite! Twitch or reel right when the rod tip dips.', 'info', 2100);
          }
        }
      } else if (s.phase === 'fight' && s.hookedFish) {
        lureVisible = true;
        const fish = s.hookedFish;
        const spId = fish.species.baseSpecies;
        fish.fightElapsedS += dt;
        fish.headShakePhase += dt * (spId === 'perch' ? 28 : spId === 'zander' ? 18 : 11);

        fish.burstTimer -= dt;
        if (fish.burstTimer <= 0) {
          if (fish.energyState === 'burst') {
            const fatigueChance = 0.48 + (1 - fish.stamina) * 0.42;
            if (Math.random() < fatigueChance) {
              fish.energyState = 'fatigued';
              fish.isBursting = false;
              fish.isFatigued = true;
              fish.burstTimer = 2.0 + (1 - fish.stamina) * 2.3 + Math.random() * 1.1;
            } else {
              fish.energyState = 'steady';
              fish.isBursting = false;
              fish.isFatigued = false;
              fish.burstTimer = 0.8 + Math.random() * 0.9;
            }
          } else if (fish.energyState === 'fatigued') {
            const rallyBurst = Math.random() < 0.35 + fish.stamina * 0.45;
            fish.energyState = rallyBurst ? 'burst' : 'steady';
            fish.isBursting = rallyBurst;
            fish.isFatigued = false;
            const staminaScale = 0.45 + 0.55 * fish.stamina;
            if (spId === 'perch') {
              fish.burstTimer = (0.55 + Math.random() * 0.65) * staminaScale;
            } else if (spId === 'pike') {
              fish.burstTimer = (1.5 + Math.random() * 1.3) * staminaScale;
            } else {
              fish.burstTimer = (1.0 + Math.random() * 1.0) * staminaScale;
            }
          } else {
            const toFatigue = Math.random() < 0.35 + (1 - fish.stamina) * 0.45;
            if (toFatigue) {
              fish.energyState = 'fatigued';
              fish.isBursting = false;
              fish.isFatigued = true;
              fish.burstTimer = 1.8 + (1 - fish.stamina) * 2.0 + Math.random() * 0.9;
            } else {
              fish.energyState = 'burst';
              fish.isBursting = true;
              fish.isFatigued = false;
              const staminaScale = 0.5 + 0.5 * fish.stamina;
              fish.burstTimer =
                (spId === 'pike' ? 1.6 + Math.random() * 1.3 : 0.8 + Math.random() * 0.9) *
                staminaScale;
            }
          }

          const swingScale = fish.isFatigued ? 0.35 : 1.0;
          const swing =
            (Math.random() > 0.5 ? 1 : -1) *
            (spId === 'pike' ? 0.25 + Math.random() * 0.35 : 0.16 + Math.random() * 0.32) *
            swingScale;
          fish.targetLateralAngleRad = Math.max(-0.58, Math.min(0.58, swing));

          const minD = Math.min(0.4, s.bottomDepthM * 0.3);
          const maxD = Math.max(0.5, s.bottomDepthM - 0.25);
          if (fish.isFatigued) {
            fish.targetDepthM = Math.min(maxD, Math.max(minD, fish.depthM * 0.72));
          } else if (spId === 'zander') {
            fish.targetDepthM = Math.min(maxD, Math.max(minD, s.bottomDepthM * (0.72 + Math.random() * 0.22)));
          } else {
            fish.targetDepthM = fish.isBursting
              ? Math.min(maxD, Math.max(minD, s.bottomDepthM * (0.45 + Math.random() * 0.4)))
              : Math.min(maxD, Math.max(minD, fish.depthM * 0.78));
          }
        }

        const angleErr = fish.targetLateralAngleRad - fish.lateralAngleRad;
        const speciesAgility = spId === 'perch' ? 1.35 : spId === 'zander' ? 0.95 : 0.78;
        const stateSpeed = fish.isFatigued ? 0.12 : fish.isBursting ? 0.52 : 0.24;
        const maxAngularSpeed = stateSpeed * speciesAgility * (0.35 + 0.65 * fish.stamina);
        const desiredVel = Math.max(-maxAngularSpeed, Math.min(maxAngularSpeed, angleErr * 1.75));
        fish.lateralVelRad += (desiredVel - fish.lateralVelRad) * Math.min(1, dt * 3.8);
        fish.lateralAngleRad = Math.max(
          -0.62,
          Math.min(0.62, fish.lateralAngleRad + fish.lateralVelRad * dt)
        );

        const staminaMult = 0.28 + 0.72 * fish.stamina;
        const burstMult = fish.isFatigued
          ? 0.24
          : spId === 'pike'
          ? fish.isBursting
            ? 1.48
            : 0.78
          : fish.isBursting
          ? 1.32
          : 0.62;
        const targetPull = fish.weightKg * fish.species.fightPower * staminaMult * burstMult;
        fish.pullForceKg += (targetPull - fish.pullForceKg) * Math.min(1, dt * 4.5);

        const dragKg = (dragPct / 100) * ld.reel.maxDragKg;
        const reeling = s.primaryHeld;
        const isPullingRod = s.rodLiftPower > 0.28;
        const isPumpAndReel = reeling && isPullingRod;
        s.isPumpingRod = isPullingRod && !reeling;
        s.isPumpAndReelDanger = isPumpAndReel;

        const shockDamp = 1 / (0.68 + 0.32 * ph.shockCushionMultiplier);
        let isPullingHard = false;

        if (isPumpAndReel) {
          const spikeMult = (1.38 + s.rodLiftPower * 0.48) * shockDamp;
          const targetTension = Math.min(
            ph.effectiveFightBreakKg * 1.42,
            (fish.pullForceKg * 0.85 + dragKg * 0.65) * spikeMult
          );
          s.tensionKg += (targetTension - s.tensionKg) * Math.min(1, dt * 5.2);
          fish.stamina = Math.max(0.05, fish.stamina - dt * 0.14);
          isPullingHard = true;

          if (dragKg >= fish.pullForceKg * 0.9) {
            fish.distanceM = Math.max(0, fish.distanceM - 0.55 * dt);
          } else {
            const peelSpeed = Math.min(3.5, (fish.pullForceKg - dragKg) * 0.5);
            fish.distanceM = Math.min(maxLakeRay, fish.distanceM + peelSpeed * dt);
          }

          if (s.tensionKg > ph.effectiveFightBreakKg * 0.85) {
            s.overloadDurationS += dt;
            const graceWindowS = 0.36 * ph.shockCushionMultiplier;
            if (s.overloadDurationS > graceWindowS) {
              const overFrac = s.tensionKg / Math.max(0.1, ph.effectiveFightBreakKg) - 0.85;
              const snapProbThisTick = Math.min(0.6, (0.75 + overFrac * 4.2) * dt);
              if (Math.random() < snapProbThisTick) {
                triggerSnapHaptic();
                resetToIdle();
                showToast(
                  'LINE SNAPPED! Never reel while pulling the rod up — pause reeling to pump, then reel as you lower the tip!',
                  'danger',
                  5400
                );
                return;
              }
            }
          } else {
            s.overloadDurationS = Math.max(0, s.overloadDurationS - dt * 1.8);
          }
        } else if (reeling) {
          s.overloadDurationS = Math.max(0, s.overloadDurationS - dt * 2.2);
          const postPumpBonus = s.pumpSlackTimer > 0 ? 1.45 : 1.0;
          const postPumpRelief = s.pumpSlackTimer > 0 ? 0.84 : 1.0;
          const reelForce = dragKg * (fish.isFatigued ? 1.35 : 1.0) * postPumpBonus;
          const rawTargetTension = Math.min(
            dragKg * 1.08,
            (fish.pullForceKg * 0.72 + dragKg * 0.38) * postPumpRelief * shockDamp
          );
          s.tensionKg += (rawTargetTension - s.tensionKg) * Math.min(1, dt * 8);

          if (reelForce >= fish.pullForceKg * 0.82 || fish.isFatigued) {
            const fatigueGainBoost = fish.isFatigued ? 1.45 : 1.0;
            const gainSpeed =
              (ph.effectiveRetrieveCmPerTurn / 100) *
              1.65 *
              ld.gearRatio.torqueBonus *
              postPumpBonus *
              fatigueGainBoost *
              Math.max(0.28, 1 - fish.pullForceKg / Math.max(0.5, reelForce * 1.35));
            fish.distanceM = Math.max(0, fish.distanceM - gainSpeed * dt);
            fish.stamina = Math.max(0.05, fish.stamina - dt * 0.14);
            isPullingHard = fish.isBursting;
          } else {
            const peelSpeed = Math.min(4.2, (fish.pullForceKg - dragKg) * 0.65);
            fish.distanceM = Math.min(maxLakeRay, fish.distanceM + peelSpeed * dt);
            fish.stamina = Math.max(0.05, fish.stamina - dt * 0.13);
            isPullingHard = true;
            if (now - s.lastDragAudioMs > Math.max(130, 240 - peelSpeed * 32)) {
              s.lastDragAudioMs = now;
              playDragClickAudio(peelSpeed);
            }
          }
        } else if (isPullingRod) {
          const pumpExtraTension = (dragKg * 0.42 + fish.pullForceKg * 0.34) * Math.min(1, s.rodLiftPower);
          const targetTension = Math.min(
            ph.effectiveFightBreakKg * 0.94,
            (fish.pullForceKg * 0.7 + pumpExtraTension) * shockDamp
          );
          s.tensionKg += (targetTension - s.tensionKg) * Math.min(1, dt * 7.5);

          const pumpStateMult = fish.isFatigued ? 2.5 : fish.isBursting ? 0.35 : 1.35;
          const rodLeverage = 0.78 + (ld.rod.lengthM / 2.4) * 0.42;
          const capacityFactor = Math.max(
            0.32,
            1.3 - fish.pullForceKg / Math.max(0.6, ph.effectiveFightBreakKg * 1.15)
          );
          const pumpGainMs = s.rodLiftPower * pumpStateMult * rodLeverage * capacityFactor;
          fish.distanceM = Math.max(0, fish.distanceM - pumpGainMs * dt);
          fish.stamina = Math.max(0.05, fish.stamina - dt * (0.16 + 0.14 * s.rodLiftPower));
          s.pumpSlackTimer = 1.35;
          isPullingHard = !fish.isFatigued;
        } else {
          const targetTension = Math.min(dragKg, fish.pullForceKg * 0.72 * shockDamp);
          s.tensionKg += (targetTension - s.tensionKg) * Math.min(1, dt * 6);
          if (fish.isBursting) {
            const burstPeel = Math.min(2.8, fish.pullForceKg * 0.32);
            fish.distanceM = Math.min(maxLakeRay, fish.distanceM + burstPeel * dt);
            fish.stamina = Math.max(0.05, fish.stamina - dt * 0.09);
            isPullingHard = true;
            if (fish.pullForceKg > dragKg * 0.85 && now - s.lastDragAudioMs > 190) {
              s.lastDragAudioMs = now;
              playDragClickAudio(burstPeel);
            }
          } else if (fish.isFatigued) {
            fish.stamina = Math.min(0.65, fish.stamina + dt * 0.025);
          }
        }

        const effFightSens = ph.tackleSensitivity * computeDistanceHapticFactor(fish.distanceM);
        s.nextHeadShakeTimer -= dt;
        s.headShakeActiveTimer = Math.max(0, s.headShakeActiveTimer - dt);
        if (s.nextHeadShakeTimer <= 0) {
          if (fish.isFatigued) {
            s.nextHeadShakeTimer = 0.85;
          } else if (spId === 'perch') {
            s.nextHeadShakeTimer = 0.36 + Math.random() * 0.48;
            s.headShakeActiveTimer = 0.26;
            triggerFishHeadShakeHaptic('perch', fish.weightKg, effFightSens);
          } else if (spId === 'zander') {
            s.nextHeadShakeTimer = 2.0 + Math.random() * 1.6;
            s.headShakeActiveTimer = 0.22;
            triggerFishHeadShakeHaptic('zander', fish.weightKg, effFightSens);
          } else {
            s.nextHeadShakeTimer = 2.8 + Math.random() * 2.0;
            s.headShakeActiveTimer = 0.2;
            triggerFishHeadShakeHaptic('pike', fish.weightKg, effFightSens);
          }
        }

        if (!fish.isFatigued && (spId === 'pike' || spId === 'zander') && (isPullingHard || s.tensionKg > 0.35)) {
          const pullCadenceMs = spId === 'pike' ? 56 : 62;
          if (s.headShakeActiveTimer <= 0 && now - s.lastPullHapticMs > pullCadenceMs) {
            s.lastPullHapticMs = now;
            const pullStrength01 = Math.min(1, s.tensionKg / Math.max(0.8, ph.effectiveFightBreakKg));
            triggerFishPullDragHaptic(pullStrength01, effFightSens);
          }
        }

        const effectiveTargetDepth =
          fish.distanceM < 5.5
            ? Math.min(fish.targetDepthM, Math.max(0.18, fish.distanceM * 0.16))
            : fish.targetDepthM;
        fish.depthM += (effectiveTargetDepth - fish.depthM) * Math.min(1, dt * 2.2);
        fish.depthM = Math.max(0.15, Math.min(s.bottomDepthM - 0.15, fish.depthM));

        s.lureDistanceM = fish.distanceM;
        s.lureDepthM = fish.depthM;
        lureWorldY = -fish.depthM;
        if (fish.depthM < 0.75 && fish.isBursting) {
          s.splashPulse = Math.max(s.splashPulse, 0.72);
        }

        const moveDx = lureWorldX - s.prevLureX;
        const moveDz = lureWorldZ - s.prevLureZ;
        if (Math.hypot(moveDx, moveDz) > 0.002) {
          const desiredHeading = Math.atan2(-moveDx, -moveDz);
          let diff = desiredHeading - s.fishHeadingYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          s.fishHeadingYaw += diff * Math.min(1, dt * 6);
        }

        const baseBend = computeRodBendLoad(s.tensionKg, ld.rod.maxTestG, ld.rod.stiffness);
        const shakeFactor = s.headShakeActiveTimer > 0 ? 1.0 : 0.12;
        const headShake =
          Math.sin(fish.headShakePhase) *
          (0.04 + 0.05 * Math.min(1, baseBend)) *
          shakeFactor;
        const targetBend = Math.max(0.02, baseBend + headShake);
        s.rodBendLoad += (targetBend - s.rodBendLoad) * Math.min(1, dt * 11);
        s.rodShakeAmplitude =
          s.headShakeActiveTimer > 0
            ? (spId === 'perch' ? 1.0 : spId === 'zander' ? 0.75 : 0.45)
            : 0;

        const targetLat = fish.lateralAngleRad * (0.45 + 0.85 * Math.min(1.2, baseBend));
        s.rodLateralLoad += (targetLat - s.rodLateralLoad) * Math.min(1, dt * 8);
        s.tipBiteDip = 0;
        lineSlack = 0;

        if (
          fish.species.hasRazorTeeth &&
          ld.leader.pikeBiteOffChance > 0 &&
          fish.fightElapsedS > (fish.biteOffChecksDone + 1) * 2.1 &&
          fish.biteOffChecksDone < 3
        ) {
          fish.biteOffChecksDone += 1;
          if (Math.random() < ld.leader.pikeBiteOffChance * 0.55) {
            triggerSnapHaptic();
            resetToIdle();
            showToast(
              `PIKE BITE-OFF! Razor teeth severed your ${ld.leader.name} — use a String (Steel) leader!`,
              'danger',
              5200
            );
            return;
          }
        }

        if (s.tensionKg > ph.effectiveFightBreakKg * 1.03) {
          triggerSnapHaptic();
          resetToIdle();
          showToast(
            `LINE SNAPPED! Tension (${s.tensionKg.toFixed(1)}kg) exceeded fight limit (${ph.effectiveFightBreakKg}kg). Lower drag or pump during fatigue!`,
            'danger',
            5000
          );
          return;
        }

        if (fish.distanceM <= 1.5) {
          triggerCatchHaptic();
          const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const rec: CatchRecord = {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            speciesName: fish.species.name,
            lengthCm: fish.lengthCm,
            weightKg: fish.weightKg,
            lureName: ld.lure.name,
            timestamp: ts,
          };
          setCatches((prev) => [rec, ...prev]);
          const lenSpan = Math.max(1, fish.species.maxLengthCm - fish.species.minLengthCm);
          const isTrophy = (fish.lengthCm - fish.species.minLengthCm) / lenSpan >= 0.72;
          setCaughtShowcase({
            speciesName: fish.species.name,
            baseSpecies: fish.species.baseSpecies,
            lengthCm: fish.lengthCm,
            weightKg: fish.weightKg,
            isTrophy,
            lureName: ld.lure.name,
            rigName: ld.rig.name,
            rodName: `${ld.rod.brand} ${ld.rod.name}`,
            reelName: `${ld.reel.name} ${ld.gearRatio.code}`,
            braidLabel: ld.braid.label,
            leaderName: ld.leader.name,
            spotLabel: sp.label,
            depthM: Math.max(0.5, s.bottomDepthM),
            waterTempC: scSnap.waterTempC,
            weatherLabel: scSnap.weatherLabel,
            timestamp: ts,
          });
          resetToIdle();
        }
      }

      s.prevLureX = lureWorldX;
      s.prevLureZ = lureWorldZ;

      if (sceneRef.current) {
        const visual: SceneVisualState = {
          spot: sp,
          aimYawOffsetRad: activeCastYawOffset,
          lookYawOffsetRad,
          lookPitchOffsetRad: s.gyroPitch,
          loadout: ld,
          activity: actLvl,
          weather: {
            condition: scSnap.weatherCondition,
            cloudCoverPct: scSnap.cloudCoverPct,
            windSpeedKmh: scSnap.windSpeedKmh,
            lightPhase: scSnap.lightPhase,
          },
          phase: s.phase,
          isReeling: s.primaryHeld && (s.phase === 'in_water' || s.phase === 'fight'),
          retrieveSpeed: retSpd,
          crosshairDistanceM: s.crosshairDistanceM,
          lureWorldPos: { x: lureWorldX, y: lureWorldY, z: lureWorldZ },
          lureVisible,
          rodBendLoad: s.rodBendLoad,
          rodLateralLoad: s.rodLateralLoad,
          rodShakeAmplitude: s.rodShakeAmplitude,
          tipBiteDip: s.tipBiteDip,
          rodPitchImpulse: s.rodPitchImpulse + s.gyroPitch * 0.65,
          rodRollImpulse: s.rodRollImpulse + s.gyroRoll * 0.55,
          lineSlack,
          rodBroken: broken,
          splashPulse: s.splashPulse,
          fishVisual: s.hookedFish
            ? {
                speciesId: s.hookedFish.species.baseSpecies,
                weightKg: s.hookedFish.weightKg,
                headingYaw: s.fishHeadingYaw,
                isBursting: s.hookedFish.isBursting,
              }
            : null,
        };
        sceneRef.current.updateState(visual);
      }

      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.033) {
        hudSyncAccum = 0;
        setHudState({
          phase: s.phase,
          crosshairDistanceM: s.crosshairDistanceM,
          lureDistanceM: s.lureDistanceM,
          lureDepthM: s.lureDepthM,
          bottomDepthM: s.bottomDepthM,
          onBottom: s.onBottom,
          tensionKg: s.tensionKg,
          hookedFish: s.hookedFish ? { ...s.hookedFish } : null,
          isPumpingRod: s.isPumpingRod,
          isPumpAndReelDanger: s.isPumpAndReelDanger,
          castYawRad: totalYaw,
          biteSpeciesHint: s.biteSpecies
            ? s.biteSpecies.biteStyle === 'nibble'
              ? 'Light Nibble'
              : s.biteSpecies.biteStyle === 'thump'
              ? 'Sharp Thump'
              : 'Heavy Strike'
            : null,
        });
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [screen, resetToIdle, showToast]);

  if (gyroGate !== 'granted') {
    return (
      <div className="gyro-gate-screen">
        <div className="gyro-gate-card">
          <div className="gyro-gate-icon">
            {gyroGate === 'denied' ? (
              <ShieldAlert size={36} className="text-rose-400" />
            ) : (
              <Smartphone size={36} className="text-sky-400" />
            )}
          </div>
          <h1>TEVZAVI</h1>
          <p className="gyro-gate-sub">
            {gyroGate === 'denied'
              ? 'Gyroscope Access Required'
              : 'Motion Sensors & Haptic Feedback Required'}
          </p>

          <p className="gyro-gate-desc">
            Jigging, twitching, and setting the hook in Tevzavi work exclusively through your
            phone&apos;s <strong>gyroscope</strong>, while fish bites, head wiggles, bottom taps,
            and drag scream are telegraphed directly via <strong>haptic feedback</strong>.
          </p>

          <div className="gyro-feature-pills">
            <span>
              <Smartphone size={14} /> Flick phone to Jig &amp; Hook
            </span>
            <span>
              <Vibrate size={14} /> Feel Bites, Head-Shakes &amp; Drag
            </span>
          </div>

          {gyroGate === 'denied' && gyroError && (
            <div className="gyro-error-box">{gyroError}</div>
          )}

          <button
            className="btn-primary full"
            disabled={gyroGate === 'checking'}
            onClick={handleRequestGyroAccess}
          >
            <Smartphone size={17} />
            {gyroGate === 'checking'
              ? 'Checking Gyroscope Sensors...'
              : gyroGate === 'denied'
              ? 'Retry Gyroscope Access'
              : 'Allow Gyroscope & Start'}
          </button>

          <p className="gyro-gate-foot">
            Declining sensor access or opening on a device without a gyroscope locks gameplay.
          </p>
        </div>
      </div>
    );
  }

  if (screen === 'setup') {
    return (
      <TackleSetup
        loadout={loadout}
        spot={spot}
        activity={activity}
        scanner={scanner}
        scannerLoading={scannerLoading}
        rodBroken={rodBroken}
        reelDurability={reelDurability}
        catchesCount={catches.length}
        onChangeLoadout={(next) => {
          setLoadout(next);
          if (next.rod.id !== loadout.rod.id) setRodBroken(false);
        }}
        onChangeSpot={setSpot}
        onRefreshScanner={refreshLiveScanner}
        onRepairGear={handleRepairGear}
        onStartFishing={() => setScreen('fishing')}
      />
    );
  }

  return (
    <div className="fishing-viewport">
      <div
        ref={sceneContainerRef}
        className="three-canvas-host"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
      />
      <FishingHUD
        loadout={loadout}
        spot={spot}
        castYawRad={hudState.castYawRad}
        physics={physics}
        scanner={scanner}
        phase={hudState.phase}
        crosshairDistanceM={hudState.crosshairDistanceM}
        lureDistanceM={hudState.lureDistanceM}
        lureDepthM={hudState.lureDepthM}
        bottomDepthM={hudState.bottomDepthM}
        onBottom={hudState.onBottom}
        tensionKg={hudState.tensionKg}
        dragPercent={dragPercent}
        retrieveSpeed={retrieveSpeed}
        reelDurabilityPct={reelDurability[loadout.reel.id] ?? 100}
        rodBroken={rodBroken}
        hookedFish={hudState.hookedFish}
        isPumpingRod={hudState.isPumpingRod}
        isPumpAndReelDanger={hudState.isPumpAndReelDanger}
        biteSpeciesHint={hudState.biteSpeciesHint}
        soundEnabled={soundOn}
        toastMessage={toast}
        catches={catches}
        onOpenSetup={() => {
          resetToIdle();
          setScreen('setup');
        }}
        onTeleportSpot={handleTeleportSpot}
        onRecenterGyro={handleRecenterGyro}
        onShowScannerTip={() => {
          showToast(
            `Lisi Lake (${scanner.weatherLabel}, ${scanner.waterTempC}°C, ${scanner.overallActivityScore}% act): ${scanner.tacticsSummary}`,
            'info',
            4500
          );
        }}
        onToggleSound={handleToggleSound}
        onDragChange={setDragPercent}
        onRetrieveSpeedChange={setRetrieveSpeed}
        onAimStep={handleAimStep}
        onPrimaryDown={handlePrimaryDown}
        onPrimaryUp={handlePrimaryUp}
        onRepairGear={handleRepairGear}
      />
      {caughtShowcase && (
        <CatchShowcaseModal
          fish={caughtShowcase}
          onRelease={() => setCaughtShowcase(null)}
        />
      )}
    </div>
  );
}
