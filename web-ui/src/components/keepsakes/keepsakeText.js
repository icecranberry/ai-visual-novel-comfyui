import { computed } from 'vue'
import { locale } from '../../i18n/index.js'
import { uiText } from '../../i18n/display.js'

const labels = { drawing: '雨窗合画', letter: '收到的回信', meetup: '赴约票根', photo: '相片' }
const drawings = { cat: '挂在线上的猫', bird: '停在线上的小鸟', star: '吊着的星月' }
// The bundled calligraphy font uses full-width Cyrillic glyphs.
export const noteFont = (font, text) => /\p{Script=Cyrillic}/u.test(text) ? 'Georgia, serif' : font
const dates = computed(() => new Intl.DateTimeFormat(locale.value, { timeZone: 'UTC', dateStyle: 'medium' }))
const ticketDates = computed(() => new Intl.DateTimeFormat(locale.value, { timeZone: 'UTC', month: 'numeric', day: 'numeric' }))

export function keepsakeDate(day, ticket = false) {
  const date = new Date(day + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) ? (ticket ? ticketDates : dates).value.format(date) : day
}

export function keepsakeLabel(item) {
  return Object.hasOwn(labels, item.kind) ? uiText(labels[item.kind]) : item.label
}

export function keepsakeTitle(item) {
  if (item.kind === 'drawing' && item.title && drawings[item.motif] === item.title) return uiText(item.title)
  if (item.kind === 'letter' && item.title === '那封回信') return uiText('那封回信')
  return item.title === item.label ? keepsakeLabel(item) : item.title
}

// Only the two preset notes have translations. Leave personal messages untouched.
export function keepsakeNote(item, field) {
  const preset = item.kind === 'drawing'
    ? { reaction: '这里正好能挂一只猫。', handwriting: '下次雨天，换你画猫。' }
    : { reaction: '嗯，这份留给我们。', handwriting: '那天的事，我还记得。' }
  return item.motif === 'cat' && item.reaction === preset.reaction && (!item.opened || item.handwriting === preset.handwriting)
    ? uiText(preset[field]) : item[field]
}
