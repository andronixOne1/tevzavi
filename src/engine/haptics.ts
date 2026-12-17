let audioCtx: AudioContext | null = null;
let soundEnabled = true;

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

export function unlockAudioAndHaptics(): void {
  getAudioContext();
  vibrate(15);
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function vibrate(pattern: number | number[]): void {
  if (isHapticsSupported()) {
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

export function triggerBiteHaptic(style: 'nibble' | 'thump' | 'strike'): void {
  if (style === 'nibble') {
    vibrate([24, 46, 28, 42, 36]);
    playTone(540, 55, 'triangle', 0.07);
    setTimeout(() => playTone(600, 55, 'triangle', 0.06), 75);
    setTimeout(() => playTone(640, 65, 'triangle', 0.07), 155);
  } else if (style === 'thump') {
    vibrate([98]);
    playTone(165, 130, 'sine', 0.16, 75);
  } else {
    vibrate([115, 32, 165]);
    playTone(215, 130, 'sawtooth', 0.1, 110);
    setTimeout(() => playTone(180, 150, 'sawtooth', 0.11, 90), 145);
  }
}

export function triggerHeadWiggleHaptic(weightKg: number, isBursting: boolean): void {
  const massFactor = Math.min(1, Math.cbrt(Math.max(0.1, weightKg)) / 2.2);
  if (isBursting) {
    const pulse = Math.round(22 + massFactor * 38);
    const gap = Math.round(28 + (1 - massFactor) * 18);
    vibrate([pulse, gap, Math.round(pulse * 1.15)]);
    playTone(150 - massFactor * 55, 65, 'triangle', 0.055);
  } else {
    const pulse = Math.round(14 + massFactor * 20);
    vibrate([pulse, 34, pulse]);
    playTone(210 - massFactor * 50, 45, 'sine', 0.035);
  }
}

export function triggerDragScreamHaptic(peelSpeedMs: number): void {
  const intensity = Math.min(1, peelSpeedMs / 3.5);
  const clickMs = Math.round(14 + intensity * 12);
  const gapMs = Math.round(26 - intensity * 12);
  vibrate([clickMs, gapMs, clickMs, gapMs, clickMs]);
  const pitch = 980 + intensity * 520;
  playTone(pitch, 26, 'square', 0.032);
  setTimeout(() => playTone(pitch * 1.04, 24, 'square', 0.028), clickMs + gapMs);
}

export function triggerJigFlickHaptic(strength: number): void {
  const ms = Math.round(10 + Math.min(1.2, strength) * 14);
  vibrate(ms);
}

export function triggerSplashHaptic(weightG: number): void {
  const ms = Math.min(72, Math.max(16, Math.round(15 + weightG * 0.72)));
  vibrate(ms);
  playTone(290 - Math.min(145, weightG * 1.4), 100, 'sine', 0.055, 120);
}

export function triggerBottomTapHaptic(weightG = 5): void {
  const ms = Math.min(42, Math.max(14, Math.round(14 + Math.sqrt(Math.max(0.2, weightG)) * 4.5)));
  vibrate(ms);
  playTone(125, 50, 'sine', 0.05, 70);
}

export function triggerSnapHaptic(): void {
  vibrate([170, 45, 210]);
  playTone(145, 230, 'sawtooth', 0.13, 55);
}

export function triggerCatchHaptic(): void {
  vibrate([55, 35, 55, 35, 130]);
  playTone(440, 100, 'triangle', 0.08);
  setTimeout(() => playTone(660, 150, 'triangle', 0.09), 110);
}
