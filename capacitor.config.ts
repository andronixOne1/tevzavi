import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tevzavi.fishing',
  appName: 'Tevzavi',
  webDir: 'dist',
  server: {
    // Loads the live Render web app directly inside the native iOS wrapper,
    // so every Render deploy updates the iPhone app automatically while keeping native CoreHaptics!
    url: 'https://tevzavi-fishing.onrender.com',
    cleartext: false,
    allowNavigation: ['tevzavi-fishing.onrender.com'],
  },
  ios: {
    contentInset: 'never',
    allowsLinkPreview: false,
    scrollEnabled: false,
  },
  android: {
    allowMixedContent: false,
    // Keep false so Android WebView uses Chromium's real InputConnection (required for Georgian/IME keyboards!)
    captureInput: false,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
