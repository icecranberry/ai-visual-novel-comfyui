<template>
  <div ref="cardRoot" class="item-card" :class="{ editing: item._editing, unchecked: selectable && item.checked === 0 }">
    <!-- 编辑态 / 展示态 -->
    <CardHeightTransition :editing="item._editing">
      <div v-if="item._editing" class="edit-form">
        <label class="edit-field">
          <span class="edit-label">名称</span>
          <neighborly-input ref="nameInput" :model-value="edits.name ?? shown.name" @update:model-value="changeField('name', $event)" class="edit-input" size="sm" placeholder="名称" />
        </label>
        <label v-if="isEvents" class="edit-field">
          <span class="edit-label">标签（逗号分隔）</span>
          <neighborly-input :model-value="edits.tags ?? tagText" @update:model-value="changeField('tags', $event)" class="edit-input" size="sm" placeholder="如 小确幸, 日常感" />
        </label>
        <label class="edit-field">
          <span class="edit-label">描述</span>
          <neighborly-input :model-value="edits.desc ?? shown.desc" @update:model-value="changeField('desc', $event)" class="edit-input edit-textarea" type="textarea" rows="6" />
        </label>
      </div>

      <div v-else class="card-main">
        <div class="card-title-row">
          <!-- 勾选框：只决定这条话题参不参与抽题，条目本身不会被删掉 -->
          <div
            v-if="selectable"
            class="card-check"
            :class="{ on: item.checked !== 0 }"
            role="checkbox"
            :aria-checked="item.checked !== 0"
            tabindex="0"
            :title="item.checked !== 0 ? '已勾选：会参与抽题' : '未勾选：不参与抽题（条目保留）'"
            @click.stop="emit('toggle-check', item)"
            @keydown.enter.prevent.stop="emit('toggle-check', item)"
            @keydown.space.prevent.stop="emit('toggle-check', item)"
          >
            <svg v-if="item.checked !== 0" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="20,6 9,17 4,12" />
            </svg>
          </div>
          <span class="card-name">{{ shown.name }}</span>
        </div>
        <div class="card-desc">{{ shown.desc }}</div>
        <div v-if="isEvents && shown.funFrom?.length" class="card-tags">
          <span v-for="(t, ti) in shown.funFrom" :key="ti" class="tag">{{ t }}</span>
        </div>
      </div>
    </CardHeightTransition>

    <div class="card-actions">
      <neighborly-button v-if="!item._editing && item.id" size="sm" :disabled="publishing" @click="emit('publish', item)">立即发送</neighborly-button>
      <neighborly-button size="sm" @click="onToggleEdit">{{ item._editing ? '取消' : '编辑' }}</neighborly-button>
      <neighborly-button v-if="item._editing" variant="primary" size="sm" @click="save">保存</neighborly-button>
      <neighborly-button v-else variant="danger" size="sm" @click="emit('remove', item)">删除</neighborly-button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import CardHeightTransition from './CardHeightTransition.vue'
import NeighborlyButton from './ui/NeighborlyButton.vue'
import NeighborlyInput from './ui/NeighborlyInput.vue'

const props = defineProps({
  item: { type: Object, required: true },
  display: { type: Object, default: null },
  isEvents: { type: Boolean, default: false },
  // 朋友圈话题支持勾选（决定参不参与抽题）；奇遇事件库不启用
  selectable: { type: Boolean, default: false },
  publishing: { type: Boolean, default: false },
})
const emit = defineEmits(['edit', 'cancel', 'save', 'remove', 'toggle-check', 'publish'])

const cardRoot = ref(null)
const nameInput = ref(null)
function focusEditor() {
  if (!props.item._editing) return
  nameInput.value?.focus({ preventScroll: true })
  cardRoot.value?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    block: 'center',
  })
}
defineExpose({ focusEditor })

// Keep localized previews separate from source data. Untouched fields and
// tags must round-trip in the original language, even after a locale change.
const shown = computed(() => props.display || props.item)
const tagText = computed(() => (shown.value.funFrom || []).join(', '))
const edits = ref({})
watch(() => props.item._editing, () => { edits.value = {} })

function changeField(key, value) {
  if (key === 'tags' && edits.value.tags == null) {
    edits.value.originalTags = shown.value.funFrom || []
  }
  const initial = key === 'tags' ? tagText.value : shown.value[key]
  edits.value[key] = value === initial ? undefined : value
}

function save() {
  const changes = {}
  for (const key of ['name', 'desc']) {
    const value = edits.value[key]?.trim()
    if (value != null && value !== shown.value[key]) changes[key] = value
  }
  const { tags, originalTags } = edits.value
  if (tags != null) {
    changes.funFrom = tags.split(/[,，、]/).map(t => t.trim()).filter(Boolean).map(tag => {
      const index = originalTags.indexOf(tag)
      return index < 0 ? tag : props.item.funFrom[index]
    })
  }
  emit('save', props.item, changes)
}

function onToggleEdit() {
  if (props.item._editing) emit('cancel', props.item)
  else emit('edit', props.item)
}
</script>

<style scoped>
.item-card {
  display: flex; flex-direction: column; justify-content: space-between;
  border: 1px solid var(--glass-border, rgba(0,0,0,0.1));
  border-radius: 12px; padding: 12px;
  background: var(--glass-bg);
  transition: border-color 0.15s, box-shadow 0.15s;
}
.item-card:hover { border-color: rgba(var(--accent-rgb),0.35); box-shadow: 0 3px 16px rgba(var(--accent-rgb),0.06); }
.item-card.editing { border-color: var(--accent, var(--accent)); box-shadow: 0 0 0 2px rgba(var(--accent-rgb),0.15); }
.card-main { min-width: 0; }
.card-title-row { display: flex; align-items: center; justify-content: flex-start; gap: 8px; }
.card-name { font-size: 14px; font-weight: 700; color: var(--text-bright, #2b2b2b); }

/* 勾选框：未勾选的条目压暗，一眼看出哪些不参与抽题 */
.card-check {
  flex-shrink: 0;
  width: 16px; height: 16px;
  border-radius: 5px;
  border: 1.5px solid var(--border-strong, #ccc);
  display: flex; align-items: center; justify-content: center;
  color: #fff;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.card-check:hover { border-color: var(--accent); }
.card-check.on { background: var(--accent); border-color: var(--accent); }
.item-card.unchecked { opacity: 0.55; }
.item-card.unchecked:hover { opacity: 0.85; }
.card-desc {
  font-size: 12px; color: var(--text-primary, #555);
  line-height: 1.6; margin-top: 6px;
  min-height: var(--library-description-min-height, 0);
  display: -webkit-box; -webkit-line-clamp: var(--library-description-lines, 3); -webkit-box-orient: vertical; overflow: hidden;
}
.card-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.tag {
  font-size: 11px; padding: 2px 8px; border-radius: 999px;
  background: rgba(var(--accent-rgb),0.1); color: var(--accent-hover);
}
.card-actions { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; margin-top: 10px; }
.edit-form { display: flex; flex-direction: column; gap: 8px; }
.edit-field { display: flex; flex-direction: column; gap: 4px; }
.edit-label { font-size: 11px; color: var(--text-secondary, #888); }
.edit-input {
  padding: 6px 8px;
  font-size: 12px; box-sizing: border-box;
}
</style>
