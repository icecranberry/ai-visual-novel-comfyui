import { msg } from '../i18n/index.js'
import { uiText } from '../i18n/display.js'
import { defineMenu } from '../composables/useContextMenu.js'

// ctx: { mine, newest, laterCount, busy, cutFrom }
const cutItem = (label, when) => ({
  label,
  when: ctx => ctx.mine && when(ctx),
  enabled: ({ busy }) => !busy,
  confirm: ({ laterCount }) => ({
    get title() { return label() },
    get message() { return uiText('这条消息和之后的 {0} 条消息会被删除，相关的图片和记忆也会一起清理。', [laterCount]) },
    get okText() { return msg('common.delete') },
    danger: true,
  }),
  run: ({ cutFrom }) => cutFrom(),
})

export const messageMenu = defineMenu([
  cutItem(() => msg('chat.undoNow'), ({ newest }) => newest),
  cutItem(() => uiText('回到这里'), ({ newest }) => !newest),
])
