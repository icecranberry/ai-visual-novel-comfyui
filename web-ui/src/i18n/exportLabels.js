import { computed } from 'vue'
import { locale, msg } from './index.js'

// Keep translated controls independent of the folder names, file format and saved preferences.
const optionKeys = {
  scopes: { liked: 'liked', all: 'all' },
  modes: { card: 'card', photo: 'photo', both: 'both' },
  qualities: { 95: 'high', 88: 'balanced', 0: 'lossless' },
  limits: { 0: 'unlimited' },
  styles: { mosaic: 'mosaic', black: 'black', white: 'white', sticker: 'stickers' },
}
const languages = {
  original: 'source', 'zh-CN': 'langZh', ja: 'langJa', en: 'langEn', ko: 'langKo',
  de: 'langDe', fr: 'langFr', ru: 'langRu', photo: 'photoLabel',
}

export function exportLabels(options) {
  return computed(() => Object.fromEntries(Object.entries(options).map(([group, choices]) => {
    return [group, choices.map(option => {
      const key = optionKeys[group]?.[option.value]
      return key ? {...option, label: msg('exporter.' + key)} : option
    })]
  })))
}

export const outputLabel = (key, original) => languages[key] ? msg('exporter.' + languages[key]) : original

// The upstream grid is Monday-first. Translate its headings without moving its cells.
export const weekdays = computed(() => {
  const weekday = new Intl.DateTimeFormat(locale.value, { weekday: 'short', timeZone:'UTC' })
  return Array.from({ length: 7 }, (_, i) => weekday.format(Date.UTC(2024, 0, 1 + i)).replace(/\.$/,''))
})
export function calendarMonth(month) {
  return new Intl.DateTimeFormat(locale.value, { year:'numeric', month:'short', timeZone:'UTC' })
    .format(new Date(month + '-01T00:00:00Z'))
}
