import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

export const ANDROID_APK_DOWNLOAD_URL =
  'https://github.com/andronixOne1/tevzavi/releases/download/android-latest/Tevzavi-Android.apk';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function getAppInstallPlatform(): {
  isNativeApp: boolean;
  isAndroid: boolean;
  isIos: boolean;
  isStandalonePwa: boolean;
} {
  let isNativeApp = false;
  try {
    isNativeApp = Capacitor.isNativePlatform();
  } catch {
    isNativeApp = false;
  }
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isNativeApp, isAndroid: false, isIos: false, isStandalonePwa: false };
  }
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isStandalonePwa =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  return { isNativeApp, isAndroid, isIos, isStandalonePwa };
}

export function usePwaInstallPrompt(): {
  canPromptPwa: boolean;
  promptPwaInstall: () => Promise<boolean>;
} {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptPwaInstall = async (): Promise<boolean> => {
    if (!deferred) return false;
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      setDeferred(null);
      return choice.outcome === 'accepted';
    } catch {
      return false;
    }
  };

  return { canPromptPwa: Boolean(deferred), promptPwaInstall };
}
