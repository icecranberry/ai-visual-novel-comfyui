<template>
  <Teleport to="body">
    <Transition name="confirm" @after-leave="afterLeave">
      <div v-if="visible" class="confirm-overlay" @click.self="onCancel">
        <div class="confirm-card" ref="cardEl" tabindex="-1" role="alertdialog" aria-modal="true" :aria-labelledby="titleId" :aria-describedby="messageId">
          <!-- 图标区：danger 用三角警告，普通用圆点信息 -->
          <div class="confirm-icon" :class="{ 'is-danger': danger }">
            <svg v-if="danger" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L2 22h20L12 2z" stroke-linejoin="round"
                    :stroke="danger ? 'var(--danger)' : 'var(--accent)'"
                    stroke-width="1.6" stroke-linecap="round"/>
              <line x1="12" y1="10" x2="12" y2="15" :stroke="danger ? 'var(--danger)' : 'var(--accent)'" stroke-width="1.6" stroke-linecap="round"/>
              <circle cx="12" cy="18.5" r="1" :fill="danger ? 'var(--danger)' : 'var(--accent)'" stroke="none"/>
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="var(--accent)" stroke-width="1.6"/>
              <line x1="12" y1="7" x2="12" y2="12" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round"/>
              <circle cx="12" cy="16.5" r="0.9" fill="var(--accent)" stroke="none"/>
            </svg>
          </div>
          <div class="confirm-body">
            <div :id="titleId" class="confirm-title">{{ title }}</div>
            <div :id="messageId" class="confirm-message">{{ message }}</div>
          </div>
          <div class="confirm-actions">
            <neighborly-button class="confirm-btn" @click="onCancel">{{ cancelText }}</neighborly-button>
            <neighborly-button class="confirm-btn" :variant="danger ? 'danger' : 'primary'" @click="onOk">{{ okText }}</neighborly-button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { msg } from '../i18n/index.js'
import { computed, ref, shallowRef, nextTick, onBeforeUnmount, useId } from 'vue'
import { nextModalLayer, registerModal } from './ui/modalStack.js'
import NeighborlyButton from './ui/NeighborlyButton.vue'

const visible = ref(false)
const options = shallowRef({})
const title = computed(() => options.value.title || msg('common.check'))
const message = computed(() => options.value.message || msg('common.ask'))
const okText = computed(() => options.value.okText || msg('common.confirm'))
const cancelText = computed(() => options.value.cancelText || msg('common.cancel'))
const danger = computed(() => options.value.danger !== false)
const cardEl = ref(null)

const titleId = useId()
const messageId = useId()
let resolvePromise = null
let unregister, previousFocus

function show(opts) {
  resolvePromise?.(false)
  previousFocus ??= document.activeElement
  options.value = opts
  visible.value = true
  nextTick(() => {
    const panel = cardEl.value
    if (!panel || !visible.value) return
    panel.classList.add('in')
    unregister?.()
    const overlay = panel.parentElement
    const layer = nextModalLayer(panel.ownerDocument, Number(getComputedStyle(overlay).zIndex) || 20000)
    overlay.style.zIndex = String(layer)
    unregister = registerModal({ panel, layer: () => layer, suspended: () => false, escape: onCancel })
    panel.focus({ preventScroll: true })
  })
  return new Promise(resolve => { resolvePromise = resolve })
}

function finish(result) {
  if (!visible.value) return
  visible.value = false
  resolvePromise?.(result)
  resolvePromise = null
}

function onOk() { finish(true) }
function onCancel() { finish(false) }

function afterLeave() {
  if (visible.value) return
  unregister?.()
  unregister = null
  if (previousFocus?.isConnected && document.activeElement === document.body) previousFocus.focus({ preventScroll: true })
  previousFocus = null
}

onBeforeUnmount(() => {
  unregister?.()
  resolvePromise?.(false)
})

defineExpose({ show })
</script>

<style scoped>
/* ── 遮罩：加强纵深隔离 ── */
.confirm-overlay {
  position: fixed; inset: var(--visible-window-top, 0px) 0 auto; z-index: 20000;
  height: var(--visible-window-height, 100dvh);
  background: rgba(0, 0, 0, 0.32);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  display: flex; align-items: center; justify-content: center;
}

/* ── 卡片：更结实、层次分明 ── */
.confirm-card {
  outline: none;
  max-height: calc(100% - 24px);
  width: 340px; max-width: calc(100vw - 32px);
  background: var(--popover-bg);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.55);
  box-shadow:
    0 16px 48px rgba(0, 0, 0, 0.10),
    0 0 0 1px rgba(0, 0, 0, 0.04);
  display: flex; flex-direction: column; align-items: center;
  padding: 32px 28px 24px;
  gap: 16px;
  transform: scale(0.95);
  opacity: 0;
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1),
              opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.confirm-card.in {
  transform: scale(1);
  opacity: 1;
}

/* ── 图标：柔光底色圆衬 + 动态颜色 ── */
.confirm-icon {
  width: 48px; height: 48px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: rgba(var(--accent-rgb), 0.08);
  flex-shrink: 0;
}
.confirm-icon.is-danger {
  background: rgba(255, 77, 79, 0.07);
}
.confirm-icon svg {
  width: 26px; height: 26px;
}

.confirm-body {
  max-width: 100%;
  min-height: 0;
  overflow-y: auto;
  overflow-wrap: anywhere;
  text-align: center;
}
.confirm-title {
  font-size: 16px; font-weight: 600; color: var(--text-bright);
  margin-bottom: 6px;
  letter-spacing: 0.01em;
}
.confirm-message {
  font-size: 13px; color: var(--text-secondary);
  line-height: 1.65; white-space: pre-line;
  max-width: 260px;
}

/* ── 操作按钮 ── */
.confirm-actions {
  display: flex; flex-wrap: wrap; flex: none; gap: 12px; margin-top: 4px; width: 100%;
}
/* 皮肤交给 NeighborlyButton，这里只保留布局 */
.confirm-btn {
  flex: 1 1 90px; min-width: 0;
  min-height: 44px;  /* touch target: ≥44px */
}

@media (max-height: 420px) {
  .confirm-card { padding: 16px; gap: 8px; }
  .confirm-icon { width: 34px; height: 34px; }
}
.confirm-enter-active, .confirm-leave-active {
  transition: opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.confirm-enter-from,
.confirm-leave-to { opacity: 0; }

/* ── prefers-reduced-motion ── */
@media (prefers-reduced-motion: reduce) {
  .confirm-card {
    transition: opacity 0.15s ease;
    transform: none;
  }
  .confirm-card.in { transform: none; }
}
</style>
