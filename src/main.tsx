import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import './index.css'
import './styles/v15.css'
import App from './App.tsx'
import { HapticsDiagnosticPage } from './components/HapticsDiagnosticPage.tsx'
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx'
import { I18nProvider } from './i18n/I18nContext.tsx'

const isHapticsDiagRoute =
  typeof window !== 'undefined' &&
  (window.location.pathname.replace(/\/+$/, '') === '/haptics-test' ||
    new URLSearchParams(window.location.search).has('haptics-test'));

// Prevent iOS/browser text selection & long-press copy callouts across the game UI
if (!isHapticsDiagRoute) {
  document.addEventListener('selectstart', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
      e.preventDefault();
    }
  });
  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });
}

// Register PWA asset-caching service worker on web browsers (skip inside native Capacitor shell)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let isNative = false;
  try {
    isNative = Capacitor.isNativePlatform();
  } catch {
    isNative = false;
  }
  if (!isNative) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <I18nProvider>
        {isHapticsDiagRoute ? <HapticsDiagnosticPage /> : <App />}
      </I18nProvider>
    </AppErrorBoundary>
  </StrictMode>,
)
