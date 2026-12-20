import { computed, shallowRef, toDisplayString, toValue } from 'vue'

// Plain, reviewed UI phrases. Do not feed user data, API payloads or the DOM to
// this lookup. Values are interpolated once, as text, never compiled or parsed.
const files = import.meta.glob(['./displays/*/*.json', '!./displays/*/scripts.json'], { import:'default' })
const messages = shallowRef({})
const cache = new Map()
let requested
function load(lang) {
  if (lang==='zh-CN') return Promise.resolve({})
  const parts = Object.entries(files).filter(([key])=>key.endsWith('/'+lang+'.json'))
  return Promise.all(parts.map(([,resolve])=>resolve())).then(values=>Object.assign(Object.create(null),...values))
}

export async function setDisplayLanguage(lang) {
  requested=lang
  if (!cache.has(lang)) cache.set(lang,load(lang))
  try {
    const result=await cache.get(lang)
    if (requested===lang) messages.value=result
  } catch (error) {
    cache.delete(lang)
    if (requested===lang) messages.value={}
    console.error('Could not load interface translations',error)
  }
}

// Keep provider messages verbatim. Store a getter for built-in messages so
// a language switch also refreshes an error that is already on screen.
export function useDisplayMessage() {
  const message = shallowRef('')
  return computed({
    get: () => toValue(message.value),
    set: value => { message.value = value },
  })
}

export function uiText(source,params) {
  const table=messages.value
  const result=Object.hasOwn(table,source) ? table[source] : source
  if (!params?.length) return result
  return result.replace(/\{([0-9]+)\}/g,(_,n)=>toDisplayString(params[n]))
}
