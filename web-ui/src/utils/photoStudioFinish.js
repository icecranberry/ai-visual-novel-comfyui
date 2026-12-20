import { msg } from '../i18n/index.js'

// Shared deterministic renderer; the backend uses the same effects for automatic finishing.
export { STUDIO_FRAMES, STUDIO_FILTERS, defaultFinishRecipe, normalizeStudioFrame, normalizeStudioFilter, studioFilterLayers, studioFinishLayout, renderStudioFinish } from '../../../agent-core/src/shared/photoStudioFinishRenderer.js'

function finishError(displayMessage) {
  return Object.assign(new Error(displayMessage()), { displayMessage })
}

export function loadFinishImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(finishError(() => msg('image.readError', '读取图片失败')))
    image.src = url
  })
}

export function finishBlob(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(finishError(() => msg('image.saveError', '保存失败'))), 'image/png'))
}
export async function downloadStudioFinish(blob, filename) {
  const bridge = window.AndroidBridge
  if (bridge && typeof bridge.saveImage === 'function') {
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error(msg('image.readError', '读取图片失败'))); reader.readAsDataURL(blob)
    })
    const result = bridge.saveImage(filename, data)
    if (result === 'permission_pending') return msg('image.permission', '已请求相册权限，授权后将自动保存')
    if (result !== 'ok') throw new Error(msg('image.saveError', '保存失败') + (result ? ': ' + result : ''))
    return msg('image.album', '已保存到相册「Linshe Global」')
  }
  const url = URL.createObjectURL(blob), link = document.createElement('a')
  link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  return msg('image.downloaded', '已开始下载')
}
