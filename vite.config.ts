import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const REQUIRED_ANDROID_VERSION_CODE = 3
const REQUIRED_ANDROID_VERSION_NAME = '1.2.1'
const APP_VERSION = '1.6.30'

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const buildId = command === 'serve' ? 'dev' : Date.now().toString(36)

  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
    },
    build: {
      rolldownOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/three')) return 'three-vendor';
            if (id.includes('node_modules/firebase')) return 'firebase-vendor';
            return undefined;
          },
        },
      },
    },
    plugins: [
      react(),
      {
        name: 'emit-version-json',
        apply: 'build',
        writeBundle(options) {
          const outDir = options.dir ? path.resolve(options.dir) : path.resolve('dist')
          fs.mkdirSync(outDir, { recursive: true })
          fs.writeFileSync(
            path.join(outDir, 'version.json'),
            JSON.stringify(
              {
                appVersion: APP_VERSION,
                webBuildId: buildId,
                requiredAndroidVersionCode: REQUIRED_ANDROID_VERSION_CODE,
                requiredAndroidVersionName: REQUIRED_ANDROID_VERSION_NAME,
                builtAt: Date.now(),
              },
              null,
              2
            )
          )
        },
      },
    ],
  }
})
