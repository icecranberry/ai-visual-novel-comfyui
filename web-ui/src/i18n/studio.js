import { uiText } from './display.js'

// Translate the studio's own capability checks. Unknown provider diagnostics
// stay intact, including custom node identifiers and model filenames.
const studioChecks = [
  '拍摄失败，已停止后续连拍',
  '照相馆使用默认 Anima 工作流，请先将图片提供商切换为 ComfyUI。',
  '当前自定义工作流不存在',
  '当前默认工作流未检测到 Anima 模型',
  '默认 Anima 暗房检查超时，请重试',
  '3D 摄影棚能力检查超时，请重试',
  '无法读取 ComfyUI 节点与模型，请检查连接',
  '请更新 ComfyUI 核心，直到原生 AnimaLLLiteApply 和 ModelPatchLoader 可用',
  'Base 工作流的采样模型连线无效',
  'Base 工作流必须使用拍摄所需的原生节点',
]
const variableChecks = [
  '未能确认停止：{0}',
  '缺少 Base 工作流 {0}',
  '未找到 {0}',
  'ComfyUI 缺少 Base 工作流模型：{0}',
  '{0} 完整性校验失败，请重新下载',
  'Base 工作流需要一个 {0} 节点',
  'Base 工作流的 {0} 模型无效',
  'Base 工作流必须使用 {0} 和标准画幅节点',
].map(label => [label, ...label.split('{0}')])

function detail(text) {
  if (studioChecks.includes(text)) return uiText(text)
  for (const [label, start, end] of variableChecks) {
    if (text.startsWith(start) && text.endsWith(end) && text.length > start.length + end.length) {
      return uiText(label, [text.slice(start.length, text.length - end.length)])
    }
  }
  return text
}

export function studioStatusDetail(text) {
  const index = typeof text === 'string' ? text.indexOf('ENOENT:') : -1
  return index >= 0 ? text.slice(index) : studioStatus(text)
}

export function studioStatus(text) {
  if (typeof text !== 'string' || !text) return ''
  for (const prefix of ['默认 Anima 暗房未就绪：', 'Base 工作流无法用于 3D 拍摄：', '能力检查失败：']) {
    if (!text.startsWith(prefix)) continue
    const cause = text.slice(prefix.length)
    if (cause === 'fetch failed') return uiText('无法连接 ComfyUI，请检查服务和地址。')
    if (prefix === '默认 Anima 暗房未就绪：' && cause.startsWith('ENOENT:') && /[\\/]制图工作流(?:-pro)?\.json/.test(cause)) {
      return uiText('找不到默认的 Anima 工作流文件。')
    }
    return uiText(prefix + '{0}', [detail(cause)])
  }
  return detail(text)
}
