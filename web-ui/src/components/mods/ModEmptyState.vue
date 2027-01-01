<template>
  <div class="mod-empty" role="status">
    <mod-illustration :filtered="filtered" />
    <h3>{{ title }}</h3>
    <slot />
  </div>
</template>

<script setup>
import ModIllustration from './ModIllustration.vue'

defineProps({ title: { type: String, required: true }, filtered: Boolean })
</script>

<style scoped>
.mod-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: var(--mods-empty-height);
  gap: 12px;
  padding: 24px 16px 40px;
  text-align: center;
  font-size: var(--fs-md);
  color: color-mix(in srgb, var(--text-primary) 28%, var(--text-secondary));
}
.mod-empty svg { max-width: 100%; margin-bottom: 4px; }
.mod-empty h3 { margin: 0; font-size: 19px; line-height: 1.35; color: var(--text-bright); }
@container (max-width: 600px) {
  .mod-empty { padding: 18px 10px 30px; font-size: var(--fs-base); }
  .mod-empty svg { max-width: min(100%, 166px); }
  .mod-empty h3 { font-size: var(--fs-xl); }
}
</style>
