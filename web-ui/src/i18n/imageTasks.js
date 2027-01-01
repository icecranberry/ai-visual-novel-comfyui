import { uiText } from './display.js'
import { locale } from './index.js'
import { outfitProgress } from './character.js'

export function taskStage(task) {
  const progress = task?.progress
  const text = progress?.stage
  if (!text) return ''
  if (task.action === 'scene_outfits') return outfitProgress(progress)
  if (task.action !== 'moment_backfill') {
    const [, label, count = ''] = /^(.*?)(\s+(?:· )?\d+\/\d+)?$/s.exec(text)
    if (task.action === 'emoji' && progress.phase === 'prompt') {
      return label.replace(/准备提示词$/, () => uiText('准备提示词')) + count
    }
    return uiText(label) + count
  }
  if (text === '正在停止，等待当前生成完成后结束' || text === '准备补发，等待正在生成的动态完成') return uiText(text)
  const step = /^(检查日程|刷新日程) (\d+)\/(\d+) · (.+)$/s.exec(text)
  if (step) return uiText(step[1] + ' {0}/{1} · {2}', step.slice(2))
  const post = /^补发 (\d+)\/(\d+) · (.+) · (\d+)\/(\d+)$/s.exec(text)
  return post ? uiText('补发 {0}/{1} · {2} · {3}/{4}', post.slice(1)) : text
}

// Preserve provider errors and names inside the built-in progress messages.
function backfillDetails(text) {
  const detail = /^(.+?)(日程刷新失败|发帖失败)：(.*)$/s.exec(text)
  return detail ? uiText('{0}' + detail[2] + '：{1}', [detail[1], detail[3]]) : text
}

export function taskError(text) {
  const prefix = '角色卡导入失败: '
  if (text?.startsWith(prefix)) return uiText('角色卡导入失败: {0}', [uiText(text.slice(prefix.length))])
  return uiText(text)
}

export function taskResult(task) {
  const text = task.status === 'failed' ? task.error : task.result?.summary
  if (!text || locale.value === 'zh-CN') return text
  if (task.action === 'scene_outfits') {
    const saved = /^(\d+) 套服装与形象已保存$/.exec(text)
    if (saved) return uiText('{0} 套服装与形象已保存', [saved[1]])
    if (text === '服装设计不完整，未保存或开始出图') return uiText(text)
    const partial = /^服装已保存，形象完成 (\d+)\/(\d+)；(.+)。可在角色形象中单独重试失败的服装。$/s.exec(text)
    if (partial) {
      const detail = partial[3].replace(/(^|；)(私服|居家|睡衣)：/g, (_,sep,name) => (sep ? ' · ' : '') + uiText(name) + ' · ')
      return uiText('服装已保存，形象完成 {0}/{1}。可在角色形象中单独重试失败的服装。', partial.slice(1, 3)) + ' ' + detail
    }
  }
  if (task.action === 'moment_backfill') {
    const match = /^(?:已停止；)?已补发 (\d+) 条，跳过 (\d+) 位角色(?:，(\d+) 项失败)?(?:；(.+))?$/s.exec(text)
    if (match) return [
      uiText('已补发 {0} 条，跳过 {1} 位角色', match.slice(1, 3)),
      match[3] && uiText('失败项 {0}', [match[3]]),
      match[4]?.split('；').map(backfillDetails).join(' · '),
    ].filter(Boolean).join(' · ')
  }
  return taskError(text)
}

export function diaryDate(task) {
  const date = task.result?.date || task.meta?.date || ''
  const day = /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date + 'T12:00:00')
  return day && Number.isFinite(day.getTime()) ? day.toLocaleDateString(locale.value, { dateStyle: 'medium' }) : date
}
