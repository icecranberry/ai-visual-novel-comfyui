import { computed, shallowRef, watch } from 'vue'
import { locale } from './index.js'

// These catalogues are much larger than the controls around them. Load only
// the active library and language, and ignore late results after a switch.
const catalogs = import.meta.glob('./catalogs/*/*.json', { import: 'default' })

function useCatalogData(section, active, indexed) {
  const table = shallowRef(null)
  watch(() => active() && locale.value, async (lang, _, invalidate) => {
    let current = true
    invalidate(() => { current = false })
    // Keep the current text while the modal fades out.
    if (!lang || lang === table.value?.lang) return
    if (lang === 'zh-CN') { table.value = null; return }
    try {
      const load = name => catalogs[`./catalogs/${section}/${name}.json`]()
      const [source, messages] = await Promise.all([indexed ? load('zh-CN') : null, load(lang)])
      if (current) table.value = { lang, source, messages }
    } catch (error) {
      if (current) table.value = null
      console.error('Could not load catalogue translations', section, lang, error)
    }
  }, { immediate: true })

  return table
}

// For resources with repeated terms (e.g. five angles of one pose) the
// upstream term is the key. New or edited terms fall back to their source.
export function useCatalogTerms(section, active = () => true) {
  const table = useCatalogData(section, active, false)
  return value => {
    const terms = table.value?.messages
    return terms && Object.hasOwn(terms, value) ? terms[value] : value
  }
}

export function useCatalogText(section, active) {
  const table = useCatalogData(section, active, true)

  function label(value) {
    const labels = table.value?.messages.categories
    return labels && Object.hasOwn(labels, value) ? labels[value] : value
  }

  function category(option) {
    return option.value === option.label ? { ...option, label: label(option.value) } : option
  }

  // Only show a translation if the original, unmodified field still matches
  // the shipped entry. A mod may edit one field and leave the others intact.
  function field(entry, prop) {
    const raw = entry?.[prop]
    const data = table.value
    if (!data || !entry || entry.modId || entry.modFields?.[prop] || entry.source === 'custom') return raw
    const key = entry.tag ?? entry.id
    const index = prop === 'label' ? 0 : 1
    if (data.source.entries[key]?.[index] !== raw) return raw
    return data.messages.entries[key]?.[index] || raw
  }

  return { label, category, field }
}

export function useWardrobe(catalog, active) {
  const { label, category, field } = useCatalogText('clothing', active)
  const entries = computed(() => catalog.value.entries.map(item => {
    const name = field(item, 'label')
    const description = field(item, 'description')
    if (name === item.label && description === item.description) return item
    return {
      ...item, label: name, description,
      aliases: [...(item.aliases || []), item.label],
      originalDescription: item.description,
    }
  }))
  const categories = computed(() => catalog.value.categories.map(category))
  return { entries, categories, subcategoryLabel: label }
}
