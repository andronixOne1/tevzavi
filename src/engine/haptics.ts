let audioCtx: AudioContext | null = null;
let soundEnabled = true;

function getAudioContext(): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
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
      // Ignore browser permission restrictions
    }
  }
}

function playTone(freq: number, durationMs: number, type: OscillatorType = 'sine', gainVal = 0.08): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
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
    vibrate([35, 55, 45]);
    playTone(520, 70, 'triangle', 0.07);
    setTimeout(() => playTone(580, 65, 'triangle', 0.06), 95);
  } else if (style === 'thump') {
    vibrate([95]);
    playTone(170, 120, 'sine', 0.13);
  } else {
    vibrate([120, 40, 150]);
    playTone(210, 140, 'sawtooth', 0.09);
  }
}

export function triggerSplashHaptic(weightG: number): void {
  const ms = Math.min(70, Math.max(15, Math.round(14 + weightG * 0.7)));
  vibrate(ms);
  playTone(280 - Math.min(140, weightG * 1.4), 95, 'sine', 0.05);
}

export function triggerBottomTapHaptic(): void {
  vibrate(18);
  playTone(125, 45, 'sine', 0.04);
}

export function triggerDragPulseHaptic(): void {
  vibrate(25);
  playTone(880, 30, 'square', 0.025);
}

export function triggerSnapHaptic(): void {
  vibrate([160, 50, 160]);
  playTone(140, 220, 'sawtooth', 0.12);
}

export function triggerCatchHaptic(): void {
  vibrate([60, 40, 60, 40, 120]);
  playTone(440, 100, 'triangle', 0.08);
  setTimeout(() => playTone(660, 140, 'triangle', 0.09), 110);
}
