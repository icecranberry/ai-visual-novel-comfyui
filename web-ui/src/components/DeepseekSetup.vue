<template>
  <div class="deepseek-setup">
    <Transition name="setup-content" mode="out-in">
      <div v-if="!editing" key="connected" class="setup-summary">
        <div class="setup-heading">
          <h4>DeepSeek · {{ msg(connected ? 'setup.connected' : 'setup.configured') }}</h4>
          <span class="setup-status">{{ msg(connected ? 'setup.ready' : 'setup.saved') }}</span>
        </div>
        <p class="setup-copy">{{ preview || msg('setup.saved') }} · deepseek-flash</p>
        <div class="setup-actions">
          <neighborly-button variant="primary" @click="$emit('start-chat')">开始聊天</neighborly-button>
          <neighborly-button variant="link" size="sm" @click="editing = true">更换 Key</neighborly-button>
          <neighborly-button variant="link" size="sm" @click="$emit('configure')">模型设置</neighborly-button>
        </div>
      </div>
      <form v-else key="form" class="setup-form" @submit.prevent="connect">
        <div class="setup-heading">
          <h4>{{ msg(hasApiKey ? 'setup.replace' : 'setup.connect') }}</h4>
          <p class="setup-copy">{{ msg(hasApiKey ? 'setup.replaceHint' : 'setup.intro') }}</p>
        </div>
        <div class="setup-step">
          <span class="setup-number" aria-hidden="true">1</span>
          <div class="setup-step-body">
            <h5>获取 API Key</h5>
            <p class="setup-copy">前往 DeepSeek 创建 API Key，复制后回到这里。</p>
            <a class="setup-link" href="https://platform.deepseek.com/api_keys" target="_blank" rel="noopener">获取 DeepSeek API Key ↗</a>
          </div>
        </div>
        <div class="setup-step">
          <span class="setup-number" aria-hidden="true">2</span>
          <div class="setup-step-body">
            <label for="deepseek-setup-key">粘贴 API Key</label>
            <neighborly-input id="deepseek-setup-key" v-model="key" type="password" autocomplete="new-password" name="deepseek-setup-key" placeholder="在这里粘贴你的 DeepSeek API Key" :disabled="busy" :invalid="Boolean(error)" aria-describedby="deepseek-setup-hint" @input="error = ''" />
            <p id="deepseek-setup-hint" class="setup-copy setup-hint">地址和模型已选好，只需填写 Key。</p>
          </div>
        </div>
        <p v-if="error" class="setup-error" role="alert">{{ error }}</p>
        <div class="setup-actions">
          <neighborly-button type="submit" variant="primary" :loading="busy" :disabled="busy || !key.trim()">{{ msg(busy ? stage === 'saving' ? 'setup.saving' : 'setup.testing' : 'setup.test') }}</neighborly-button>
          <neighborly-button v-if="hasApiKey" variant="link" size="sm" :disabled="busy" @click="cancelEdit">取消更换</neighborly-button>
          <span class="setup-copy setup-hint" aria-live="polite">{{ msg(busy ? 'setup.wait' : 'setup.after') }}</span>
        </div>
      </form>
    </Transition>
    <div class="setup-alternatives">
      <p class="setup-copy">已有其他服务商的 Key？</p>
      <neighborly-button variant="secondary" size="sm" :disabled="busy" @click="$emit('configure')">跳过 DeepSeek，使用其他接口 →</neighborly-button>
    </div>
  </div>
</template>

<script setup>
import { msg } from '../i18n/index.js'
import { ref } from 'vue'
import NeighborlyButton from './ui/NeighborlyButton.vue'
import NeighborlyInput from './ui/NeighborlyInput.vue'
import { testLlmConnection, updateLlmConfig } from '../api/index.js'
import { connectAndSaveDeepseek, describeDeepseekSetupError } from '../utils/llmSetup.js'

const props = defineProps({ hasApiKey: Boolean, preview: { type: String, default: '' } })
const emit = defineEmits(['connected', 'configure', 'start-chat'])
const key = ref('')
const editing = ref(!props.hasApiKey)
const connected = ref(false)
const busy = ref(false)
const stage = ref('')
const error = ref('')

function cancelEdit() {
  key.value = ''
  error.value = ''
  editing.value = false
}

async function connect() {
  if (busy.value || !key.value.trim()) return
  busy.value = true
  error.value = ''
  try {
    const result = await connectAndSaveDeepseek(key.value, {
      testConnection: testLlmConnection,
      saveConfig: updateLlmConfig,
      onStage: value => { stage.value = value },
    })
    key.value = ''
    connected.value = true
    emit('connected', result)
    editing.value = false
  } catch (err) {
    error.value = err.stage === 'saving' ? msg('error.keySave') : describeDeepseekSetupError(err, msg)
  } finally {
    busy.value = false
    stage.value = ''
  }
}
</script>

<style scoped>
.deepseek-setup { min-width: 0; }
.setup-form, .setup-summary { display: grid; gap: 18px; }
.setup-heading { display: grid; gap: 6px; }
.setup-heading h4 { margin: 0; font-size: var(--fs-lg); color: var(--text-primary); }
.setup-copy { margin: 0; font-size: var(--fs-sm); line-height: 1.6; color: var(--text-secondary); }
.setup-step { display: flex; align-items: flex-start; gap: 10px; }
.setup-number { display: grid; place-items: center; flex-shrink: 0; width: 24px; height: 24px; border-radius: var(--radius-full); background: var(--bg-sunken); color: var(--accent); font-size: var(--fs-sm); font-weight: 600; }
.setup-step-body { display: grid; gap: 6px; flex: 1; min-width: 0; }
.setup-step-body h5, .setup-step-body label { margin: 0; font-size: var(--fs-md); line-height: 1.6; font-weight: 600; color: var(--text-primary); }
.setup-link { width: fit-content; color: var(--accent); font-size: var(--fs-sm); text-underline-offset: 3px; }
.setup-hint { font-size: var(--fs-xs); }
.setup-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.setup-status { color: var(--success); font-size: var(--fs-sm); line-height: 1.6; }
.setup-error { margin: 0; color: var(--danger); font-size: var(--fs-sm); line-height: 1.6; }
.setup-alternatives { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; border-top: 1px solid var(--glass-border); margin-top: 20px; padding-top: 14px; }
.setup-alternatives > .setup-copy { flex-basis: 100%; }
.setup-content-enter-active, .setup-content-leave-active { transition: opacity 0.3s var(--ease-standard); }
.setup-content-enter-from, .setup-content-leave-to { opacity: 0; }
@container (max-width: 480px) {
  .setup-alternatives { align-items: flex-start; flex-direction: column; }
}
</style>
