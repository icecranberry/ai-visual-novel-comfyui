<template>
  <RecruitModal v-if="recruitment" :entry="recruitment" @close="recruitment = null" />
  <AvatarCropper v-if="avatar" :initial-src="avatar.result.imageUrl" :title="$ui('裁剪头像 · {0}', [avatar.meta.characterName])"
    :show-recent-tab="false" :save-handler="saveAvatar" @close="avatar = null" />
  <BackgroundCropper v-if="background" v-model="framing" :src="background.result.imageUrl"
    :title="$ui('背景取景 · {0}', [background.meta.characterName])" :aspect-ratio="background.meta.aspect"
    :saving="saving" @save="saveBackground" @after-leave="background = null" />
  <EmojiManagerModal v-if="emoji" :characters="emoji.characters" :initial-character-id="emoji.characterId"
    :initial-set-id="emoji.setId" :initial-overview="emoji.overview" @close="emoji = null" />

  <neighborly-modal v-model="showSummary" :title="summaryTitle" :transition-ms="300" @after-leave="summary = null">
    <div v-if="summary?.action === 'compress'" class="result-lines">
      <div class="result-row">
        <strong>已处理 {{ summary.result.current }} / {{ summary.result.total }} 张</strong>
        <span>{{ bytesLabel(summary.result.savedBytes) }}</span>
      </div>
      <span>{{ $ui('压缩 {0} 张 · 跳过 {1} 张 · 失败 {2} 张', [summary.result.compressed, summary.result.skipped, summary.result.failed]) }}</span>
      <span v-for="(item, i) in summary.result.errors" :key="i" class="result-error">{{ item.file }} · {{ $ui(item.error) }}</span>
    </div>
    <div v-else-if="summary?.action === 'emoji'" class="result-lines">
      <div v-for="group in summary.result?.groups || summary.meta.groups" :key="group.setId">
        <div class="result-row">
          <strong>{{ group.characterName }} · {{ group.setName }}</strong>
          <neighborly-button variant="link" size="sm" @click="openGroup(group)">打开分组</neighborly-button>
        </div>
        <span v-if="group.completed != null">{{ $ui('完成 {0} 张 · 失败 {1} 张 · 跳过 {2} 张', [group.completed, group.failed, group.skipped]) }}</span>
        <div v-for="error in group.errors" :key="error.key" class="result-error">{{ error.key }} · {{ $ui(error.error) }}</div>
      </div>
    </div>
    <div v-else-if="summary?.action === 'studio'" class="result-lines">
      <div v-for="(job, index) in photos" :key="job.id" class="photo-row">
        <img :src="job.finish?.output_url || job.output_url" alt="" />
        <div>
          <strong>{{ job.character_name }} · #{{ job.batch_index || index + 1 }}</strong>
          <div v-if="job.finish_error && !job.finish" class="result-error">{{ $ui('装裱失败') }} · {{ job.finish_error }}</div>
          <div class="result-actions">
            <neighborly-button size="sm" variant="link" @click="preview(photos.map(p => p.output_url), index)">看原片</neighborly-button>
            <neighborly-button v-if="job.finish?.output_url" size="sm" variant="link" @click="preview([job.finish.output_url])">看装裱</neighborly-button>
            <neighborly-button v-else-if="job.finish_error" size="sm" variant="link" :loading="retrying.has(job.id)"
              @click="retryFinish(job)">重试装裱</neighborly-button>
          </div>
        </div>
      </div>
    </div>
    <template v-if="summary?.action === 'compress'" #footer>
      <neighborly-button variant="primary" @click="showSummary = false; router.push('/gallery')">打开相册</neighborly-button>
    </template>
  </neighborly-modal>

  <Teleport to="body">
    <div style="--vel-z-index: 16000">
      <ImageLightbox v-if="images.length" :visible="viewing" :imgs="images" :index="imageIndex"
        :show-regenerate="false" :show-upscale="false" :show-delete="false" @hide="viewing = false" />
    </div>
  </Teleport>
</template>

<script setup>
import { uiText } from '../i18n/display.js'
import { computed, defineAsyncComponent, inject, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import * as api from '../api/index.js'
import { uploadUserAvatar } from '../userConfig.js'
import { useImageEditTasksStore } from '../stores/imageEditTasks.js'
import { useChatStore } from '../stores/chat.js'
import { useScheduleStore } from '../stores/schedule.js'
import { emitCharacterAvatarChanged } from '../utils/characterReactionProducers.js'
import NeighborlyModal from './ui/NeighborlyModal.vue'
import NeighborlyButton from './ui/NeighborlyButton.vue'

const RecruitModal = defineAsyncComponent(() => import('./RecruitModal.vue'))
const AvatarCropper = defineAsyncComponent(() => import('./AvatarCropper.vue'))
const BackgroundCropper = defineAsyncComponent(() => import('./BackgroundCropper.vue'))
const EmojiManagerModal = defineAsyncComponent(() => import('./EmojiManagerModal.vue'))
const ImageLightbox = defineAsyncComponent(() => import('./ImageLightbox.vue'))
const tasks = useImageEditTasksStore()
const router = useRouter()
const toast = inject('toast', () => {})
const avatar = shallowRef(null), background = shallowRef(null), emoji = shallowRef(null)
const recruitment = shallowRef(null)
const framing = ref(false), saving = ref(false)
const summary = shallowRef(null), showSummary = ref(false)
const photos = ref([]), retrying = ref(new Set())
const images = ref([]), imageIndex = ref(0), viewing = ref(false)
const active = computed(() => !!(recruitment.value || avatar.value || background.value || emoji.value || summary.value || viewing.value))
const summaryTitle = computed(() => ({ compress: uiText('图库压缩结果'), emoji: uiText('表情包生成结果'), studio: uiText('本次拍摄') })[summary.value?.action] || '')
let opening = 0

function bytesLabel(bytes) {
  const amount = Math.abs(bytes || 0)
  const size = amount >= 1048576 ? (amount / 1048576).toFixed(1) + ' MB' : Math.round(amount / 1024) + ' KB'
  return (bytes < 0 ? uiText('增加 ') : uiText('节省 ')) + size
}

function preview(urls, index = 0) {
  images.value = urls
  imageIndex.value = index
  viewing.value = true
}

function ensureAvailable(task) {
  if (!tasks.tasks.some(t => t.id === task.id && t.token === task.token)) throw new Error(uiText('该任务已处理或已移除'))
}

function saved(task, message) {
  toast(message, 'success')
  // 只有用户保存成功才移除候选，单纯关闭裁剪器仍可回来。
  void tasks.discard(task).catch(() => tasks.refresh())
}

async function saveAvatar(base64) {
  const task = avatar.value
  ensureAvailable(task)
  const { characterId, expected } = task.meta
  if (characterId === 'user') {
    await uploadUserAvatar(base64, expected)
  } else if (characterId === 'angel') {
    const angel = await api.saveGodAngelAvatar(base64, expected)
    window.dispatchEvent(new CustomEvent('angel-avatar-saved', { detail: angel }))
  } else {
    const result = await api.uploadAvatar(characterId, base64, expected)
    const character = useChatStore().characters.find(c => c.id === characterId)
    if (character) character.avatar_path = result.avatar_path
    emitCharacterAvatarChanged({ characterId, previousVersion: expected || '', nextVersion: result.avatar_path, ok: true })
  }
  saved(task, uiText('头像已更新'))
}

async function saveBackground(base64) {
  if (saving.value) return
  const task = background.value
  saving.value = true
  try {
    ensureAvailable(task)
    const { characterId, expected } = task.meta
    const result = await api.uploadChatBg(characterId, base64, 'galgame', expected)
    const character = useChatStore().characters.find(c => c.id === characterId)
    if (character) character.galgame_bg_path = result.galgame_bg_path
    framing.value = false
    saved(task, uiText('Galgame 背景已更新'))
  } catch (error) { toast(uiText(error.message), 'error') }
  finally { saving.value = false }
}

async function openGroup(group) {
  const seq = ++opening
  try {
    const [{ characters }, overview] = await Promise.all([api.listCharacters(), api.getEmojiOverview()])
    if (seq !== opening) return
    if (!characters.some(c => c.id === group.characterId)) throw new Error(uiText('角色已被删除'))
    showSummary.value = false
    if (!overview.sets?.some(set => set.id === group.setId && set.character_id === group.characterId)) throw new Error(uiText('该表情包组已删除'))
    emoji.value = { characters, overview, ...group }
  } catch (error) { toast(uiText(error.message), 'error') }
}

async function retryFinish(job) {
  if (retrying.value.has(job.id)) return
  retrying.value.add(job.id)
  try {
    const result = await api.retryPhotoStudioFinish(job.id)
    Object.assign(job, result.job)
    void tasks.refresh()
    toast(uiText('装裱已更新'), 'success')
  } catch (error) { toast(uiText(error.message), 'error') }
  finally { retrying.value.delete(job.id) }
}

async function open(task) {
  const seq = ++opening
  if (task.action === 'recruit') {
    const entry = await api.recruitmentAction(task, 'preview')
    if (seq !== opening) return
    ensureAvailable(task)
    recruitment.value = { ...entry, task }
    return
  }
  if (task.action === 'schedule_reset') {
    const status = await api.getResetStatus()
    if (seq !== opening) return
    if (status.planId && status.planId !== task.meta.planId && status.status === 'done') {
      toast(uiText('这轮日程已被更新，正在打开最新日程'), 'info')
    }
    await router.push('/schedule')
    await useScheduleStore().fetchOverview(true)
    return
  }
  if (task.action === 'standing') return preview([task.result.url])
  if (task.action === 'avatar') { avatar.value = task; return }
  if (task.action === 'chat_background') {
    background.value = task
    framing.value = true
    return
  }
  if (task.action === 'emoji' && task.meta.groups.length === 1 && !task.result?.skipped && !task.result?.failed) {
    return openGroup(task.meta.groups[0])
  }
  if (task.action === 'studio') {
    const { batchId, jobId } = task.meta
    const jobs = batchId ? (await api.getPhotoStudioBatch(batchId)).batch.jobs : [(await api.getPhotoStudioJob(jobId)).job]
    if (seq !== opening) return
    photos.value = jobs.filter(job => job?.output_url)
    if (!photos.value.length) throw new Error(uiText('这次拍摄没有可查看的原片'))
    if (photos.value.length === 1 && !photos.value[0].finish && !photos.value[0].finish_error) {
      return preview([photos.value[0].output_url])
    }
  }
  summary.value = task
  showSummary.value = true
}

defineExpose({ open, active })
</script>

<style scoped>
.result-lines { display: grid; gap: 14px; padding: 16px; color: var(--text-secondary); font-size: var(--fs-sm); line-height: 1.6; overflow-wrap: anywhere; }
.result-lines strong { font-size: var(--fs-base); color: var(--text-primary); }
.result-row, .result-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.result-row { justify-content: space-between; }
.result-error { color: var(--danger); }
.photo-row { display: grid; grid-template-columns: 76px 1fr; gap: 14px; align-items: center; }
.photo-row img { width: 76px; height: 90px; object-fit: contain; background: var(--bg-secondary); border-radius: var(--radius-md); }
</style>
