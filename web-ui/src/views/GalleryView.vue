<template>
  <div class="gallery-view">
    <!-- 顶栏 -->
    <div class="gallery-header">
      <span
        class="gallery-title"
        :class="{ 'is-clickable': isMobile }"
        @click="isMobile && toggleMobileSidebar()"
      >相册</span>
      <div class="header-right">
        <span class="gallery-count" v-if="totalCount > 0">共 {{ totalCount }} 张</span>
        <neighborly-button
          v-if="totalCount > 0"
          class="btn-pick"
          :variant="selectMode ? 'primary' : 'secondary'"
          @click="galleryRef?.toggleSelectMode()"
        >
          <svg v-if="!selectMode" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:3px">
            <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
          </svg>{{ selectMode ? '取消选择' : '选择' }}
        </neighborly-button>
        <neighborly-button class="btn-compress" variant="secondary" @click="showModal = true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:3px">
            <polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/>
            <line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>
          </svg>{{ $msg('exporter.compress') }}
        </neighborly-button>
      </div>
    </div>

    <!-- 内容区 -->
    <Gallery ref="galleryRef" @loaded="onLoaded" @select-mode-change="onSelectModeChange" />

    <!-- 压缩弹窗（统一 NeighborlyModal 基座） -->
    <neighborly-modal :visible="showModal" title="图片压缩" panel-class="gallery-compression" @close="showModal = false">
            <!-- 压缩类型 -->
            <div class="section">
              <div class="section-label">压缩类型</div>
              <neighborly-tabs
                :model-value="compressType"
                aria-label="压缩类型"
                :options="[{ value: 'oxipng', label: 'OxiPng 无损' }, { value: 'avif', label: 'AVIF 有损' }]"
                @update:model-value="onTypeChange"
              />
              <div class="type-desc">
                {{ compressType === 'oxipng' ? '无损重编码 PNG，画质几乎不变，预计大小下降70%' : '转为 AVIF 格式（较新格式，过旧浏览器不支持） 有损压缩，小图压缩会微微失真，大图没区别，预计大小下降95%' }}
              </div>
              <neighborly-button
                class="btn-start-inline"
                variant="primary"
                @click="onStartCompress"
                :disabled="task?.processing"
              >{{ task?.processing ? '压缩中...' : '立刻压缩' }}</neighborly-button>
            </div>

            <div class="section-divider"></div>

            <!-- 定时任务开关 -->
            <div class="section">
              <div class="schedule-toggle">
                <label class="section-label" for="gallery-schedule">定时计划压缩</label>
                <neighborly-switch id="gallery-schedule" :model-value="scheduleEnabled" @change="onScheduleToggle" />
              </div>
              <div class="type-desc" v-if="scheduleEnabled">
                白天每 10 分钟压缩 3 张 · 凌晨 2-5 点每 10 分钟压缩 15 张
              </div>
            </div>

            <!-- 统计 -->
            <div class="section stats" v-if="stats.totalProcessed > 0">
              <div class="stat-item">
                <span class="stat-num">{{ stats.totalProcessed }}</span>
                <span class="stat-label">已压缩</span>
              </div>
              <div class="stat-item">
                <span class="stat-num">{{ formatBytes(stats.totalOriginalBytes) }}</span>
                <span class="stat-label">原始大小</span>
              </div>
              <div class="stat-item">
                <span class="stat-num">{{ formatBytes(stats.totalCompressedBytes) }}</span>
                <span class="stat-label">压缩后</span>
              </div>
              <div class="stat-item" v-if="stats.totalOriginalBytes > 0">
                <span class="stat-num highlight">{{ overallRatio }}%</span>
                <span class="stat-label">节省</span>
              </div>
            </div>

            <!-- 立即压缩进度条 -->
            <div class="section" v-if="task && task.processing">
              <div class="progress-header">
                <span>压缩中 {{ task.current }}/{{ task.total }}</span>
                <neighborly-button class="btn-bg" variant="secondary" @click="onBackground">后台处理</neighborly-button>
              </div>
              <div class="progress-bar">
                <div class="progress-fill" :style="{ width: progressPct + '%' }"></div>
              </div>
              <div class="progress-file" v-if="task.currentFile">{{ task.currentFile }}</div>
              <neighborly-button class="btn-cancel" variant="secondary" @click="onCancel" v-if="task.processing">取消压缩</neighborly-button>
            </div>

            <!-- 立即压缩完成状态 -->
            <div class="section" v-if="task && !task.processing && task.phase !== 'idle'">
              <div class="progress-done" :class="{ 'is-error': task.errors > 0 }">
                {{ task.phase === 'complete' ? `完成：${task.current}/${task.total} 已处理` : task.phase === 'error' ? '压缩失败' : '已取消' }}
                <span v-if="task.errors > 0">，{{ task.errors }} 个错误</span>
              </div>
            </div>
    </neighborly-modal>
  </div>
</template>

<script setup>
import { uiText } from '../i18n/display.js'
import { locale } from '../i18n/index.js'
import { ref, reactive, computed, onMounted, onUnmounted, inject } from 'vue'
import Gallery from '../components/Gallery.vue'
import NeighborlyModal from '../components/ui/NeighborlyModal.vue'
import NeighborlySwitch from '../components/ui/NeighborlySwitch.vue'
import NeighborlyTabs from '../components/ui/NeighborlyTabs.vue'
import NeighborlyButton from '../components/ui/NeighborlyButton.vue'
import * as api from '../api/index.js'
import { onEvent } from '../stores/unifiedStream.js'
import { useImageEditTasksStore } from '../stores/imageEditTasks.js'

const isMobile = inject('isMobile')
const toggleMobileSidebar = inject('toggleMobileSidebar')
const toastFn = inject('toast')
const tasks = useImageEditTasksStore()
const galleryRef = ref(null)
const totalCount = ref(0)
// 多选态由 Gallery 内部持有，这里只镜像一份来切换顶栏按钮的文案/样式
const selectMode = ref(false)

function onLoaded(count) {
  totalCount.value = count
}

function onSelectModeChange(active) {
  selectMode.value = active
}

// ── 压缩弹窗状态 ──
const showModal = ref(false)
const compressType = ref('avif')
const scheduleEnabled = ref(false)
const stats = reactive({
  totalProcessed: 0,
  totalOriginalBytes: 0,
  totalCompressedBytes: 0,
})

const task = ref(null)
let _unsubProgress = null, unsubscribeReconnect, statusVersion = 0

const overallRatio = computed(() => {
  if (stats.totalOriginalBytes === 0) return '0'
  return decimal.value.format((1 - stats.totalCompressedBytes / stats.totalOriginalBytes) * 100)
})

const progressPct = computed(() => {
  if (!task.value || task.value.total === 0) return 0
  return ((task.value.current / task.value.total) * 100).toFixed(1)
})

const decimal = computed(() => new Intl.NumberFormat(locale.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }))

function formatBytes(bytes) {
  if (!bytes) return '0 KB'
  const mb = bytes / 1048576
  if (mb >= 1) return decimal.value.format(mb) + ' MB'
  return (bytes / 1024).toFixed(0) + ' KB'
}

async function fetchStatus() {
  try {
    const version = ++statusVersion
    const data = await api.getCompressStatus()
    if (version !== statusVersion) return
    compressType.value = data.compressionType || 'avif'
    scheduleEnabled.value = data.enabled || false
    stats.totalProcessed = data.totalProcessed || 0
    stats.totalOriginalBytes = data.totalOriginalBytes || 0
    stats.totalCompressedBytes = data.totalCompressedBytes || 0
    task.value = data.task || null
  } catch (err) {
    console.error('[compress] fetch status error:', err)
  }
}

async function onTypeChange(type) {
  compressType.value = type
  await api.updateCompressConfig({ compressionType: type })
}

async function onScheduleToggle(on) {
  scheduleEnabled.value = on
  await api.updateCompressConfig({ enabled: on })
}

async function onStartCompress() {
  try {
    const res = await api.startCompress()
    if (res.error) {
      toastFn(res.error, 'error')
      return
    }
    showModal.value = false
    toastFn(uiText('图库压缩已转入后台任务'), 'info')
    void tasks.refresh()
    await fetchStatus()
  } catch (err) {
    toastFn(uiText(err.message) || uiText('启动压缩失败'), 'error')
  }
}

async function onCancel() {
  try { await api.cancelCompress(task.value?.id) }
  catch (error) { toastFn(error.message, 'error') }
}

function onBackground() {
  showModal.value = false
}

// NeighborlyModal 点击遮罩直接关闭；有进行中任务时关闭即等于后台处理

// SSE 监听压缩进度
onMounted(() => {
  fetchStatus()

  unsubscribeReconnect = onEvent('connected', fetchStatus)
  _unsubProgress = onEvent('image_compress_progress', (data) => {
    ++statusVersion
    task.value = {
      id: data.id,
      phase: data.phase || 'running',
      current: data.current || 0,
      total: data.total || 0,
      currentFile: data.currentFile || '',
      errors: data.errors?.length || 0,
      processing: ['scanning', 'running'].includes(data.phase),
    }

    if (!task.value.processing) {
      fetchStatus()
      // 刷新相册
      galleryRef.value?.refresh?.()
    }
  })
})

onUnmounted(() => {
  unsubscribeReconnect?.()
  if (_unsubProgress) _unsubProgress()
})
</script>

<style scoped>
.gallery-view {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}

.gallery-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 20px;
  background: var(--glass-bg);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.gallery-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-bright);
  user-select: none;
}
.gallery-title.is-clickable { cursor: pointer; }

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.gallery-count {
  font-size: 13px;
  color: var(--text-secondary);
}

/* ── 压缩按钮 ── */
.btn-compress {
  padding: 8px 22px;
}

/* ── 弹窗：视觉样式走全局 modal 家族，这里只保留布局差异 ── */
.modal-panel {
  width: 550px;
  max-height: 95vh;
  overflow-y: auto;
}

.modal-header {
  padding: 18px 20px 12px;
}

.modal-body {
  padding: 16px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

/* ── 分区 ── */
.section { display: flex; flex-direction: column; gap: 8px; }
.section-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.schedule-toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; }

.type-desc {
  font-size: 12px;
  color: var(--text-secondary);
  opacity: 0.7;
  line-height: 1.5;
}

.section-divider {
  width: 90%;
  margin: 8px auto 8px;
  height: 1px;
  background: var(--border);
}

/* ── 统计 ── */
.stats {
  flex-direction: row;
  gap: 16px;
  padding: 12px;
  background: var(--bg-tertiary);
  border-radius: 10px;
}
.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.stat-num {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-bright);
}
.stat-num.highlight { color: var(--success); }
.stat-label {
  font-size: 11px;
  color: var(--text-secondary);
}

/* ── 进度条 ── */
.progress-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  color: var(--text-bright);
}
.btn-bg {
  padding: 3px 10px;
}

.progress-bar {
  height: 6px;
  background: var(--bg-hover);
  border-radius: 3px;
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  background: var(--accent);
  border-radius: 3px;
  transition: width 0.3s ease;
}
.progress-file {
  font-size: 11px;
  color: var(--text-secondary);
  opacity: 0.6;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.btn-cancel {
  width: 100%;
}

.progress-done {
  font-size: 13px;
  color: var(--success);
  text-align: center;
}
.progress-done.is-error { color: var(--accent); }

/* ── 立刻压缩按钮 ── */
.btn-start-inline {
  margin-top: 8px;
  width: 100%;
}

/* ── 弹窗动画 ── */
.modal-fade-enter-active { transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1); }
.modal-fade-leave-active { transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1); }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }

@media (max-width: 767px) {
  .gallery-header {
    padding: 12px 16px;
  }
  .gallery-title {
    font-size: 16px;
  }
  .btn-compress {
    padding: 6px 14px;
  }
  .modal-panel {
    width: 92vw;
  }
}
</style>
