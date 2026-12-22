import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import './index.css'
import App from './App.tsx'

// Prevent iOS/browser text selection & long-press copy callouts across the game UI
document.addEventListener('selectstart', (e) => {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
    e.preventDefault();
  }
});
document.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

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
    <App />
  </StrictMode>,
)
