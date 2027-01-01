<template>
  <neighborly-modal
    :visible="!!detail" title="道具详情" panel-class="item-detail-modal"
    :z-index="11000" :suspended="picking" @close="emit('close')"
  >
    <div class="detail-body">
      <div class="detail-image">
        <img v-if="detail.image_url" :src="detail.image_url" alt="" />
        <ItemFallbackIcon v-else />
      </div>
      <div class="detail-name-row">
        <span class="detail-name">{{ detail.name }}</span>
      </div>
      <div class="detail-kind">{{ KIND_LABELS[detail.kind] || KIND_LABELS.unknown }}</div>
      <p class="detail-desc">{{ detail.description }}</p>
    </div>
    <template #footer>
      <neighborly-button variant="ghost" tone="danger" @click="emit('discard', detail)">丢弃</neighborly-button>
      <neighborly-button variant="primary" :disabled="detail.status !== 'ready'" @click="emit('use', detail)">使用</neighborly-button>
    </template>
  </neighborly-modal>

  <neighborly-modal
    :visible="picking" title="选择角色" panel-class="item-recipient-modal"
    :z-index="11010" @close="emit('cancel')"
  >
    <p class="recipient-question">{{ pending?.source_type === 'trade'
      ? $ui('把「{0}」送给谁？', [pending.name])
      : $ui('对谁使用「{0}」？', [pending?.name]) }}</p>
    <p v-if="!characters.length" class="recipient-empty">暂无可以选择的角色</p>
    <div v-else class="char-grid">
      <div
        v-for="char in characters" :key="char.id" class="char-card" role="button" tabindex="0"
        @click="emit('pick', char)" @keydown.enter.prevent="emit('pick', char)" @keydown.space.prevent="emit('pick', char)"
      >
        <div class="char-card-inner">
          <img v-if="char.avatar_path" :src="char.avatar_path" class="char-avatar" alt="" />
          <span v-else class="char-avatar char-avatar-fallback" aria-hidden="true">{{ (characterLabel(char) || char.name || '?')[0] }}</span>
          <span class="char-name">{{ characterLabel(char) || char.name || $ui('未命名角色') }}</span>
        </div>
      </div>
    </div>
  </neighborly-modal>
</template>

<script setup>
import { characterLabel } from '../i18n/index.js'
import { ITEM_KIND_LABELS as KIND_LABELS } from '../composables/useBackpackActions.js'
import NeighborlyModal from './ui/NeighborlyModal.vue'
import NeighborlyButton from './ui/NeighborlyButton.vue'
import ItemFallbackIcon from './ItemFallbackIcon.vue'

defineProps({
  detail: Object,
  pending: Object,
  picking: Boolean,
  characters: { type: Array, default: () => [] },
})
const emit = defineEmits(['close', 'cancel', 'use', 'discard', 'pick'])
</script>

<style scoped>
.detail-body {
  text-align: center;
  overflow-wrap: anywhere;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4px 2px 2px;
}
.detail-image {
  width: min(208px, 100%, 32dvh);
  aspect-ratio: 1;
  border-radius: 16px;
  background: var(--bg-tertiary);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
  flex-shrink: 0;
}
.detail-image img { width: 100%; height: 100%; object-fit: cover; }
.detail-name-row { display: flex; align-items: center; gap: 8px; }
.detail-name { font-weight: 700; font-size: 16px; color: var(--text-bright); }
.detail-kind { margin-top: 6px; font-size: 12px; color: var(--accent); font-weight: 600; }
.detail-desc { margin: 10px 0 0; font-size: 13px; line-height: 1.7; color: var(--text-primary); text-align: center; }
.char-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(96px, 100%), 1fr));
  gap: 8px;
  padding-bottom: 4px;
}
.char-card { cursor: pointer; border-radius: 12px; transition: background 0.15s; }
.char-card:hover { background: var(--bg-tertiary); }
.char-card-inner { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 6px; }
.char-avatar { width: 52px; height: 52px; border-radius: 50%; object-fit: cover; }
.char-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--accent-light);
  color: #fff;
  font-weight: 700;
  font-size: 18px;
}
.char-name {
  font-size: 12px;
  color: var(--text-primary);
  text-align: center;
  max-width: 100%;
  overflow-wrap: anywhere;
}
.recipient-question, .recipient-empty {
  margin: 0 0 12px;
  font-size: var(--fs-sm);
  line-height: 1.6;
  font-weight: 600;
  color: var(--text-bright);
  overflow-wrap: anywhere;
}
.recipient-empty { color: var(--text-secondary); font-weight: 400; }
</style>
