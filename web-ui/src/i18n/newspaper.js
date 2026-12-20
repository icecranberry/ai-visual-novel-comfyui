import { computed } from 'vue'
import { locale } from './index.js'
import { uiText } from './display.js'

const short = computed(() => new Intl.DateTimeFormat(locale.value, { month: 'numeric', day: 'numeric', timeZone: 'UTC' }))
const full = computed(() => new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric', weekday: 'short', timeZone: 'UTC' }))
const issue = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeZone: 'UTC' }))

export function paperDate(day, format = full) {
  if (!day) return ''
  const date = new Date(day + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) ? format.value.format(date) : day
}

export function issueDate(day) {
  return paperDate(day, issue)
}

export function issueLabel(paper, today = false) {
  if (!paper) return ''
  return uiText('第{0}期 · {1}', [paper.edition, today ? uiText('今天') : paperDate(paper.publish_date, short)])
}

export function paperName(paper) {
  const name = paper?.name
  return !name || name === '邻舍日报' ? uiText('邻舍日报') : name
}

const sections = new Set(['市集', '民生', '邻里', '天气', '公告', '奇闻', '闲谈'])
export function paperSection(category) {
  return sections.has(category) ? uiText(category) : category
}
