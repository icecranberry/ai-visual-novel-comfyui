<template>
  <neighborly-modal v-model="open" title="Mod 详情" wide full-height body-class="modal-workspace-body" :suspended="zooming" @after-leave="finish">
    <template v-if="item?.stars" #header-extra>
      <span class="modal-header-stat" aria-label="GitHub 星标数">★ <b class="modal-header-stat-value">{{ item.stars }}</b></span>
    </template>
    <template #body-header>
      <div v-if="item" class="overview" @drop.stop.prevent>
        <mod-package-header
          :name="item.name" :packages="item.packages" :repo="item.repo" :updated-at="item.updatedAt"
          :nsfw="item.nsfw" :note="item.note" :conflict="!!item.conflict"
        />
        <div class="toolbar">
          <neighborly-tabs v-model="tab" variant="filter" :options="tabs" aria-label="详情内容">
            <template #option="{ option }">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round">
                <path v-if="option.value === 'readme'" d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14" />
                <path v-else d="m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10M7.5 4.5l9 5" />
              </svg>
              <span class="tab-name">{{ option.label }}</span>
            </template>
          </neighborly-tabs>
        </div>
      </div>
    </template>
    <template v-if="item">
      <mod-readme v-show="tab === 'readme'" v-model:zooming="zooming" :item="item" class="pane" @drop.stop.prevent />
      <div v-if="tab === 'packages' && reading" class="pane" @drop.stop.prevent>
        <mod-loading class="checking" :heading="item.repo" :message="hasCode ? $ui('正在核对依赖与权限…') : $ui('正在核对包信息…')" />
      </div>
      <article v-show="tab === 'packages' && !reading" class="pane info" @drop.stop.prevent>
        <p v-if="item.description" class="description">{{ item.description }}</p>
        <section aria-label="包含内容">
          <div class="section-title">
            <h4>包含内容 <span>{{ packages.length }}</span></h4>
            <mod-github-source v-if="catalog" :source="catalog.source">提交 {{ catalog.source.commit.slice(0, 8) }}</mod-github-source>
            <neighborly-button
              v-else variant="link" size="sm" :disabled="locked" @click="read"
            >
              {{ error ? '重新读取' : hasCode ? '查看依赖与权限' : '查看包信息' }}
            </neighborly-button>
          </div>
          <p v-if="error" role="alert" class="notice warn">{{ error }}</p>
          <ul class="packages">
            <li v-for="pack in packages" :key="pack.type + ':' + pack.id">
              <mod-package-row
                :pack="pack" :title="pack.label" :version="packages.length > 1" show-id
                :state="stateOf(pack)" :warning="!!(pack.conflict || pack.changed)" :positive="!!pack.previous && !pack.conflict && !pack.changed"
              >
                <div v-if="catalog" class="verified">
                  <p v-if="pack.extraDescription" class="description">{{ pack.extraDescription }}</p>
                  <p v-if="pack.conflict && !pack.local" class="warn">{{ modReason(pack.conflict) }}</p>
                  <dl>
                    <template v-if="pack.author"><dt>作者</dt><dd>{{ pack.author }}</dd></template>
                    <template v-if="pack.type === 'code'">
                      <template v-if="pack.client || pack.server || pack.css">
                        <dt class="program-label">{{ pack.client || pack.server ? '包含程序' : '界面资源' }}</dt>
                        <dd><mod-extension-tags :items="extensionPartItems(pack)" explain /></dd>
                      </template>
                      <dt class="tag-label">可用权限</dt><dd><mod-extension-tags :items="extensionPermissionItems([pack])" /></dd>
                    </template>
                    <dt>前置依赖</dt><dd>{{ dependencies(pack) || '未声明' }}</dd>
                  </dl>
                </div>
              </mod-package-row>
            </li>
          </ul>
        </section>
        <p v-if="hasCode" class="notice caution">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M12 2 3 6v6q1 7 9 10 8-3 9-10V6Zm0 5v5m0 4h.01" />
          </svg>
          启用代码扩展会在本机运行作者提供的程序。请先确认来源可信。
        </p>
      </article>
    </template>
    <template #footer>
      <neighborly-button variant="ghost" @click="open = false">返回市场</neighborly-button>
      <neighborly-button v-if="item?.action" variant="primary" :disabled="locked || !!reading" @click="proceed">
        <svg v-if="item.previewInstall" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
        </svg>
        {{ item.action }}
      </neighborly-button>
    </template>
  </neighborly-modal>
</template>

<script setup>
import { modReason, modList } from '../../i18n/mods.js'
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import NeighborlyButton from '../ui/NeighborlyButton.vue'
import NeighborlyModal from '../ui/NeighborlyModal.vue'
import NeighborlyTabs from '../ui/NeighborlyTabs.vue'
import ModReadme from './ModReadme.vue'
import ModLoading from './ModLoading.vue'
import ModExtensionTags from './ModExtensionTags.vue'
import ModPackageHeader from './ModPackageHeader.vue'
import ModPackageRow from './ModPackageRow.vue'
import ModGithubSource from './ModGithubSource.vue'
import { extensionPartItems, extensionPermissionItems } from './extensionInfo.js'
import { inspectGithub, discardGithub } from '../../api/mods.js'

const props = defineProps({ locked: Boolean })
const emit = defineEmits(['inspect'])
const open = ref(false), item = shallowRef(null), catalog = shallowRef(null)
const reading = shallowRef(null), error = ref('')
const tabs = [{ label: '介绍', value: 'readme' }, { label: '包信息', value: 'packages' }]
const tab = ref('readme'), zooming = ref(false)
let continuing = false
const hasCode = computed(() => item.value.packages.some(p => p.type === 'code'))
const packages = computed(() => {
  const listing = item.value
  if (!catalog.value) return listing.packages
  const local = new Set(listing.packages.filter(p => p.local).map(p => p.type + ':' + p.id))
  const multiple = listing.packages.length > 1
  return catalog.value.entries.map(row => {
    const label = multiple || row.name !== listing.name ? row.name : ''
    const extraDescription = (multiple || !listing.description) && row.description !== listing.description ? row.description : ''
    return { ...row, label, extraDescription, local: local.has(row.type + ':' + row.id), changed: row.change === 'replace' }
  })
})
function stateOf(pack) {
  if (pack.local) return '本地开发'
  if (pack.conflict) return '来源冲突'
  if (!pack.previous) return '未安装'
  if (pack.changed) return '本机 v' + pack.previous + ' · 有变化'
  return '已安装'
}
function dependencies(pack) {
  return modList(Object.entries(pack.dependencies ?? {}).map(([id, range]) => id + ' ' + range))
}

function show(listing) {
  if (item.value) return
  tab.value = 'readme'
  zooming.value = false
  item.value = listing
  open.value = true
}
defineExpose({ show })

async function read() {
  if (!open.value || props.locked || reading.value || catalog.value) return
  const controller = new AbortController()
  reading.value = controller
  error.value = ''
  try {
    const result = await inspectGithub(item.value, controller.signal)
    if (controller.signal.aborted) discard(result)
    else catalog.value = result
  } catch (err) {
    if (!controller.signal.aborted) error.value = err.message
  } finally {
    if (reading.value === controller) reading.value = null
  }
}

function proceed() {
  if (!open.value || props.locked || reading.value || !item.value.action) return
  continuing = true
  open.value = false
}
function discard(result) {
  if (result?.ticket) discardGithub(result.ticket).catch(() => {})
}
// The transfer dialog takes ownership only after the detail dialog has faded out.
function finish() {
  if (continuing && !props.locked) emit('inspect', item.value, catalog.value)
  else discard(catalog.value)
  continuing = false
  item.value = catalog.value = reading.value = null
  error.value = ''
}
watch(open, value => { if (!value) reading.value?.abort() })
onBeforeUnmount(() => {
  reading.value?.abort()
  discard(catalog.value)
})
</script>

<style scoped>
.overview { flex: none; }
.overview > header { max-height: 32dvh; overflow-y: auto; }
.toolbar { padding: 6px 14px; border-bottom: 1px solid var(--border); }
.tab-name { font-size: var(--fs-md); font-weight: 600; }
.pane {
  flex: 1; min-width: 0; min-height: 0; overflow: auto; overscroll-behavior: contain;
  padding: 20px 24px 28px; scrollbar-width: thin; scrollbar-color: rgba(var(--accent-rgb), .3) transparent;
}
.checking { min-height: 100%; }
.info { display: flex; flex-direction: column; gap: 20px; color: var(--text-primary); font-size: var(--fs-md); line-height: 1.75; overflow-wrap: anywhere; }
.info p, .info h4, .packages, .info dl, .info dd { margin: 0; }
.info > * { flex: none; }
.description { white-space: pre-wrap; }
.section-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
.section-title h4 { color: var(--text-bright); font-size: var(--fs-lg); }
.section-title span { color: var(--text-secondary); font-size: var(--fs-base); font-variant-numeric: tabular-nums; }
.packages { display: grid; gap: 10px; padding: 0; list-style: none; }
.verified { display: grid; gap: 10px; margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--border); }
.info dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 10px 18px; }
.info .program-label { align-self: center; }
.info .tag-label { padding-top: 5px; }
.info dt, .notice { color: color-mix(in srgb, var(--text-secondary) 70%, var(--text-primary)); }
.notice { font-size: var(--fs-base); line-height: 1.65; }
.section-title + .notice { margin-bottom: 10px; }
.info .caution {
  display: flex; align-items: flex-start; gap: 8px; margin-top: auto; padding: 12px 14px; border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--warning) 10%, transparent); color: var(--text-primary);
}
.caution svg { flex: none; margin-top: 1px; color: color-mix(in srgb, var(--fun-orange) 68%, var(--text-primary)); }
.warn { color: color-mix(in srgb, var(--danger) 70%, var(--text-bright)); }
@media (prefers-reduced-motion: no-preference) {
  .pane, .verified { animation: reveal var(--dur-interaction) var(--ease-standard); }
}
@keyframes reveal { from { opacity: 0; } to { opacity: 1; } }
@media (max-width: 600px) {
  .pane { padding: 14px; }
  .toolbar { padding: 3px 6px; }
}
</style>
