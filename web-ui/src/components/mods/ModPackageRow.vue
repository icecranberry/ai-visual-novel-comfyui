<template>
  <div class="package-row" :class="{ selected, standalone }">
    <mod-art v-if="!standalone" class="icon" :code="pack.type === 'code'" :counts="pack.counts" />
    <div class="summary" :class="{ expanded: !$slots.action }">
      <div class="title">
        <h4 v-if="standalone">安装内容</h4>
        <strong v-else>{{ title || kind }}</strong>
        <span v-if="version">v{{ pack.version }}</span>
        <span class="state" :class="{ warning, positive }">{{ state }}</span>
        <span v-if="showId" class="package-id">包 ID <bdi>{{ pack.id }}</bdi></span>
      </div>
      <span v-if="title && !standalone">{{ kind }}</span>
      <slot name="meta" />
    </div>
    <slot name="action" />
    <div v-if="$slots.default" class="extra"><slot /></div>
  </div>
</template>

<script setup>
import { uiText } from '../../i18n/display.js'
import { computed } from 'vue'
import ModArt from './ModArt.vue'

const props = defineProps({
  pack: { type: Object, required: true }, title: String, version: Boolean, standalone: Boolean, showId: Boolean,
  state: String, warning: Boolean, positive: Boolean, selected: Boolean,
})
const kind = computed(() => props.pack.type === 'code' ? uiText('代码扩展') : uiText('内容包'))
</script>

<style scoped>
.package-row {
  display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center;
  gap: 0 14px; padding: 14px 16px; border-radius: var(--radius-md);
  background: var(--bg-secondary); border: 1px solid var(--border);
  color: var(--text-primary); font-size: var(--fs-base); line-height: 1.6; overflow-wrap: anywhere;
  transition: border-color var(--dur-interaction) var(--ease-standard);
}
.package-row.selected {
  border-color: color-mix(in srgb, var(--accent) 50%, var(--border));
  background: color-mix(in srgb, var(--accent) 4%, var(--bg-secondary));
}
.icon { width: 44px; border-radius: var(--radius-md); }
.summary { min-width: 0; color: color-mix(in srgb, var(--text-secondary) 70%, var(--text-primary)); }
.summary.expanded { grid-column: span 2; }
.title { display: flex; align-items: center; gap: 4px 9px; flex-wrap: wrap; }
.title strong { color: var(--text-bright); font-size: var(--fs-md); }
.title h4 { margin: 0; color: var(--text-bright); font-size: var(--fs-lg); line-height: 1.5; }
.package-id { margin-left: auto; font-size: var(--fs-sm); overflow-wrap: anywhere; }
.package-id bdi { margin-left: 3px; user-select: all; }
.state {
  padding: 1px 7px; border-radius: 6px; font-size: var(--fs-sm); font-weight: 600;
  background: color-mix(in srgb, currentColor 10%, transparent);
}
.positive { color: color-mix(in srgb, var(--fun-teal) 52%, var(--text-primary)); }
.warning { color: color-mix(in srgb, var(--danger) 68%, var(--text-bright)); }
.extra { grid-column: 2 / -1; min-width: 0; }
.standalone { grid-template-columns: minmax(0, 1fr) auto; }
.standalone .extra { grid-column: 1 / -1; }
@media (max-width: 600px) {
  .package-row { padding: 12px; column-gap: 10px; }
  .icon { width: 34px; border-radius: var(--radius-sm); }
  .extra { grid-column: 1 / -1; }
}
@media (max-width: 380px) {
  .icon { display: none; }
  .package-row:not(.standalone) .summary { grid-column: 1 / 3; }
}
</style>
