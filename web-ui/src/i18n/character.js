import { uiText } from './display.js'
import stickerKeys from './sticker-keys.json'

// Keep the scene IDs, saved outfit names and descriptions intact. Schedules
// and image generation use them even when the on-screen labels change.
const scenes = { work: '默认', casual: '私服', home: '居家', sleep: '睡衣' }

export function outfitLabel(scene, fallback = '') {
  return Object.hasOwn(scenes, scene) ? uiText(scenes[scene]) : fallback
}

export function outfitProgress(progress) {
  const stage = progress?.stage
  if (!stage) return uiText('正在准备服装与形象…')
  if (stage === '正在设计服装') return uiText(stage)
  const match = /^正在生成(私服|居家|睡衣)形象（(\d+)\/(\d+)）$/.exec(stage)
  if (!match) return stage
  return uiText('正在生成{0}形象（{1}/{2}）', [uiText(match[1]), match[2], match[3]])
}

export function sceneName(name) {
  if (name === '工装') return outfitLabel('work')
  return Object.values(scenes).includes(name) || name === '外观' ? uiText(name) : name
}

// Built-in expression names also identify image slots. Keep the original keys
// for edits and requests. An unrecognised user category is already its label.
const expressions = new Set(stickerKeys)

export function expressionName(name) {
  return expressions.has(name) ? uiText(name) : name
}

export function portraitName(slot) {
  return slot?.id === 'normal' && slot.name === '正常' ? uiText('普通表情') : expressionName(slot?.name)
}

const speechMessages = new Set([
  '请先启用语音朗读', '角色尚未配置 API 声音，已跳过', '角色尚未配置本地声音，已跳过',
  '角色的 API 参考音频已丢失', '角色的声音参考片段已丢失', '角色声音配置无效',
])

export function portraitSpeechMessage(reason) {
  return speechMessages.has(reason) ? uiText(reason) : reason
}
