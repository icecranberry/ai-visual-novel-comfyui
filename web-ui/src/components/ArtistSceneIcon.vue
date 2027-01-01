<template>
  <svg class="scene-icon" viewBox="0 0 32 32" width="22" height="22" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <g v-if="scene === 'chat'" transform="rotate(-8 16 16)">
      <path d="M9 3.7H22Q29.4 3.7 29.4 11V17Q29.4 24 22 24H14.4L7 28.3 7.8 23.6Q2.8 22.3 2.8 17V11Q2.8 3.7 9 3.7Z" fill="var(--accent)" />
      <path d="M8 10.5Q9 7 13 7" stroke="var(--bg-secondary)" stroke-width="2" opacity=".6" />
      <path d="M9.7 14H10M15.9 14H16.2M22.1 14H22.4" stroke="var(--bg-secondary)" stroke-width="3.5" />
    </g>
    <g v-else-if="scene === 'moments'" transform="rotate(8 16 16)">
      <rect x="2" y="6.5" rx="4.2" width="28" height="20.5" fill="var(--apricot)" />
      <path d="M3 9l10.5 9q2.5 2 5 0L29 9" stroke="var(--bg-secondary)" stroke-width="2" />
      <path d="M15.8 21.4C8.7 16.7 13.5 12 16 15.5C19 12 23 17 15.8 21.4Z" fill="var(--accent-hover)" />
    </g>
    <g v-else-if="scene === 'event'" transform="rotate(-8 16 16)">
      <path d="M16 1C17.8 1 19.2 9.4 21.5 11.2S31 14.6 31 16.5 23.5 19.3 21.7 21.5 18 31 16 31 12.5 23.5 10.7 21.5 1 18.2 1 16.5 8.6 13.6 10.5 11.2 14.1 1 16 1" fill="var(--fun-gold)" />
      <path d="M16 10.8 18 14.3 21.4 16.2 18 18 16 22 14 18 10.4 16.2 14 14.3Z" fill="var(--bg-secondary)" />
      <path d="M25 3v5M22.5 5.5h5" stroke="var(--accent-hover)" stroke-width="2.6" />
    </g>
  </svg>
</template>

<script setup>
defineProps({ scene: { type: String, required: true } })
</script>

<style scoped>
.scene-icon {
  --apricot: color-mix(in srgb, var(--accent-2), var(--fun-gold) 45%);
  flex: none;
}
</style>
