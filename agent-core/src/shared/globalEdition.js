// Shared release identity. No credentials in this module.
export const GLOBAL_REPOSITORY = 'icecranberry/ai-visual-novel-comfyui'
// minAppVersion in game manifests targets the Chinese host API. Review this
// against VERSION at the imported CN revision whenever that API changes.
export const GAME_HOST_VERSION = '5.1.0'
export const GLOBAL_TITLE = 'Neighborly.EXE'
export function productTitle(locale) {
  return locale === 'zh-CN' ? '邻舍.EXE' : GLOBAL_TITLE
}
