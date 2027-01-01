<template>
  <ul v-if="items.length" class="extension-tags" :class="{ explained: explain }">
    <li v-for="item in items" :key="item.id" :class="item.id">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path v-if="item.id === 'client'" d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16" />
        <g v-else-if="item.id === 'server'">
          <rect x="3" y="3" width="18" height="7" rx="2" />
          <rect x="3" y="14" width="18" height="7" rx="2" />
          <path d="M7 6.5h.01M7 17.5h.01M14 6.5h3m-3 11h3" />
        </g>
        <path v-else-if="item.id === 'css'" d="M4 4h13v6H4zM17 7h3v6h-9v3m-2 0h4v5H9z" />
        <path v-else-if="item.id === 'page'" d="M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 9h18M7 6.5h.01M7 13h10M7 16h6" />
        <path v-else-if="item.id === 'api'" d="M8 3v5m8-5v5M5 8h14v3a7 7 0 0 1-14 0ZM12 18v3" />
        <path v-else-if="item.id === 'system'" d="M4 4h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM12 17v4m-5 0h10M7 8l3 2.5L7 13m6 0h4" />
        <g v-else-if="item.id === 'network'">
          <circle cx="12" cy="12" r="9.5" />
          <ellipse cx="12" cy="12" rx="4" ry="9.5" />
          <path d="M3 12h18" />
        </g>
      </svg>
      <span v-if="explain && item.context" class="part">
        <strong>{{ item.label }}</strong>
        <span>{{ item.context }}</span>
      </span>
      <span v-else>{{ item.label }}<span v-if="item.note" class="note">{{ item.note }}</span></span>
    </li>
  </ul>
</template>

<script setup>
defineProps({ items: { type: Array, required: true }, explain: Boolean })
</script>

<style scoped>
.extension-tags { display: flex; flex-wrap: wrap; gap: 6px; list-style: none; padding: 0; margin: 0; }
.client, .page { --tone: var(--fun-blue); }
.server, .api { --tone: var(--fun-purple); }
.css { --tone: var(--fun-pink); }
.system { --tone: var(--fun-orange); }
.network { --tone: var(--fun-teal); }
li {
  display: flex; align-items: flex-start; gap: 5px; min-width: 0; padding: 5px 7px;
  color: var(--text-primary); font-size: var(--fs-base); line-height: 1.5; overflow-wrap: anywhere;
  border-radius: var(--radius-sm); background: color-mix(in srgb, var(--tone) 12%, var(--bg-secondary));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tone) 18%, transparent);
}
.note { display: inline-block; max-width: 100%; text-wrap: balance; }
svg { flex: none; margin-top: calc(.75em - 8px); color: color-mix(in srgb, var(--tone) 76%, var(--text-primary)); }
.explained { gap: 8px; }
.explained li { align-items: center; gap: 10px; padding: 8px 14px; }
.explained svg { width: 22px; height: 22px; margin-top: 0; }
.part { display: grid; gap: 1px; }
.part strong { color: var(--text-bright); }
.part > span { color: color-mix(in srgb, var(--text-primary) 58%, var(--text-secondary)); font-size: var(--fs-sm); }
@media (max-width: 600px) {
  .explained { width: 100%; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 108px), 1fr)); }
  .explained li { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 3px 6px; padding: 8px 10px; }
  .explained svg { width: 16px; height: 16px; }
  .part { display: contents; }
  .part > span { grid-column: 1 / -1; }
}
</style>
