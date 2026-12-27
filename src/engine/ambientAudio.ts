import { getSfxEnabled } from './audioManager';

let ambCtx: AudioContext | null = null;
let waterGain: GainNode | null = null;
let windGain: GainNode | null = null;
let cricketGain: GainNode | null = null;
let running = false;

function createLoopNoise(ctx: AudioContext, seconds: number, pink: boolean): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const out = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    if (pink) {
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      out[i] = (b0 + b1 + b2 + white * 0.02) * 1.4;
    } else {
      out[i] = white;
    }
  }
  return buf;
}

export function startAmbientSoundscape(opts: { weather?: string; isNight?: boolean }): void {
  if (!getSfxEnabled() || typeof window === 'undefined') {
    stopAmbientSoundscape();
    return;
  }
  if (running) {
    updateAmbientSoundscape(opts);
    return;
  }
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    ambCtx = ambCtx ?? new Ctx();
    if (ambCtx.state === 'suspended') {
      ambCtx.resume().catch(() => {});
    }
    const ctx = ambCtx;

    // 1) Lake water lap bed (gentle pink noise + lowpass + slow LFO)
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = createLoopNoise(ctx, 4, true);
    waterSrc.loop = true;
    const waterLp = ctx.createBiquadFilter();
    waterLp.type = 'lowpass';
    waterLp.frequency.value = 340;
    waterGain = ctx.createGain();
    waterGain.gain.value = 0.028;

    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.frequency.value = 0.17;
    lfoDepth.gain.value = 0.012;
    lfo.connect(lfoDepth);
    lfoDepth.connect(waterGain.gain);
    lfo.start();

    waterSrc.connect(waterLp);
    waterLp.connect(waterGain);
    waterGain.connect(ctx.destination);
    waterSrc.start();

    // 2) Weather breeze / rain bed
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = createLoopNoise(ctx, 3, false);
    windSrc.loop = true;
    const windBp = ctx.createBiquadFilter();
    windBp.type = 'bandpass';
    windBp.frequency.value = 900;
    windBp.Q.value = 0.65;
    windGain = ctx.createGain();
    windGain.gain.value = 0.008;
    windSrc.connect(windBp);
    windBp.connect(windGain);
    windGain.connect(ctx.destination);
    windSrc.start();

    // 3) Subtle night cricket shimmer
    const cricketOsc = ctx.createOscillator();
    cricketOsc.type = 'sine';
    cricketOsc.frequency.value = 4180;
    const cLfo = ctx.createOscillator();
    const cAmp = ctx.createGain();
    cLfo.frequency.value = 6.5;
    cAmp.gain.value = 0.0018;
    cricketGain = ctx.createGain();
    cricketGain.gain.value = 0;
    cLfo.connect(cAmp);
    cAmp.connect(cricketGain.gain);
    cricketOsc.connect(cricketGain);
    cricketGain.connect(ctx.destination);
    cricketOsc.start();
    cLfo.start();

    running = true;
    updateAmbientSoundscape(opts);
  } catch {
    running = false;
  }
}

export function updateAmbientSoundscape(opts: { weather?: string; isNight?: boolean }): void {
  if (!ambCtx || !running) return;
  if (!getSfxEnabled()) {
    stopAmbientSoundscape();
    return;
  }
  const now = ambCtx.currentTime;
  const w = (opts.weather ?? '').toLowerCase();
  const isRain = w.includes('rain') || w.includes('storm');
  const isOvercast = w.includes('cloud') || w.includes('overcast');
  if (windGain) {
    windGain.gain.setTargetAtTime(isRain ? 0.042 : isOvercast ? 0.015 : 0.008, now, 0.45);
  }
  if (waterGain) {
    waterGain.gain.setTargetAtTime(isRain ? 0.036 : 0.026, now, 0.45);
  }
  if (cricketGain) {
    cricketGain.gain.setTargetAtTime(opts.isNight && !isRain ? 0.0028 : 0, now, 0.5);
  }
}

export function stopAmbientSoundscape(): void {
  if (!running) return;
  running = false;
  try {
    ambCtx?.close().catch(() => {});
  } catch {
    // ignore
  }
  ambCtx = null;
  waterGain = null;
  windGain = null;
  cricketGain = null;
}
