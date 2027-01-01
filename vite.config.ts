import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

function readAppVersionMeta() {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'))
  const appVersionSrc = fs.readFileSync(path.resolve('src/engine/appVersion.ts'), 'utf8')
  const appVersion =
    appVersionSrc.match(/export const APP_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1] ??
    pkg.version ??
    '1.0.0'
  const requiredAndroidVersionCode = Number(
    appVersionSrc.match(/export const REQUIRED_ANDROID_VERSION_CODE\s*=\s*(\d+)/)?.[1] ?? 1
  )
  const requiredAndroidVersionName =
    appVersionSrc.match(/export const REQUIRED_ANDROID_VERSION_NAME\s*=\s*['"]([^'"]+)['"]/)?.[1] ??
    '1.0.0'
  return { appVersion, requiredAndroidVersionCode, requiredAndroidVersionName }
}

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const buildId = command === 'serve' ? 'dev' : Date.now().toString(36)
  const { appVersion, requiredAndroidVersionCode, requiredAndroidVersionName } = readAppVersionMeta()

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
                appVersion,
                webBuildId: buildId,
                requiredAndroidVersionCode,
                requiredAndroidVersionName,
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
