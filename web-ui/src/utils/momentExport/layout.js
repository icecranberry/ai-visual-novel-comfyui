// Shared by the exporter and the standalone, offline ZIP tool.
export const archiveFolder = '无码'
export const dayPattern = /^\d{4}-\d{2}-\d{2}$/
export const imagePattern = /^[^\\/:]+\.(?:jpe?g|png)$/i
// Stable on-disk names. UI language switches must never rename a retry folder.
export const languages = Object.freeze({
  original: 'Original', 'zh-CN': '中文', ja: '日文', en: '英文', ko: '한국어',
  de: 'Deutsch', fr: 'Français', ru: 'Русский', photo: '插画',
})
