import { setSoundEnabled } from './haptics';

const MUSIC_STORAGE_KEY = 'tevzavi_music_enabled_v1';
const SFX_STORAGE_KEY = 'tevzavi_sfx_enabled_v1';
const MUSIC_TARGET_VOLUME = 0.28;

function readBoolPref(key: string, fallback = true): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === '0' || raw === 'false') return false;
    if (raw === '1' || raw === 'true') return true;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function writeBoolPref(key: string, val: boolean): void {
  try {
    localStorage.setItem(key, val ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

let musicEnabled = readBoolPref(MUSIC_STORAGE_KEY, true);
let sfxEnabled = readBoolPref(SFX_STORAGE_KEY, true);
let musicAudio: HTMLAudioElement | null = null;
let musicFadeTimer: number | null = null;
let musicUnlocked = false;
let listenersInstalled = false;

// Defer initial sync to break circular module TDZ (haptics -> soundEffects -> audioManager -> haptics) in Vite dev
queueMicrotask(() => setSoundEnabled(sfxEnabled));

function clearMusicFade(): void {
  if (musicFadeTimer !== null) {
    window.clearInterval(musicFadeTimer);
    musicFadeTimer = null;
  }
}

function getOrCreateMusicAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!musicAudio) {
    const base = import.meta.env.BASE_URL || '/';
    const el = new Audio(`${base}audio/meadows_theme.mp3`);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    musicAudio = el;
  }
  return musicAudio;
}

function fadeMusicTo(targetVol: number, durationMs = 950, pauseAtZero = false): void {
  const el = musicAudio;
  if (!el) return;
  clearMusicFade();
  const startVol = el.volume;
  const delta = targetVol - startVol;
  if (Math.abs(delta) < 0.004) {
    el.volume = Math.max(0, Math.min(1, targetVol));
    if (pauseAtZero && targetVol <= 0.001) {
      el.pause();
    }
    return;
  }
  const steps = 18;
  const stepMs = Math.max(20, Math.round(durationMs / steps));
  let step = 0;
  musicFadeTimer = window.setInterval(() => {
    step += 1;
    const t = Math.min(1, step / steps);
    const next = Math.max(0, Math.min(1, startVol + delta * t));
    el.volume = next;
    if (t >= 1) {
      clearMusicFade();
      if (pauseAtZero && targetVol <= 0.001) {
        el.pause();
      }
    }
  }, stepMs);
}

export function getMusicEnabled(): boolean {
  return musicEnabled;
}

export function getSfxEnabled(): boolean {
  return sfxEnabled;
}

export function startBackgroundMusic(): void {
  if (!musicEnabled || !musicUnlocked) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const el = getOrCreateMusicAudio();
  if (!el) return;
  if (el.paused) {
    el.volume = 0;
    el.play()
      .then(() => {
        if (musicEnabled && !document.hidden) {
          fadeMusicTo(MUSIC_TARGET_VOLUME, 1200, false);
        } else {
          el.pause();
        }
      })
      .catch(() => {
        // Autoplay policy rejected — will retry on next user gesture
      });
  } else {
    fadeMusicTo(MUSIC_TARGET_VOLUME, 700, false);
  }
}

export function setMusicEnabled(enabled: boolean): void {
  musicEnabled = enabled;
  writeBoolPref(MUSIC_STORAGE_KEY, enabled);
  if (!enabled) {
    fadeMusicTo(0, 420, true);
  } else {
    musicUnlocked = true;
    startBackgroundMusic();
  }
}

export function setSfxEnabled(enabled: boolean): void {
  sfxEnabled = enabled;
  writeBoolPref(SFX_STORAGE_KEY, enabled);
  setSoundEnabled(enabled);
}

export function ensureAudioUnlocked(): void {
  musicUnlocked = true;
  if (musicEnabled) {
    startBackgroundMusic();
  }
}

export function installAudioLifecycle(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  if (listenersInstalled) return () => {};
  listenersInstalled = true;

  const onFirstGesture = () => {
    musicUnlocked = true;
    if (musicEnabled) startBackgroundMusic();
  };
  const onVisibility = () => {
    if (document.hidden) {
      if (musicAudio && !musicAudio.paused) {
        clearMusicFade();
        musicAudio.pause();
      }
    } else if (musicEnabled && musicUnlocked) {
      startBackgroundMusic();
    }
  };

  window.addEventListener('pointerdown', onFirstGesture, { passive: true });
  window.addEventListener('keydown', onFirstGesture, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    listenersInstalled = false;
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
