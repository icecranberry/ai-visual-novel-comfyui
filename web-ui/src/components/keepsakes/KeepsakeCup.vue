<template>
  <div class="cup-scene">
    <div class="cup">
      <canvas
        ref="canvas" width="1216" height="768" role="img"
        :aria-label="back ? $ui('背面题字：{0}', [note]) : '印着你们雨窗合画的杯子，拖动可旋转'"
        @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @lostpointercapture="up"
      />
      <neighborly-button class="turn" size="sm" @click="turnOver">{{ back ? '转回正面' : '转到背面' }}</neighborly-button>
    </div>
    <Transition name="caption">
      <p v-if="back" class="cup-note" aria-hidden="true">{{ note }}</p>
    </Transition>
  </div>
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { keepsakeDate, keepsakeNote, noteFont } from './keepsakeText.js'
import NeighborlyButton from '../ui/NeighborlyButton.vue'
import { createCupPainter } from './cupPainter.js'
const props = defineProps({ item: { type: Object, required: true }, font: String })
const note = computed(() => keepsakeNote(props.item, 'handwriting'))
const date = computed(() => keepsakeDate(props.item.sourceDay))
const canvas = ref(null)
const back = ref(false)
let drag, frame, paint, angle = 0
function rotate(target) {
  cancelAnimationFrame(frame)
  back.value = Math.abs(Math.round(target / Math.PI)) % 2 === 1
  const start = performance.now(), initial = angle
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 620
  function step(now) {
    const t = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1
    angle = initial + (target - initial) * (.5 - .5 * Math.cos(t * Math.PI))
    paint(angle)
    if (t < 1) frame = requestAnimationFrame(step)
  }
  step(start)
}
function turnOver() {
  if (drag) return
  rotate((Math.round(angle / Math.PI) + 1) * Math.PI)
}
function down(e) {
  if (drag || e.button !== 0) return
  cancelAnimationFrame(frame)
  drag = { x: e.clientX, id: e.pointerId, angle }
  canvas.value.setPointerCapture(e.pointerId)
}
function move(e) {
  if (drag?.id !== e.pointerId) return
  angle = drag.angle + (e.clientX - drag.x) / canvas.value.clientWidth * 9
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => paint(angle))
}
function up(e) {
  if (drag?.id !== e.pointerId) return
  const tap = e.type === 'pointerup' && Math.abs(e.clientX - drag.x) < 4
  drag = null
  if (tap) turnOver()
  else rotate(Math.round(angle / Math.PI) * Math.PI)
}
function repaint() {
  if (!canvas.value) return
  paint = createCupPainter(canvas.value, { ...props.item, handwriting: note.value, sourceDay: date.value }, noteFont(props.font, note.value))
  paint(angle)
}
watch([note, date, () => props.font], repaint)
onMounted(() => {
  repaint()
  document.fonts?.addEventListener('loadingdone', repaint)
})
onBeforeUnmount(() => {
  document.fonts?.removeEventListener('loadingdone', repaint)
  cancelAnimationFrame(frame)
})
</script>

<style scoped>
.cup { position:relative; overflow:hidden; border-radius:var(--radius-md); background:url('./seaside.webp') center / cover }
canvas { display:block; width:100%; height:auto; cursor:grab; touch-action:pan-y }
canvas:active { cursor:grabbing }
.turn { position:absolute; right:2%; bottom:4% }
.cup-scene { display:grid; min-width:0; grid-template-columns:minmax(0,1fr); gap:8px }
.cup-note { text-align:center; color:var(--text-primary) }
.caption-enter-active,.caption-leave-active { transition:opacity .3s }
.caption-enter-from,.caption-leave-to { opacity:0 }
@media(max-width:550px), (max-height:450px){
  .turn { position:static; display:flex; margin:0 auto 8px; max-width:96% }
}
</style>
