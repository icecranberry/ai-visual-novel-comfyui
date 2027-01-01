<template>
  <strong class="nsfw-badge">NSFW</strong>
</template>

<style scoped>
.nsfw-badge {
  display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 6px;
  font-size: var(--fs-sm); font-weight: 700; line-height: 1.5; white-space: nowrap;
  color: color-mix(in srgb, var(--danger) 64%, var(--text-bright));
  background: color-mix(in srgb, var(--danger) 15%, var(--bg-secondary));
}
</style>
