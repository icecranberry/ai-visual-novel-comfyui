// Global is the only writable repository. The existing importer owns all raw
// source access, redaction, snapshot ancestry and three-way merging.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { includeFile, policyVersion } from './source-policy.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const { values: args } = parseArgs({ options: {
  source:{ type:'string' }, ref:{ type:'string' }, version:{ type:'string' },
  preview:{ type:'boolean' }, prepare:{ type:'boolean' }, finish:{ type:'boolean' }, help:{ type:'boolean' },
}})
const source = resolve(args.source ?? process.env.NEIGHBORLY_CN_SOURCE ?? process.env.LINSHE_CN_SOURCE ?? resolve(root, '../Generate-image-agent'))
const options = { cwd:root, windowsHide:true, encoding:'utf8', maxBuffer:64*1024*1024 }
const read = file => readFileSync(resolve(root, file), 'utf8')
const git = (...argv) => execFileSync('git', argv, { ...options, stdio:['ignore','pipe','pipe'] }).trimEnd()
const cn = (...argv) => git('-C', source, ...argv)
const ref = name => git('rev-parse', '--verify', '--end-of-options', name)
const marker = name => JSON.parse(git('show', name + ':.cn-source.json'))
const branch = () => git('branch', '--show-current')
const paths = (...argv) => git(...argv, '-z').split('\0').filter(Boolean)
const reviewName = id => 'codex/sync-cn-' + id.slice(0,10) + '-p' + policyVersion
const ensure = (condition, message) => { if (!condition) throw Error(message) }
function run(command, argv, extra = {}) {
  const child = spawnSync(command, argv, { ...options, stdio:'inherit', ...extra })
  if (child.error) throw child.error
  return child.status
}
function clean() {
  ensure(!git('status','--porcelain') && !existsSync(resolve(root, git('rev-parse','--git-path','MERGE_HEAD'))),
    '工作区尚有改动或未完成的合并。先处理当前工作，脚本不会自动暂存或丢弃它。')
}

function codexBinary() {
  const bin = process.env.NEIGHBORLY_CODEX_BIN || process.env.LINSHE_CODEX_BIN
  if (bin) return bin
  const name = process.platform === 'win32' ? 'codex.exe' : 'codex'
  if (spawnSync(name, ['--version'], { ...options, stdio:'ignore' }).status === 0) return name
  // Explorer does not always inherit the PATH of the Codex desktop app.
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const dir = resolve(process.env.LOCALAPPDATA, 'OpenAI/Codex/bin')
    if (existsSync(dir)) {
      const exe = readdirSync(dir).map(id => resolve(dir, id, name)).filter(existsSync)
        .sort((a,b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]
      if (exe) return exe
    }
  }
  throw Error('找不到 Codex CLI。设置 NEIGHBORLY_CODEX_BIN 或在 Global 的 Codex 对话中发送「继续同步原版」。')
}

function review(commit, snapshot, host, conflicts) {
  const dir = mkdtempSync(resolve(tmpdir(), 'neighborly-i18n-'))
  const result = resolve(dir, 'review.json')
  try {
    const prompt = [
      '执行 Global 同步的复核环节。只在当前复核分支修改文件。工作说明见 international/SYNC.md 的「复核与国际化」。',
      '不要再次启动同步、提交、暂存、切换分支或推送。不要读取原版目录、本地数据、凭据和签名材料。',
      '原版提交 ' + commit + '，脱敏快照 ' + snapshot + '，游戏宿主目标版本 ' + host + '。',
      '待解决冲突文件 ' + JSON.stringify(conflicts) + '。检查 main 与当前工作树、cn-source^ 与 cn-source 的差异。',
      '先解决冲突，补全翻译并做针对性验证。外层将运行严格检查。只在完成全部复核后设置 ready=true。',
      'files 列出你修改、新建、删除或解决冲突的每个仓库相对路径，使用正斜线。不要列自动合并的未修改文件。summary 用中文报告结果及未验证项。',
    ].join('\n')
    const status = run(codexBinary(), ['exec','--sandbox','workspace-write','--ephemeral','--cd',root,
      '--output-schema',resolve(root,'international/tools/review.schema.json'),'--output-last-message',result,'-'],
      { stdio:['pipe','inherit','inherit'], input:prompt })
    ensure(status === 0 && existsSync(result), 'Codex 复核未完成，请检查 CLI 和登录状态。')
    const response = JSON.parse(readFileSync(result,'utf8'))
    console.log(response.summary)
    ensure(response.ready === true && Array.isArray(response.files), '仍有待复核事项，已保留现场。')
    return new Set(response.files)
  } finally {
    rmSync(result, {force:true})
    rmdirSync(dir)
  }
}

function verify(commit, host) {
  const edition = read('agent-core/src/shared/globalEdition.js')
  const gradle = read('android-shell/app/build.gradle.kts')
  const identity = JSON.parse(read('package.json'))
  ensure(identity.name === 'neighborly-global' && identity.version === JSON.parse(git('show','main:package.json')).version
    && read('VERSION').trim() === git('show','main:VERSION')
    && /GLOBAL_REPOSITORY\s*=\s*['"]icecranberry\/ai-visual-novel-comfyui['"]/.test(edition)
    && /GLOBAL_TITLE\s*=\s*['"]Neighborly\.EXE['"]/.test(edition)
    && /applicationId\s*=\s*"com\.linshe\.global"/.test(gradle)
    && gradle.includes('NEIGHBORLY_ANDROID_') && gradle.includes('signingPrefix + "KEYSTORE"'), 'Global 发布标识、版本或安卓签名配置发生变化，请核对。')
  ensure(edition.match(/GAME_HOST_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1] === host, '请核对游戏接口与 GAME_HOST_VERSION，目标为 ' + host)
  ensure(marker('cn-source').commit === commit && read('.cn-source.json').replaceAll('\r\n','\n').trim() === git('show','cn-source:.cn-source.json'),
    '来源标记不匹配。')
  ensure(run(process.execPath, ['web-ui/scripts/check-locales.mjs','--strict']) === 0, '国际化检查未通过。')
  const python = process.env.NEIGHBORLY_PYTHON || process.env.LINSHE_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
  ensure(run(python,['-B','-X','utf8','international/tools/native-locales.py']) === 0, '启动器或安卓语言检查未通过。')
}

function finish(commit, snapshot, base) {
  clean()
  ensure(branch() === reviewName(commit) && ref('main') === base && ref('cn-source') === snapshot,
    '分支或快照已变化，请在原复核分支检查。')
  for (const parent of ['main','cn-source']) git('merge-base','--is-ancestor',parent,'HEAD')
  ensure(ref('HEAD:.cn-source.json') === ref('cn-source:.cn-source.json'), '复核分支没有正确的快照标记。')
  ensure(run('git',['diff','--check','main','HEAD']) === 0, '差异检查没有通过。')
  const approved = ref('HEAD')
  git('switch','main')
  git('merge','--ff-only',approved)
  console.log('本地 main 已更新至 ' + approved.slice(0,10) + '，原版 ' + commit.slice(0,10) + '。未推送。')
}

async function start() {
  if (args.help) return console.log('npm run sync:global -- [--preview | --prepare | --finish] [--source PATH] [--ref COMMIT | --version TAG]\n默认同步本地原版 main，调用 Codex 复核并在检查通过后快进本地 Global main。')
  ensure([args.preview,args.prepare,args.finish].filter(Boolean).length <= 1 && !(args.ref && args.version)
    && !(args.finish && (args.ref || args.version)), '请只选一种模式和一个来源版本。--finish 使用已固定的快照。')
  const base = ref('main')
  const commit = args.finish ? marker('cn-source').commit :
    cn('rev-parse','--verify','--end-of-options',(args.ref ?? (args.version ? 'refs/tags/' + args.version : 'refs/heads/main')) + '^{commit}')
  ensure(/^[a-f0-9]{40}$/.test(commit), '无效的源提交。')
  const host = cn('show',commit + ':VERSION').trim()
  if (args.finish) {
    clean()
    ensure(branch() === reviewName(commit), '请先切回对应的复核分支。')
    const snapshot = ref('cn-source')
    verify(commit,host)
    return finish(commit,snapshot,base)
  }
  const previous = marker('main').commit
  const range = previous + '..' + commit
  console.log('原版 ' + previous.slice(0,10) + ' → ' + commit.slice(0,10) + ' · ' + cn('rev-list','--count',range) + ' 个提交')
  const tags = cn('tag','--merged',commit,'--no-merged',previous,'--list','v*')
  console.log('涉及版本 ' + (tags ? tags.split('\n').join('、') : '无新增标签') + ' · 宿主 ' + host)
  const command = ['international/tools/sync-cn.mjs','--source',source,'--ref',commit]
  if (args.preview) return ensure(run(process.execPath,command) === 0,'预览失败。')
  ensure(branch() === 'main', '请从 Global 的 main 启动。若上轮复核尚未结束，按 international/SYNC.md 继续。')
  clean()
  const parent = spawnSync('git',['show-ref','--quiet','--verify','refs/heads/cn-source'],options).status === 0
    ? 'cn-source' : 'origin/cn-source'
  ensure(ref(parent + ':.cn-source.json') === ref('main:.cn-source.json'), '上轮快照还未合入 main，请先完成上轮复核。')
  const status = run(process.execPath,[...command,'--apply'])
  if (status === 0 && branch() === 'main') return
  const conflicts = paths('diff','--name-only','--diff-filter=U')
  ensure(branch() === reviewName(commit) && (status === 0 || (conflicts.length && ref('MERGE_HEAD') === ref('cn-source'))),
    '导入未完成，请处理上述错误。')
  const snapshot = ref('cn-source'), head = ref('HEAD')
  ensure(marker(snapshot).commit === commit, '快照在导入时发生变化。')
  // Inspect the pristine snapshots even if a working-tree component is conflicted.
  const { changedMessages } = await import('../../web-ui/scripts/translation-review.mjs')
  const { mapping } = await import('../../web-ui/scripts/localize-template.mjs')
  const delta = changedMessages({since:snapshot+'^',until:snapshot},mapping())
  const reports = resolve(root,'international/reports')
  mkdirSync(reports,{recursive:true})
  writeFileSync(resolve(reports,'changes.json'), JSON.stringify(delta,null,2)+'\n')
  console.log('原版增量 · 模板候选 ' + delta.pending.length + ' 处，动态复核 ' + delta.review.length + ' 行。')
  if (args.prepare) {
    console.log('已准备 ' + branch() + '，冲突文件 ' + conflicts.length + ' 个。按 international/SYNC.md 复核后执行 npm run sync:global -- --finish。')
    return
  }
  const index = git('ls-files','--stage','-z')
  const approved = review(commit,snapshot,host,conflicts)
  ensure(index === git('ls-files','--stage','-z'), '复核期间暂存区发生变化，请检查。')
  ensure(branch() === reviewName(commit) && ref('HEAD') === head && ref('main') === base && ref('cn-source') === snapshot,
    '复核时 Git 引用发生变化。')
  const changed = [...new Set([...paths('diff','--name-only'), ...paths('ls-files','--others','--exclude-standard')])]
  for (const file of changed) {
    ensure(approved.has(file) && includeFile(file), '发现复核范围之外的改动，请人工处理 ' + file)
  }
  verify(commit,host)
  if (conflicts.length) ensure(ref('MERGE_HEAD') === snapshot, '合并状态已变化。')
  if (changed.length) git('--literal-pathspecs','add','--',...changed)
  ensure(!git('ls-files','-u') && run('git',['diff','--cached','--check','main']) === 0, '仍有冲突或空白错误。')
  if (conflicts.length || git('diff','--cached','--name-only')) {
    git('-c','rerere.enabled=true','commit','-m','同步原版 ' + commit.slice(0,10) + ' 并完善国际化',
      '-m','CN-Snapshot: ' + snapshot)
  }
  finish(commit,snapshot,base)
}

try { await start() } catch (error) {
  console.error(error.message)
  console.error('未自动清理工作区。请查看 git status 和 international/SYNC.md。')
  process.exitCode = 1
}
