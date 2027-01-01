# 邻舍.EXE 国际版维护手册

国际版用独立的私有仓库、版本号和发布记录。中文功能继续在原仓库的 `main` 开发。两个仓库之间只传递已提交、经过导入规则处理的源码快照。

游戏清单的 `minAppVersion` 按已导入的中文宿主能力判断。同步时核对该提交的 `VERSION` 与 `agent-core/src/shared/globalEdition.js` 中的 `GAME_HOST_VERSION`，复核桥接接口后再更新兼容版本。国际版发布号单独维护。

## 产品命名

中文界面使用「邻舍.EXE」，其余六种语言使用 `Neighborly.EXE`，简称 `Neighborly`。网页和服务端共用 `agent-core/src/shared/globalEdition.js` 的产品名。Windows 启动器文件名为 `Neighborly.exe`。

代码使用 `Neighborly`、`neighborly` 和 `NEIGHBORLY_*`。保留现有 GitHub 仓库地址、Android 安装 ID 和已发布的通信协议。同步中文代码时，继续兼容旧版设置、模组、游戏和部署环境中的旧标识。

## 本地开发

使用 Node.js 22、npm 和项目所需的 Python 环境。从国际仓库根目录执行以下 PowerShell 命令。

```powershell
npm.cmd --prefix agent-core ci
npm.cmd --prefix web-ui ci
npm.cmd run dev
```

完整开发环境会启动多个服务，实际端口以终端为准。向量服务沿用项目原有的 Python 依赖。国际仓库使用自己的数据库、图片和本地配置。不要把中文仓库正在使用的数据目录指给另一个正在运行的实例。如果已有国际版后端，只需启动前端。

```powershell
$env:NEIGHBORLY_AGENT_PORT = '3099'
npm.cmd --prefix web-ui run dev
```

把示例端口换成国际版后端的实际端口。前端发布资源由 `npm.cmd --prefix web-ui run build` 生成到 `agent-core/public/`，同步时无需提交该目录。

## 把中文新功能带过来

Windows 双击项目根目录的 [同步原版.cmd](../同步原版.cmd)，或运行 `npm.cmd run sync:global`。它读取同级原版仓库的本地 main，有增量时会调用本机 Codex CLI 复核和翻译，检查通过后只更新本地 Global。也可以在本项目 Codex 对话中发送「一键同步原版」。[同步与国际化操作手册](SYNC.md) 说明了版本选择、费用与权限、断点处理和验收步骤。下文保留手动操作方法。

| 位置 | 职责 |
| --- | --- |
| 中文仓库的 `main` | 共享功能的开发入口，导入工具只读此仓库 |
| 国际仓库的 `cn-source` | 保留相邻中文源码快照的父子关系，不在这里做国际版开发 |
| 国际仓库的 `codex/sync-cn-…` | 由脚本创建的本地复核分支，处理冲突、补翻译和检查功能 |
| 国际仓库的 `main` | 国际版产品，包含翻译、布局、服务适配及发布配置 |

### 1. 先看变化

先确认中文仓库的本地 `main` 已包含想同步的提交。默认读取同级的 `Generate-image-agent`，其他位置可设 `NEIGHBORLY_CN_SOURCE` 或传 `--source`。工具不会替你更新中文仓，也不会读取它的未提交改动。

```powershell
git switch main
git fetch --no-tags origin
git merge --ff-only origin/main
npm.cmd run sync:cn
```

本地压缩国际版历史后，旧的远端 `main` 可能无法快进。这时跳过上面的快进命令，保持本地历史，等维护者单独安排远端更新。不要把旧历史合回已压缩的分支。

压缩提交须在提交说明末尾单独保留 `CN-Snapshot: <已合入的 cn-source 完整提交号>`。工具会核对快照的父子关系及其 `.cn-source.json`，避免重放已合入的版本。下一次实际导入时，工具只在复核分支上补回已合入快照的父子关系，核对文件树没有变化，再以它为基线合并新版本。若校验失败，请先确认压缩前实际合入的快照，尤其注意区分尚未完成复核的 `cn-source` 最新提交。

默认只预览。先看新增、修改、删除数量、双方同时改过的文件和需要复核的数据库、提示词、服务商、构建改动。源提交记录在 [中文来源文件](../.cn-source.json)。要按版本取数，可把 `--ref main` 换成 `--version v5.0.0` 等目标标签，目标必须包含已导入的历史。

新克隆可以直接使用 `origin/cn-source`。若本地已有 `cn-source` 且落后于远端，在国际版工作区干净时先执行 `git switch cn-source`、`git merge --ff-only origin/cn-source` 和 `git switch main`。如果不能快进，先检查双方是否有尚未完成的导入。

### 2. 固定来源并合并

确认预览后，建议固定具体提交，避免预览和导入之间中文分支继续前进。以下示例使用默认的同级目录。

```powershell
$source = git -C ../Generate-image-agent rev-parse main
npm.cmd run sync:cn -- --ref $source --apply
```

执行前国际版 `main` 应当干净。有新变化时脚本更新 `cn-source`，从当前国际版 `main` 新建分支并执行一次三方合并。脚本不推送。显示 `Already synchronized` 时本轮到此为止，不会创建空分支。

- 同一文件中互不重叠的修改通常能自动合并。两边改了同一段逻辑时，先保留中文功能的状态、事件和参数，再接回国际版的显示层。
- `git rerere` 可复用本机以前对相同冲突的处理。导入命令关闭了自动暂存。用 `git diff` 和 `git rerere diff` 检查结果，逐个 `git add` 后运行 `git merge --continue`。第一次解决的记录留在本机。
- 要中止当前合并可执行 `git merge --abort`。复核分支和已导入的快照仍在。回到该复核分支用 `git merge --no-ff cn-source` 重试，保留两个父提交。
- [导入规则](tools/source-policy.mjs) 排除本地数据、签名文件、构建产物等，并对已知含凭据的上游文件锁定版本。遇到版本变化会中止，核对变动和处理规则之后再更新指纹。不要把文件原文或凭据打印进日志。

### 3. 找到漏翻和布局问题

```powershell
npm.cmd run i18n:delta
npm.cmd run i18n:check
git diff --stat main...HEAD
```

- `i18n:delta` 比较最近两次中文快照。报告在 `international/reports/changes.json`。先看 `pending`，再按 `review` 指向的文件和行号检查动态文本、状态值、生成逻辑和原生界面。报告用的是快照行号。
- `i18n:check` 校验七份词表的键、占位参数、复数和模板映射。未迁移候选会单独统计。通过检查并不代表整个产品都已翻译。
- 内置目录沿用 `agent-core/resources/` 的中文数据。国际版在 `web-ui/src/i18n/catalogs/` 按原始 tag 或 id 保存各语言名称和说明。同步后 `i18n:check` 会逐项列出增删、缺项和中文原文变更。按列出的键核对六种译文，再更新中文对照。无需按上游条目顺序重排文件。运行时逐字段核对原文，保留用户自定义和模组改写的内容，筛选和提交沿用源数据的标识。
- `npm.cmd run i18n:report` 生成当前全部 Vue 静态候选。若一次跨越多次导入，可以用 `npm.cmd run i18n:report -- --since cn-source~2 --until cn-source` 指定区间。报告目录不提交。
- 涉及界面时按 [布局检查记录](layout.md) 复核对应页面，尤其检查侧栏开合、标签换行、弹窗底部与输入框。业务状态、模型提示词和数据库迁移还需按实际改动复核。

### 4. 保留合并关系并发布源码

在复核分支提交补充改动后，确认 `origin` 指向国际版仓库，再执行以下命令。

```powershell
$review = git branch --show-current
git switch main
git merge --ff-only $review
git merge-base --is-ancestor cn-source main
if ($LASTEXITCODE -ne 0) { throw '检查 cn-source 与 main 的合并关系' }
git push --atomic --no-follow-tags origin main cn-source
```

上面的推送命令只用于已决定发布、且本地可快进远端的情形。首次国际化整理已在本地压缩，远端若保留压缩前的提交，须另行决定发布分支或历史处理方式。常规同步保留导入合并关系，让 Git 从上次快照开始比较。若预览没有新快照，跳过这组命令。

## 内置游戏的界面翻译

游戏馆按清单名称、短介绍和长介绍查找译文，播放器在启动内置游戏时传递当前语言。已打开的对局保持启动时的语言，避免重新加载导致进度丢失。社区游戏使用其自身的语言支持。

- [游戏词表](../agent-core/src/games/locales/)按游戏分开保存。每个中文界面短语对应英语、日语、韩语、德语、法语、俄语六列。CSS 只作用于对应游戏的非中文页面。游戏实体名、图片上的文字、剧情、生成内容、用户输入和存档不做全文替换。
- 中文游戏更新后，先核对 [扫描文件清单](../web-ui/scripts/game-locales.mjs)，再审查新增或改变的可见文本。标识、比较条件、消息协议和存档值须保留原值。若同一字符串同时是显示名称和业务值，在渲染位置单独取显示名称，参考跑团技能和闪卡卡型。
- 完成对应游戏的必要构建后，在仓库根目录运行 `node web-ui/scripts/game-locales.mjs --write`，核对 `.sites.json` 的绑定差异并执行 `npm.cmd run i18n:check`。检查会核对列数、失效条目、源文件摘要和翻译后的脚本语法。新出现的未收录文字仍需结合实际页面复核。
- 运行时仅替换与源文件摘要一致的已登记位置。词表缺失或源码不符时该文件使用原文，避免在旧偏移量处改写代码。复核时从游戏馆实际进入，检查手机横竖屏、弹窗、关闭键和操作区。

## 翻译接入

1. 在 [网页词表](../web-ui/src/i18n/locales/) 中为七种语言添加同一键。静态文案的中文值应与源文一致，语境有差异时使用不同键。
2. 在 [模板映射](../web-ui/src/i18n/template-keys.json) 里优先按相对 `web-ui/src` 的组件路径登记。只有所有页面意义一致的通用操作才放到 `*`。静态翻译在 Vue 编译前按语法树命中，通常无需改动原组件。
3. 插值、脚本生成的按钮、提示和枚举显示使用 `msg('key', '中文回退', params)` 或模板中的 `$msg`。需要随切换更新的配置放在计算属性里。保留事件名、持久化值、接口字段和用户资料。代码、提示词原文、表单值和 `data-no-i18n` 子树不参与静态替换。
4. 数量词需要检查语言的复数形式。只有确认相邻计数表达式时才加入 [计数绑定表](../web-ui/src/i18n/template-counts.json)。上游改了表达式会重新进入待复核清单。

## 语言和数据边界

- 网页优先使用本浏览器的选择，默认跟随浏览器语言列表，未匹配时回退英语。语言代码为 `zh-CN`、`ja`、`en`、`ko`、`de`、`fr`、`ru`。Windows 启动器和 Android 壳的入口跟随系统。
- 设置中的聊天语言通过 `/api/config/chat-language` 保存在当前实例，所有连接该实例的设备共用。新资料默认英语，旧资料未设置时延续原提示词。私聊、主动消息、延迟消息和群聊在原动态尾部约束回复语言，沿用 `low` 以保证实时响应。历史、角色卡和生图字段保留原文。
- 朋友圈导出初始只选「原文」，不会请求翻译。可另选七种语言。译文保留说话人语气和评论顺序，沿用已有翻译调用的 `low` 档位与稳定前缀。导出使用固定目录名，中文和原文是两个独立选项。
- 天气和记忆向量、重排服务仍能由服务端直接使用内置配置。前端不引入这些适配器。封装可逆，持有本地服务代码的人可能还原常量。用户自己的模型密钥仍走原本的设置流程。
- Android 使用独立应用标识和相册。构建时 [签名解析](../scripts/lib/globalSigning.mjs) 优先使用本机环境配置，否则读取同级中文工程或 `NEIGHBORLY_CN_SOURCE` 指定的签名来源。签名文件不随代码推送。
- 版本与 [更新说明](../web-ui/src/data/globalChangelog.js) 由国际仓库维护。同步中文源码不代表发布版本。私有仓库的更新访问和安装包仍需单独验收。

## 首次同步记录

国际版保留了由中文 `8eacfce6d3` 到 `16d63cf83e` 的两次快照。第二次引入朋友圈导出等变更，新增 15 个文件、修改 24 个、删除 0 个，三方合并无文本冲突。增量报告识别的 71 处静态文案已全部命中。另列出 119 行人工复核线索，涉及模板之外的动态文案、实际状态、服务端和生成逻辑。这个例子只说明本轮的合并结果，后续仍需关注同时修改的业务逻辑。
