import { parse } from 'vue/compiler-sfc'
import { scriptSites } from './display-sites.mjs'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { supportedLocales } from '../../agent-core/src/shared/locales.js'

export function unmatchedScriptEntries(file, code, enrolled) {
  if (!enrolled) return []
  const expected=new Set(enrolled)
  function check(source,lang) {
    for (const site of scriptSites(source,0,1,lang)) expected.delete(site.id)
  }
  if(file.endsWith('.vue')){
    const { descriptor }=parse(code,{filename:file,sourceMap:false})
    for (const block of [descriptor.script,descriptor.scriptSetup]) if (block) check(block.content,block.lang)
  } else check(code,file.endsWith('.ts')?'ts':'js')
  return [...expected]
}

export const displayRoot=fileURLToPath(new URL('../src/i18n/displays/',import.meta.url))
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const args=value=>(value.match(/\{\d+\}/g)||[]).sort().join(',')
export function displayCatalog(verify=false) {
  const texts=new Set(), scripts=new Map()
  if (!existsSync(displayRoot)) return {texts,scripts}
  for (const group of readdirSync(displayRoot,{withFileTypes:true})) {
    if(!group.isDirectory()) continue
    const path=resolve(displayRoot,group.name)
    const labels=read(resolve(path,'en.json'))
    for(const text of Object.keys(labels)) {
      if (texts.has(text)) throw Error('Duplicate UI phrase across modules: '+text)
      texts.add(text)
    }
    const enroll=resolve(path,'scripts.json')
    if (existsSync(enroll)) for(const [name,ids] of Object.entries(read(enroll))) {
      if (!scripts.has(name)) scripts.set(name,new Set())
      for (const id of ids) scripts.get(name).add(id)
    }
    if (!verify) continue
    for(const lang of supportedLocales) {
      if(lang==='zh-CN')continue
      const values=lang==='en'?labels:read(resolve(path,lang+'.json'))
      for (const text of new Set([...Object.keys(values),...Object.keys(labels)])) {
        const value=values[text]
        if(!Object.hasOwn(labels,text) || typeof value!=='string' || !value.trim() || args(text)!==args(value)) {
          throw Error(group.name+'/'+lang+' invalid translation or parameters: '+text)
        }
      }
    }
  }
  for(const [file,ids] of scripts) for (const id of ids) {
    const text=id.split('|').slice(4).join('|')
    if(!texts.has(text))throw Error('Missing script translation in '+file+': '+text)
  }
  return {texts,scripts}
}
