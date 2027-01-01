<template>
  <div class="mod-shortcuts">
    <neighborly-button size="sm" @click="open = true">{{ links.length === 1 ? links[0].title : (title || $ui('扩展')) + ' · ' + links.length }}</neighborly-button>
    <neighborly-modal v-model="open" :title="links.length === 1 ? links[0].title : (title || $ui('扩展'))" wide :z-index="11500">
      <neighborly-select v-if="links.length > 1" v-model="path" class="mod-picker" aria-label="选择扩展" :options="options" />
      <transition name="mod-switch" mode="out-in">
        <!-- Extensions can render fragments or plain text. Animate a stable element owned by the host. -->
        <div v-if="selected" :key="selected.token + selected.path" class="mod-view">
          <mod-mount :view="selected.view" :owner="selected.id" :context="context" />
        </div>
      </transition>
    </neighborly-modal>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import NeighborlyButton from '../ui/NeighborlyButton.vue'
import NeighborlyModal from '../ui/NeighborlyModal.vue'
import NeighborlySelect from '../ui/NeighborlySelect.vue'
import ModMount from './ModMount.vue'

const props = defineProps({
  title: String,
  links: { type: Array, required: true },
  context: { type: Object, required: true },
})
const open = ref(false)
const path = ref(props.links[0].path)
const selected = computed(() => props.links.find(link => link.path === path.value))
const options = computed(() => props.links.map(link => ({
  label: props.links.some(other => other !== link && other.title === link.title) ? link.title + ' · ' + link.id : link.title,
  value: link.path,
})))
watch(selected, next => {
  if (!next) {
    open.value = false
    path.value = props.links[0]?.path
  }
})
</script>

<style scoped>
.mod-shortcuts, .mod-view { min-width: 0; overflow-wrap: anywhere; }
.mod-picker { margin-bottom: 16px; }
.mod-switch-enter-active, .mod-switch-leave-active { transition: opacity .3s ease; }
.mod-switch-enter-from, .mod-switch-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .mod-switch-enter-active, .mod-switch-leave-active { transition: none; }
}
</style>
