import { Capacitor, registerPlugin } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import type { BaseSpeciesId } from '../data/tackle';
import {
  playDragZipSfx,
  playLineSnapSfx,
  playSplashSfx,
} from './soundEffects';

interface CoreHapticsEventSpec {
  type: 'transient' | 'continuous';
  timeMs: number;
  durationMs?: number;
  intensity: number;
  sharpness: number;
}

interface CoreHapticsPluginInterface {
  isSupported(): Promise<{
    supported: boolean;
    sdkInt?: number;
    hasAmplitudeControl?: boolean;
    vibratorCount?: number;
    hapticFeedbackEnabled?: number;
    ringerMode?: number;
  }>;
  prepare(): Promise<{ ready: boolean }>;
  getAppInfo(): Promise<{
    nativeVersionCode: number;
    nativeVersionName: string;
    versionName?: string;
    androidId?: string;
  }>;
  openExternalUrl(opts: { url: string }): Promise<{ opened: boolean; error?: string }>;
  transient(opts: { intensity: number; sharpness: number }): Promise<{ played: boolean; error?: string }>;
  playTransient(opts: {
    intensity: number;
    sharpness: number;
    usage?: 'media' | 'alarm' | 'touch';
  }): Promise<{ played: boolean; error?: string }>;
  continuous(opts: {
    intensity: number;
    sharpness: number;
    durationMs: number;
    usage?: 'media' | 'alarm' | 'touch';
  }): Promise<{ played: boolean; error?: string }>;
  pattern(opts: {
    events: CoreHapticsEventSpec[];
    usage?: 'media' | 'alarm' | 'touch';
  }): Promise<{ played: boolean; error?: string }>;
}

const CoreHaptics = registerPlugin<CoreHapticsPluginInterface>('CoreHaptics');

let audioCtx: AudioContext | null = null;
let soundEnabled = true;
let coreHapticsAvailable = false;
let priorityHapticUntilMs = 0;

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function reservePriorityHaptic(durationMs: number): void {
  priorityHapticUntilMs = Math.max(priorityHapticUntilMs, nowMs() + durationMs);
}

function isPriorityHapticActive(): boolean {
  return nowMs() < priorityHapticUntilMs;
}

function clamp01(v: number): number {
  return Math.max(0.0, Math.min(1.0, v));
}

function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function canUseCoreHaptics(): boolean {
  return isNative() && coreHapticsAvailable;
}

function getAudioContext(): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function nativeImpact(style: ImpactStyle): void {
  Haptics.impact({ style }).catch(() => {});
}

function nativeNotification(type: NotificationType): void {
  Haptics.notification({ type }).catch(() => {});
}

function nativeVibrate(durationMs: number): void {
  Haptics.vibrate({ duration: durationMs }).catch(() => {});
}

function invokeCoreTransient(intensity: number, sharpness: number): Promise<{ played: boolean }> {
  const opts = { intensity, sharpness };
  return Capacitor.getPlatform() === 'android'
    ? CoreHaptics.playTransient(opts)
    : CoreHaptics.transient(opts);
}

function coreTransient(intensity: number, sharpness: number, fallbackStyle = ImpactStyle.Light): void {
  const i = clamp01(intensity);
  const s = clamp01(sharpness);
  if (i < 0.04) return;
  if (canUseCoreHaptics()) {
    invokeCoreTransient(i, s).catch(() => nativeImpact(fallbackStyle));
  } else if (isNative()) {
    nativeImpact(fallbackStyle);
  }
}

function coreContinuous(intensity: number, sharpness: number, durationMs: number): void {
  const i = clamp01(intensity);
  const s = clamp01(sharpness);
  if (i < 0.04) return;
  if (canUseCoreHaptics()) {
    CoreHaptics.continuous({ intensity: i, sharpness: s, durationMs }).catch(() => {
      Haptics.selectionChanged().catch(() => nativeImpact(ImpactStyle.Light));
    });
  } else if (isNative()) {
    Haptics.selectionChanged().catch(() => nativeImpact(ImpactStyle.Light));
  }
}

function corePattern(events: CoreHapticsEventSpec[], fallbackFn: () => void): void {
  if (canUseCoreHaptics()) {
    const clamped = events.map((ev) => ({
      ...ev,
      intensity: clamp01(ev.intensity),
      sharpness: clamp01(ev.sharpness),
    }));
    CoreHaptics.pattern({ events: clamped }).catch(() => fallbackFn());
  } else if (isNative()) {
    fallbackFn();
  }
}

export function unlockAudioAndHaptics(): void {
  getAudioContext();
  if (isNative()) {
    CoreHaptics.prepare()
      .then((res) => {
        coreHapticsAvailable = Boolean(res?.ready);
        if (coreHapticsAvailable) {
          invokeCoreTransient(0.22, 0.6).catch(() => {});
        } else {
          nativeImpact(ImpactStyle.Light);
        }
      })
      .catch(() => {
        coreHapticsAvailable = false;
        nativeImpact(ImpactStyle.Light);
      });
  } else {
    vibrate(15);
  }
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

export function isHapticsSupported(): boolean {
  return (
    isNative() ||
    (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function')
  );
}

export function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore browser restrictions
    }
  }
}

function playTone(
  freq: number,
  durationMs: number,
  type: OscillatorType = 'sine',
  gainVal = 0.08,
  endFreq?: number
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + durationMs / 1000);
    }
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Species-distinct bite telegraph haptics scaled by tackle sensitivity (rod+reel+line) & distance:
 * - Cheapest rods/combos & long distances produce noticeably weaker, softer feedback.
 * - Flagship JDM rods produce razor-sharp, crystal-clear bites!
 */
export function triggerBiteHaptic(
  style: 'nibble' | 'thump' | 'strike',
  sensitivityFactor = 0.8
): void {
  const sens = Math.max(0.14, Math.min(1.0, sensitivityFactor));
  const sharpScale = 0.45 + sens * 0.55;

  if (style === 'nibble') {
    if (isNative()) {
      corePattern(
        [
          { type: 'transient', timeMs: 0, intensity: 0.34 * sens, sharpness: 0.88 * sharpScale },
          { type: 'transient', timeMs: 68, intensity: 0.28 * sens, sharpness: 0.9 * sharpScale },
          { type: 'transient', timeMs: 138, intensity: 0.48 * sens, sharpness: 0.84 * sharpScale },
        ],
        () => {
          nativeImpact(ImpactStyle.Light);
          setTimeout(() => nativeImpact(ImpactStyle.Light), 70);
          setTimeout(() => nativeImpact(sens > 0.6 ? ImpactStyle.Medium : ImpactStyle.Light), 145);
        }
      );
    } else {
      vibrate([Math.round(24 * sens), 46, Math.round(28 * sens), 42, Math.round(36 * sens)]);
    }
    playTone(540, 55, 'triangle', 0.07);
    setTimeout(() => playTone(600, 55, 'triangle', 0.06), 75);
    setTimeout(() => playTone(640, 65, 'triangle', 0.07), 155);
  } else if (style === 'thump') {
    // Zander electric "tuk!"
    if (isNative()) {
      corePattern(
        [
          { type: 'transient', timeMs: 0, intensity: 0.96 * sens, sharpness: 0.96 * sharpScale },
          {
            type: 'continuous',
            timeMs: 28,
            durationMs: 65,
            intensity: 0.48 * sens,
            sharpness: 0.36 * sharpScale,
          },
        ],
        () => {
          nativeImpact(sens > 0.55 ? ImpactStyle.Heavy : ImpactStyle.Medium);
          setTimeout(() => nativeImpact(ImpactStyle.Medium), 45);
        }
      );
    } else {
      vibrate([Math.round(98 * sens)]);
    }
    playTone(165, 130, 'sine', 0.16, 75);
  } else {
    // Pike heavy aggressive strike
    if (isNative()) {
      corePattern(
        [
          { type: 'transient', timeMs: 0, intensity: 0.95 * sens, sharpness: 0.8 * sharpScale },
          { type: 'transient', timeMs: 60, intensity: 1.0 * sens, sharpness: 0.72 * sharpScale },
          {
            type: 'continuous',
            timeMs: 95,
            durationMs: 120,
            intensity: 0.78 * sens,
            sharpness: 0.38 * sharpScale,
          },
        ],
        () => {
          nativeImpact(sens > 0.5 ? ImpactStyle.Heavy : ImpactStyle.Medium);
          setTimeout(() => nativeImpact(ImpactStyle.Heavy), 65);
          setTimeout(() => nativeVibrate(Math.round(140 * sens)), 120);
        }
      );
    } else {
      vibrate([Math.round(115 * sens), 32, Math.round(165 * sens)]);
    }
    playTone(215, 130, 'sawtooth', 0.1, 110);
    setTimeout(() => playTone(180, 150, 'sawtooth', 0.11, 90), 145);
  }
}

/**
 * Heavy multi-stage strike vibration when a really big / trophy fish initially takes the bait.
 * Reserves a priority window so continuous drag/pull/lure ticks cannot cut it off.
 */
export function triggerBigFishTakeHaptic(
  style: 'nibble' | 'thump' | 'strike',
  bigLevel01: number,
  sensitivityFactor = 0.8
): void {
  const big = clamp01(bigLevel01);
  const sens = Math.max(0.14, Math.min(1.0, sensitivityFactor));
  const sensBoost = 0.8 + 0.2 * sens;
  const peak = Math.min(1.0, (0.82 + big * 0.18) * sensBoost);
  const d1 = Math.round(170 + big * 90);
  const d2 = Math.round(200 + big * 110);
  const t2 = 36 + d1 + 38;
  const t3 = t2 + 36;
  const totalMs = t3 + d2;
  reservePriorityHaptic(totalMs + 40);

  if (isNative()) {
    corePattern(
      [
        {
          type: 'transient',
          timeMs: 0,
          intensity: Math.min(1.0, peak + 0.08),
          sharpness: style === 'thump' ? 0.96 : 0.9,
        },
        {
          type: 'continuous',
          timeMs: 36,
          durationMs: d1,
          intensity: peak,
          sharpness: 0.24,
        },
        {
          type: 'transient',
          timeMs: t2,
          intensity: 1.0,
          sharpness: 0.78,
        },
        {
          type: 'continuous',
          timeMs: t3,
          durationMs: d2,
          intensity: Math.min(1.0, peak * 0.96),
          sharpness: 0.18,
        },
      ],
      () => {
        nativeImpact(ImpactStyle.Heavy);
        nativeVibrate(d1);
        setTimeout(() => {
          nativeImpact(ImpactStyle.Heavy);
          nativeVibrate(d2);
        }, d1 + 60);
      }
    );
  } else {
    vibrate([Math.round(130 + big * 50), 36, d1, 38, d2]);
  }
  playTone(135 - big * 30, 160, 'sawtooth', 0.15, 58);
  setTimeout(() => playTone(108 - big * 22, 220, 'sine', 0.16, 48), 110);
}

/**
 * Explosive hookset jolt + sustained power-run surge when a really big fish makes its
 * initial push (on hookset or predator ambush). Protected by the priority haptic window.
 */
export function triggerBigFishInitialPushHaptic(
  speciesId: BaseSpeciesId,
  weightKg: number,
  bigLevel01: number,
  sensitivityFactor = 0.8
): void {
  const big = clamp01(bigLevel01);
  const sens = Math.max(0.14, Math.min(1.0, sensitivityFactor));
  const sensBoost = 0.84 + 0.16 * sens;
  const peak = Math.min(1.0, (0.86 + big * 0.14) * sensBoost);
  const d1 = Math.round(250 + big * 120);
  const d2 = Math.round(300 + big * 170);
  const hasThirdSurge = big >= 0.65;
  const d3 = hasThirdSurge ? Math.round(180 + (big - 0.65) * 260) : 0;
  const t2 = 36 + d1 + 36;
  const t3 = t2 + 38;
  const t4 = t3 + d2 + 40;
  const totalMs = hasThirdSurge ? t4 + d3 : t3 + d2;
  reservePriorityHaptic(totalMs + 50);

  if (isNative()) {
    const events: CoreHapticsEventSpec[] = [
      { type: 'transient', timeMs: 0, intensity: 1.0, sharpness: 0.95 },
      { type: 'continuous', timeMs: 36, durationMs: d1, intensity: peak, sharpness: 0.22 },
      { type: 'transient', timeMs: t2, intensity: 1.0, sharpness: 0.68 },
      {
        type: 'continuous',
        timeMs: t3,
        durationMs: d2,
        intensity: Math.min(1.0, peak * 0.98),
        sharpness: 0.16,
      },
    ];
    if (hasThirdSurge) {
      events.push({
        type: 'continuous',
        timeMs: t4,
        durationMs: d3,
        intensity: Math.min(1.0, peak * 0.9),
        sharpness: 0.26,
      });
    }
    corePattern(events, () => {
      nativeImpact(ImpactStyle.Heavy);
      nativeVibrate(d1);
      setTimeout(() => {
        nativeImpact(ImpactStyle.Heavy);
        nativeVibrate(d2);
      }, d1 + 65);
      if (hasThirdSurge) {
        setTimeout(() => {
          nativeImpact(ImpactStyle.Heavy);
          nativeVibrate(d3);
        }, d1 + d2 + 140);
      }
    });
  } else {
    vibrate(
      hasThirdSurge
        ? [160, 35, d1, 38, d2, 40, d3]
        : [140, 35, d1, 38, d2]
    );
  }
  const baseFreq =
    speciesId === 'wels_catfish'
      ? 76
      : speciesId === 'common_carp' || speciesId === 'grass_carp' || speciesId === 'goldfish' || speciesId === 'santa_carpussy'
      ? 92
      : 112;
  const weightDrop = Math.min(1, weightKg / 20) * 18;
  playTone(baseFreq - weightDrop, 210, 'sawtooth', 0.14, 42);
  setTimeout(() => playTone(baseFreq * 0.82 - weightDrop * 0.6, 280, 'sine', 0.17, 36), 140);
}

/**
 * Species-specific head-shake haptics scaled by fish weight, tackle sensitivity, and distance.
 */
export function triggerFishHeadShakeHaptic(
  speciesId: BaseSpeciesId,
  weightKg: number,
  sensitivityFactor = 0.8
): void {
  if (isPriorityHapticActive()) return;
  const sens = Math.max(0.22, Math.min(1.0, sensitivityFactor));
  const sharpScale = 0.5 + sens * 0.5;
  const massFactor = Math.min(1, Math.cbrt(Math.max(0.05, weightKg)) / 2.2);

  if (speciesId === 'perch' || speciesId === 'european_chub' || speciesId === 'common_roach' || speciesId === 'tench') {
    const isChub = speciesId === 'european_chub';
    const isRoach = speciesId === 'common_roach';
    const isTench = speciesId === 'tench';
    if (isNative()) {
      const i1 = ((isTench ? 0.38 : isChub ? 0.34 : isRoach ? 0.22 : 0.28) + massFactor * 0.46) * sens;
      const i2 = ((isTench ? 0.29 : isChub ? 0.26 : isRoach ? 0.18 : 0.22) + massFactor * 0.36) * sens;
      corePattern(
        [
          { type: 'transient', timeMs: 0, intensity: i1, sharpness: (isTench ? 0.65 : isChub ? 0.78 : 0.86) * sharpScale },
          { type: 'transient', timeMs: 42, intensity: i2, sharpness: (isTench ? 0.68 : isChub ? 0.82 : 0.9) * sharpScale },
          { type: 'transient', timeMs: 88, intensity: i1 * 0.95, sharpness: (isTench ? 0.62 : isChub ? 0.76 : 0.82) * sharpScale },
        ],
        () => {
          const style = weightKg >= 0.9 ? ImpactStyle.Medium : ImpactStyle.Light;
          nativeImpact(style);
          setTimeout(() => nativeImpact(ImpactStyle.Light), 42);
          setTimeout(() => nativeImpact(style), 92);
        }
      );
    } else {
      vibrate([18, 28, 16, 26, 22]);
    }
    playTone((isTench ? 185 : isChub ? 215 : isRoach ? 290 : 260) - massFactor * 60, 40, 'triangle', 0.045);
  } else if (speciesId === 'brown_trout' || speciesId === 'asp') {
    const isTrout = speciesId === 'brown_trout';
    if (isNative()) {
      const i1 = (isTrout ? 0.46 : 0.44) * sens + massFactor * 0.42 * sens;
      corePattern(
        [
          { type: 'transient', timeMs: 0, intensity: Math.min(1, i1), sharpness: (isTrout ? 0.92 : 0.88) * sharpScale },
          { type: 'transient', timeMs: 34, intensity: Math.min(1, i1 * 0.88), sharpness: 0.9 * sharpScale },
          { type: 'transient', timeMs: 74, intensity: Math.min(1, i1 * 0.94), sharpness: 0.86 * sharpScale },
        ],
        () => {
          nativeImpact(ImpactStyle.Medium);
          setTimeout(() => nativeImpact(ImpactStyle.Light), 38);
          setTimeout(() => nativeImpact(ImpactStyle.Medium), 82);
        }
      );
    } else {
      vibrate([24, 24, 22, 24, 26]);
    }
    playTone((isTrout ? 245 : 225) - massFactor * 45, 48, 'triangle', 0.055);
  } else if (speciesId === 'zander') {
    if (isNative()) {
      const i1 = (0.58 + massFactor * 0.38) * sens;
      corePattern(
        [
          { type: 'transient', timeMs: 0, intensity: i1, sharpness: 0.72 * sharpScale },
          {
            type: 'continuous',
            timeMs: 36,
            durationMs: 70,
            intensity: i1 * 0.7,
            sharpness: 0.35 * sharpScale,
          },
        ],
        () => {
          nativeImpact(ImpactStyle.Heavy);
          setTimeout(() => nativeImpact(ImpactStyle.Medium), 60);
        }
      );
    } else {
      vibrate([52, 34, 30]);
    }
    playTone(145 - massFactor * 30, 62, 'triangle', 0.055);
  } else {
    const isCatfish = speciesId === 'wels_catfish';
    const isHeavyCarp =
      speciesId === 'common_carp' ||
      speciesId === 'grass_carp' ||
      speciesId === 'goldfish' ||
      speciesId === 'santa_carpussy' ||
      isCatfish;
    if (isNative()) {
      const i1 = ((isCatfish ? 0.74 : isHeavyCarp ? 0.62 : 0.56) + massFactor * 0.42) * sens;
      corePattern(
        [
          { type: 'transient', timeMs: 0, intensity: i1, sharpness: (isCatfish ? 0.28 : isHeavyCarp ? 0.36 : 0.44) * sharpScale },
          {
            type: 'continuous',
            timeMs: 45,
            durationMs: isCatfish ? 145 : isHeavyCarp ? 105 : 75,
            intensity: i1 * (isCatfish ? 0.9 : isHeavyCarp ? 0.82 : 0.72),
            sharpness: 0.22 * sharpScale,
          },
        ],
        () => {
          nativeImpact(ImpactStyle.Heavy);
          setTimeout(() => nativeImpact(isCatfish ? ImpactStyle.Heavy : ImpactStyle.Medium), isCatfish ? 110 : isHeavyCarp ? 90 : 75);
        }
      );
    } else {
      vibrate(isCatfish ? [80, 35, 70] : isHeavyCarp ? [60, 35, 50] : [45, 40, 35]);
    }
    playTone((isCatfish ? 82 : isHeavyCarp ? 102 : 125) - massFactor * 35, isCatfish ? 100 : isHeavyCarp ? 80 : 65, 'triangle', 0.06);
  }
}

/**
 * Ultra-subtle continuous dragging haptic fired during steady fish pulls (Pike & Zander),
 * scaled by both pull strength and tackle/distance sensitivity.
 */
export function triggerFishPullDragHaptic(
  pullStrength01 = 0.45,
  sensitivityFactor = 0.8
): void {
  if (isPriorityHapticActive()) return;
  const p = clamp01(pullStrength01);
  const sens = Math.max(0.25, Math.min(1.0, sensitivityFactor));
  if (isNative()) {
    const intensity = (0.08 + p * 0.2) * sens;
    const sharpness = (0.14 + p * 0.14) * (0.55 + sens * 0.45);
    coreContinuous(intensity, sharpness, 62);
  } else {
    vibrate(8);
  }
}

export function playDragClickAudio(peelSpeedMs: number, tension01 = 0.5): void {
  playDragZipSfx(peelSpeedMs, tension01);
}

/**
 * Subtle reel-drag micro-feedback triggered ONLY when the player is actively reeling
 * and the fish pulls hard enough to slip the reel drag clutch.
 */
export function triggerDragMicroFeedback(
  peelSpeedMs: number,
  sensitivityFactor = 0.8,
  tension01 = 0.5
): void {
  playDragClickAudio(peelSpeedMs, tension01);
  if (isPriorityHapticActive()) return;
  const intensity01 = Math.min(1, Math.max(0.15, peelSpeedMs / 3.2));
  const sens = Math.max(0.3, Math.min(1.0, sensitivityFactor));
  if (isNative()) {
    // Ultra-crisp subtle clutch micro-tick (feels like a fine clicking spool!)
    const i = (0.06 + intensity01 * 0.11) * sens;
    coreTransient(i, 0.92, ImpactStyle.Light);
  } else {
    vibrate(6);
  }
}

export function triggerCastCancelHaptic(): void {
  if (isNative()) {
    coreTransient(0.28, 0.55, ImpactStyle.Light);
  } else {
    vibrate([16, 28, 12]);
  }
  playTone(240, 45, 'sine', 0.04, 150);
}

/**
 * Gentle underwater vibration feedback when reeling in hardbaits and spoons.
 * Deliberately much softer than fish bites (0.34–1.0) and bottom taps (0.12–0.62)
 * so strikes and structure contact always stand out clearly.
 */
export type LureWobbleStyle = 'none' | 'crank' | 'vib' | 'minnow' | 'spoon';

/**
 * Tactile lure retrieve vibration.
 * For subsurface hardbaits ('crank' | 'vib' | 'minnow'), alternates asymmetric
 * CoreHaptics waves (warmer left bill-catch vs crisper right counter-turn) with
 * gentle water-resistance swell so a single motor reads like a side-to-side wobble.
 */
export function triggerLureVibrationHaptic(
  category: 'hardbait' | 'spoon',
  intensity01: number,
  sharpness01: number,
  sensitivityFactor = 0.8,
  opts?: { wobbleStyle?: LureWobbleStyle; wobblePhase?: number }
): void {
  if (isPriorityHapticActive()) return;
  const sens = Math.max(0.22, Math.min(1.0, sensitivityFactor));
  const i01 = clamp01(intensity01);
  const s01 = clamp01(sharpness01);
  const style: LureWobbleStyle = opts?.wobbleStyle ?? (category === 'spoon' ? 'spoon' : 'none');

  if (
    category === 'hardbait' &&
    (style === 'crank' || style === 'vib' || style === 'minnow')
  ) {
    const phase = opts?.wobblePhase ?? 0;
    const isLeft = phase % 2 === 0;
    const swell = 0.88 + 0.14 * Math.sin(phase * 0.65);
    const baseSharp = 0.18 + s01 * 0.46;

    let baseI: number;
    let leftTailMs: number;
    let rightTailMs: number;
    if (style === 'crank') {
      baseI = Math.min(0.30, (0.11 + i01 * 0.17) * sens * swell);
      leftTailMs = 54;
      rightTailMs = 40;
    } else if (style === 'vib') {
      baseI = Math.min(0.29, (0.10 + i01 * 0.16) * sens * swell);
      leftTailMs = 34;
      rightTailMs = 26;
    } else {
      baseI = Math.min(0.25, (0.08 + i01 * 0.14) * sens * swell);
      leftTailMs = 46;
      rightTailMs = 36;
    }

    const fallbackWobble = () => {
      if (isLeft || i01 <= 0.45) {
        Haptics.selectionChanged().catch(() => nativeImpact(ImpactStyle.Light));
      } else {
        nativeImpact(ImpactStyle.Light);
      }
    };

    if (canUseCoreHaptics()) {
      const events: CoreHapticsEventSpec[] = isLeft
        ? [
            {
              type: 'transient',
              timeMs: 0,
              intensity: baseI * 0.72,
              sharpness: clamp01(baseSharp - 0.14),
            },
            {
              type: 'continuous',
              timeMs: 12,
              durationMs: leftTailMs,
              intensity: Math.min(0.32, baseI * 1.06),
              sharpness: clamp01(baseSharp - 0.12),
            },
          ]
        : [
            {
              type: 'transient',
              timeMs: 0,
              intensity: baseI * 0.96,
              sharpness: clamp01(baseSharp + 0.16),
            },
            {
              type: 'continuous',
              timeMs: 10,
              durationMs: rightTailMs,
              intensity: baseI * 0.86,
              sharpness: clamp01(baseSharp + 0.10),
            },
          ];
      corePattern(events, fallbackWobble);
    } else if (isNative()) {
      fallbackWobble();
    } else {
      const dA = Math.max(6, Math.min(12, Math.round((6 + i01 * 6) * sens)));
      const dB = Math.max(5, Math.min(10, Math.round((5 + i01 * 4) * sens)));
      vibrate(isLeft ? [dA, 14, dB] : [dB, 14, dA]);
    }
    return;
  }

  if (canUseCoreHaptics()) {
    const intensity = (0.045 + i01 * 0.115) * sens;
    const sharpness = 0.18 + s01 * 0.44;
    const durationMs = category === 'spoon' ? 58 : 42;
    coreContinuous(intensity, sharpness, durationMs);
  } else if (isNative()) {
    Haptics.selectionChanged().catch(() => {});
  } else {
    vibrate(Math.max(4, Math.min(11, Math.round((4 + i01 * 7) * sens))));
  }
}

export function triggerJigFlickHaptic(strength: number, sensitivityFactor = 0.8): void {
  if (isPriorityHapticActive()) return;
  const s = Math.max(0.2, Math.min(1.5, strength));
  const sens = Math.max(0.25, Math.min(1.0, sensitivityFactor));
  if (isNative()) {
    const intensity = (0.14 + (s / 1.5) * 0.34) * sens;
    coreTransient(intensity, 0.72 * (0.5 + sens * 0.5), s > 1.0 ? ImpactStyle.Medium : ImpactStyle.Light);
  } else {
    const ms = Math.round(10 + Math.min(1.2, strength) * 14);
    vibrate(ms);
  }
}

export function triggerSplashHaptic(weightG: number, distanceFactor = 0.85): void {
  const wNorm = Math.min(1, Math.sqrt(Math.max(0.2, weightG)) / 7.5);
  const dist = Math.max(0.25, Math.min(1.0, distanceFactor));
  if (isNative()) {
    const intensity = (0.14 + wNorm * 0.42) * dist;
    coreTransient(intensity, 0.18, weightG >= 18 ? ImpactStyle.Medium : ImpactStyle.Light);
  } else {
    const ms = Math.min(72, Math.max(16, Math.round((15 + weightG * 0.72) * dist)));
    vibrate(ms);
  }
  playSplashSfx(weightG, false);
}

/**
 * Jig bottom-tap haptic:
 * - Cheapest budget rods (canFeelBottomTap = false) produce ZERO bottom-tap haptic!
 * - Scales with jig weight, rod/reel/braid sensitivity, and distance from angler!
 */
export function triggerBottomTapHaptic(
  weightG = 5,
  sensitivityFactor = 0.8,
  canFeelBottomTap = true
): void {
  if (!canFeelBottomTap || isPriorityHapticActive()) {
    // Budget rod cannot telegraph bottom contact via haptics!
    return;
  }
  const wNorm = Math.min(1, Math.sqrt(Math.max(0.2, weightG)) / 7.5);
  const sens = Math.max(0.18, Math.min(1.0, sensitivityFactor));
  if (isNative()) {
    const intensity = (0.12 + wNorm * 0.5) * sens;
    const sharpness = 0.22 + sens * 0.38;
    coreTransient(intensity, sharpness, weightG >= 14 && sens > 0.65 ? ImpactStyle.Medium : ImpactStyle.Light);
  } else {
    const ms = Math.min(
      42,
      Math.max(10, Math.round((14 + Math.sqrt(Math.max(0.2, weightG)) * 4.5) * sens))
    );
    vibrate(ms);
  }
  playTone(125, 50, 'sine', 0.05, 70);
}

export function triggerSnapHaptic(): void {
  reservePriorityHaptic(220);
  if (isNative()) {
    corePattern(
      [
        { type: 'transient', timeMs: 0, intensity: 1.0, sharpness: 1.0 },
        { type: 'continuous', timeMs: 35, durationMs: 150, intensity: 0.85, sharpness: 0.25 },
      ],
      () => {
        nativeNotification(NotificationType.Error);
        setTimeout(() => nativeImpact(ImpactStyle.Heavy), 90);
      }
    );
  } else {
    vibrate([170, 45, 210]);
  }
  playLineSnapSfx();
}

export function triggerCatchHaptic(): void {
  if (isNative()) {
    corePattern(
      [
        { type: 'transient', timeMs: 0, intensity: 0.45, sharpness: 0.75 },
        { type: 'transient', timeMs: 95, intensity: 0.75, sharpness: 0.85 },
      ],
      () => {
        nativeNotification(NotificationType.Success);
      }
    );
  } else {
    vibrate([55, 35, 55, 35, 130]);
  }
}

export type HapticsDiagnosticTestId =
  | 'web_vibrate_long'
  | 'web_vibrate_pattern'
  | 'cap_vibrate_250'
  | 'cap_impact_heavy'
  | 'core_continuous_max'
  | 'core_transient_strong'
  | 'core_transient_nibble'
  | 'core_pattern_bite';

export interface HapticsCapabilityProbe {
  isNative: boolean;
  platform: string;
  hasNavigatorVibrate: boolean;
  hasCoreHapticsPlugin: boolean;
  hasCapHapticsPlugin: boolean;
  coreSupported: boolean | null;
  coreSupportedErr?: string;
  corePrepared: boolean | null;
  corePreparedErr?: string;
  androidSdkInt?: number;
  hasAmplitudeControl?: boolean;
  vibratorCount?: number;
  hapticFeedbackEnabled?: number;
  ringerMode?: number;
}

export interface HapticsRawTestResult {
  ok: boolean;
  result: string;
  error?: string;
  durationMs: number;
}

function getPlatformSafe(): string {
  try {
    return Capacitor.getPlatform();
  } catch {
    return 'web';
  }
}

function isPluginAvailableSafe(name: string): boolean {
  try {
    return Capacitor.isPluginAvailable(name);
  } catch {
    return false;
  }
}

export interface NativeAppInfo {
  nativeVersionCode: number;
  nativeVersionName: string;
  versionName?: string;
  androidId?: string;
}

export async function getNativeAppInfo(): Promise<NativeAppInfo | null> {
  if (!isNative()) return null;
  try {
    const info = await CoreHaptics.getAppInfo();
    if (!info || typeof info.nativeVersionCode !== 'number') return null;
    return info;
  } catch {
    return null;
  }
}

export async function openExternalUrlNative(url: string): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const res = await CoreHaptics.openExternalUrl({ url });
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export async function probeHapticsCapabilities(): Promise<HapticsCapabilityProbe> {
  const native = isNative();
  const platform = getPlatformSafe();
  const hasNavigatorVibrate =
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const hasCoreHapticsPlugin = isPluginAvailableSafe('CoreHaptics');
  const hasCapHapticsPlugin = isPluginAvailableSafe('Haptics');

  let coreSupported: boolean | null = null;
  let coreSupportedErr: string | undefined;
  let corePrepared: boolean | null = null;
  let corePreparedErr: string | undefined;
  let androidSdkInt: number | undefined;
  let hasAmplitudeControl: boolean | undefined;
  let vibratorCount: number | undefined;
  let hapticFeedbackEnabled: number | undefined;
  let ringerMode: number | undefined;

  if (native && hasCoreHapticsPlugin) {
    try {
      const res = await CoreHaptics.isSupported();
      coreSupported = Boolean(res?.supported);
      if (typeof res?.sdkInt === 'number') androidSdkInt = res.sdkInt;
      if (typeof res?.hasAmplitudeControl === 'boolean') {
        hasAmplitudeControl = res.hasAmplitudeControl;
      }
      if (typeof res?.vibratorCount === 'number') vibratorCount = res.vibratorCount;
      if (typeof res?.hapticFeedbackEnabled === 'number') {
        hapticFeedbackEnabled = res.hapticFeedbackEnabled;
      }
      if (typeof res?.ringerMode === 'number') ringerMode = res.ringerMode;
    } catch (err) {
      coreSupported = false;
      coreSupportedErr = err instanceof Error ? err.message : String(err);
    }
    try {
      const res = await CoreHaptics.prepare();
      corePrepared = Boolean(res?.ready);
      coreHapticsAvailable = corePrepared;
    } catch (err) {
      corePrepared = false;
      corePreparedErr = err instanceof Error ? err.message : String(err);
    }
  }

  return {
    isNative: native,
    platform,
    hasNavigatorVibrate,
    hasCoreHapticsPlugin,
    hasCapHapticsPlugin,
    coreSupported,
    coreSupportedErr,
    corePrepared,
    corePreparedErr,
    ...(androidSdkInt !== undefined ? { androidSdkInt } : {}),
    ...(hasAmplitudeControl !== undefined ? { hasAmplitudeControl } : {}),
    ...(vibratorCount !== undefined ? { vibratorCount } : {}),
    ...(hapticFeedbackEnabled !== undefined ? { hapticFeedbackEnabled } : {}),
    ...(ringerMode !== undefined ? { ringerMode } : {}),
  };
}

export async function runRawDiagnosticTest(
  testId: HapticsDiagnosticTestId
): Promise<HapticsRawTestResult> {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const elapsed = () =>
    Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 10) /
    10;

  try {
    switch (testId) {
      case 'web_vibrate_long': {
        if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
          return { ok: false, result: 'navigator.vibrate not available', durationMs: elapsed() };
        }
        const ret = navigator.vibrate(250);
        return {
          ok: Boolean(ret),
          result: `navigator.vibrate(250) returned ${String(ret)}`,
          durationMs: elapsed(),
        };
      }
      case 'web_vibrate_pattern': {
        if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
          return { ok: false, result: 'navigator.vibrate not available', durationMs: elapsed() };
        }
        const ret = navigator.vibrate([80, 50, 80, 50, 120]);
        return {
          ok: Boolean(ret),
          result: `navigator.vibrate([80,50,80,50,120]) returned ${String(ret)}`,
          durationMs: elapsed(),
        };
      }
      case 'cap_vibrate_250': {
        if (!isNative()) {
          return { ok: false, result: 'Skipped (native app only)', durationMs: elapsed() };
        }
        await Haptics.vibrate({ duration: 250 });
        return { ok: true, result: 'Haptics.vibrate(250ms) resolved', durationMs: elapsed() };
      }
      case 'cap_impact_heavy': {
        if (!isNative()) {
          return { ok: false, result: 'Skipped (native app only)', durationMs: elapsed() };
        }
        await Haptics.impact({ style: ImpactStyle.Heavy });
        return { ok: true, result: 'Haptics.impact(HEAVY) resolved', durationMs: elapsed() };
      }
      case 'core_continuous_max': {
        if (!isNative()) {
          return { ok: false, result: 'Skipped (native app only)', durationMs: elapsed() };
        }
        const res = await CoreHaptics.continuous({
          intensity: 1.0,
          sharpness: 0.2,
          durationMs: 250,
        });
        return {
          ok: Boolean(res?.played),
          result: `CoreHaptics.continuous(1.0, 250ms) -> played: ${String(res?.played)}`,
          durationMs: elapsed(),
        };
      }
      case 'core_transient_strong': {
        if (!isNative()) {
          return { ok: false, result: 'Skipped (native app only)', durationMs: elapsed() };
        }
        const res = await invokeCoreTransient(1.0, 0.0);
        return {
          ok: Boolean(res?.played),
          result: `CoreHaptics.${getPlatformSafe() === 'android' ? 'playTransient' : 'transient'}(1.0, 0.0) -> played: ${String(res?.played)}`,
          durationMs: elapsed(),
        };
      }
      case 'core_transient_nibble': {
        if (!isNative()) {
          return { ok: false, result: 'Skipped (native app only)', durationMs: elapsed() };
        }
        const res = await invokeCoreTransient(0.25, 0.85);
        return {
          ok: Boolean(res?.played),
          result: `CoreHaptics.${getPlatformSafe() === 'android' ? 'playTransient' : 'transient'}(0.25, 0.85) -> played: ${String(res?.played)}`,
          durationMs: elapsed(),
        };
      }
      case 'core_pattern_bite': {
        if (!isNative()) {
          return { ok: false, result: 'Skipped (native app only)', durationMs: elapsed() };
        }
        const res = await CoreHaptics.pattern({
          events: [
            { type: 'transient', timeMs: 0, intensity: 0.9, sharpness: 0.7 },
            { type: 'transient', timeMs: 75, intensity: 1.0, sharpness: 0.6 },
            {
              type: 'continuous',
              timeMs: 145,
              durationMs: 140,
              intensity: 0.85,
              sharpness: 0.3,
            },
          ],
        });
        return {
          ok: Boolean(res?.played),
          result: `CoreHaptics.pattern(3-pulse bite) -> played: ${String(res?.played)}`,
          durationMs: elapsed(),
        };
      }
      default:
        return { ok: false, result: `Unknown test: ${String(testId)}`, durationMs: elapsed() };
    }
  } catch (err) {
    return {
      ok: false,
      result: 'Threw error',
      error: err instanceof Error ? err.message : String(err),
      durationMs: elapsed(),
    };
  }
}
