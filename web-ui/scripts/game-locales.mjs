import { babelParse as parse } from 'vue/compiler-sfc'
import { columns, fingerprint, renderGameText } from '../../agent-core/src/games/officialLocale.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
const root = fileURLToPath(new URL('../../',import.meta.url))
const dir = resolve(root,'agent-core/src/games/locales')
const games = {
  'midnight-tavern':['mix.js','station.js','view.js','app.js','vendor/cocktail-look.js'],
  'trpg-simulator':['app.js','presentation.js','audio-manager.js'],
  'velvet-monopoly':['host.js','app.js','engine/velvet-engine.js','VelvetMonopolyScene.js'],
  'parallel-life':['vendor/game.js'],
  'holo-card-arena':['loading.js','app.js','views.js','cardStudio.js','battleEntrance.js','seriesShelf.js','audioCues.js','audioEngine.js','scene.js','scene-chunk.js'],
}
const read = path => readFileSync(path,'utf8').replace(/\r\n/g,'\n')
function visit(node, fn, parent) {
  if (!node?.type) return
  if (node.type === 'StringLiteral' || node.type === 'TemplateElement') {
    if (parent?.key === node || parent?.type === 'BinaryExpression' && ['===','!==','==','!='].includes(parent.operator)
        || parent?.type === 'SwitchCase' && parent.test === node || parent?.type === 'MemberExpression' && parent.property === node) return
    // Literal arguments to lookups and default values are wire identifiers.
    if (parent.type === 'CallExpression' && ['includes','indexOf','get','has'].includes(parent.callee?.property?.name)) return
    if (parent.type === 'CallExpression' && parent.callee?.name === 'optionList' && parent.arguments[1] === node) return
    if (parent.type === 'LogicalExpression' && node.value === '侦查') return
    fn(node, parent)
    return
  }
  for (const key in node) {
    if (['loc','extra','comments','tokens','innerComments','leadingComments','trailingComments'].includes(key)) continue
    const value = node[key]
    if (Array.isArray(value)) for (const child of value) visit(child,fn,node)
    else if (value?.type) visit(value,fn,node)
  }
}
// Collect static UI spans only. Never walk rendered text or interpolate translations
// into user values. A reviewed binding is pinned to the literal and its file.
export function scan(game) {
  const result = {}
  for (const file of ['index.html', ...games[game]]) {
    const code = read(resolve(root,'games/official',game,'web',file))
    const sites = []
    function collect(start, end, syntax, kind) {
      const source = code.slice(start,end)
      if (!/[\p{Script=Han}]|\\u[3-9a-f][0-9a-f]{3}/iu.test(source)) return
      const pattern = /[^<>"'\x60\n\r]+/gu
      for (const m of source.matchAll(pattern)) {
        const raw = m[0].trim()
        const text = raw.replace(/\\x([0-9a-f]{2})/ig, (_,hex)=>String.fromCharCode(parseInt(hex,16))).replace(/\\u([0-9a-f]{4})/ig, (_,hex)=>String.fromCharCode(parseInt(hex,16)))
        if (!/\p{Script=Han}/u.test(text) || /[\\\x00-\x1f]/.test(text)) continue
        const offset = start+m.index+m[0].indexOf(raw)
        sites.push({offset,length:raw.length,text,syntax,kind})
      }
    }
    if (file === 'index.html') {
      for (const match of code.matchAll(/(?:\b(?:placeholder|aria-label|alt|title)="([^"]+)"|>([^<>]+)<)/gu)) {
        const value=match[1] || match[2]
        const offset=match.index+match[0].indexOf(value)
        collect(offset,offset+value.length,'html','markup')
      }
    } else {
      visit(parse(code,{sourceType:'unambiguous'}),(node,parent)=>{
        const pad=node.type==='StringLiteral'?1:0
        collect(node.start+pad,node.end-pad,'js',parent.key?.name||parent.type)
      })
    }
    result[file]={code,sites:sites.sort((a,b)=>a.offset-b.offset)}
  }
  return result
}

export function checkGameLocales(write = false) {
  let count = 0
  for (const game of Object.keys(games)) {
    const base = resolve(dir, game)
    const phrases = JSON.parse(read(base+'.json'))
    const unused = new Set(Object.keys(phrases))
    for (const [key, values] of Object.entries(phrases)) {
      if (!Array.isArray(values) || values.length !== columns.length ||
          values.some(v => typeof v !== 'string' || !v.trim() || /[\\<>"'\x60\x00-\x1f\u2028\u2029]|\$\{/.test(v))) {
        throw Error('Invalid game translation in ' + game + ' for ' + key)
      }
    }
    const index = {}
    for (const [file, {code, sites}] of Object.entries(scan(game))) {
      const bindings = []
      for (const {offset,length,text} of sites) {
        if (!Object.hasOwn(phrases, text)) continue
        unused.delete(text)
        bindings.push([offset, length, text])
      }
      if (!bindings.length && file !== 'index.html' && !sites.length) continue
      index[file] = { digest: fingerprint(code), sites: bindings }
      if (file.endsWith('.js')) {
        for (const lang of columns) {
          parse(renderGameText(code,bindings,phrases,lang), {sourceType:'unambiguous'})
        }
      }
    }
    if (unused.size) throw Error(game+' unused phrases: '+[...unused].join(', '))
    const output = JSON.stringify(index,null,2).replace(/\[\n        (\d+),\n        (\d+),\n        (".*")\n      \]/g,'[$1,$2,$3]') + '\n'
    if (write) writeFileSync(base+'.sites.json',output)
    else if (read(base+'.sites.json') !== output) throw Error(game+' changed. Review game phrases, then run node web-ui/scripts/game-locales.mjs --write')
    count += Object.keys(phrases).length
  }
  console.log(count + ' game phrases across ' + Object.keys(games).length + ' official games')
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  checkGameLocales(process.argv.includes('--write'))
}
