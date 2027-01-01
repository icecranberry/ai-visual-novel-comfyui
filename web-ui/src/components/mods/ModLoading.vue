<template>
  <div class="mod-loading" role="status">
    <mod-illustration filtered class="loading-art" />
    <div class="loading-copy">
      <strong>{{ heading }}</strong>
      <span v-if="message" class="hint">{{ message }}</span>
      <span class="loading-track" aria-hidden="true" />
    </div>
  </div>
</template>

<script setup>
import ModIllustration from './ModIllustration.vue'

defineProps({ heading: { type: String, required: true }, message: String })
</script>

<style scoped>
.mod-loading {
  display: flex; align-items: center; justify-content: center; gap: 16px; padding: 16px 0;
  overflow-wrap: anywhere; line-height: 1.65; font-size: var(--fs-md);
}
.loading-art { flex: none; width: 104px; }
.loading-copy { display: grid; gap: 4px; min-width: 0; max-width: 48ch; }
.loading-copy strong { color: var(--text-bright); font-size: var(--fs-lg); line-height: 1.45; }
.hint { color: color-mix(in srgb, var(--text-secondary) 70%, var(--text-primary)); font-size: var(--fs-base); }
.loading-track {
  height: 4px; margin-top: 6px; overflow: hidden; border-radius: var(--radius-full);
  background: color-mix(in srgb, var(--accent) 16%, transparent);
}
.loading-track::before {
  content: ''; display: block; width: 40%; height: 100%; border-radius: inherit;
  background: var(--accent);
}
@media (prefers-reduced-motion: no-preference) {
  .mod-loading { animation: reveal var(--dur-interaction) var(--ease-standard); }
  .loading-track::before { animation: checking 1.15s ease-in-out infinite alternate; }
}
@keyframes checking { to { transform: translateX(150%); } }
@keyframes reveal { from { opacity: 0; } to { opacity: 1; } }
@media (max-width: 600px) {
  .mod-loading { flex-direction: column; gap: 10px; text-align: center; padding: 10px 0; }
  .loading-art { width: 86px; }
  .loading-copy { max-width: 100%; }
}
</style>
