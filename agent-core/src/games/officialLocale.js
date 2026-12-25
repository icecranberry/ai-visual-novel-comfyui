import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { isSupportedLocale } from '../shared/locales.js'

const official = new Set(['midnight-tavern', 'trpg-simulator', 'velvet-monopoly', 'parallel-life', 'holo-card-arena'])
export const columns = ['en','ja','ko','de','fr','ru']
export const fingerprint = code => createHash('sha256').update(code).digest('hex')

export function renderGameText(code, sites, phrases, language) {
  const column = columns.indexOf(language)
  let start = 0
  const parts = []
  for (const [offset, length, key] of sites) {
    parts.push(code.slice(start, offset), phrases[key][column])
    start = offset + length
  }
  parts.push(code.slice(start))
  return parts.join('')
}

// The player captures the language at launch. Never reload a running session
// or inspect any saves, messages, community scripts or generated story text.
// Translations are optional. A missing pack or an upstream file change
// should leave the original game playable.
async function optionalText(path) {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return null
  }
}

export async function localizedAsset(game, name, file, language) {
  if (game.source !== 'official' || !official.has(game.id) ||
      !isSupportedLocale(language) || language === 'zh-CN' || !/\.(?:html|js)$/.test(name)) return
  const asset = extension => new URL('./locales/' + game.id + extension, import.meta.url)
  const index = JSON.parse(await optionalText(asset('.sites.json')))
  if (!index || !Object.hasOwn(index, name)) return
  const { digest, sites } = index[name]
  const [source, table] = await Promise.all([readFile(file, 'utf8'), optionalText(asset('.json'))])
  if (!table) return
  const code = source.replace(/\r\n/g,'\n')
  if (fingerprint(code) !== digest) return
  const phrases = JSON.parse(table)
  const column = columns.indexOf(language)
  if (sites.some(([, , key]) => !phrases[key]?.[column])) return
  const translated = renderGameText(code, sites, phrases, language)
  if (name === 'scene.js' && index['scene-chunk.js']) {
    return translated.replace('"./scene-chunk.js"', '"./scene-chunk.js?lang=' + language + '"')
  }
  if (!name.endsWith('.html')) return translated
  const nested = name === 'tabletop/index.html'
  const css = nested ? '' : await optionalText(asset('.css')) ?? ''
  // A sandboxed tabletop is a second document. Resolve both static and lazy
  // module imports here, leaving packages and user modules outside the map.
  const base = nested ? '../' : './'
  const imports = {}
  if (game.id === 'trpg-simulator') {
    for (const path of Object.keys(index)) {
      if (/^[a-z0-9/-]+\.js$/i.test(path)) imports[base + path] = base + path + '?lang=' + language
    }
  }
  const map = Object.keys(imports).length ? '<script type="importmap">' + JSON.stringify({ imports }) + '</script>' : ''
  return translated.replace('<head>', '<head>' + map).replace('lang="zh-CN"', 'lang="' + language + '"')
    .replace(/(<script\b[^>]*\bsrc="\.\/)([^"?]+\.js)"/g, (tag, prefix, path) =>
      Object.hasOwn(index, nested ? 'tabletop/' + path : path) ? prefix + path + '?lang=' + language + '"' : tag)
    .replace('</head>', () => '<style>' + css + '</style></head>')
}
