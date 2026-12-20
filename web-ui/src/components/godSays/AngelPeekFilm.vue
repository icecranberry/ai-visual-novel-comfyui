<template>
  <PeekFilm
    :visible="visible" :suspended="suspended" :z-index="1100"
    :people="character ? [character] : []"
    :heading="activity?.activity || $ui('瞄一眼')" :subtitle="activity?.location"
    :loading="loading" :error="error" :image="image" :busy="busy"
    @close="emit('close')" @retry="emit('retake')" @retake="emit('retake')"
    @open-image="emit('open-image')"
  />
</template>

<script setup>
import PeekFilm from '../PeekFilm.vue'

defineProps({
  visible: Boolean,
  suspended: Boolean,
  character: { type: Object, default: null },
  activity: { type: Object, default: null },
  loading: Boolean,
  error: { type: String, default: '' },
  image: { type: String, default: '' },
  busy: Boolean,
})
const emit = defineEmits(['close', 'retake', 'open-image'])
</script>
