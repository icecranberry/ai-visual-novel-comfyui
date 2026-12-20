// Locale IDs form a wire contract. Persist only these codes, never translated labels.
export const supportedLocales = Object.freeze(['zh-CN', 'ja', 'en', 'ko', 'de', 'fr', 'ru'])
export const isSupportedLocale = value => supportedLocales.includes(value)
export function preferredLocale(languages) {
  for (const language of languages ?? []) {
    const base = String(language).toLowerCase().split(/[-_]/)[0]
    const match = supportedLocales.find(locale => locale.split('-')[0] === base)
    if (match) return match
  }
  return 'en'
}
