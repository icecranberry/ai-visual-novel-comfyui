import { uiText } from './display.js'

// Recovery records can survive a reload or a language change. Only translate
// application-owned status messages, never the user's text or a partial reply.
const chatErrors = new Set([
  '回应中断，已保留收到的内容', '上次回应中断，可以重试', '连接中断，已保留收到的内容',
  '回应中断，可以重试', '连接断开，请重试', '没有收到完整回应，请稍后重试',
  '回应失败，请稍后重试', '发送失败，请重试',
])
export function chatFailureText(error) {
  return chatErrors.has(error) ? uiText(error) : error
}
