import { browserKey } from '../utils/browserKey.js'
import { computed, ref, watch } from 'vue'
import { createI18n } from 'vue-i18n'
import { uiText, setDisplayLanguage } from './display.js'
import { pluralRules } from './plurals.js'
import { preferredLocale, isSupportedLocale, supportedLocales } from '../../../agent-core/src/shared/locales.js'
import { productTitle } from '../../../agent-core/src/shared/globalEdition.js'
import zh from './locales/zh-CN.json'
import ja from './locales/ja.json'
import en from './locales/en.json'
import ko from './locales/ko.json'
import de from './locales/de.json'
import fr from './locales/fr.json'
import ru from './locales/ru.json'

const storageKey = browserKey('-global.ui-language.v1')
const names = { 'zh-CN': '简体中文', ja: '日本語', en: 'English', ko: '한국어', de: 'Deutsch', fr: 'Français', ru: 'Русский' }
export const languageOptions = supportedLocales.map(value => ({ value, label:names[value] }))
const normalize = value => isSupportedLocale(value) ? value : 'system'
function loadPreference() {
  try { return normalize(localStorage.getItem(storageKey)) } catch { return 'system' }
}
const systemLanguage = () => preferredLocale(globalThis.navigator?.languages ?? [globalThis.navigator?.language])
const selected = ref(loadPreference())
const system = ref(systemLanguage())
export const uiPreference = computed({
  get: () => selected.value,
  set(value) {
    selected.value = normalize(value)
    try { localStorage.setItem(storageKey, selected.value) } catch { /* works for this session */ }
  },
})
export const locale = computed(() => selected.value === 'system' ? system.value : selected.value)
const i18n = createI18n({
  legacy:false, globalInjection:false, flatJson:true, locale:locale.value, pluralRules,
  fallbackLocale: { 'zh-CN':[], default:['en','zh-CN'] },
  messages:{ 'zh-CN':zh, ja, en, ko, de, fr, ru },
})

// Shared-source calls can pass the original Chinese as the second argument.
// In templates the compiler emits only the approved key, never an arbitrary source expression.
export function msg(key, fallback = '', params = {}) {
  return i18n.global.t(key, params, { default:fallback || key })
}

export function installLanguages(app) {
  app.use(i18n)
  app.config.globalProperties.$msg = msg
  app.config.globalProperties.$ui = uiText
  let ready
  watch(locale, value => {
    ready=setDisplayLanguage(value)
    i18n.global.locale.value=value
    document.documentElement.lang=value
    document.title=productTitle(value)
  }, {immediate:true,flush:'sync'})
  // On mobile the on-screen keyboard can obscure fixed overlays without changing 100dvh.
  const viewport=window.visualViewport
  const syncViewport = () => {
    const style=document.documentElement.style
    const resized = viewport && Math.abs(viewport.scale - 1) < 0.01 && viewport.height < window.innerHeight - 48
    if (resized) {
      style.setProperty('--visible-window-height', Math.floor(viewport.height)+'px')
      style.setProperty('--visible-window-top', Math.round(viewport.offsetTop)+'px')
    } else {
      style.removeProperty('--visible-window-height')
      style.removeProperty('--visible-window-top')
    }
  }
  syncViewport()
  viewport?.addEventListener('resize',syncViewport)
  viewport?.addEventListener('scroll',syncViewport)
  const onSystem = () => { system.value=systemLanguage() }
  const onStorage = e => { if (e.key===storageKey || e.key===null) selected.value=loadPreference() }
  window.addEventListener('languagechange',onSystem)
  window.addEventListener('storage',onStorage)
  app.onUnmount(() => {
    viewport?.removeEventListener('resize',syncViewport)
    viewport?.removeEventListener('scroll',syncViewport)
    window.removeEventListener('languagechange',onSystem)
    window.removeEventListener('storage',onStorage)
  })
  return ready
}

export function characterLabel(character) {
  const name = character?.display_name
  return character?.name === 'default' && name === '默认助手' ? msg('side.assistant',name) : name
}

const clock = computed(() => new Intl.DateTimeFormat(locale.value,{hour:'2-digit',minute:'2-digit'}))
const day = computed(() => new Intl.DateTimeFormat(locale.value,{weekday:'short'}))
const shortDate = computed(() => new Intl.DateTimeFormat(locale.value,{month:'numeric',day:'numeric'}))
const relative = computed(() => new Intl.RelativeTimeFormat(locale.value,{numeric:'auto',style:'short'}))

// Divider dates use the device's calendar (including DST) and the chat clock
// supplied by extensions. No formatting is written into the message itself.
const chatDate = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'short' }))
export function chatDividerTime(date, now) {
  if (!Number.isFinite(date?.getTime()) || !Number.isFinite(now?.getTime())) return ''
  const calendar = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  const offset = (calendar(now) - calendar(date)) / 86400000
  const time = clock.value.format(date)
  if (!offset) return time
  if (offset === 1 || offset === 2) return relative.value.format(-offset, 'day') + ' ' + time
  return (offset > 0 && offset < 7 ? day : chatDate).value.format(date) + ' ' + time
}

export function sidebarTime(date, now) {
  const diff = now - date
  if (!Number.isFinite(diff)) return ''
  if (diff < 60000) return relative.value.format(0,'second')
  if (diff < 3600000) return relative.value.format(-Math.floor(diff/60000),'minute')
  if (diff < 86400000) return clock.value.format(date)
  if (diff < 259200000) return relative.value.format(-Math.floor(diff/86400000),'day')
  return (diff < 604800000 ? day : shortDate).value.format(date)
}

// Calendar fields are local wall time. Date keys used by the API never change.
export const shortWeekdays = computed(() => {
  const f = new Intl.DateTimeFormat(locale.value, { weekday: locale.value==='zh-CN'?'narrow':'short' })
  return Array.from({ length:7 }, (_, i) => f.format(new Date(2024, 0, 1+i)))
})
export const calendarMonth = computed(() => new Intl.DateTimeFormat(locale.value, { month:'short' }))
export const calendarYear = computed(() => new Intl.DateTimeFormat(locale.value, { year:'numeric' }))
export const monthHeading = computed(() => new Intl.DateTimeFormat(locale.value, { year:'numeric',month:'long' }))
export function calendarDay(date,offset) {
  return offset===0 || offset===1 ? relative.value.format(-offset,'day') : shortDate.value.format(date)
}

export function activityTime(stamp, recentDays=2) {
  if (!stamp) return ''
  const date = new Date(stamp)
  const now = new Date()
  const delta=now-date
  if (!Number.isFinite(delta)) return ''
  if (delta>=0 && delta<60000) return uiText('刚刚')
  if (delta>=0 && delta<3600000) return relative.value.format(-Math.floor(delta/60000),'minute')
  const time=clock.value.format(date)
  const today = Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())
  const offset = (today-Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())) / 86400000
  if (!offset) return time
  const label = offset>0 && offset<=recentDays ? relative.value.format(-offset,'day') : shortDate.value.format(date)
  return label+' '+time
}
