import { getSfxEnabled } from './audioManager';
import type { ItemRarity } from '../data/rpgItems';

let sfxCtx: AudioContext | null = null;
let cachedNoiseBuf: AudioBuffer | null = null;

function getSfxContext(): AudioContext | null {
  if (!getSfxEnabled() || typeof window === 'undefined') return null;
  if (!sfxCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      sfxCtx = new Ctx();
    }
  }
  if (sfxCtx && sfxCtx.state === 'suspended') {
    sfxCtx.resume().catch(() => {});
  }
  return sfxCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuf && cachedNoiseBuf.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuf;
  }
  const len = Math.floor(ctx.sampleRate * 1.2);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuf = buf;
  return buf;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  durS: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  endFreq?: number,
  delayS = 0
): void {
  const t0 = ctx.currentTime + delayS;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), t0 + durS);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.012, durS * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durS);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + durS + 0.02);
}

function playNoiseBurst(
  ctx: AudioContext,
  durS: number,
  filterType: BiquadFilterType,
  freqStart: number,
  freqEnd: number,
  q = 1.2,
  gainPeak = 0.08,
  delayS = 0
): void {
  const t0 = ctx.currentTime + delayS;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.setValueAtTime(q, t0);
  filter.frequency.setValueAtTime(Math.max(40, freqStart), t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + durS);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.015, durS * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durS);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + durS + 0.02);
}

// === UI SFX ===

export function playUiClickSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playTone(ctx, 560, 0.045, 'triangle', 0.032, 340);
  } catch {
    // ignore
  }
}

export function playEquipSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playTone(ctx, 320, 0.06, 'triangle', 0.055, 480, 0);
    playTone(ctx, 640, 0.08, 'sine', 0.045, 760, 0.045);
  } catch {
    // ignore
  }
}

export function playPresetSwitchSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playTone(ctx, 392, 0.065, 'triangle', 0.05, 587, 0);
    playTone(ctx, 784, 0.11, 'sine', 0.045, 880, 0.05);
  } catch {
    // ignore
  }
}

export function playCoinsSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playTone(ctx, 1318, 0.09, 'sine', 0.055, 1396, 0);
    playTone(ctx, 1760, 0.16, 'sine', 0.05, 1760, 0.065);
    playTone(ctx, 2093, 0.22, 'sine', 0.038, 2093, 0.12);
  } catch {
    // ignore
  }
}

export function playPurchaseSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playTone(ctx, 523.25, 0.08, 'triangle', 0.06, 523.25, 0);
    playTone(ctx, 659.25, 0.09, 'triangle', 0.06, 659.25, 0.055);
    playTone(ctx, 1046.5, 0.18, 'sine', 0.055, 1046.5, 0.11);
  } catch {
    // ignore
  }
}

export function playWorkshopInstallSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playNoiseBurst(ctx, 0.045, 'bandpass', 2200, 1100, 3.0, 0.06, 0);
    playTone(ctx, 420, 0.07, 'triangle', 0.06, 560, 0.02);
    playTone(ctx, 880, 0.12, 'sine', 0.045, 920, 0.08);
  } catch {
    // ignore
  }
}

export function playWorkshopPromoteSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      playTone(ctx, n, 0.24, idx >= 3 ? 'sine' : 'triangle', 0.06, n, idx * 0.07);
    });
  } catch {
    // ignore
  }
}

export function playLootboxShakeSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    for (let i = 0; i < 4; i++) {
      playNoiseBurst(ctx, 0.07, 'bandpass', 320 + i * 90, 180, 1.8, 0.055, i * 0.13);
      playTone(ctx, 160 + i * 35, 0.06, 'triangle', 0.04, 120, i * 0.13);
    }
  } catch {
    // ignore
  }
}

export function playLootboxRevealSfx(rarity: ItemRarity): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    if (rarity === 'mythic') {
      [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((n, i) =>
        playTone(ctx, n, 0.58, i < 2 ? 'sawtooth' : 'sine', i < 2 ? 0.042 : 0.068, n * 1.005, i * 0.068)
      );
      playNoiseBurst(ctx, 0.34, 'bandpass', 1800, 4800, 0.9, 0.055, 0.08);
    } else if (rarity === 'unique' || rarity === 'set') {
      const chord = rarity === 'set' ? [587.33, 739.99, 880, 1174.66] : [523.25, 659.25, 783.99, 1046.5, 1567.98];
      chord.forEach((n, i) => playTone(ctx, n, 0.45, 'sine', 0.065, n, i * 0.075));
      playNoiseBurst(ctx, 0.22, 'highpass', 3500, 6000, 0.8, 0.04, 0.05);
    } else if (rarity === 'rare') {
      [440, 554.37, 659.25, 880].forEach((n, i) =>
        playTone(ctx, n, 0.28, 'triangle', 0.055, n, i * 0.065)
      );
    } else if (rarity === 'uncommon') {
      [392, 493.88, 587.33].forEach((n, i) =>
        playTone(ctx, n, 0.2, 'triangle', 0.05, n, i * 0.065)
      );
    } else {
      playTone(ctx, 329.63, 0.16, 'sine', 0.045, 392, 0);
    }
  } catch {
    // ignore
  }
}

export function playErrorSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playTone(ctx, 210, 0.09, 'sawtooth', 0.035, 155, 0);
    playTone(ctx, 160, 0.14, 'triangle', 0.045, 120, 0.08);
  } catch {
    // ignore
  }
}

export function playPartyInviteSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playTone(ctx, 587.33, 0.14, 'sine', 0.06, 587.33, 0);
    playTone(ctx, 880, 0.24, 'sine', 0.06, 880, 0.11);
  } catch {
    // ignore
  }
}

export function playCountdownBeepSfx(isGo: boolean): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    if (isGo) {
      playTone(ctx, 880, 0.18, 'triangle', 0.075, 1174.66, 0);
      playTone(ctx, 1174.66, 0.28, 'sine', 0.06, 1174.66, 0.08);
    } else {
      playTone(ctx, 523.25, 0.12, 'triangle', 0.055, 523.25, 0);
    }
  } catch {
    // ignore
  }
}

// === FISHING & NATURE SFX ===

export function playCastWhooshSfx(power01 = 0.7): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    const p = Math.max(0.25, Math.min(1, power01));
    playNoiseBurst(ctx, 0.22 + p * 0.12, 'bandpass', 420, 1850 + p * 900, 1.5, 0.07 + p * 0.04, 0);
    playTone(ctx, 190, 0.18, 'sine', 0.028, 95, 0.02);
  } catch {
    // ignore
  }
}

export function playSplashSfx(weightG = 5, isHeavy = false): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    const w = Math.max(0, Math.min(1, Math.sqrt(Math.max(0.2, weightG)) / 8));
    const dur = isHeavy ? 0.38 : 0.16 + w * 0.18;
    const peak = isHeavy ? 0.11 : 0.055 + w * 0.045;
    playNoiseBurst(ctx, dur, 'bandpass', isHeavy ? 1400 : 1100, isHeavy ? 260 : 340, 0.9, peak, 0);
    playTone(ctx, (isHeavy ? 190 : 280) - w * 90, 0.12 + w * 0.06, 'sine', peak * 0.65, 85, 0);
  } catch {
    // ignore
  }
}

export function playReelTickSfx(speedLevel: 1 | 2 | 3 = 2): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    const base = speedLevel === 3 ? 1120 : speedLevel === 2 ? 920 : 760;
    playNoiseBurst(ctx, 0.022, 'bandpass', base, base * 0.7, 4.2, 0.026, 0);
    playTone(ctx, base * 0.55, 0.02, 'triangle', 0.014, base * 0.38, 0);
  } catch {
    // ignore
  }
}

export function playTopwaterPopSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playTone(ctx, 210, 0.075, 'sine', 0.07, 590, 0);
    playNoiseBurst(ctx, 0.09, 'bandpass', 1300, 520, 1.4, 0.05, 0.015);
  } catch {
    // ignore
  }
}

export function playSurfaceStrikeSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playNoiseBurst(ctx, 0.42, 'lowpass', 2400, 320, 0.9, 0.13, 0);
    playTone(ctx, 180, 0.18, 'sine', 0.11, 62, 0);
    playNoiseBurst(ctx, 0.28, 'bandpass', 900, 2100, 1.1, 0.075, 0.08);
  } catch {
    // ignore
  }
}

export function playHooksetSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playNoiseBurst(ctx, 0.1, 'bandpass', 750, 2200, 2.2, 0.065, 0);
    playTone(ctx, 280, 0.09, 'triangle', 0.06, 540, 0);
  } catch {
    // ignore
  }
}

export function playDragZipSfx(peelSpeedMs: number, tension01 = 0.5): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    const intensity = Math.min(1, peelSpeedMs / 3.5);
    const tClamped = Math.max(0, Math.min(1, tension01));
    const pitch = 940 + intensity * 460 + tClamped * 340;
    playTone(ctx, pitch, 0.022, 'square', 0.017 + intensity * 0.012, pitch * 0.96, 0);
  } catch {
    // ignore
  }
}

export function playLineSnapSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playNoiseBurst(ctx, 0.18, 'highpass', 1800, 500, 1.5, 0.12, 0);
    playTone(ctx, 145, 0.26, 'sawtooth', 0.1, 48, 0);
  } catch {
    // ignore
  }
}

export function playSnagThudSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playTone(ctx, 115, 0.14, 'triangle', 0.09, 58, 0);
    playNoiseBurst(ctx, 0.08, 'lowpass', 480, 180, 1.2, 0.055, 0);
  } catch {
    // ignore
  }
}

export function playSnagFreeSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playTone(ctx, 240, 0.08, 'sine', 0.06, 520, 0);
    playTone(ctx, 520, 0.12, 'triangle', 0.05, 680, 0.04);
  } catch {
    // ignore
  }
}

export function playFootstepSfx(): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    playNoiseBurst(ctx, 0.055, 'bandpass', 240 + Math.random() * 90, 110, 1.4, 0.026, 0);
  } catch {
    // ignore
  }
}

export function playCatchFanfareSfx(tier: 'small' | 'big' | 'trophy' | 'ambush'): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    if (tier === 'ambush') {
      [392, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((n, i) =>
        playTone(ctx, n, 0.42, 'triangle', 0.068, n, i * 0.065)
      );
    } else if (tier === 'trophy') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, i) =>
        playTone(ctx, n, 0.38, 'sine', 0.065, n, i * 0.075)
      );
    } else if (tier === 'big') {
      [440, 554.37, 659.25, 880].forEach((n, i) =>
        playTone(ctx, n, 0.28, 'triangle', 0.058, n, i * 0.07)
      );
    } else {
      [392, 523.25, 659.25].forEach((n, i) =>
        playTone(ctx, n, 0.22, 'sine', 0.052, n, i * 0.07)
      );
    }
  } catch {
    // ignore
  }
}

/**
 * Soft stereo-panned underwater thrum for subsurface hardbait wobble.
 * Alternating left/right panning reinforces the single-motor haptic swing.
 */
export function playLureWobbleSfx(
  pan: number,
  strength01: number,
  style: 'crank' | 'vib' | 'minnow'
): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  try {
    const s = Math.max(0, Math.min(1, strength01));
    const startFreq = style === 'vib' ? 165 : style === 'minnow' ? 120 : 95;
    const endFreq = style === 'vib' ? 120 : style === 'minnow' ? 88 : 68;
    const durS = style === 'vib' ? 0.045 : style === 'minnow' ? 0.056 : 0.068;
    const gainPeak = 0.012 + s * 0.018;

    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = style === 'vib' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(startFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + durS);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.01, durS * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durS);

    osc.connect(gain);
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.65, Math.min(0.65, pan)), t0);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      gain.connect(ctx.destination);
    }
    osc.start(t0);
    osc.stop(t0 + durS + 0.015);
  } catch {
    // ignore
  }
}

/**
 * Installs a lightweight global UI click listener so every interactive button, tab, and chip
 * plays a soft acoustic click without adding boilerplate to hundreds of JSX handlers.
 */
export function installGlobalUiClickSfx(): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const el = target.closest('button, [role="button"], [role="tab"]') as HTMLElement | null;
    if (!el) return;
    if ((el as HTMLButtonElement).disabled) return;
    if (el.getAttribute('aria-disabled') === 'true') return;
    if (el.dataset.sfx === 'custom' || el.closest('[data-sfx="custom"]')) return;
    if (
      el.classList.contains('primary-action-btn') ||
      el.classList.contains('ctrl-btn') ||
      el.classList.contains('hud-drag-slider')
    ) {
      return;
    }
    playUiClickSfx();
  };
  document.addEventListener('pointerdown', handler, { passive: true });
  return () => document.removeEventListener('pointerdown', handler);
}
