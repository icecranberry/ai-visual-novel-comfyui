<template>
  <div class="language-settings">
    <div class="language-field">
      <span class="language-name">{{ msg('global.language') }}</span>
      <neighborly-select v-model="uiPreference" :options="uiOptions" :aria-label="msg('global.language')" />
    </div>
    <div class="language-field">
      <span class="language-name" :title="msg('global.chatShared')">{{ msg('global.chat') }}</span>
      <neighborly-button v-if="failed" variant="secondary" size="sm" @click="load">{{ msg('global.retry') }}</neighborly-button>
      <neighborly-select v-else :model-value="chatLocale" :disabled="pending || !chatLocale" :options="languageOptions"
        :placeholder="msg('common.loading')" :aria-label="msg('global.chat')" :title="msg('global.chatShared')"
        @update:model-value="save" />
    </div>
  </div>
</template>

<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import { request } from '../api/index.js'
import { isSupportedLocale } from '../../../agent-core/src/shared/locales.js'
import { msg, uiPreference, languageOptions } from '../i18n/index.js'
import NeighborlySelect from './ui/NeighborlySelect.vue'
import NeighborlyButton from './ui/NeighborlyButton.vue'

const toast = inject('toast',null)
const uiOptions = computed(() => [{value:'system',label:msg('global.system')}, ...languageOptions])
const pending=ref(false), failed=ref(false), chatLocale=ref('')
async function load() {
  pending.value = true
  failed.value = false
  try {
    const data = await request('/config/chat-language',{cache:'no-store'})
    if (!isSupportedLocale(data.locale)) throw Error()
    chatLocale.value=data.locale
  } catch {
    failed.value=true
    toast?.(msg('global.readError'),'error')
  } finally { pending.value=false }
}
async function save(locale) {
  if (pending.value || locale===chatLocale.value || !isSupportedLocale(locale)) return
  pending.value=true
  try {
    const data = await request('/config/chat-language',{method:'PUT',body:{locale}})
    if (data.locale !== locale) throw Error()
    chatLocale.value=locale
    toast?.(msg('global.saved'),'success')
  } catch { toast?.(msg('global.saveError'),'error') }
  finally { pending.value=false }
}
onMounted(load)
</script>

<style scoped>
.language-settings {
  display: flex; flex-wrap: wrap; gap: 12px 18px;
  margin: 0 0 18px;
  container-type: inline-size;
}
.language-field {
  flex: 1 1 235px; display: grid; align-items: center;
  grid-template-columns: auto minmax(130px, 1fr); gap: 8px 12px; min-width: 0;
}
.language-name { color: var(--text-primary); font-size: var(--fs-base); font-weight: 600; overflow-wrap: anywhere; }
@container (max-width: 620px) {
  .language-field { flex: 1 1 142px; grid-template-columns: minmax(0,1fr); grid-template-rows: 1fr auto; }
  .language-name { align-self: end; }
}
</style>
