import { uiText } from './display.js'

// The server owns these built-in display names. Never translate profile names or IDs.
export function routingLabels(modules = []) {
  return modules.map(module => ({
    ...module,
    name: uiText(module.name),
    features: module.features.map(feature => ({ ...feature, name: uiText(feature.name) })),
  }))
}

// Only the original first row is seeded under this name. Other records are user data.
export function worldLabel(world) {
  return world?.id === 1 && world.sort_order === 0 && world.name === '默认世界观'
    ? uiText('默认世界观') : world?.name || ''
}

export function placementLabel(p) {
  if (!p) return '—'
  const tier = p.cacheTier === 'stable' ? uiText('稳定常驻') : p.cacheTier === 'dynamic' ? uiText('动态条目') : ''
  const requested = [uiText(p.requested), p.depth].filter(v => v != null).join(' ')
  const anchor = (p.actualAnchor || '').split(' → ').map(part => uiText(part)).join(' → ')
  const slot = [p.role, p.index ?? p.outlet].filter(v => v != null).join(' ')
  const mode = p.mode === 'inline' ? uiText('原层内') : p.mode === 'slot' ? uiText('新增槽位') : ''
  const actual = p.used === false ? uiText('未引用') : [anchor, slot, mode].filter(Boolean).join(' · ')
  return [tier, requested + ' → ' + actual, p.mapped && uiText('适配')].filter(Boolean).join(' · ')
}

// Match only diagnostics from the lorebook engine. Macro names, UIDs and regexes stay intact.
const notices = [
  [/^条目 (.+?) 格式错误$/u, "条目 {0} 格式错误"],
  [/^条目 UID 重复：(.+?)$/u, "条目 UID 重复：{0}"],
  [/^(.+?): 自动化 ID 已保留；ST Quick Reply 脚本不在邻舍执行$/u, "{0}: 自动化 ID 已保留；ST Quick Reply 脚本不在邻舍执行"],
  [/^(.+?): Outlet 名称为空，不会自动注入$/u, "{0}: Outlet 名称为空，不会自动注入"],
  [/^全局变量宏 (.+?) 依赖 ST 用户变量，已原样保留$/u, "全局变量宏 {0} 依赖 ST 用户变量，已原样保留"],
  [/^未支持的宏 (.+?) 已原样保留$/u, "未支持的宏 {0} 已原样保留"],
  [/^条目 (.+?) 的正则无效：(.+?)$/u, "条目 {0} 的正则无效：{1}"],
  [/^正文正则无效：(.+?)$/u, "正文正则无效：{0}"],
  [/^条目 (.+?) 按原位置注入动态内容，可能缩短缓存前缀$/u, "条目 {0} 按原位置注入动态内容，可能缩短缓存前缀"],
  [/^世界书未注入：(.+?)$/u, "世界书未注入：{0}"],
]

export function lorebookNotice(text) {
  for (const [pattern, source] of notices) {
    const match = pattern.exec(text)
    if (match) return uiText(source, match.slice(1))
  }
  return uiText(text)
}
