<template>
  <section ref="reader" class="readme" aria-label="仓库介绍" :aria-busy="loading" @scroll.passive="trackSection">
    <p v-if="!loading && !rendered && item.description" class="description">{{ item.description }}</p>
    <mod-loading v-if="loading" :class="{ initial: !rendered }" :heading="item.repo" :message="$ui('正在读取 README.md…')" />
    <div v-else-if="error || stale" class="status" role="status">
      <span>{{ stale ? '暂时无法更新，正在显示缓存的说明。' : error }}</span>
      <neighborly-button variant="link" size="sm" @click="load">重试</neighborly-button>
    </div>
    <p v-else-if="!rendered && !item.description" class="status">仓库暂未提供说明。</p>
    <div v-show="rendered" class="document">
      <div
        ref="article" class="markdown"
        @click="zoom" @keydown.enter="zoom" @keydown.space="zoom" @error.capture="imageError"
      />
      <nav v-if="headings.length" class="outline" aria-label="介绍目录">
        <strong>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11" />
          </svg>
          目录
        </strong>
        <div v-for="(heading, i) in headings" :key="i" class="entry" :class="{ current: i === active, nested: heading.nested }">
          <neighborly-button
            variant="link" size="sm" :tone="i === active ? '' : 'muted'" :hover-motion="false"
            :aria-current="i === active ? 'location' : undefined" @click="jump(i)"
          >
            <span>{{ heading.title }}</span>
          </neighborly-button>
        </div>
      </nav>
    </div>
    <Teleport to="body">
      <div v-if="images.length" style="--vel-z-index: 11000">
        <ImageLightbox
          :visible="zooming" :imgs="images" :index="index" :show-regenerate="false" :show-upscale="false"
          :show-delete="false" :show-download="false" @hide="zooming = false"
        />
      </div>
    </Teleport>
  </section>
</template>

<script setup>
import { uiText } from '../../i18n/display.js'
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import NeighborlyButton from '../ui/NeighborlyButton.vue'
import ModLoading from './ModLoading.vue'
import { githubReadme } from '../../api/mods.js'
import { renderReadme } from './renderReadme.js'

const ImageLightbox = defineAsyncComponent(() => import('../ImageLightbox.vue'))
const props = defineProps({ item: { type: Object, required: true } })
const zooming = defineModel('zooming', { type: Boolean, required: true })
const article = ref(null), images = ref([]), index = ref(0)
const rendered = ref(false), loading = ref(false), stale = ref(false), error = ref('')
const controller = new AbortController()

const reader = ref(null), headings = shallowRef([]), active = ref(0)
let endTarget = null

function prepareArticle(content) {
  const first = content.firstElementChild
  // 只省略和包名完全相同的纯文本首标题，保留作者的链接、图标和自定义标题。
  if (first?.tagName === 'H1' && !first.children.length && first.nextElementSibling &&
      first.textContent.trim() === props.item.name) first.remove()
  const sections = Array.from(content.children).filter(node =>
    ['H1', 'H2', 'H3'].includes(node.tagName) && node.textContent.trim())
  const main = sections.length > 12 ? sections.filter(node => node.tagName !== 'H3') : sections
  // 密集文档只列主章节，避免目录比介绍还长。
  const entries = main.length > 1 && main.length <= 24 ? main.map(node => ({
    node, title: node.textContent.trim(), nested: node.tagName === 'H3',
  })) : []
  if (entries.length && content.firstElementChild !== main[0]) {
    entries.unshift({ node: article.value, title: uiText('概述') })
  }
  headings.value = entries
  active.value = 0
  endTarget = null
}

function trackSection() {
  const pane = reader.value
  if (!headings.value.length || !pane.clientHeight) return
  if (pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 1) {
    active.value = endTarget ?? headings.value.length - 1
    return
  }
  const top = pane.getBoundingClientRect().top + 32
  active.value = Math.max(0, headings.value.findLastIndex(({ node }) => node.getBoundingClientRect().top <= top))
}

function jump(index) {
  const pane = reader.value
  const target = headings.value[index].node
  const top = pane.scrollTop + target.getBoundingClientRect().top - pane.getBoundingClientRect().top - 18
  // 文末的多个短章节会共用同一个滚动终点，保留用户实际点选的章节。
  endTarget = top >= pane.scrollHeight - pane.clientHeight ? index : null
  active.value = index
  pane.scrollTo({
    top: index === 0 ? 0 : top,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
}

async function load() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const result = await githubReadme(props.item, controller.signal)
    if (controller.signal.aborted) return
    const content = renderReadme(result.markdown, props.item)
    prepareArticle(content)
    rendered.value = !!(content.textContent.trim() || content.querySelector('img'))
    article.value.replaceChildren(content)
    stale.value = result.stale
  } catch (err) {
    if (!controller.signal.aborted) error.value = 'README.md 读取失败。' + (err.status ? err.message : '')
  } finally {
    loading.value = false
  }
}

function zoom(event) {
  const img = event.target
  if (img.tagName !== 'IMG') return
  event.preventDefault()
  const list = Array.from(article.value.querySelectorAll('img'))
  index.value = list.indexOf(img)
  images.value = list.map(node => node.src)
  zooming.value = true
}
function imageError({ target }) {
  if (target.tagName === 'IMG') target.replaceWith(target.alt || '图片加载失败')
}

onMounted(load)
onBeforeUnmount(() => controller.abort())
</script>

<style scoped>
.readme { container-type: size; min-width: 0; font-size: var(--fs-md); line-height: 1.8; color: var(--text-primary); overflow-wrap: anywhere; }
.initial { min-height: 100%; }
.description { margin: 0; white-space: pre-wrap; }
.status { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; margin: 0; font-size: var(--fs-base); color: var(--text-secondary); }
.status + .document, .description + .status { margin-top: 12px; }
.document { display: flex; gap: 32px; align-items: flex-start; }
.markdown { min-width: 0; flex: 1; }
.outline {
  position: sticky; top: 0; flex: 0 0 168px; max-height: 100cqh; overflow-y: auto;
  scrollbar-width: thin; color: var(--text-secondary); font-size: var(--fs-base); line-height: 1.5;
}
.outline strong { display: flex; align-items: center; gap: 7px; margin-bottom: 10px; color: var(--text-primary); }
.entry { position: relative; margin-left: 7px; padding: 6px 0 6px 11px; border-left: 2px solid var(--border); }
.entry.nested { padding-left: 22px; }
.entry.current { border-color: var(--accent); }
.entry > * { max-width: 100%; }
.entry span { min-width: 0; text-align: left; white-space: normal; line-height: 1.55; overflow-wrap: anywhere; }
.entry.current span { font-weight: 700; color: color-mix(in srgb, var(--accent-hover) 64%, var(--text-primary)); }
.markdown :deep(:is(p, ul, ol, pre, table, details, blockquote)) { margin: .8em 0; }
.markdown :deep(:is(h1, h2, h3, h4, h5, h6)) { margin: 1.4em 0 .55em; font-size: var(--fs-lg); color: var(--text-bright); line-height: 1.5; }
.markdown :deep(h1) { font-size: var(--fs-2xl); }
.markdown :deep(h2) {
  padding-left: 12px; font-size: var(--fs-xl); position: relative;
}
.markdown :deep(h2)::before {
  content: ''; position: absolute; left: 0; top: .24em; height: 1em; width: 4px;
  background: var(--accent); border-radius: var(--radius-full);
}
.markdown :deep(li)::marker { color: color-mix(in srgb, var(--accent) 70%, var(--text-primary)); font-weight: 700; }
.markdown :deep(:is(ul, ol)) { padding-left: 1.65em; }
.markdown :deep(ul) { list-style: disc; }
.markdown :deep(ol) { list-style: decimal; }
.markdown :deep(li + li) { margin-top: .25em; }
.markdown :deep(a) { color: var(--accent-hover); text-decoration: underline; text-underline-offset: 3px; }
.markdown :deep(blockquote) { padding: .5em 1em; color: var(--text-secondary); border-left: 3px solid var(--accent); background: var(--bg-sunken); }
.markdown :deep(:is(code, kbd)) { font-size: .92em; padding: .15em .4em; border-radius: 5px; background: var(--bg-sunken); }
.markdown :deep(pre) { overflow: auto; padding: 12px 16px; background: var(--bg-sunken); border-radius: var(--radius-md); line-height: 1.6; }
.markdown :deep(pre code) { padding: 0; background: transparent; }
.markdown :deep(table) { display: block; overflow-x: auto; border-collapse: collapse; }
.markdown :deep(:is(th, td)) { padding: 6px 12px; border: 1px solid var(--border); }
.markdown :deep(th) { background: var(--bg-sunken); }
.markdown :deep(hr) { border: 0; border-top: 1px solid var(--border); margin: 1.5em 0; }
.markdown :deep(summary) { cursor: pointer; font-weight: 600; }
.markdown :deep(img) { max-width: 100%; height: auto; vertical-align: middle; cursor: zoom-in; }
.markdown :deep(img:focus-visible) { outline: 2px solid var(--accent); }
.markdown :deep(> :first-child), .markdown :deep(blockquote > :first-child) { margin-top: 0; }
.markdown :deep(> :last-child), .markdown :deep(blockquote > :last-child) { margin-bottom: 0; }
@media (prefers-reduced-motion: no-preference) {
  .document { animation: reveal var(--dur-interaction) var(--ease-standard); }
  @keyframes reveal { from { opacity: 0; } to { opacity: 1; } }
}
@media (max-width: 767px), (max-height: 540px) {
  .outline { display: none; }
}
@media (max-width: 600px) {
  .markdown :deep(h1) { font-size: var(--fs-xl); }
  .markdown :deep(h2) { font-size: var(--fs-lg); }
}
</style>
