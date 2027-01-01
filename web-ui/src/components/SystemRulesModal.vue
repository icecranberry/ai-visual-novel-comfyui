<template>
  <neighborly-modal :model-value="modelValue" title="破限词修改" wide :transition-ms="300" :close-disabled="saving" @update:model-value="emit('update:modelValue', $event)">
    <div class="system-rules-editor" :aria-busy="loading">
      <neighborly-input v-model="draft" type="textarea" :rows="14" :disabled="loading || saving || !loaded" placeholder="在此输入自定义规则，留空使用默认规则。" aria-label="破限词" aria-describedby="system-rules-hint" />
      <p id="system-rules-hint" class="system-rules-hint">留空使用默认破限词。系统始终在破限词后追加内置创作规则。</p>
      <p v-if="error" class="system-rules-error" role="alert">{{ error }}</p>
      <neighborly-button v-if="!loading && !loaded" @click="load">重新加载</neighborly-button>
    </div>
    <template #footer>
      <neighborly-button :disabled="saving" @click="emit('update:modelValue', false)">取消</neighborly-button>
      <neighborly-button variant="primary" :loading="saving" :disabled="loading || !loaded" @click="save">保存</neighborly-button>
    </template>
  </neighborly-modal>
</template>

<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'
import NeighborlyModal from './ui/NeighborlyModal.vue'
import NeighborlyInput from './ui/NeighborlyInput.vue'
import NeighborlyButton from './ui/NeighborlyButton.vue'
import { getSystemRulesOverride, saveSystemRulesOverride } from '../api/index.js'

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])
const draft = ref('')
const loading = ref(false)
const loaded = ref(false)
const saving = ref(false)
const error = ref('')
let session = 0
watch(() => props.modelValue, open => {
  session++
  if (open) { draft.value = ''; load() }
}, { immediate: true })
onBeforeUnmount(() => session++)

async function load() {
  const current = session
  loading.value = true
  loaded.value = false
  error.value = ''
  try {
    const result = await getSystemRulesOverride()
    if (current !== session) return
    draft.value = result.content || ''
    loaded.value = true
  } catch (err) {
    if (current === session) error.value = err.message || '加载失败，请重试'
  } finally {
    if (current === session) loading.value = false
  }
}

async function save() {
  if (saving.value || loading.value || !loaded.value) return
  saving.value = true
  error.value = ''
  try {
    await saveSystemRulesOverride(draft.value)
    emit('update:modelValue', false)
  } catch (err) {
    error.value = err.message || '保存失败，请重试'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.system-rules-editor { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.system-rules-hint, .system-rules-error { margin: 0; font-size: var(--fs-sm); line-height: 1.6; overflow-wrap: anywhere; }
.system-rules-hint { color: var(--text-secondary); }
.system-rules-error { color: var(--danger); }
</style>
