import { computed } from 'vue'
import { locale } from './index.js'
import { uiText } from './display.js'
import { useCatalogTerms } from './catalogs.js'
import outlets from './catalogs/media/zh-CN.json'

// Names and section titles are editable. Match the seeded outlet as well as
// the original field before substituting a translation for display.
function sourceOf(item) {
  if (!item) return
  const name = item.outlet_name ?? item.name
  const original = outlets[(item.outlet_id ?? item.id) - 1]
  if (original && original.name === name) return original
  return outlets.find(entry => entry.name === name && entry.tagline === item.tagline)
}

export function useMediaText(active) {
  const term = useCatalogTerms('media', active)
  function outletName(item) {
    const raw = item?.outlet_name ?? item?.name
    return sourceOf(item) ? term(raw) : raw
  }
  function tagline(item) {
    return item?.tagline && sourceOf(item)?.tagline === item.tagline ? term(item.tagline) : item?.tagline
  }
  function boardName(outlet, board) {
    const raw = board?.name ?? outlet?.board_name
    return sourceOf(outlet)?.boards.includes(raw) ? term(raw) : raw
  }
  return { outletName, tagline, boardName }
}

// Translate only errors from the media API's own validation. Preserve provider
// messages verbatim, even if they contain UI terms or arbitrary user text.
const knownErrors = new Set([
  '内容不存在',
  '这条内容不是门户结构',
  '找不到这个板块',
  '板块在生成期间被移除了，请刷新',
  '模型没产出可用的正文块，请重试',
  'LLM 未返回 JSON',
  '这条内容没有生图提示词，无法重新生图',
  '没有选中任何内容',
  '未获取到正文，请重试',
  '生成失败，请重试',
  '同名媒体已存在',
  '媒体不存在',
  '媒体名称不能为空',
  '媒体提示词不能为空',
  '板块名称不能为空',
  '板块名称不能重复',
  '板块不存在',
  '板块最多12个，名称需为1至16字，定位不超过60字',
  '栏目草稿必须包含4个板块，请重新生成',
  '板块名称重复，请重新生成',
  '栏目草稿格式不正确，请重新生成',
  '请填写1至2000字的栏目想法',
  '媒体类型无效',
  '媒体类型必须为社交平台或数字报刊',
  '头像已移出，取消替换',
  '头像不存在',
  '头像正在生成，请稍候',
  '头像数量必须为10至50之间的整数',
  '画师串最多2000字',
  '生成方向最多2000字',
  'ComfyUI 未返回图片',
])

export function mediaError(message) {
  if (knownErrors.has(message)) return uiText(message)
  const limit = /^一次最多处理 (\d+) 条$/.exec(message)?.[1]
  if (limit) return uiText('一次最多处理 {0} 条', [limit])
  const field = /^栏目草稿的(名称|图标|介绍|编辑风格|板块名称|板块定位)缺失或过长，请重新生成$/.exec(message)?.[1]
  return field ? uiText('栏目草稿的{0}缺失或过长，请重新生成', [uiText(field)]) : message
}
const countFormat = computed(() => new Intl.NumberFormat(locale.value, {
  notation: 'compact', maximumFractionDigits: 1,
}))
export function mediaCount(n) {
  const value = Number(n) || 0
  return value >= 10000 ? countFormat.value.format(value) : String(value)
}

export function mediaInterval(value, unit) {
  return new Intl.NumberFormat(locale.value, {
    style: 'unit', unit, unitDisplay: 'short', maximumFractionDigits: 1,
  }).format(value)
}
