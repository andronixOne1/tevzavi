import { Capacitor } from '@capacitor/core';
import { ANDROID_APK_DOWNLOAD_URL } from './appInstall';
import {
  downloadAndInstallAndroidApk,
  getNativeAppInfo,
  type ApkDownloadProgress,
} from './haptics';

declare const __APP_BUILD_ID__: string;

export const REQUIRED_ANDROID_VERSION_CODE = 2;
export const REQUIRED_ANDROID_VERSION_NAME = '1.2.0';

const DEVICE_ID_STORAGE_KEY = 'tevzavi_device_id_v1';

interface RemoteVersionJson {
  webBuildId?: string;
  requiredAndroidVersionCode?: number;
  requiredAndroidVersionName?: string;
}

export interface UpdateRequirement {
  kind: 'android_apk' | 'web_reload';
  canNativeAutoInstall: boolean;
  currentVersion: string;
  latestVersion: string;
  apkUrl: string;
}

function getPlatformSafe(): string {
  try {
    return Capacitor.getPlatform();
  } catch {
    return 'web';
  }
}

function generateFallbackUuid(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fallback below
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Returns a stable device ID for binding usernames to a phone:
 * - Android native APK v2+: hardware-scoped ANDROID_ID (`and_<id>`) that survives uninstalls!
 * - Web / iOS: persistent UUID stored in localStorage (`web_<uuid>`).
 */
export async function getOrCreateDeviceId(): Promise<string> {
  if (getPlatformSafe() === 'android') {
    const info = await getNativeAppInfo();
    if (info?.androidId && info.androidId.trim().length > 0) {
      const bound = `and_${info.androidId.trim()}`;
      try {
        localStorage.setItem(DEVICE_ID_STORAGE_KEY, bound);
      } catch {
        // Ignore storage errors
      }
      return bound;
    }
  }
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim().length >= 6) {
      return existing.trim();
    }
  } catch {
    // Ignore storage errors
  }
  const fresh = `web_${generateFallbackUuid()}`;
  try {
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, fresh);
  } catch {
    // Ignore storage errors
  }
  return fresh;
}

/**
 * Checks whether the current Android APK or live web bundle is outdated.
 * Returns null if up to date (or during local dev server).
 */
export async function checkAppUpdateStatus(): Promise<UpdateRequirement | null> {
  const platform = getPlatformSafe();
  const localBuildId = typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__ : 'dev';

  let remote: RemoteVersionJson | null = null;
  if (localBuildId !== 'dev' && typeof fetch === 'function') {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        remote = (await res.json()) as RemoteVersionJson;
      }
    } catch {
      // Offline or unreachable — don't lock the player out on transient network errors
    }
  }

  const requiredAndroidCode =
    remote?.requiredAndroidVersionCode && remote.requiredAndroidVersionCode > 0
      ? remote.requiredAndroidVersionCode
      : REQUIRED_ANDROID_VERSION_CODE;
  const requiredAndroidName = remote?.requiredAndroidVersionName || REQUIRED_ANDROID_VERSION_NAME;

  // 1. Check installed Android APK version (strictly gated to native Android only!)
  if (platform === 'android') {
    const info = await getNativeAppInfo();
    const installedCode = info?.nativeVersionCode ?? 1;
    if (installedCode < requiredAndroidCode) {
      return {
        kind: 'android_apk',
        canNativeAutoInstall: installedCode >= 2,
        currentVersion: info?.nativeVersionName ?? info?.versionName ?? '1.0.0',
        latestVersion: requiredAndroidName,
        apkUrl: ANDROID_APK_DOWNLOAD_URL,
      };
    }
  }

  // 2. Check live web bundle version (web, iOS, and Android APK live shell)
  if (
    localBuildId !== 'dev' &&
    remote?.webBuildId &&
    remote.webBuildId !== 'dev' &&
    remote.webBuildId !== localBuildId
  ) {
    return {
      kind: 'web_reload',
      canNativeAutoInstall: true,
      currentVersion: localBuildId,
      latestVersion: requiredAndroidName,
      apkUrl: ANDROID_APK_DOWNLOAD_URL,
    };
  }

  return null;
}

export async function runAutoUpdate(
  req: UpdateRequirement,
  onProgress?: (progress: ApkDownloadProgress) => void
): Promise<{ status: 'reloading' | 'installer_launched' | 'needs_permission' | 'opened_browser' | 'error'; error?: string }> {
  if (req.kind === 'web_reload') {
    try {
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
    } catch {
      // Proceed to reload anyway
    }
    window.location.reload();
    return { status: 'reloading' };
  }

  // Android APK update
  if (req.canNativeAutoInstall) {
    return await downloadAndInstallAndroidApk(req.apkUrl, onProgress);
  }

  // Legacy APK (v1): open APK download directly in system browser
  try {
    const win = window.open(req.apkUrl, '_system');
    if (!win) {
      window.location.href = req.apkUrl;
    }
  } catch {
    window.location.href = req.apkUrl;
  }
  return { status: 'opened_browser' };
}
