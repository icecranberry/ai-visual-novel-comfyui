import { createApp } from 'vue'
import '../styles/tokens.css'
import { language, uiText } from './archiveText.js'
import ArchivePacker from './ArchivePacker.vue'

const theme = window.matchMedia('(prefers-color-scheme: dark)')
function syncTheme() {
  document.documentElement.dataset.theme = theme.matches ? 'dark' : 'warm'
}
syncTheme()
theme.addEventListener('change', syncTheme)
document.documentElement.lang = language
document.title = uiText('图片打包') + ' · ' + uiText('邻舍.EXE')
const app = createApp(ArchivePacker)
app.config.globalProperties.$ui = uiText
app.mount('#app')
