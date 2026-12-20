import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { inspectTemplate } from './localize-template.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const options = { cwd: root, windowsHide: true, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 }
const git = (...args) => execFileSync('git', args, options)
const commit = ref => git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim()
const han = /\p{Script=Han}/u

// Only record positions in scripts and service code. In particular, never copy a
// whole prompt, configuration line or server response into the translation report.
function riskFor(file, source) {
  if (!source.trim() || /^\s*(?:\/\/|\/\*|\* |<!--|# )/.test(source)) return
  if (/(?:zh-CN|zh-Hans|zh_CN|Script=Han|\\u4e00|\\u9fa5|\\u9fff)/i.test(source)) return 'locale-assumption'
  if (!han.test(source)) return
  if (/===?|!==?|\.includes\(|\.startsWith\(|\.endsWith\(|\.test\(|\bcase\s/.test(source)) return 'text-as-state'
  if (/INSERT INTO|UPDATE\s+\w+\s+SET|DEFAULT\s+['"]|setSetting\(/i.test(source)) return 'persisted-default'
  if (/prompt|persona|scheduler|generator|中文|汉字|必须输出|只输出/i.test(file + ' ' + source)) return 'generation'
  if (file.startsWith('agent-core/')) return 'service-text'
  if (file.startsWith('launcher/') || file.startsWith('android-shell/')) return 'native-ui'
  return 'dynamic-text'
}

export function changedMessages({since, until, upstream}, maps) {
  if (upstream) {
    const local = spawnSync('git', ['show-ref','--quiet','--verify','refs/heads/cn-source'], options)
    const base = local.status === 0 ? 'cn-source' : 'origin/cn-source'
    since ??= base + '^'
    until ??= base
  }
  if (!since) throw Error('Use --since <ref> or --upstream to select a comparison')
  const from = commit(since), to = commit(until || 'HEAD')
  const diff = git('-c','core.quotepath=false','diff','--no-color','--no-ext-diff','--no-textconv',
    '--no-renames','--src-prefix=a/','--dst-prefix=b/','-U0',from,to,'--',
    'web-ui/src','agent-core/src','launcher/launcher','android-shell/app/src','games/official')
  const files = new Map()
  let file = null, number = 0
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) { file = null; continue }
    if (!file && line.startsWith('+++ b/')) {
      file = line.slice(6).trimEnd()
      if (!/\.(?:vue|[mc]?[jt]s|py|kt|xml|html)$/.test(file) || file.endsWith('/server/plugin.mjs')) file = null
      if (file) files.set(file, new Map())
      continue
    }
    if (!file) continue
    const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)/)
    if (hunk) { number = Number(hunk[1]); continue }
    if (line.startsWith('+')) files.get(file).set(number++, line.slice(1))
    else if (line.startsWith(' ')) number++
  }
  const matched = [], pending = [], review = []
  for (const [file, additions] of files) {
    if (file.startsWith('web-ui/src/') && file.endsWith('.vue')) {
      const relative = file.slice('web-ui/src/'.length)
      const source = git('show',to + ':' + file)
      for (const {key, text, kind, line, endLine, display} of inspectTemplate(source,relative,maps)) {
        let changed = false
        for (let i=line; i<=endLine; i++) {
          if (additions.has(i)) changed = true
          // A translated title and a dynamic expression can share a line.
          if (additions.has(i)) additions.set(i, additions.get(i).replace(text, ''))
        }
        if (!changed) continue
        if (display) matched.push({ file:relative, line, kind, phrase:text })
        else if (key) matched.push({ file: relative, line, kind, key })
        else pending.push({ file: relative, line, kind, text })
      }
    }
    for (const [line,source] of additions) {
      const kind = riskFor(file, source)
      if (kind) review.push({ file, line, kind })
    }
  }
  return { from, to, matched, pending, review }
}

export function changedSourceKeys(ref, current) {
  const file = 'web-ui/src/i18n/locales/zh-CN.json'
  const revision = commit(ref)
  if (spawnSync('git',['cat-file','-e',revision + ':' + file], options).status !== 0) return []
  const old = JSON.parse(git('show',revision + ':' + file))
  return Object.keys(old).filter(key => old[key] !== current[key])
}
