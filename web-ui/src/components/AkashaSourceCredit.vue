<template>
  <span>{{ $ui('智慧宫资料由以下站点提供') }} <a :href="homepage" target="_blank" rel="noopener noreferrer">{{ homepage }}</a></span>
</template>

<script setup>
const homepage = 'https://agent.zlb.ink/'
</script>

<style scoped>
a { color: var(--accent); text-decoration: underline; overflow-wrap: anywhere; }
</style>
