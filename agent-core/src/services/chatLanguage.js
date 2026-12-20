import { getSetting } from '../db/settings.js';
import { isSupportedLocale } from '../shared/locales.js';

// A setting applies to the whole instance, including proactive messages and retries.
// Older databases keep their original prompt unless a language is selected.
const languageNames = Object.freeze({
  'zh-CN': '简体中文', ja: '日语', en: '英语', ko: '韩语', de: '德语', fr: '法语', ru: '俄语',
});

export function selectedChatLocale() {
  const value = getSetting('chat_locale');
  return isSupportedLocale(value) ? value : null;
}

// 私聊和群聊是即时口语生成，沿用 low。只补充原有动态尾部，不添加请求或改变历史。
export function chatLanguageRule(locale) {
  if (!isSupportedLocale(locale)) return '';
  return '本轮对话语言为' + languageNames[locale] + '。角色说给用户或群成员的话、可见的动作与旁白均用这种语言自然表达，保持人设和原有的简短程度。'
    + '此设置优先于示例和人设中的默认回复语言。保留原有说话人标识、专名、原文引用、协议标记和工具参数；画面描述仍按原规范使用英文。';
}
