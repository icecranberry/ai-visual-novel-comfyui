import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { checkGameLocales } from './game-locales.mjs'
import { parseArgs } from 'node:util'
import { createI18n } from 'vue-i18n'
import { babelParse } from 'vue/compiler-sfc'
import { pluralRules } from '../src/i18n/plurals.js'
import { mapping, loadJson, inspectTemplate, src } from './localize-template.mjs'
import { ANGEL_PERSONALITIES } from '../../agent-core/src/services/godSays/angelPersonalities.js'
import { DEFAULT_EVENT_TYPES } from '../../agent-core/src/db/seedEventTypes.js'
import { DEFAULT_MEDIA_OUTLETS } from '../../agent-core/src/db/seedMedia.js'
import { DEFAULT_MOMENT_TOPICS } from '../../agent-core/src/db/seedTopics.js'
import { STUDIO_FRAMES, STUDIO_FILTERS } from '../../agent-core/src/shared/photoStudioFinishRenderer.js'
import { supportedLocales } from '../../agent-core/src/shared/locales.js'
import { displayCatalog, unmatchedScriptEntries } from './display-catalog.mjs'
import { changedMessages, changedSourceKeys } from './translation-review.mjs'

const { values } = parseArgs({options: {
  report: {type: 'boolean'}, upstream: {type: 'boolean'}, since: {type: 'string'}, until: {type: 'string'},
  strict: {type: 'boolean'},
}})
const root = resolve(src, '../..')
const dictionaries = Object.fromEntries(supportedLocales.map(lang => [lang, loadJson('locales/' + lang)]))
const zh = dictionaries['zh-CN']
const placeholders = s => Array.from(s.matchAll(/\{([A-Za-z_]\w*)\}/g), m => m[1]).sort().join(',')
const problems = []
const counts = loadJson('template-counts')
for (const [lang, dict] of Object.entries(dictionaries)) {
  const i18n = createI18n({legacy:false, locale:lang, pluralRules, fallbackLocale:false, flatJson:true, messages:{[lang]:{...dict}}})
  for (const key of new Set([...Object.keys(zh), ...Object.keys(dict)])) {
    if (!zh[key] || typeof dict[key] !== 'string' || !dict[key].trim() || placeholders(dict[key]) !== placeholders(zh[key])) {
      problems.push(lang + ' ' + key + ' missing or inconsistent parameters')
      continue
    }
    try {
      const args = Object.fromEntries(placeholders(zh[key]).split(',').filter(Boolean).map(s => [s,2]))
      if (counts[key]) {
        const forms = dict[key].split('|').map(s => s.trim())
        for (const count of [0,1,2,5,11,21]) {
          const translated = i18n.global.t(key, { count }, { default:key })
          if (!forms.includes(translated)) problems.push(lang + ' ' + key + ' invalid plural form')
        }
      }
      if (i18n.global.t(key, args) === key) problems.push(lang + ' ' + key + ' could not be resolved')
    } catch (e) { problems.push(lang + ' ' + key + ' ' + e.message) }
  }
}

// Catalog translations live outside the upstream resources. Report changes
// by stable tag/id, even when a sync reorders or reformats the source JSON.
const catalogs = { clothing: 'clothing-library', backgrounds: 'photo-studio-backgrounds' }
let catalogSize = 0
for (const [section, resource] of Object.entries(catalogs)) {
  const raw = JSON.parse(readFileSync(resolve(root, 'agent-core/resources', resource + '.json'), 'utf8'))
  const categories = new Set([...raw.categories.map(c => c.label), ...raw.entries.flatMap(e => e.subcategories || [])])
  const entries = new Map(raw.entries.map(e => [e.tag ?? e.id, [e.label, e.description]]))
  if (entries.size !== raw.entries.length) problems.push(section + ' duplicate catalog keys')
  catalogSize += entries.size
  for (const lang of supportedLocales) {
    const table = loadJson('catalogs/' + section + '/' + lang)
    const check = (group, key, source) => {
      const fields = group === 'categories' ? [table.categories[key]] : table.entries[key]
      if (!Array.isArray(fields) || fields.length !== source.length || source.some((raw, i) =>
        typeof fields[i] !== 'string' || !fields[i].trim() || (lang === 'zh-CN' && raw !== fields[i]))) {
        problems.push([section, lang, group, key, 'missing or changed catalog text'].join(' '))
      }
    }
    for (const category of categories) check('categories', category, [category])
    for (const [key, source] of entries) check('entries', key, source)
    for (const [group, known] of [['entries', entries], ['categories', categories]]) {
      for (const key of Object.keys(table[group])) {
        if (!known.has(key)) problems.push([section, lang, group, key, 'removed from catalog'].join(' '))
      }
    }
  }
}

// Pose names repeat across camera angles. Keying by the source term avoids
// duplicating thousands of entries and still detects renames on sync.
const poses = JSON.parse(readFileSync(resolve(root, 'agent-core/assets/pose-gallery/catalog.json'), 'utf8'))
const seeds = [...DEFAULT_EVENT_TYPES, ...DEFAULT_MOMENT_TOPICS]
const media = DEFAULT_MEDIA_OUTLETS.map(({name, tagline, boards}) => ({name, tagline, boards}))
if (JSON.stringify(media) !== JSON.stringify(loadJson('catalogs/media/zh-CN'))) {
  problems.push('Media outlet or board changed. Review the source catalog and translations.')
}
// Read the seed without importing the database, its native driver or user config.
const dbSource = readFileSync(resolve(root, 'agent-core/src/db/index.js'), 'utf8')
const stickerSeed = babelParse(dbSource, { sourceType: 'module' }).program.body
  .flatMap(node => node.declaration?.declarations ?? [])
  .find(node => node.id?.name === 'DEFAULT_EMOJI_KEYS')?.init
const stickers = loadJson('sticker-keys')
if (stickerSeed?.type !== 'ArrayExpression' || stickerSeed.elements.some(node => node?.type !== 'StringLiteral')
  || JSON.stringify(stickerSeed.elements.map(node => node.value)) !== JSON.stringify(stickers)) {
  problems.push('Sticker categories changed. Check the default keys and translated labels.')
}
// Read the tool declarations without starting the backend or loading image services.
const toolSource = readFileSync(resolve(root, 'agent-core/src/services/godSays/moduleTools.js'), 'utf8')
const tools = babelParse(toolSource, { sourceType: 'module' }).program.body
  .flatMap(node => node.declaration?.declarations ?? [])
  .find(node => node.id?.name === 'GOD_MODULE_TOOLS')?.init
const divineTerms = new Set(ANGEL_PERSONALITIES.map(option => option.label))
if (tools?.type !== 'ArrayExpression') problems.push('Check GodSays tool declarations')
for (const node of tools?.elements ?? []) {
  const label = node?.callee?.name === 'tool' && node.arguments[2]
  if (label?.type !== 'StringLiteral') problems.push('Check GodSays tool label at ' + node?.loc.start.line)
  else divineTerms.add(label.value)
}
const weatherTerms = new Set(loadJson('catalogs/weather/zh-CN'))
const officialGames = resolve(src, '../../games/official')
const arcadeTerms = new Set(readdirSync(officialGames, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .flatMap(entry => {
    const game = JSON.parse(readFileSync(resolve(officialGames, entry.name, 'game.json'), 'utf8'))
    return [game.name, game.subtitle, game.description].filter(Boolean)
  }))
for (const error of loadJson('catalogs/arcade/zh-CN')) arcadeTerms.add(error)
catalogSize += divineTerms.size + weatherTerms.size + arcadeTerms.size
catalogSize += stickers.length + poses.length + seeds.length + media.reduce((sum, entry) => sum + 1 + entry.boards.length, 0)
for (const [section, terms] of [
  ['divine', divineTerms],
  ['weather', weatherTerms],
  ['arcade', arcadeTerms],
  ['media', new Set(media.flatMap(({ name, tagline, boards }) => [name, tagline, ...boards]))],
  ['poses', new Set(poses.flatMap(pose => [pose.name, pose.category, pose.system, pose.angle]))],
  ['library', new Set(seeds.flatMap(({ name, desc, funFrom = [] }) => [name, desc, ...funFrom]).filter(Boolean))],
]) {
  for (const lang of supportedLocales) {
    if (lang === 'zh-CN') continue
    const table = loadJson('catalogs/' + section + '/' + lang)
    for (const term of terms) {
      if (!Object.hasOwn(table, term) || typeof table[term] !== 'string' || !table[term].trim()) {
        problems.push(lang + ' missing ' + section + ' term ' + term)
      }
    }
    for (const term of Object.keys(table)) {
      if (!terms.has(term)) problems.push(lang + ' obsolete ' + section + ' term ' + term)
    }
  }
}

const displays=displayCatalog(true)
for (const key of stickers) {
  if (!displays.texts.has(key)) problems.push('Missing sticker category: ' + key)
}
// The public frame list also contains the special and comic presets.
for (const {label} of [...STUDIO_FRAMES, ...STUDIO_FILTERS]) {
  if (!displays.texts.has(label)) problems.push('Missing studio effect: ' + label)
}
const maps = mapping(), used = new Set(), pending = [], matched = []
for (const rel of readdirSync(src, { recursive:true }).sort()) {
  const file = rel.replaceAll('\\','/')
  if (!/\.(?:vue|[jt]s)$/.test(file)) continue
  const code = readFileSync(resolve(src, file),'utf8')
  for (const id of unmatchedScriptEntries(file,code,displays.scripts.get(file))) {
    problems.push('Stale script mapping: '+file+' '+id.slice(0,75))
  }
  displays.scripts.delete(file)
  // Check direct calls. Computed keys still need a review of the defining enum.
  for (const match of code.matchAll(/(?:^|[^\w$.])(?:\$msg|msg|tr)\(\s*['"]([a-z]\w*(?:\.\w+)+)['"]\s*[,)]/gm)) {
    if (!Object.hasOwn(zh, match[1])) problems.push(file + ' missing message ' + match[1])
  }
  // Direct phrase lookups are not counted as untranslated template nodes.
  // Parse the quoted string so escaped line breaks and paths use their runtime value.
  if (values.strict) for (const match of code.matchAll(/(?:^|[^\w$.])(?:\$ui|uiText)\(\s*("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')\s*[,)]/gm)) {
    if (!/\p{Script=Han}/u.test(match[1])) continue
    const text = babelParse('(' + match[1] + ')').program.body[0].expression.value
    if (!displays.texts.has(text)) problems.push(file + ' missing display phrase ' + text.slice(0, 75))
  }
  if (!file.endsWith('.vue')) continue
  for (const {key,text,kind,line,display} of inspectTemplate(code, file, maps)) {
    if (display) { matched.push({file,line,kind,phrase:text}); continue }
    if (!key) { pending.push({ file,line,kind,text }); continue }
    const scope = maps.get(file)?.has(text) ? file : '*'
    used.add(scope + '\0' + key)
    matched.push({ file,line,kind,key })
  }
}
for (const file of displays.scripts.keys()) problems.push('Missing UI source: '+file)
for (const [scope, table] of maps) for (const {key} of table.values()) {
  if (!used.has(scope + '\0' + key)) problems.push('Stale source mapping: ' + scope + ' ' + key)
}
if (values.strict) for (const item of pending) {
  problems.push(item.file + ':' + item.line + ' untranslated template ' + item.text.slice(0, 75))
}
const report = values.since || values.until || values.upstream
  ? changedMessages(values, maps) : { matched, pending }
if (values.since) report.changedSourceKeys = changedSourceKeys(values.since, zh)
console.log(supportedLocales.length + ' locales · ' + Object.keys(zh).length + ' messages · '
  + catalogSize + ' catalog items · ' + displays.texts.size+' UI phrases · '+ report.matched.length + ' mapped template sites · ' + report.pending.length + ' candidates to review'
  + (report.from ? ' · ' + report.review.length + ' changed lines for manual review (' + report.from.slice(0,10) + '..' + report.to.slice(0,10) + ')' : ''))
if (report.changedSourceKeys?.length) console.log('Review changes to Chinese defaults:', report.changedSourceKeys.join(', '))
if (values.report) {
  const out = resolve(root,'international/reports')
  const name = report.from ? 'changes.json' : 'templates.json'
  mkdirSync(out,{recursive:true})
  writeFileSync(resolve(out, name), JSON.stringify({...report, problems},null,2) + '\n')
  console.log('international/reports/' + name)
}
checkGameLocales()
if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1 }
