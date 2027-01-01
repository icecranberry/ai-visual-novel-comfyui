<template>
  <header class="package-header">
    <div class="identity">
      <div class="kind" :class="{ code: codeOnly }">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path v-if="codeOnly" d="m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18" />
          <path v-else d="m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10M7.5 4.5l9 5" />
        </svg>
        {{ kind }}
        <span v-if="packages.length === 1" class="version">v{{ packages[0].version }}</span>
        <mod-nsfw-badge v-if="nsfw" />
      </div>
      <div class="title">
        <h2>{{ name }}</h2>
        <span v-if="note" :class="{ warning: conflict }">{{ note }}</span>
      </div>
      <div class="origin">
        <span class="repo">
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
            <circle cx="6" cy="5" r="3" /><circle cx="18" cy="5" r="3" /><circle cx="6" cy="19" r="3" /><path d="M6 8v8m12-8v1q0 4-6 4t-6 3" />
          </svg>
          <mod-github-source v-if="source" :source="source" />
          <a v-else :href="'https://github.com/' + repo" target="_blank" rel="noopener noreferrer">{{ repo }} ↗</a>
        </span>
        <time v-if="updated" :datetime="updatedAt">{{ updated }} 更新</time>
      </div>
      <p v-if="nsfw && source" class="warning nsfw-notice">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3ZM12 9v5m0 3h.01" />
        </svg>
        作者标记此仓库包含 NSFW 内容。
      </p>
    </div>
    <mod-illustration class="parcel" :code="codeOnly" />
  </header>
</template>

<script setup>
import { uiText } from '../../i18n/display.js'
import { locale, msg } from '../../i18n/index.js'
import { computed } from 'vue'
import ModGithubSource from './ModGithubSource.vue'
import ModIllustration from './ModIllustration.vue'
import ModNsfwBadge from './ModNsfwBadge.vue'

const props = defineProps({
  name: String, packages: { type: Array, required: true }, nsfw: Boolean, note: String, conflict: Boolean,
  repo: String, source: Object, updatedAt: String,
})
const codeCount = computed(() => props.packages.filter(pack => pack.type === 'code').length)
const codeOnly = computed(() => codeCount.value === props.packages.length)
const kind = computed(() => {
  const count = props.packages.length
  if (count === 1) return codeOnly.value ? uiText('代码扩展') : uiText('内容包')
  const code = codeCount.value
  return [count > code && (count - code) + ' ' + msg('mods.contentUnit', '', { count: count - code }), code && code + ' ' + msg('mods.codeUnit', '', { count: code })].filter(Boolean).join(' · ')
})
const updated = computed(() => {
  if (!props.updatedAt) return ''
  const date = new Date(props.updatedAt)
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString(locale.value) : ''
})
</script>

<style scoped>
.package-header {
  --tint: color-mix(in srgb, var(--accent) 10%, var(--bg-secondary));
  position: relative; isolation: isolate; display: flex; align-items: center; justify-content: space-between;
  gap: 16px; padding: 0 24px; overflow-wrap: anywhere; font-size: var(--fs-base);
  color: color-mix(in srgb, var(--text-secondary) 65%, var(--text-primary));
  background: linear-gradient(105deg, var(--tint), color-mix(in srgb, var(--fun-gold) 12%, var(--bg-secondary)));
}
.package-header::before {
  content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background: radial-gradient(circle, color-mix(in srgb, var(--fun-orange) 30%, transparent) 1.2px, transparent 1.4px) 0 0 / 10px 10px;
  mask-image: linear-gradient(105deg, transparent 46%, black);
}
.identity { min-width: 0; display: grid; gap: 6px; padding: 18px 0; }
.kind, .title, .origin, .repo { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; line-height: 1.5; }
.kind { gap: 4px 7px; font-weight: 700; color: color-mix(in srgb, var(--accent-hover) 64%, var(--text-primary)); }
.kind.code { color: color-mix(in srgb, var(--fun-blue) 62%, var(--text-primary)); }
.version { padding: 0 6px; border-radius: 6px; background: color-mix(in srgb, currentColor 10%, transparent); font-variant-numeric: tabular-nums; }
.title h2 { margin: 0; color: var(--text-bright); font-size: var(--fs-2xl); line-height: 1.35; }
.origin { column-gap: 16px; }
.repo { min-width: 0; flex-wrap: nowrap; gap: 5px; }
.repo svg { flex-shrink: 0; }
.repo a { color: var(--text-primary); text-decoration: none; }
.repo a:hover, .repo a:focus-visible { text-decoration: underline; text-underline-offset: 3px; }
.warning { color: color-mix(in srgb, var(--danger) 70%, var(--text-bright)); }
.nsfw-notice {
  display: flex; align-items: flex-start; gap: 6px; margin: 3px 0 0;
  font-size: var(--fs-base); font-weight: 500; line-height: 1.5;
}
.nsfw-notice svg { flex: none; margin-top: 2px; }
.parcel { flex: none; width: 178px; }
@media (max-width: 600px) {
  .package-header { padding: 0 14px; gap: 6px; }
  .identity { padding: 14px 0; gap: 4px; }
  .title h2 { font-size: var(--fs-xl); }
  .parcel { width: 25%; }
  .origin { font-size: var(--fs-sm); }
}
@media (max-width: 359px), (max-height: 500px) {
  .parcel { display: none; }
  .identity { padding: 9px 0; }
}
</style>
