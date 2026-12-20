import { uiText } from './display.js'
import { expressionName, outfitLabel } from './character.js'
import { godChangeFields } from '../utils/godChangeFields.js'

// Only the fixed UI labels and status messages belong to the translation layer.
// Keep the original request, version, item labels, user text and image paths intact.
const fixedNotes = new Set([
  '已安排，尚不代表活动已经完成。',
  '奇遇已开启，请在奇遇页选择推进。',
  '吾神，该模块没有接入，不能用其他模块写工具代替操作。',
  '没有待重抠的表情立绘。',
  '具体内容已经准备好，尚未修改业务数据。请用户在变更卡中确认；模型不能代为确认。',
  '生成期间资料、服装或形象已改变，成图保留在最近图片中，没有覆盖现有形象。',
])
export const godNote = note => fixedNotes.has(note) ? uiText(note) : note

const changeTitles = new Set(['资料修改', '批量生成人格卡草稿', '确认替换人格卡', '确认批量重抠表情立绘', '批量重抠表情立绘'])
export function godWorkTitle(work, catalog, terms) {
  const title = work.title
  if (changeTitles.has(title)) return uiText(title)
  const batch = /^批量处理 (\d+) 位角色$/.exec(title)
  if (batch) return uiText('批量处理 {0} 位角色', [batch[1]])
  if (work.version && work.items.length === 1) {
    const operation = catalog?.find(t => t.name === work.items[0].name)
    if (operation?.label === title) return terms(title)
  }
  return title
}

const outfitNames = { 私服: 'casual', 居家服: 'home', 睡衣: 'sleep' }
const expressionTools = new Set(['initialize_emoji_prompts', 'generate_emoji_prompt', 'generate_emoji_image', 'generate_emoji_images'])
const itemLabels = new Set(['set_outfit_enabled', 'set_emoji_set_enabled', 'collect_item'])
const recut = '共 {0} 张。确认后以抠白前的图片为底稿，使用 IS-Net 逐张处理并替换成品，旧的手动裁切与擦除可能随之重置。缺少可用源图或处理失败时，保留原有成品。'

function fieldLabel(operation, label, index) {
  if (!index && itemLabels.has(operation)) return label
  if (expressionTools.has(operation)) return expressionName(label)
  const outfit = /^(私服|居家服|睡衣)(名称|完整外观)$/.exec(label)
  if (outfit) return uiText('{0}' + outfit[2], [outfitLabel(outfitNames[outfit[1]])])
  const date = /^(\d{4}-\d{2}-\d{2}) 的日程安排$/.exec(label)
  if (date) return uiText('{0} 的日程安排', [date[1]])
  return uiText(label)
}

function previewValues({ name }, field) {
  const { label, before, after } = field
  if (name === 'recut_expression_standings' && label === '处理范围') {
    const count = /^共 (\d+) 张。/.exec(after)?.[1]
    if (count && after === recut.replace('{0}', count)) return { after: uiText(recut, [count]) }
  }
  if (name === 'set_media_favorite' || name === 'collect_item' || name === 'set_emoji_set_enabled'
    || (name === 'set_outfit_enabled' && field.key === 'replacement-0')) {
    return { before: uiText(before), after: uiText(after) }
  }
  if (name === 'wake_character' && label === '电话叫醒') {
    const attempts = /^已尝试 (\d+) 次$/.exec(before)
    return { before: attempts ? uiText('已尝试 {0} 次', [attempts[1]]) : before, after: uiText(after) }
  }
  if ((name === 'create_world_event' && label === '将结束的旧事件')
    || (name === 'use_item' && label === '道具')
    || (name === 'set_outfit_enabled' && label === '其他启用形态')) return { after: uiText(after) }
  if (name === 'regenerate_schedule' && label === '共同生活同步') {
    const members = /^同步 (.+) 的共同睡眠注释，保留其他人的清醒活动。$/.exec(after)
    if (members) return { after: uiText('同步 {0} 的共同睡眠注释，保留其他人的清醒活动。', [members[1]]) }
  }
  if (name === 'inject_character_state') {
    const modifier = /^(.+)（原形态暂时停用）$/.exec(after)
    if (modifier && label === '生效形态') return { after: uiText('{0}（原形态暂时停用）', [modifier[1]]) }
    const status = /^(.+?)：([\s\S]+)\n持续 ([\d.]+) 小时$/.exec(after)
    if (status && label === '新的状态或外观') return { after: uiText('{0}：{1}\n持续 {2} 小时', status.slice(1)) }
  }
}

export function godDisplayFields(item) {
  return godChangeFields(item).map((field, index) => ({
    ...field,
    label: fieldLabel(item.name, field.label, index),
    ...(item.preview?.length
      ? previewValues(item, field)
      : typeof item.args?.[field.key] === 'boolean' ? { after: uiText(field.after) } : null),
  }))
}
