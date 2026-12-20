import { uiText } from './display.js'
import { locale } from './index.js'

export function modList(values) {
  return values?.join(['zh-CN', 'ja'].includes(locale.value) ? '、' : ', ')
}

// Translate only the resolver's fixed diagnostics. Preserve extension-provided
// errors, identifiers, version ranges and all payloads used for approval.
export function modReason(reason) {
  if (!reason) return reason
  const dependency = /^需要启用 (\S+) (.+)$/.exec(reason)
  if (dependency) return uiText('需要启用 {0} {1}', dependency.slice(1))
  const paused = /^前置 (\S+) 已暂停$/.exec(reason)
  if (paused) return uiText('前置 {0} 已暂停', [paused[1]])
  const inactive = /^前置未启动 (\S+)$/.exec(reason)
  if (inactive) return uiText('前置未启动 {0}', [inactive[1]])
  const source = /^同 ID 的已安装包来自 (\S+)，不能跨仓库替换$/.exec(reason)
  if (source) return uiText('同 ID 的已安装包来自 {0}，不能跨仓库替换', [source[1]])
  if (['本次启动未登记代码扩展', '只在离线试装台提供模拟角色', '未启用本机开发工具',
    '正在使用本地开发文件，市场版本不会覆盖本地改动', '本机已有同 ID 的本地包，请先核对并备份，移除后再切换到工坊版',
    '等待本机授权', '启动失败，查看本机日志后再重试', '前端未加载，请检查入口并刷新',
    '包含已停止支持的旧版玩法。原包已保留，可导出、替换或卸载。'].includes(reason)) return uiText(reason)
  return reason
}
