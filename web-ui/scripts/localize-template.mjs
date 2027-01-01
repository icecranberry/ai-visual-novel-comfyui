import { parse } from 'vue/compiler-sfc'
import MagicString from 'magic-string'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { relative, resolve, dirname } from 'node:path'
import { templateExpressions, sentence, isCaption, displayCall, rewriteScript } from './display-sites.mjs'
import { displayCatalog, displayRoot } from './display-catalog.mjs'

export const src = fileURLToPath(new URL('../src/', import.meta.url))
export const langDir = resolve(src,'i18n')
export const loadJson = name => JSON.parse(readFileSync(resolve(langDir,name+'.json'),'utf8'))
const skip = new Set(['script','style','code','pre'])
const han = /\p{Script=Han}/u

// An exact literal plus scope identifies an approved translation. Markup, interpolation,
// directives, v-pre, scripts, form values, server responses and user input stay untouched.
export function mapping() {
  const zh=loadJson('locales/zh-CN'), result=new Map()
  const counts=loadJson('template-counts')
  for (const [scope, keys] of Object.entries(loadJson('template-keys'))) {
    const map=new Map()
    for (const key of keys) {
      if (!/^[a-z][\w.]*$/.test(key) || !zh[key] || /[{}]/.test(zh[key])) throw Error('Invalid static key: '+key)
      if (map.has(zh[key])) throw Error('Duplicate mapped text in '+scope+': '+key)
      const count = counts[key]
      if (count && !/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(count)) throw Error('Invalid count path: '+key)
      map.set(zh[key],{key,count})
    }
    result.set(scope,map)
  }
  result.displays=displayCatalog()
  return result
}

export function inspectTemplate(code, file, maps, parsed) {
  const { descriptor, errors }=parsed || parse(code,{filename:file,sourceMap:false})
  if (errors.length) throw errors[0]
  const sites=[]
  const collect = site => {
    if (!site.key && !site.count && maps.displays?.texts.has(site.text)) site.display=true
    sites.push(site)
  }
  function record(node,kind,text,previous) {
    if (!han.test(text)) return
    const loc=node.loc
    const entry=maps.get(file)?.get(text) || maps.get('*')?.get(text)
    const count = entry?.count
    // Only reuse the adjacent interpolation for a reviewed, side-effect-free path.
    // If upstream changes that binding, mark this site for review instead of guessing.
    const number = previous?.tag === 'b' && previous.children?.length === 1 ? previous.children[0] : previous
    const key = !count || (number?.type === 5 && number.content.content.trim() === count) ? entry?.key : undefined
    collect({line:loc.start.line,endLine:loc.end.line,kind,text,key,count,start:loc.start.offset,end:loc.end.offset})
  }
  function skipElement(node) {
    if (node.type !== 1) return false
    if (skip.has(node.tag) || node.props?.some(p => p.name === 'data-no-i18n')) return true
    // Vue consumes v-pre while parsing, so it is absent from node.props.
    const start = node.loc.start.offset
    const end = node.children[0]?.loc.start.offset ?? node.loc.end.offset
    const opening = code.slice(start,end).replace(/"[^"]*"|'[^']*'/g, '')
    return /\sv-pre(?=[\s=/>])/.test(opening)
  }
  function visit(node, previous) {
    if (!node || skipElement(node)) return
    if (node.type===2) record(node,'#text',node.content.trim(),previous)
    for (const p of node.props || []) {
      if (p.type===6 && isCaption(p.name) && p.value) record(p,p.name,p.value.content.trim())
    }
    for (const site of templateExpressions(node,code)) collect(site)
    if (node.tag==='textarea') return
    const phrase=sentence(node,code)
    // Reviewed component keys may carry plural rules and contextual translations.
    const scoped = phrase && node.children.some(c=>c.type===2 && maps.get(file)?.has(c.content.trim()))
    if (!scoped && phrase && maps.displays?.texts.has(phrase.text)) collect(phrase)
    else node.children?.forEach((child,i) => visit(child,node.children[i-1]))
  }
  visit(descriptor.template?.ast)
  return sites
}

// Vite's opt-in layout preview pads *unmapped* Chinese labels so the next
// upstream feature can be reviewed before any translations are available.
// Leave approved translations, input values, markup and interpolation intact.
function previewLabel(raw) {
  return raw.replace(/\p{Script=Han}+/gu, word => {
    const size = Array.from(word).length
    const padding = 'Wídē '.repeat(Math.ceil(size / 3)).slice(0, size * 2).trimEnd()
    return '⟦' + word + ' ' + padding + '⟧'
  })
}

export function translateTemplate(code,file,maps,preview=false) {
  const rendered=new MagicString(code)
  const parsed=file.endsWith('.vue') ? parse(code,{filename:file,sourceMap:false}) : null
  const script=maps.displays?.scripts.get(file)
  if (script) {
    const path=relative(dirname(resolve(src,file)),resolve(langDir,'display.js')).replaceAll('\\','/')
    const specifier=path.startsWith('.')?path:'./'+path
    const blocks=parsed ? [parsed.descriptor.script, parsed.descriptor.scriptSetup] : [{content:code,loc:{start:{line:1,offset:0}},lang:file.endsWith('.ts')?'ts':'js'}]
    for (const block of blocks) rewriteScript(rendered,block,script,specifier,file)
  }
  for (const site of parsed?inspectTemplate(code,file,maps,parsed):[]) {
    const {kind,key,start,end,count}=site
    if (site.display) {
      const call=displayCall(site)
      if (kind==='expression' || kind.startsWith(':')) rendered.overwrite(start,end,call)
      else if (kind==='#text' || kind==='sentence') {
        const raw=code.slice(start,end)
        rendered.overwrite(start+raw.length-raw.trimStart().length,start+raw.trimEnd().length,'{{ '+call+' }}')
      } else rendered.overwrite(start,end,':'+kind+'="'+call+'"')
      continue
    }
    if (!key) {
      if (preview && (kind === '#text' || kind === 'placeholder')) {
        const raw = code.slice(start,end)
        const expanded = previewLabel(raw)
        if (expanded !== raw) rendered.overwrite(start,end,expanded)
      }
      continue
    }
    const call=count ? "$msg('"+key+"', '', { count: "+count+" })" : "$msg('"+key+"')"
    if (kind==='#text') {
      const raw=code.slice(start,end)
      rendered.overwrite(start + raw.length-raw.trimStart().length, start+raw.trimEnd().length, '{{ '+call+' }}')
    } else {
      rendered.overwrite(start,end,':'+kind+'="'+call+'"')
    }
  }
  if (!rendered.hasChanged()) return
  return {code:rendered.toString(),map:rendered.generateMap({hires:true,source:file,includeContent:true})}
}

export function localizeTemplates() {
  let maps=mapping(), preview=false
  const affectsSites=file => /^[^./][^/]*\/(?:en|scripts)\.json$/.test(relative(displayRoot,file).replaceAll('\\','/'))
    || ['template-keys.json','template-counts.json','locales/zh-CN.json'].some(name=>resolve(file)===resolve(langDir,name))
  function refresh(server) {
    maps=mapping()
    server.moduleGraph.invalidateAll()
    server.ws.send({type:'full-reload'})
  }
  return {
    name:'neighborly-global-templates',
    enforce:'pre',
    configResolved(config) {
      preview = config.command === 'serve' && config.mode === 'i18n-layout'
    },
    buildStart() {
      this.addWatchFile(displayRoot)
      this.addWatchFile(resolve(langDir,'template-keys.json'))
      this.addWatchFile(resolve(langDir,'template-counts.json'))
      this.addWatchFile(resolve(langDir,'locales/zh-CN.json'))
    },
    // handleHotUpdate only sees edits. A newly synchronized module also has
    // to invalidate compiled templates when its first catalog is added.
    configureServer(server) {
      let timer
      function onFile(file) {
        if (!affectsSites(file)) return
        clearTimeout(timer)
        timer=setTimeout(()=>{
          try { refresh(server) } catch (error) { server.config.logger.error(error.message) }
        },100)
      }
      server.watcher.on('add',onFile).on('unlink',onFile)
      server.httpServer?.once('close',()=>{
        clearTimeout(timer)
        server.watcher.off('add',onFile).off('unlink',onFile)
      })
    },
    handleHotUpdate({file,server}) {
      if (!affectsSites(file)) return
      refresh(server)
      return []
    },
    transform(code,id) {
      if (!/\.(vue|[jt]s)$/.test(id) || !han.test(code)) return
      const file=relative(src,id).replaceAll('\\','/')
      if (file.startsWith('../') || file.includes(':')) return
      if (!id.endsWith('.vue') && !maps.displays.scripts.has(file)) return
      return translateTemplate(code,file,maps,preview)
    },
  }
}
