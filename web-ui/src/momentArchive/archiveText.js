import { preferredLocale } from '../../../agent-core/src/shared/locales.js'

export const language = preferredLocale(navigator.languages)
const labels = typeof __ARCHIVE_TRANSLATIONS__ === 'undefined' ? {} : __ARCHIVE_TRANSLATIONS__[language] ?? {}

export function uiText(source, params = []) {
  return (labels[source] ?? source).replace(/\{(\d+)\}/g, (_, index) => params[index] ?? '')
}
