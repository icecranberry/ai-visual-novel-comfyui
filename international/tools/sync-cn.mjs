import { execFileSync, spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, unlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { includeFile, policyVersion, sanitize } from './source-policy.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const { values: args } = parseArgs({ options: {
  source: { type: 'string' }, ref: { type: 'string' }, version: { type: 'string' },
  apply: { type: 'boolean' }, bootstrap: { type: 'boolean' }, help: { type: 'boolean' },
}})
if (args.help) {
  console.log('npm run sync:cn -- [--source ../Generate-image-agent] [--ref main | --version v5.0.0] [--apply]\nDefault: preview only. --apply updates cn-source and creates a local integration branch. Never pushes.')
  process.exit()
}
const source = resolve(args.source ?? process.env.NEIGHBORLY_CN_SOURCE ?? process.env.LINSHE_CN_SOURCE ?? resolve(root, '../Generate-image-agent'))
const target = args.ref ?? args.version ?? 'main'
const baseline = 'refs/heads/cn-source'
const tracking = 'refs/remotes/origin/cn-source'
const metaFile = '.cn-source.json'
const opts = { windowsHide: true, maxBuffer: 512 * 1024 * 1024, stdio: ['pipe','pipe','pipe'] }
const git = (cwd, argv, options = {}) => execFileSync('git', argv, { ...opts, cwd, ...options })
const local = (...a) => git(root, a).toString().trim()
const cn = (...a) => git(source, a).toString().trim()
const hasRef = name => spawnSync('git', ['show-ref','--quiet','--verify',name], {cwd:root,windowsHide:true}).status === 0
const oid = data => createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex')
const fail = message => { throw Error(message) }

function list(tree, dir) {
  const result = new Map()
  const lines = git(dir, ['ls-tree', '-rz', tree]).toString().split('\0')
  for (const line of lines) {
    if (!line) continue
    const tab = line.indexOf('\t')
    const [mode, type, id] = line.slice(0, tab).split(' ')
    const path = line.slice(tab + 1)
    if (!includeFile(path)) continue
    if (type !== 'blob' || !['100644','100755'].includes(mode)) fail('Unsupported file mode: ' + path)
    result.set(path, { mode, id })
  }
  return result
}

function readBlobs(ids) {
  if (!ids.length) return new Map()
  const raw = git(source, ['cat-file', '--batch'], { input: ids.join('\n') + '\n' })
  const objects = new Map()
  let i=0
  for (const expected of ids) {
    const at = raw.indexOf(10,i)
    const [id,type,size] = raw.subarray(i,at).toString().split(' ')
    if (id !== expected || type !== 'blob' || !/^\d+$/.test(size)) fail('Invalid upstream blob: ' + expected)
    const data = raw.subarray(at+1,at+1+Number(size))
    objects.set(id,data)
    i=at+2+Number(size)
  }
  return objects
}

function snapshot(files, blobs, parent, commit) {
  // Only sanitized blobs are written. No upstream refs, tags, worktree or index are shared.
  const input = []
  for (const data of blobs.values()) input.push(Buffer.from('blob\ndata ' + data.length + '\n'),data,Buffer.from('\n'))
  input.push(Buffer.from('done\n'))
  git(root,['fast-import','--quiet','--done'],{ input:Buffer.concat(input) })
  const index = resolve(root,local('rev-parse','--git-path','global-import-' + randomUUID()))
  const env = { ...process.env, GIT_INDEX_FILE: index }
  try {
    const entries = Array.from(files, ([path,f]) => f.mode+' '+f.id+'\t'+path+'\0').join('')
    git(root,['update-index','-z','--index-info'],{ env, input:entries })
    const tree = git(root,['write-tree'],{env}).toString().trim()
    const title = (parent ? '同步中文源码到 ' : '建立脱敏中文源码基线 ') + commit.slice(0,10)
    const next = local('commit-tree',tree,...(parent?['-p',parent]:[]),'-m',title,'-m','CN-Source: '+commit)
    local('update-ref',baseline,next,parent || '0'.repeat(40))
    return next
  } finally {
    if (existsSync(index)) unlinkSync(index)
  }
}

// A squashed release may have imported a snapshot without keeping its merge
// parent. Trust only an explicit trailer on the commit that wrote our marker,
// and only when both the snapshot lineage and the metadata blob agree.
function integratedSnapshot(parent) {
  const base = local('merge-base','main',parent)
  const marker = local('rev-parse','main:'+metaFile)
  if (local('rev-parse',base+':'+metaFile) === marker) return base
  const recorded = local('log','--first-parent','-1','--format=%(trailers:key=CN-Snapshot,valueonly)','main','--',metaFile)
  if (!/^[a-f0-9]{40}$/.test(recorded)
      || local('rev-list','--count',parent+'..'+recorded) !== '0'
      || local('rev-list','--count',recorded+'..'+base) !== '0'
      || local('rev-parse',recorded+':'+metaFile) !== marker) {
    fail('Cannot verify the imported cn-source snapshot. Check .cn-source.json and the CN-Snapshot trailer on main.')
  }
  return recorded
}

function run() {
  if (args.ref && args.version) fail('Choose --ref or --version')
  if (!existsSync(source) || cn('rev-parse','--show-toplevel') === local('rev-parse','--show-toplevel')) fail('Choose a separate local CN repository with --source')
  if (cn('rev-parse','--show-object-format') !== 'sha1' || local('rev-parse','--show-object-format') !== 'sha1') fail('SHA-1 Git repositories required')
  const commit = cn('rev-parse','--verify','--end-of-options',target+'^{commit}')
  const parentRef = hasRef(baseline) ? baseline : hasRef(tracking) ? tracking : null
  const parent = parentRef && local('rev-parse', parentRef)
  if (args.bootstrap && (parent || hasRef('refs/heads/main') || local('ls-files'))) fail('Bootstrap only in an empty global repository')
  if (!parent && !args.bootstrap) fail('Missing cn-source. Run git fetch origin cn-source before importing.')
  const last = parent ? JSON.parse(local('show',parent+':'+metaFile)) : null
  if (last && spawnSync('git',['merge-base','--is-ancestor',last.commit,commit],{cwd:source,windowsHide:true}).status !== 0) {
    // The four commits after b1c74f2c were folded into 58396770 upstream.
    // Only the reviewed pair may cross this rewrite. Still diff the full sanitized trees.
    if (last.commit !== '7b08f1bbbd35766cbd2b4d52e15b63c505779c57'
      || commit !== 'c31317f5bc8e70429b3b408a402bd50b5aea4139'
      || cn('merge-base',last.commit,commit) !== 'b1c74f2cb07c1955555762061f8efec015d15330') {
      fail('Source is not a descendant of last snapshot. Verify source and history.')
    }
    console.log('Verified upstream history rewrite: 7b08f1bb → c31317f5')
  }
  if (args.apply && !args.bootstrap) {
    if (local('branch','--show-current') !== 'main' || local('status','--porcelain')) fail('Start on a clean international main branch')
    if (hasRef('refs/remotes/origin/cn-source') && local('rev-list','--count',parent+'..origin/cn-source') !== '0') fail('Local cn-source is behind its remote. Update it before importing.')
  }
  const files = list(commit,source)
  for (const f of ['web-ui/src/main.js','agent-core/app.js','launcher/launcher/config_manager.py','AGENTS.md']) if (!files.has(f)) fail('Unexpected upstream layout: '+f)
  const old = parent ? list(parent,root) : new Map()
  const changed = [...files].filter(([path,item])=>item.id !== old.get(path)?.id)
  const upstream = readBlobs([...new Set(changed.map(([,f])=>f.id))])
  const blobs = new Map()
  for (const [path, item] of changed) {
    const data = sanitize(path,item.id,upstream.get(item.id))
    item.id = oid(data)
    if (item.id !== old.get(path)?.id) blobs.set(item.id,data)
  }
  const added=[],modified=[],removed=[],review=[]
  for (const [path, f] of files) {
    const was=old.get(path)
    if (!was) added.push(path)
    else if (was.id !== f.id || was.mode !== f.mode) modified.push(path)
    else continue
    if (/\/(?:db|llm)\/|(?:[Pp]rompt|[Pp]ersona|[Ss]cheduler|[Ww]eather|[Mm]emory)|(?:package(-lock)?\.json|\.kts|[Uu]pdate\w*\.\w+)$/.test(path)) review.push(path)
  }
  for (const path of old.keys()) if (!files.has(path)) removed.push(path)
  const info = { policy:policyVersion, commit }
  const metadata = Buffer.from(JSON.stringify(info,null,2)+'\n')
  files.set(metaFile,{mode:'100644',id:oid(metadata)})
  blobs.set(oid(metadata),metadata)
  const needsSnapshot = !last || last.commit !== commit || last.policy !== policyVersion || added.length+modified.length+removed.length > 0
  const mergeBase = parent && integratedSnapshot(parent)
  const pending = parent && mergeBase !== parent
  console.log('CN '+(last?.commit.slice(0,10) || '∅')+' → '+commit.slice(0,10)+' | '+added.length+' added, '+modified.length+' modified, '+removed.length+' removed')
  if (parent) {
    if (removed.length) console.log('Removed:',removed.join(', '))
    if (review.length) console.log('Review schemas, prompts, providers and builds:\n  '+review.join('\n  '))
    const touched = new Set(local('diff','--name-only','-z',mergeBase,'main').split('\0'))
    const overlap = [...modified,...removed,...added].filter(path=>touched.has(path))
    if (overlap.length) console.log('Changed on both sides (review even if merged cleanly):\n  '+overlap.join('\n  '))
  }
  if (!needsSnapshot && !pending) { console.log('Already synchronized.'); return }
  if (!args.apply) { console.log('Preview only. Pass --apply to import and merge locally.');return }
  const branch='codex/sync-cn-'+commit.slice(0,10)+'-p'+policyVersion
  if (hasRef('refs/heads/'+branch)) fail('Integration branch already exists: '+branch)
  if (parentRef === tracking) local('branch','--track','cn-source','origin/cn-source')
  const next=needsSnapshot?snapshot(files,blobs,parent,commit):parent
  if (args.bootstrap) {
    local('switch','-c','main',next)
    console.log('Initialized main at '+next)
    return
  }
  local('switch','-c',branch,'main')
  if (local('rev-list','--count','main..'+mergeBase) !== '0') {
    // Restore only the already imported snapshot on the review branch.
    // The actual update below always uses Git's normal three-way merge.
    local('merge','--no-ff','-s','ours',mergeBase,'-m','衔接压缩前已导入的中文快照 '+mergeBase.slice(0,10))
    if (local('rev-parse','HEAD^{tree}') !== local('rev-parse','main^{tree}')) fail('Unexpected change while restoring the sync baseline')
  }
  // Reuse previous resolutions locally. Do not stage a resolution without review.
  const merge=spawnSync('git',['-c','rerere.enabled=true','-c','rerere.autoupdate=false','merge','--no-ff',next,'-m','合并中文基线 '+commit.slice(0,10)+'，保留国际版独立适配'],{cwd:root,windowsHide:true,stdio:'inherit'})
  if (merge.status) fail('Merge stopped. Resolve on '+branch+' or use git merge --abort. cn-source is preserved.')
  console.log('Review '+branch+', run npm run i18n:delta and verify affected flows. Fast-forward main after review. Nothing was pushed.')
}

try {run()} catch (e) {console.error(e.message);process.exitCode=1}
