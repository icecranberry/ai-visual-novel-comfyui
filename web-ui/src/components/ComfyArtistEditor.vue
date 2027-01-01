<template>
  <section class="artist-editor" aria-labelledby="artist-heading">
    <div class="artist-heading">
      <h4 id="artist-heading">
        <span class="artist-scenes" aria-hidden="true">
          <ArtistSceneIcon v-for="scene in scenes" :key="scene.value" :scene="scene.value" />
        </span>
        {{ linked ? (mixed ? '一起修改画师串' : '三处共用画师串') : '分场景设置画师串' }}
      </h4>
      <NeighborlyButton
        variant="link"
        class="artist-mode"
        :aria-expanded="!linked"
        aria-controls="comfy-artist-fields"
        @click="setLinked(!linked)"
      >
        <svg viewBox="0 0 32 32" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path v-if="linked" d="M4 16h6c8 0 5-9 12-9h6m-5-5 5 5-5 5M10 16c8 0 5 9 12 9h6m-5-5 5 5-5 5" />
          <path v-else d="M13 11.7l4.3-4.4a6.5 6.5 0 1 1 9.2 9.2l-4.4 4.4a6.5 6.5 0 0 1-9.2 0m6.1-.6-4.3 4.4a6.5 6.5 0 0 1-9.2-9.2l4.4-4.4a6.5 6.5 0 0 1 9.2 0" />
        </svg>
        {{ linked ? '分开设置' : '一起修改' }}
      </NeighborlyButton>
    </div>

    <p id="comfy-artist-help" class="artist-help">
      可直接描述画面风格，或选 1–2 种画风，用英文逗号分隔。不指定画风时留空。
      <a href="https://anima.mooshieblob.com/" target="_blank" rel="noopener">Anima 画风参考 ↗</a>
    </p>
    <div id="comfy-artist-fields">
      <Transition name="artist-layout" @before-leave="el => el.inert = true">
        <div :key="linked" class="artist-panel">
          <div class="artist-fields">
            <div
              v-for="scene in linked ? [selected] : scenes"
              :key="scene.value"
              class="artist-row"
              :class="{ 'is-selected': scene === selected }"
            >
              <label v-if="!linked" class="artist-label" :for="'comfy-artist-' + scene.value">
                <ArtistSceneIcon :scene="scene.value" />{{ scene.label }}
              </label>
              <div class="fav-input-row">
                <NeighborlyInput
                  :id="linked ? 'comfy-artist' : 'comfy-artist-' + scene.value"
                  :model-value="form[scene.artist]"
                  class="fav-input"
                  placeholder="输入画师串或描述画风"
                  :aria-label="linked ? '共用画师串' : $ui('{0}画师串', [scene.label])"
                  :aria-describedby="linked && mixed ? 'comfy-artist-help comfy-artist-difference' : 'comfy-artist-help'"
                  @focus="activeScene = scene.value"
                  @update:model-value="editArtist($event, scene)"
                />
                <NeighborlyButton
                  class="fav-star-btn"
                  variant="link"
                  tone="muted"
                  :disabled="!form[scene.artist].trim()"
                  :aria-pressed="isFavorite(scene)"
                  :aria-label="linked ? '收藏当前画师串' : $ui('收藏{0}画师串', [scene.label])"
                  :title="isFavorite(scene) ? '已收藏' : '收藏当前画师串'"
                  @click="addFavorite(scene)"
                >
                  <svg :class="{ 'fav-star-filled': isFavorite(scene) }" width="19" height="19" viewBox="0 0 24 24" :fill="isFavorite(scene) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z" />
                  </svg>
                </NeighborlyButton>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </div>
    <CollapseTransition :show="linked && mixed">
      <div class="artist-difference" :inert="!linked || !mixed">
        <span id="comfy-artist-difference">{{ $ui('当前显示{0}，编辑后同步三处', [selected.label]) }}</span>
        <NeighborlyButton variant="link" size="sm" @click="editArtist(form[selected.artist])">统一为当前值</NeighborlyButton>
      </div>
    </CollapseTransition>
    <template v-if="favorites.length">
      <CollapseTransition :show="!linked">
        <div class="fav-section-title" aria-live="polite">{{ $ui('为「{0}」选择画风', [selected.label]) }}</div>
      </CollapseTransition>
      <div ref="favoriteRow" class="fav-collection">
        <div class="fav-viewport" :class="{ 'is-expanded': favoritesExpanded }">
          <div id="comfy-artist-favorites" ref="favoriteChips" class="fav-chips">
            <div
              v-for="(fav, index) in favorites"
              :key="fav.id"
              class="fav-chip-item"
              :inert="!favoritesExpanded && index >= visibleFavoriteCount"
            >
              <NeighborlyButton
                class="fav-chip"
                variant="chip"
                :active="fav.artist === currentArtist"
                :aria-pressed="fav.artist === currentArtist"
                :title="fav.artist"
                @click="editArtist(fav.artist === currentArtist ? '' : fav.artist)"
              >
                <span class="fav-chip-label">{{ fav.label }}</span>
              </NeighborlyButton>
              <NeighborlyButton class="fav-chip-remove" variant="link" tone="muted" size="sm" :aria-label="`取消收藏 ${fav.label}`" @click="emit('remove-favorite', fav.id)">×</NeighborlyButton>
            </div>
          </div>
        </div>
        <NeighborlyButton
          v-if="favoritesOverflow"
          class="fav-more"
          variant="link"
          size="sm"
          :aria-expanded="favoritesExpanded"
          aria-controls="comfy-artist-favorites"
          @click="favoritesExpanded = !favoritesExpanded"
        >
          {{ favoritesExpanded ? '收起' : '更多' }}
        </NeighborlyButton>
      </div>
    </template>
  </section>
</template>

<script setup>
import { browserKey } from '../utils/browserKey.js'
import { computed, ref, watch } from 'vue'
import ArtistSceneIcon from './ArtistSceneIcon.vue'
import CollapseTransition from './CollapseTransition.vue'
import NeighborlyButton from './ui/NeighborlyButton.vue'
import NeighborlyInput from './ui/NeighborlyInput.vue'

const props = defineProps({
  scenes: { type: Array, required: true },
  form: { type: Object, required: true },
  favorites: { type: Array, required: true },
})
const emit = defineEmits(['edit', 'add-favorite', 'remove-favorite'])

// 联动是本机的编辑偏好。切换模式、读取配置、切换分辨率都不能改写三处原值。
const ARTIST_SYNC_KEY = browserKey('_comfy_artist_sync')
const linked = ref(true)
try { linked.value = localStorage.getItem(ARTIST_SYNC_KEY) !== 'false' } catch { /* 沿用默认值 */ }

const activeScene = ref(props.scenes[0].value)
const selected = computed(() => props.scenes.find(scene => scene.value === activeScene.value))
const currentArtist = computed(() => props.form[selected.value.artist].trim())
const mixed = computed(() => props.scenes.some(scene => props.form[scene.artist] !== props.form[selected.value.artist]))

function setLinked(enabled) {
  linked.value = enabled
  try { localStorage.setItem(ARTIST_SYNC_KEY, String(enabled)) } catch { /* 仅本次生效 */ }
}

function editArtist(value, scene = selected.value) {
  activeScene.value = scene.value
  emit('edit', value, linked.value ? props.scenes : [scene])
}

function isFavorite(scene) {
  return props.favorites.some(fav => fav.artist === props.form[scene.artist].trim())
}

function addFavorite(scene) {
  activeScene.value = scene.value
  emit('add-favorite', currentArtist.value)
}

const favoriteRow = ref(null)
const favoriteChips = ref(null)
const visibleFavoriteCount = ref(0)
const favoritesOverflow = ref(false)
const favoritesExpanded = ref(false)

watch([favoriteRow, favoriteChips, () => props.favorites], ([row, chips], _, onCleanup) => {
  if (!row || !chips) return
  const items = Array.from(chips.children)
  const measure = () => {
    const { columnGap, paddingLeft, paddingRight } = getComputedStyle(chips)
    const occupiedWidth = items.reduce((sum, item) => sum + item.getBoundingClientRect().width, 0)
      + (items.length - 1) * parseFloat(columnGap) + parseFloat(paddingLeft) + parseFloat(paddingRight)
    // 测整行可用宽度，避免「更多」本身占用空间后阻止按钮消失。
    favoritesOverflow.value = occupiedWidth > row.clientWidth
    visibleFavoriteCount.value = items.filter(item => item.offsetTop === items[0].offsetTop).length
    if (!favoritesOverflow.value) favoritesExpanded.value = false
  }
  const observer = new ResizeObserver(measure)
  observer.observe(row)
  observer.observe(chips)
  items.forEach(item => observer.observe(item))
  onCleanup(() => observer.disconnect())
  measure()
}, { flush: 'post' })
</script>

<style scoped>
.artist-editor { margin-top: 12px; }
.artist-heading, .artist-difference {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px;
}
.artist-heading h4, .artist-label {
  display: flex; align-items: center; gap: 7px;
  color: var(--text-bright); font-size: var(--fs-md); font-weight: 600;
}
.artist-scenes { display: inline-flex; align-items: center; }
.artist-scenes svg { width: 25px; height: 25px; }
.artist-scenes svg + svg { margin-inline-start: -3px; }
.artist-scenes svg:nth-child(2) { transform: translateY(2px); }
.artist-mode { min-height: 32px; }
.artist-help { margin: 3px 0 4px; }
.artist-help span { display: inline-block; }
.artist-help a {
  display: inline-block; white-space: nowrap; color: var(--accent);
  font-weight: 500; text-underline-offset: 2px;
  transition: color var(--dur-fast) var(--ease-standard);
}
.artist-help a:hover { color: var(--accent-hover); }
.artist-panel {
  display: grid; grid-template-rows: 1fr;
  transition: grid-template-rows var(--dur-interaction) var(--ease-standard), opacity var(--dur-interaction) var(--ease-standard);
}
.artist-fields {
  min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr);
}
.artist-layout-enter-active .artist-fields, .artist-layout-leave-active .artist-fields { overflow: hidden; }
.artist-layout-enter-from, .artist-layout-leave-to { grid-template-rows: 0fr; opacity: 0; }
.artist-row { display: flex; align-items: center; min-width: 0; padding-block: 5px; }
.artist-label {
  flex: 0 0 126px;
  font-size: var(--fs-base); font-weight: 500; color: var(--text-secondary); cursor: pointer;
  transition: color var(--dur-interaction) var(--ease-standard);
}
.artist-label svg { transition: transform var(--dur-interaction) var(--ease-standard); }
.is-selected .artist-label { color: var(--accent-hover); font-weight: 600; }
.is-selected .artist-label svg { transform: scale(1.1) rotate(-6deg); }

.artist-help, .artist-difference {
  font-size: var(--fs-sm); color: var(--text-secondary); line-height: 1.6;
}
.fav-input-row {
  position: relative; display: flex; align-items: center; width: 100%; min-width: 0;
}
.fav-input-row .fav-input { height: 40px; padding-inline-end: 44px; }
.fav-star-btn { position: absolute; inset-inline-end: 2px; width: 40px; height: 40px; }
.fav-star-filled { color: var(--fun-gold); }
.fav-section-title { font-size: var(--fs-sm); color: var(--text-secondary); line-height: 1.8; }
.fav-collection {
  --fav-chip-height: 28px;
  display: flex; align-items: flex-start; gap: 6px; margin-top: 6px;
}
.fav-viewport {
  display: grid; flex: 1; min-width: 0;
  grid-template-rows: minmax(calc(var(--fav-chip-height) + 4px), 0fr);
  transition: grid-template-rows var(--dur-interaction) var(--ease-standard);
}
.fav-viewport.is-expanded { grid-template-rows: minmax(calc(var(--fav-chip-height) + 4px), 1fr); }
.fav-chips {
  position: relative;
  display: flex; flex-wrap: wrap; align-content: start; gap: 6px;
  min-height: 0; overflow: clip; padding: 2px;
}
.fav-chip-item {
  position: relative; display: flex; max-width: 100%;
  height: var(--fav-chip-height);
}
.fav-chip { max-width: 100%; }
.fav-chip-label {
  margin-inline-end: 12px;
  overflow: hidden; text-overflow: ellipsis;
}
.fav-chip-remove { position: absolute; inset-block: 0; inset-inline-end: 4px; width: 20px; }
.fav-more { flex: none; height: calc(var(--fav-chip-height) + 4px); }

/* 窄屏将场景名放在输入框上方，长画师串独占整行。 */
@container (max-width: 455px) {
  .artist-editor { margin-top: 8px; }
  .artist-heading h4 { gap: 4px; }
  .artist-scenes svg { width: 20px; height: 20px; }
  .artist-scenes svg + svg { margin-inline-start: -4px; }
  .artist-help { margin-top: 0; }
  .artist-help a { padding-block: 5px; }
  .artist-mode { min-height: 44px; }
  .artist-row { flex-direction: column; align-items: stretch; gap: 5px; }
  .artist-label { flex-basis: auto; min-height: 25px; }
  .fav-input-row .fav-input { height: 44px; font-size: var(--fs-lg); }
  .fav-star-btn { width: 44px; height: 44px; inset-inline-end: 0; }
  .fav-collection { --fav-chip-height: 34px; }
  .fav-chip-label { margin-inline-end: 18px; }
  .fav-chip-remove { width: 30px; inset-inline-end: 0; }
}
@container (max-width: 295px) {
  .artist-scenes svg { width: 18px; height: 18px; }
  .artist-scenes svg + svg { margin-inline-start: -5px; }
}
@media (pointer: coarse) {
  .artist-mode { min-height: 44px; }
  .fav-input-row .fav-input { height: 44px; font-size: var(--fs-lg); }
  .artist-difference .ls-btn { min-height: 36px; }
}
</style>
