import { uiText } from './display.js'

// Only messages produced by the local preset reader and compiler. An entry's
// name, prompt text and unknown macro are data, including when they contain UI words.
const diagnostics = new Set([
  '无法读取 JSON，请检查文件格式。',
  '请选择含 prompts 的 SillyTavern 聊天补全预设或提示词管理器导出文件',
  '预设过大（最多 4 MiB、2000 个条目）',
  '条目标识缺失或重复',
  '提示词正文必须是文本',
  'prompt_order 必须是数组',
  '排序配置缺少 order 数组',
  '排序配置 ID 缺失或重复',
  '排序条目必须含唯一 identifier 与布尔 enabled',
  '预设宏累计展开过大',
  '预设宏嵌套超过 32 层',
  '预设宏展开超过处理上限',
  '预设变量展开过大',
  '预设展开超过 2 MiB',
  '预设不存在',
  '预设已在其他窗口修改，请关闭并重新打开预设窗口后再操作',
  '预设名称须为 1–200 个字符',
  '预设 ID 无效',
  '预设文件不能超过 4 MiB',
  '存在未闭合的宏，已保留原文',
  '预设含动态或未知宏；其后提示词的前缀缓存可能随请求变化',
])

export function presetDiagnostic(text) {
  if (diagnostics.has(text)) return uiText(text)
  for (const prefix of ['未支持的宏保留原文：', '排序引用了缺失条目：']) {
    if (text?.startsWith(prefix)) return uiText(prefix + '{0}', [text.slice(prefix.length)])
  }
  return text
}

export function presetCacheInfo(warnings = []) {
  return [
    uiText('预设统一放在 system0 后，采用前缀复用的高缓存设计。首次请求建立缓存；后续相同前缀可复用，实际命中取决于提供商支持、缓存有效期及前缀是否保持一致。'),
    uiText('此处为当前草稿的模拟预览与 token 估算，不是实际缓存命中统计。角色、历史、时间或随机宏变化可能影响后续前缀的缓存复用。'),
    ...warnings.map(presetDiagnostic),
  ].join('\n')
}
