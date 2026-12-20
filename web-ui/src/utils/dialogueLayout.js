import { dialogueCharacters } from './galgameDialogue.js'

// Let the browser handle word wrapping, punctuation and fallback fonts. Measuring
// glyphs independently misses whole-word breaks and can push the last line outside
// the dialogue box. Layout one hidden copy, then read only the page boundaries.
export function renderedDialoguePages(area, text, lines, lineHeight) {
  if (!text) return ['']
  const sample = document.createElement('span')
  const node = document.createTextNode(text)
  sample.setAttribute('aria-hidden', 'true')
  sample.style.cssText = 'position:absolute;inset:0 0 auto;display:block;visibility:hidden;pointer-events:none;white-space:pre-wrap;overflow-wrap:anywhere;'
  sample.append(node)
  area.append(sample)
  try {
    const offsets = [0]
    for (const char of dialogueCharacters(text)) offsets.push(offsets.at(-1) + char.length)
    const range = document.createRange()
    const top = index => {
      range.setStart(node, offsets[index])
      range.setEnd(node, offsets[index + 1])
      return range.getBoundingClientRect().top
    }
    const pages = []
    const end = offsets.length - 1
    for (let first = 0; first < end;) {
      const limit = top(first) + (lines - 0.5) * lineHeight
      let lo = first + 1, hi = end
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2)
        if (top(mid) < limit) lo = mid + 1
        else hi = mid
      }
      pages.push(text.slice(offsets[first], offsets[lo]))
      first = lo
    }
    return pages
  } finally {
    sample.remove()
  }
}
