<template>
  <PeekFilm
    :label="$ui('房间照片')" :visible="visible" :suspended="zoom"
    :heading="shot?.room" :subtitle="caption" :people="shot?.people"
    :loading="shot?.busy" :progress="shot?.percent" :error="photoMessage(shot?.error)" :empty="photoMessage(shot?.empty)"
    :image="shot?.url" @open-image="zoom = true" @close="visible = false"
    @retry="open(shot.id, shot.room, shot.includeUser)" @retake="open(shot.id, shot.room, shot.includeUser)"
  >
    <template #actions>
      <neighborly-button v-if="shot?.busy" size="sm" variant="ghost" @click="visible = false">后台拍摄</neighborly-button>
      <neighborly-button v-else-if="shot?.empty" size="sm" @click="visible = false">返回房间</neighborly-button>
    </template>
  </PeekFilm>
  <Teleport to="body">
    <div v-if="shot?.url" style="--vel-z-index: 14000">
      <ImageLightbox :visible="zoom" :imgs="[shot.url]" :index="0"
        :show-regenerate="false" :show-upscale="false" :show-delete="false" @hide="zoom = false" />
    </div>
  </Teleport>
</template>

<script setup>
import { computed, defineAsyncComponent, inject, reactive, ref, shallowRef } from 'vue'
import NeighborlyButton from '../ui/NeighborlyButton.vue'
import { locale } from '../../i18n/index.js'
import { uiText } from '../../i18n/display.js'
import PeekFilm from '../PeekFilm.vue'
import { takeResidencePhoto } from '../../api/index.js'

const ImageLightbox = defineAsyncComponent(() => import('../ImageLightbox.vue'))
const toast = inject('toast', null)
const visible = ref(false)
const zoom = ref(false)
const shot = shallowRef(null)
function photoMessage(text) {
  return ['现在房间里没有可入镜的住户', '没有生成画面描述，请重新拍照', '没有生成照片，请重试', '拍照失败，请重试',
    '日程已关闭，无法确认谁在房间里', '这个房间正在拍照，请稍候', '房间不存在'].includes(text)
    ? uiText(text) : text
}
const caption = computed(() => {
  const names = shot.value?.people?.map(p => p.display_name).join(['zh-CN', 'ja'].includes(locale.value) ? '、' : ', ')
  return [shot.value?.clock, names].filter(Boolean).join(' · ')
})
const pending = new Map()

// 关闭预览后仍可换房。每条流只写自己的照片，重新打开同一间时接回原进度。
async function open(id, room, includeUser = false) {
  visible.value = true
  if (pending.has(id)) {
    shot.value = pending.get(id)
    return
  }
  const photo = reactive({ id, room, includeUser, busy: true })
  pending.set(id, photo)
  shot.value = photo
  try {
    const result = await takeResidencePhoto(id, stage => Object.assign(photo, stage), includeUser)
    Object.assign(photo, result)
  } catch (error) {
    photo.error = error.message || '拍照失败，请重试'
  } finally {
    photo.busy = false
    pending.delete(id)
    if (!visible.value || shot.value !== photo) {
      if (photo.url) toast?.(`「${photo.room}」的照片已保存到图库的「日程」分类`, 'success')
      else toast?.(photoMessage(photo.empty || photo.error), photo.empty ? 'info' : 'error')
    }
  }
}
defineExpose({ open })
</script>
