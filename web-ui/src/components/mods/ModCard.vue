<template>
  <article class="card mod-card" :class="{ 'card-interactive': interactive && !disabled }">
    <div
      class="summary" :class="{ 'is-disabled': interactive && disabled }"
      :role="interactive ? 'button' : undefined" :tabindex="interactive && !disabled ? 0 : undefined"
      :aria-disabled="interactive && disabled || undefined" :aria-label="interactive ? (nsfw ? $ui('查看{0}详情，含 NSFW 内容', [mod.name]) : $ui('查看{0}详情', [mod.name])) : undefined"
      :aria-haspopup="interactive ? 'dialog' : undefined"
      @click="inspect" @keydown.enter.prevent="inspect" @keydown.space.prevent="inspect"
    >
      <mod-art :code="!contentCount" :counts="mod.counts" />
      <div class="copy">
        <div class="name">
          <h3>{{ mod.name }}</h3>
          <span class="badges">
            <span v-if="packages.length === 1 && packages[0].version" class="version">v{{ packages[0].version }}</span>
            <span v-if="contentCount" class="kind">{{ packages.length > 1 ? contentCount + ' ' + $msg('mods.contentUnit', '', { count: contentCount }) : '内容包' }}</span>
            <span v-if="codeCount" class="kind code">{{ packages.length > 1 ? codeCount + ' ' + $msg('mods.codeUnit', '', { count: codeCount }) : '代码扩展' }}</span>
            <mod-nsfw-badge v-if="nsfw" />
          </span>
          <slot name="status" />
        </div>
        <p v-if="mod.description || fallback">{{ mod.description || fallback }}</p>
      </div>
    </div>
    <div class="actions">
      <div v-if="$slots.source" class="source"><slot name="source" /></div>
      <slot />
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import ModArt from './ModArt.vue'
import ModNsfwBadge from './ModNsfwBadge.vue'

const props = defineProps({
  mod: { type: Object, required: true },
  interactive: Boolean,
  disabled: Boolean,
  fallback: { type: String, default: '' },
})
const emit = defineEmits(['inspect'])
const nsfw = computed(() => props.mod.nsfw || props.mod.origin?.nsfw)
const packages = computed(() => props.mod.packages ?? [props.mod])
const codeCount = computed(() => packages.value.filter(pack => pack.type === 'code').length)
const contentCount = computed(() => packages.value.length - codeCount.value)
function inspect() {
  if (props.interactive && !props.disabled) emit('inspect')
}
</script>

<style scoped>
.mod-card {
  position: relative; display: grid; grid-template-columns: minmax(0, 1fr);
  align-items: start; gap: 14px; padding: 20px; min-width: 0;
  border: 1px solid var(--border); box-shadow: var(--shadow-xs); transition-duration: var(--dur-interaction);
}
.summary { display: flex; align-items: flex-start; gap: 16px; min-width: 0; text-align: left; }
.summary[role="button"] { cursor: pointer; }
.summary[role="button"]::after { content: ''; position: absolute; inset: 0; border-radius: var(--radius-lg); }
.summary.is-disabled { cursor: default; }
.summary:focus-visible::after { box-shadow: var(--focus-ring); }
.copy { min-width: 0; overflow-wrap: anywhere; }
.name, .actions { display: flex; align-items: center; flex-wrap: wrap; gap: 5px 8px; font-size: var(--fs-sm); color: var(--text-secondary); }
.name h3 { color: var(--text-bright); font-size: var(--fs-lg); margin: 0; line-height: 1.5; }
.badges { display: inline-flex; flex-wrap: wrap; gap: 5px; min-width: 0; font-size: var(--fs-sm); line-height: 1.5; }
.badges > span { padding: 1px 7px; border-radius: 6px; }
.version {
  color: color-mix(in srgb, var(--text-primary) 60%, var(--text-secondary)); font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, var(--bg-tertiary) 75%, var(--bg-secondary));
}
.kind {
  --tone: var(--accent-hover);
  color: color-mix(in srgb, var(--tone) 60%, var(--text-primary)); font-weight: 600;
  background: color-mix(in srgb, var(--tone) 12%, transparent);
}
.kind.code { --tone: var(--fun-blue); }
.copy p { margin: 5px 0 0; font-size: var(--fs-md); line-height: 1.6; color: color-mix(in srgb, var(--text-secondary) 72%, var(--text-primary));
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.actions { grid-column: 1 / -1; align-self: end; justify-content: flex-end; gap: 8px 12px; font-size: var(--fs-base); overflow-wrap: anywhere; }
.source { display: flex; align-items: center; gap: 4px 8px; flex-wrap: wrap; min-width: 0; margin-right: auto; }
.source :deep(a) { position: relative; color: var(--text-secondary); text-decoration: none; }
.source :deep(a:hover), .source :deep(a:focus-visible) { color: var(--accent-hover); text-decoration: underline; }
.mod-card:has(.summary:focus-visible) { border-color: var(--accent); }
@media (hover: hover) {
  .mod-card.card-interactive:hover { transform: translateY(-2px); border-color: var(--accent); box-shadow: var(--shadow-md); }
}
@media (hover: none), (prefers-reduced-motion: reduce) {
  .mod-card.card-interactive:hover { transform: none; }
}
@media (max-width: 600px) {
  .mod-card { padding: 15px 14px; gap: 10px; }
  .summary { gap: 12px; }
  .copy p { font-size: var(--fs-base); }
}
</style>
