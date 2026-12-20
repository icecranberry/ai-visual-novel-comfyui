// Both the picker and the server accept these tokens in the original message.
// A draft or a sent message can be opened on a device using a different locale.
export const groupMentionNames = Object.freeze({
  'zh-CN': '全体成员', ja: '全員', en: 'Everyone', ko: '전체',
  de: 'Alle', fr: 'Tous', ru: 'Все',
})
export const groupMentionAliases = Object.freeze([...Object.values(groupMentionNames), '所有人', '全员', '全体'])

// Preserve the Chinese command, including its historical no-space form. For
// international names require a whole token, not an email or a name prefix.
const legacy = /@\s*(?:全体成员|所有人|全员|全体)/u
const international = new RegExp(
  String.raw`(?:^|[\s\p{P}])@\s*(?:${Object.values(groupMentionNames).join('|')})(?![\p{L}\p{M}\p{N}_@-]|\.[\p{L}\p{N}])`, 'iu',
)

export function detectMentionAll(text) {
  const message = String(text ?? '')
  return legacy.test(message) || international.test(message)
}
