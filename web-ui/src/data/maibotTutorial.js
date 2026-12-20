// MaiBot 安装教程与启动器的说明保持一致。链接和显示文案分开，语言包只提供纯文本。
import { uiText } from '../i18n/display.js'

function linkedStep(title, sentence, label, url) {
  const [before, after] = uiText(sentence).split('{0}')
  return { title, before, after, label, url }
}

export function maibotTutorial() {
  return {
    intro: uiText('MaiBot 与 SnowLuma 配合运行，让邻舍的角色在 QQ 群和私聊中接收消息并自动回复。'),
    steps: [
      linkedStep(
        uiText('① 下载一键包'),
        '从 {0} 下载 MaiBot 一键包。',
        uiText('夸克网盘（提取码 SWwE）'),
        'https://pan.quark.cn/s/8ee40c22ccc6?pwd=SWwE',
      ),
      { title: uiText('② 解压到邻舍根目录'), body: uiText('将压缩包解压到邻舍根目录（与 邻舍.EXE.exe 同级），确保根目录下出现 MaiBot-Container 文件夹（里面包含 MaiBot 和 Snowluma）。') },
      linkedStep(
        uiText('③ 观看安装视频'),
        '在哔哩哔哩观看 {0} 的完整安装演示。',
        '@琪猫猫来了全秒了',
        'https://www.bilibili.com/video/BV1y3h36pEXU?t=106.5',
      ),
      { title: uiText('④ 完成安装'), body: uiText('回到邻舍启动器的 MaiBot 页面，点击「我已安装，重新检测」，之后即可在启动器一键启动（也可以直接双击 MaiBot-Container\\start.bat）。') },
    ],
    afterStartSteps: [
      uiText('默认 Token：MaiBot 后台为 MaiBot.admin，SnowLuma 后台为 SnowLuma.admin'),
      uiText('先去 Snowluma 后台连接已登录、用作机器人的 QQ 客户端，消息才能被截取和注入'),
      uiText('在后台「模型列表」配置 LLM 模型'),
      uiText('麦麦设置 → 核心设置 → 填写机器人 QQ 号'),
      uiText('在 MaiBot 的插件管理 → Snowluma 连接器里配置接收消息的 QQ 群或私聊账号（强烈建议在聊天管理中把发言频率降低到 0.05，避免刷屏）'),
    ],
  }
}
