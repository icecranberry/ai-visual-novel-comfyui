import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Build-time only. The APK's signing material never enters Git or the app bundle.
export function globalSigning() {
  const keys = ['KEYSTORE', 'STORE_PASSWORD', 'KEY_ALIAS', 'KEY_PASSWORD'].map(s => 'NEIGHBORLY_ANDROID_' + s)
  // Never mix signing material from two different configurations.
  for (const prefix of ['NEIGHBORLY_', 'LINSHE_']) {
    const values = keys.map(key => process.env[key.replace('NEIGHBORLY_', prefix)])
    if (!values.some(Boolean)) continue
    if (!values.every(Boolean) || !existsSync(values[0])) return null
    return Object.fromEntries(keys.map((key, i) => [key, i ? values[i] : resolve(values[0])]))
  }
  const source = process.env.NEIGHBORLY_CN_SOURCE || process.env.LINSHE_CN_SOURCE || fileURLToPath(new URL('../../../Generate-image-agent', import.meta.url))
  const gradle = resolve(source, 'android-shell/app/build.gradle.kts')
  const keystore = resolve(source, 'android-shell/release.keystore')
  if (!existsSync(gradle) || !existsSync(keystore)) return null
  const code = readFileSync(gradle, 'utf8')
  const fields = ['storePassword', 'keyAlias', 'keyPassword'].map(key =>
    code.match(new RegExp('^\\s*' + key + '\\s*=\\s*"([^"]+)"', 'm'))?.[1])
  if (!fields.every(Boolean)) return null
  return Object.fromEntries(keys.map((key, i) => [key, i ? fields[i - 1] : keystore]))
}
