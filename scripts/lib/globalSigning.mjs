import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Build-time only. The APK's signing material never enters Git or the app bundle.
export function globalSigning() {
  const keys = ['KEYSTORE', 'STORE_PASSWORD', 'KEY_ALIAS', 'KEY_PASSWORD'].map(s => 'LINSHE_ANDROID_' + s)
  if (keys.some(key => process.env[key])) {
    if (!keys.every(key => process.env[key]) || !existsSync(process.env[keys[0]])) return null
    return Object.fromEntries(keys.map(key => [key, key === keys[0] ? resolve(process.env[key]) : process.env[key]]))
  }
  const source = process.env.LINSHE_CN_SOURCE || fileURLToPath(new URL('../../../Generate-image-agent', import.meta.url))
  const gradle = resolve(source, 'android-shell/app/build.gradle.kts')
  const keystore = resolve(source, 'android-shell/release.keystore')
  if (!existsSync(gradle) || !existsSync(keystore)) return null
  const code = readFileSync(gradle, 'utf8')
  const fields = ['storePassword', 'keyAlias', 'keyPassword'].map(key =>
    code.match(new RegExp('^\\s*' + key + '\\s*=\\s*"([^"]+)"', 'm'))?.[1])
  if (!fields.every(Boolean)) return null
  return Object.fromEntries(keys.map((key, i) => [key, i ? fields[i - 1] : keystore]))
}
