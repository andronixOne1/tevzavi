import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tevzavi.fishing',
  appName: 'Tevzavi',
  webDir: 'dist',
  server: {
    url: 'https://tevzavi-fishing.onrender.com',
    cleartext: false,
    allowNavigation: ['tevzavi-fishing.onrender.com'],
  },
  ios: {
    contentInset: 'never',
    allowsLinkPreview: false,
    scrollEnabled: false,
  },
};

export default config;
