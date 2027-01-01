<template>
  <neighborly-button variant="primary" :size="isMobile ? 'sm' : 'md'" :disabled="disabled || busy" title="也可以把文件直接拖到管理页" @click="start(true)">
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" /></svg>
    导入 Mod
  </neighborly-button>
  <neighborly-modal v-model="open" :title="title" wide body-class="modal-workspace-body" :close-disabled="busy && !reading" @after-leave="reset">
    <div class="transfer-scroll" @dragover.prevent @drop.stop.prevent="drop">
      <mod-package-header
        v-if="repository && catalog" :name="catalog.name" :packages="catalog.entries" :source="catalog.source" :nsfw="catalog.nsfw"
      />
      <div class="transfer">
        <mod-loading v-if="reading" :heading="repository.repo" :message="$ui('正在核对默认分支和安装文件…')" />
        <mod-loading v-else-if="local && !catalog && busy" :heading="$ui('正在核对本地文件…')" />
        <template v-else-if="repository">
          <p v-if="entries.length && entries.every(row => row.change === 'same' && !row.conflict)" role="status">已安装的内容与仓库一致。</p>
        </template>
        <template v-else-if="incoming && !local">
          <div v-if="files.length" class="line">
            <strong>已选 {{ files.length }} 个文件</strong>
            <neighborly-button size="sm" :disabled="busy" @click="choose">重新选择</neighborly-button>
          </div>
          <template v-else>
            <div class="file-drop">
              <mod-illustration class="parcel" />
              <div>
                <h4>从本机导入</h4>
                <p class="hint">拖入内容包、扩展或组合 ZIP，可多选。</p>
                <neighborly-button size="sm" variant="link" :disabled="busy" @click="legacy">逐项查看内容补丁</neighborly-button>
              </div>
              <neighborly-button :disabled="busy" :loading="busy" @click="choose">选择文件</neighborly-button>
            </div>
            <form @submit.prevent="readRepo">
              <h4>从 GitHub 安装</h4>
              <div class="repository">
                <neighborly-input ref="repoInput" v-model.trim="repo" :disabled="busy" aria-label="GitHub 仓库地址" placeholder="GitHub 仓库链接或 owner/repo" autocomplete="off" :maxlength="240" />
                <neighborly-button type="submit" variant="primary" :disabled="disabled || busy || !repo">读取仓库</neighborly-button>
              </div>
            </form>
          </template>
        </template>
        <neighborly-tabs v-else-if="!incoming && rows.length" v-model="mode" size="sm" :options="modes" aria-label="导出用途" :disabled="busy" />
        <template v-if="githubExport">
          <neighborly-input v-model.trim="releaseName" :disabled="busy" :maxlength="80" aria-label="工坊名称" placeholder="工坊名称（选填，默认取自所选 Mod）" />
          <neighborly-input v-model.trim="description" :disabled="busy" :maxlength="400" aria-label="工坊简介" placeholder="工坊简介（选填）" />
          <label class="line">
            <neighborly-switch aria-label="包含 NSFW 内容" :disabled="busy" :model-value="nsfw" @change="nsfw = $event" />
            包含 NSFW 内容
          </label>
          <p class="hint">解压 ZIP 可得到 linshe-mod.json 和 mod.zip。仅生成文件，不会上传。</p>
        </template>
        <p v-else-if="!incoming" class="hint">
          {{ mode === 'private'
          ? '私人备份含世界观绑定、词条选择和作者声明的偏好。可能含个人信息，请勿公开。'
          : '分享包包含所选程序和内容、顺序、开关与字段来源。剔除本机授权和个人偏好，分享前仍需检查包内文字。' }}
        </p>
        <template v-if="rows.length">
          <template v-if="incoming && !local && !personal && upgrades.length && !repository?.target">
            <div class="setting">
              <label :for="updateOption">{{ $ui('仅更新已安装、内容有变化的 Mod（{0}）', [upgrades.length]) }}</label>
              <neighborly-switch :id="updateOption" aria-label="仅更新已安装的 Mod" :model-value="updateOnly" :disabled="busy" @change="selectUpdates" />
            </div>
            <p v-if="updateOnly" class="hint">保留原顺序、开关和仍可用的字段选择。也会列出同版本不同内容或较旧的包，请核对来源和版本。</p>
            <p v-if="updateOnly && entries.length > upgrades.length" class="hint">{{ $ui('关闭「仅更新」可查看同一包中的其余 {0} 项。', [entries.length - upgrades.length]) }}</p>
          </template>
          <p v-else-if="repository?.target && updateOnly" class="hint">仅更新此项，保留本机顺序、开关与字段选择。请核对来源和版本。</p>
          <neighborly-input
            v-if="rows.length > 5" v-model="search" aria-label="搜索待选 Mod" type="search"
            placeholder="搜索名称、功能、类型或 ID"
          />
          <div v-if="!local && !standalone" class="line selection">
            <h4 v-if="incoming">安装内容</h4>
            <template v-if="!incoming || rows.length > 1">
              <span class="count" aria-live="polite">已选 <b>{{ selected.length }}</b> / {{ rows.length }}</span>
              <neighborly-button variant="link" size="sm" :disabled="busy" @click="all(true)">全选</neighborly-button>
              <neighborly-button variant="link" size="sm" :disabled="busy" @click="all(false)">清空</neighborly-button>
            </template>
            <neighborly-button v-if="!incoming" variant="link" size="sm" :disabled="busy" @click="running">仅运行中</neighborly-button>
            <neighborly-button v-if="search.trim()" variant="link" size="sm" :disabled="busy || !matched.length" @click="onlyMatches">只选匹配项（{{ matched.length }}）</neighborly-button>
          </div>
          <div class="list" :class="{ many: rows.length > 3 }">
            <p v-if="hidden" class="warn">
              {{ $ui('已选中 {0} 个搜索结果以外的 Mod。', [hidden]) }}
              <neighborly-button variant="link" size="sm" @click="search = ''">查看全部</neighborly-button>
            </p>
            <p v-if="!matched.length" class="hint">没有匹配的 Mod。搜索不会清除已有选择。</p>
            <mod-package-row
              v-for="row in matched" :key="key(row)" :pack="row" :title="row.name" :standalone="standalone"
              :version="!singleRepo" :selected="incoming && showPicker && selected.includes(key(row))"
              :state="incoming ? change(row) : row.active ? $ui('运行中') : $ui('未运行')"
              :warning="!!row.conflict || (incoming && row.change === 'replace')" :positive="!row.conflict && (incoming ? row.change === 'add' : !!row.active)"
            >
              <template #meta>
                <span v-if="row.conflict" class="warn">{{ modReason(row.conflict) }}</span>
              </template>
              <template v-if="showPicker" #action>
                <neighborly-switch :aria-label="'选择' + row.name" :disabled="busy || !selectable(row)" :model-value="selected.includes(key(row))" @change="pick(row, $event)" />
              </template>
              <p v-if="singleRepo && row.description" class="summary">{{ row.description }}</p>
              <div v-if="row.type === 'code' && (row.client || row.server || row.css)" class="programs" :class="{ separated: singleRepo }">
                <span class="hint">{{ row.client || row.server ? '包含程序' : '界面资源' }}</span>
                <mod-extension-tags :items="extensionPartItems(row)" :explain="incoming && rows.length === 1" />
              </div>
              <p v-if="deps(row).length" class="dependencies"><span class="hint">前置依赖</span>{{ modList(deps(row)) }}</p>
              <details v-if="!singleRepo && row.description">
                <summary>查看介绍</summary>
                <p>{{ row.description }}</p>
              </details>
              <details v-if="personal && row.settings?.length">
                <summary>查看偏好键</summary>
                <p>{{ modList(row.settings) }}</p>
              </details>
            </mod-package-row>
          </div>
          <p v-if="missing.length" class="warn">{{ $ui('未包含的前置 {0}。依赖包需在目标端启用。', [modList(missing)]) }}</p>
          <template v-if="incoming">
            <label v-if="personal && picked.some(row => row.hasLore)" class="line">
              <neighborly-switch aria-label="恢复世界观绑定和词条选择" :model-value="restoreWorld" :disabled="busy" @change="restoreWorld = $event" />
              恢复世界观绑定和词条选择，覆盖所选内容包的本机设置
            </label>
            <label v-if="hasSettings" class="line">
              <neighborly-switch aria-label="恢复个人偏好" :model-value="restore" :disabled="busy" @change="restore = $event" />
              恢复个人偏好
            </label>
            <template v-if="hasSettings && restore">
              <neighborly-tabs v-model="settingsMode" size="sm" :options="strategies" aria-label="扩展偏好合并方式" :disabled="busy" />
              <p :class="settingsMode === 'replace' ? 'warn' : 'hint'">{{ strategies.find(s => s.value === settingsMode).note }}</p>
            </template>
            <div v-if="!local && !updateOnly && hasContent" class="setting">
              <label :for="suspendOption">停用本机其他内容包</label>
              <neighborly-switch :id="suspendOption" v-model="suspendOthers" aria-label="停用未选中的内容包" :disabled="busy" />
            </div>
            <div v-if="plan" ref="previewBox" class="result" aria-live="polite" tabindex="-1">
              <h4 v-if="!local && rows.length > 1">安装预览 <span class="count">{{ plan.rows.length }} 项</span></h4>
              <p v-if="plan.rows.some(row => row.type === 'content')">
                {{ $ui('所选内容包中 {0} 个会立即生效。', [plan.rows.filter(row => row.type === 'content' && plan.order.includes(row.id)).length]) }}
              </p>
              <template v-if="plan.stops.length">
                <p class="warn">{{ $ui('更新或恢复设置前需停用 {0}。', [modList(plan.stops)]) }}</p>
                <p v-if="plan.dependents.length">以下扩展依赖它们，也会暂停，开关保持不变。{{ modList(plan.dependents) }}</p>
                <p>停用会立即生效。取消导入或仅恢复同版设置后，需手动重新开启。</p>
              </template>
              <template v-if="changedCode.length">
                <template v-if="rows.length > 1">
                  <div v-for="row in changedCode" :key="row.id" class="outcome line">
                    <strong>{{ row.name }}</strong>
                    <b :class="{ warn: row.enabled && !plan.codeOrder.includes(row.id) }">
                      {{ !row.enabled ? '保持停用' : plan.codeOrder.includes(row.id) ? '安装后启动' : '暂时无法启动' }}
                    </b>
                  </div>
                </template>
                <div class="permissions">
                  <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <path d="M12 2 3 6v6q1 7 9 10 8-3 9-10V6Zm0 5v5m0 4h.01" />
                  </svg>
                  <div>
                    <strong>扩展可获得的权限</strong>
                    <mod-extension-tags :items="extensionPermissionItems(changedCode)" />
                    <p v-if="!local" class="warn">
                      {{ changedCode.some(row => row.enabled)
                        ? '确认安装即授权所选版本在本机运行。'
                        : '安装时会授权所选版本。扩展保持停用，手动启用后才会运行。' }}
                    </p>
                  </div>
                </div>
              </template>
              <p v-if="local" class="hint">启用后，刷新会加载 mods/local/{{ local.source }} 中同一 ID 的改动。</p>
              <p v-if="plan.paused.length" class="warn">将暂停 {{ modList(plan.paused) }}</p>
              <p v-for="[id, reason] in plan.blocked" :key="id" class="warn">{{ id }} {{ reason }}</p>
              <p v-if="plan.conflicts.length">组合内有 {{ plan.conflicts.length }} 个字段冲突。导入后可在「已安装」查看冲突并指定来源。</p>
              <template v-if="plan.preferences.length">
                <p :class="{ warn: totals.replaced || totals.removed }">偏好记录 · 新增 {{ totals.added }}，冲突保留 {{ totals.kept }}，覆盖 {{ totals.replaced }}，移除 {{ totals.removed }}</p>
                <details>
                  <summary>查看 {{ plan.preferences.length }} 个扩展的偏好明细</summary>
                  <p v-if="plan.settings.length">将写入 {{ modList(plan.settings.map(s => s.id + ' · ' + modList(s.keys))) }}</p>
                  <p v-for="pref in plan.preferences" :key="pref.id" :class="{ warn: pref.replaced || pref.removed }">
                    {{ pref.id }} · 新增 {{ pref.added }}，冲突保留 {{ pref.kept }}，覆盖 {{ pref.replaced }}，移除 {{ pref.removed }}
                  </p>
                </details>
              </template>
              <p v-if="plan.restoreWorld">将恢复所选内容包的世界观绑定和词条选择。</p>
              <p v-if="!changed">本机已有相同的版本和组合。</p>
              <p v-else-if="!plan.stops.length && !plan.codeChanged.length && !plan.paused.length && !plan.blocked.length">预览完成，可以导入。</p>
            </div>
          </template>
          <label v-else-if="!personal && !githubExport && selected.length === 1" class="line">
            <neighborly-switch aria-label="导出独立包" :model-value="single" :disabled="busy" @change="single = $event" />
            导出独立 ZIP，不带当前组合开关与字段选择
          </label>
        </template>
        <p v-if="error" ref="errorBox" class="warn" role="alert">{{ error }}</p>
      </div>
    </div>
    <template v-if="!incoming || reading || retryRepo || plan || rows.some(selectable)" #footer>
      <neighborly-button v-if="reading || plan" variant="ghost" :disabled="busy && !reading" @click="open = false">{{ reading ? '取消读取' : '取消' }}</neighborly-button>
      <neighborly-button v-if="!incoming" variant="primary" :disabled="busy || !selected.length" :loading="busy" @click="download">{{ githubExport ? '下载仓库文件' : '下载 ZIP' }}</neighborly-button>
      <neighborly-button v-else-if="retryRepo" variant="primary" :disabled="disabled || busy" @click="inspectGithub(repository)">重新读取仓库</neighborly-button>
      <neighborly-button v-else-if="!plan && !reading" variant="primary" :disabled="busy || !selected.length" :loading="busy" @click="preview">
        {{ repository ? '预览变更' : '预览导入' }}
        <svg v-if="!busy" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 12h16m-7-7 7 7-7 7" />
        </svg>
      </neighborly-button>
      <neighborly-button v-else-if="plan?.stops.length" variant="primary" :disabled="busy" :loading="busy" @click="pauseAndPreview">
        停用 {{ plan.stops.length }} 个并重新预览
      </neighborly-button>
      <neighborly-button v-else-if="plan" variant="primary" :disabled="busy || !changed" :loading="busy" @click="apply">
        {{ installLabel }}
      </neighborly-button>
    </template>
  </neighborly-modal>
</template>

<script setup>
import { uiText } from '../../i18n/display.js'
import { modList, modReason } from '../../i18n/mods.js'
import { computed, inject, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue'
import NeighborlyButton from '../ui/NeighborlyButton.vue'
import NeighborlyModal from '../ui/NeighborlyModal.vue'
import NeighborlySwitch from '../ui/NeighborlySwitch.vue'
import NeighborlyTabs from '../ui/NeighborlyTabs.vue'
import NeighborlyInput from '../ui/NeighborlyInput.vue'
import { useModSearch } from './modSearch.js'
import { extensionPartItems, extensionPermissionItems } from './extensionInfo.js'
import ModIllustration from './ModIllustration.vue'
import ModLoading from './ModLoading.vue'
import ModExtensionTags from './ModExtensionTags.vue'
import ModPackageHeader from './ModPackageHeader.vue'
import ModPackageRow from './ModPackageRow.vue'
import * as api from '../../api/mods.js'
import { codeState } from '../../stores/modCode.js'
import { refreshMods } from '../../stores/mods.js'

const props = defineProps({ state: { type: Object, default: null }, disabled: Boolean })
const emit = defineEmits(['imported', 'legacy'])
const isMobile = inject('isMobile', false)
const toast = inject('toast')
const modes = [{ label: '分享 Mod', value: 'share' }, { label: 'GitHub 文件', value: 'github' }, { label: '私人备份', value: 'private' }]
const strategies = [
  { value: 'keep', label: '保留本机', note: '只补缺失的偏好和记录。支持分项合并的角色设置会逐人比对。' },
  { value: 'merge', label: '采用备份', note: '同一记录采用备份，保留本机独有的记录。未声明分项合并的偏好会整项覆盖。' },
  { value: 'replace', label: '整项替换', note: '替换备份中包含的偏好键。对应键下只在本机存在的记录也会被移除。' },
]
const settingsMode = ref('keep'), restoreWorld = ref(false)
const open = ref(false), busy = ref(false), error = ref(''), incoming = ref(false), mode = ref('share')
const catalog = shallowRef(null), files = shallowRef([]), plan = shallowRef(null), selected = ref([])
const repository = shallowRef(null), reading = shallowRef(null)
const retryRepo = computed(() => repository.value && !catalog.value && !reading.value && !!error.value)
const local = shallowRef(null)
const repo = ref('')
const repoInput = ref(null)
const releaseName = ref(''), description = ref(''), nsfw = ref(false)
const githubExport = computed(() => !incoming.value && mode.value === 'github')
const title = computed(() => {
  if (local.value) return '启用本地 Mod'
  if (repository.value) return repository.value.target ? '检查更新' : '从 GitHub 安装'
  return incoming.value ? '导入 Mod' : '导出 Mod'
})
const previewBox = ref(null), errorBox = ref(null)
const totals = computed(() => Object.fromEntries(['added', 'kept', 'replaced', 'removed'].map(key =>
  [key, plan.value?.preferences.reduce((sum, row) => sum + row[key], 0) ?? 0])))
const changedCode = computed(() => plan.value?.rows.filter(row =>
  row.type === 'code' && plan.value.codeChanged.includes(row.id)) ?? [])
watch([plan, error, open], (_, __, onCleanup) => {
  const target = error.value ? errorBox.value : previewBox.value
  if (!open.value || !target) return
  const reveal = () => target.scrollIntoView({ block: 'start' })
  reveal()
  // 横竖屏切换或放大页面后，确认按钮上方仍应能看到本次预览。
  window.addEventListener('resize', reveal)
  onCleanup(() => window.removeEventListener('resize', reveal))
}, { flush: 'post' })
const restore = ref(false), suspendOthers = ref(false), single = ref(false)
const updateOnly = ref(false)
const available = computed(() => [
  ...(props.state?.mods ?? []).map(row => ({ ...row, type: 'content' })),
  ...codeState.value.entries.map(row => ({ ...row, type: 'code', active: !!row.token, settings: row.backupKeys })),
])
const key = row => row.type + ':' + row.id
const entries = computed(() => {
  const list = catalog.value?.entries ?? []
  return repository.value?.target ? list.filter(row => key(row) === repository.value.target) : list
})
const selectable = row => !row.conflict && !(repository.value && row.change === 'same')
const upgrades = computed(() => entries.value.filter(r => r.change === 'replace' && selectable(r)))
const rows = computed(() => updateOnly.value ? upgrades.value : entries.value)
// 读取后才发现敏感标记的仓库，仍需用户主动勾选。
const needsOptIn = computed(() => catalog.value?.nsfw && (!repository.value?.nsfw || !!repository.value?.target))
const showPicker = computed(() => !local.value && (!incoming.value || rows.value.length > 1 || !!needsOptIn.value))
const { search, matched } = useModSearch(rows)
const personal = computed(() => incoming.value ? catalog.value?.personal : mode.value === 'private')
const hidden = computed(() => selected.value.filter(id => !matched.value.some(row => key(row) === id)).length)
const deps = row => Object.keys(row.dependencies ?? {})
const singleRepo = computed(() => !!repository.value && catalog.value?.entries.length === 1)
const standalone = computed(() => singleRepo.value && catalog.value.entries[0].name === catalog.value.name)
const change = row => row.conflict ? uiText('来源冲突') : ({ add: '新增', same: '同版', replace: uiText('替换 v{0}', [row.previous]) })[row.change]
const replaces = computed(() => plan.value?.rows.some(row => row.change === 'replace'))
const installLabel = computed(() => {
  if (local.value) return plan.value?.rows.some(row => row.previous) ? '切换并启用本地版' : '确认启用'
  if (plan.value?.preferences.some(p => p.removed || p.replaced)) return '确认覆盖偏好并安装'
  if (plan.value?.rows.every(row => row.change === 'add' && row.enabled &&
    (row.type === 'code' ? plan.value.codeOrder : plan.value.order).includes(row.id))) return uiText('安装并启用')
  if (changedCode.value.length) {
    const enable = changedCode.value.some(row => row.enabled)
    return replaces.value
      ? uiText(enable ? '替换并允许运行' : '替换并保持停用')
      : uiText(enable ? '安装并允许运行' : '安装并保持停用')
  }
  return replaces.value ? '确认替换并导入' : '确认导入'
})
const changed = computed(() => !!(plan.value?.contentChanged || plan.value?.codeChanged.length || plan.value?.settings.length))
const picked = computed(() => rows.value.filter(row => selected.value.includes(key(row))))
const updateOption = useId(), suspendOption = useId()
const hasContent = computed(() => picked.value.some(row => row.type === 'content'))
// 取消最后一个内容包后，隐藏的选项不能再停用本机内容。
watch(hasContent, value => { if (!value) suspendOthers.value = false }, { flush: 'sync' })
const hasSettings = computed(() => personal.value && picked.value.some(row => row.settings?.length))
const missing = computed(() => [...new Set(picked.value.flatMap(row => deps(row).filter(id =>
  !selected.value.includes(row.type + ':' + id) && !(incoming.value && available.value.some(m => m.id === id && m.type === row.type)))))])
watch([restore, restoreWorld, settingsMode, suspendOthers, selected], () => { plan.value = null; error.value = '' }, { flush: 'sync' })
watch([restore, selected], () => { settingsMode.value = 'keep' }, { flush: 'sync' })
watch(mode, value => {
  error.value = ''
  if (value === 'github') { all(false); search.value = '' }
}, { flush: 'sync' })
function releaseSnapshot() {
  reading.value?.abort()
  if (catalog.value?.ticket) api.discardGithub(catalog.value.ticket).catch(() => {}) // Also expires on the host.
}
watch(open, value => { if (!value) releaseSnapshot() })
onBeforeUnmount(() => { if (open.value) releaseSnapshot() })

function reset() {
  search.value = ''
  repo.value = ''
  error.value = ''
  repository.value = null
  local.value = null
  releaseName.value = description.value = ''
  nsfw.value = false
  catalog.value = null; files.value = []; selected.value = []; mode.value = 'share'
  updateOnly.value = suspendOthers.value = restore.value = single.value = false
  restoreWorld.value = false
}
function start(input) {
  if (busy.value || props.disabled) return
  reset()
  incoming.value = input
  if (!input) {
    catalog.value = { entries: available.value, revision: props.state.revision, codeRevision: codeState.value.revision }
    all(true)
  }
  open.value = true
}
function acceptFiles(list) {
  if (open.value || props.disabled || busy.value || !list?.length) return
  start(true)
  return receive(Array.from(list))
}
function acceptLocal(source) {
  if (open.value || props.disabled || busy.value) return
  start(true)
  local.value = source
  return perform(async () => {
    catalog.value = await api.inspectLocalTransfer(source)
    all(true)
    plan.value = await api.previewTransfer(command())
  })
}
function openGithubImport() {
  if (open.value || props.disabled || busy.value) return
  start(true)
  // 等弹窗完成初始焦点设置后再定位仓库输入框。
  requestAnimationFrame(() => {
    if (open.value) repoInput.value?.focus({ preventScroll: true })
  })
}
function acceptGithub(input, inspected) {
  const blocked = open.value || props.disabled || busy.value
  if (inspected && (blocked || inspected.revision !== props.state?.revision || inspected.codeRevision !== codeState.value.revision)) {
    api.discardGithub(inspected.ticket).catch(() => {})
    inspected = null
  }
  if (blocked) return
  start(true)
  return inspectGithub(input, inspected)
}
function readRepo() {
  if (repo.value && !props.disabled && !busy.value) inspectGithub({ repo: repo.value })
}
function inspectGithub(input, inspected) {
  repository.value = input
  return perform(async () => {
    const controller = new AbortController()
    reading.value = controller
    try {
      catalog.value = inspected ?? await api.inspectGithub(input, controller.signal)
      if (input.target && !entries.value.length) throw Error('此仓库已不包含所选 Mod，请核对作者的发布记录。')
      // Never add new siblings during a check for an installed package.
      if (upgrades.value.length) selectUpdates(true)
      else all(true)
      if (needsOptIn.value) all(false)
    } catch (err) {
      if (!controller.signal.aborted) {
        if (repo.value) repository.value = null
        throw err
      }
    } finally { reading.value = null }
    // 市场单包没有选包步骤，直接核对变更。安装和授权仍须用户确认。
    if (!controller.signal.aborted && singleRepo.value && picked.value[0]?.change === 'add') {
      plan.value = await api.previewTransfer(command())
    }
  })
}
async function share(row) {
  if (!row || open.value || props.disabled || busy.value) return
  const { type, id, local } = row
  busy.value = true
  try {
    await api.downloadTransfer(local ? { local } : {
      single: true, revision: props.state.revision, codeRevision: codeState.value.revision,
      content: type === 'content' ? [id] : [], code: type === 'code' ? [id] : [],
    }, id + '.zip')
    toast?.(uiText(deps(row).length ? '已导出「{0}」，请另附前置 Mod' : '已导出「{0}」，不含个人设置', [row.name]), 'success')
  } catch (err) { toast?.(err.message, 'error') }
  finally { busy.value = false }
}
defineExpose({ share, acceptLocal, acceptFiles, acceptGithub, openGithubImport, exportMods: () => start(false) })
function all(flag) { selected.value = flag ? rows.value.filter(selectable).map(key) : [] }
function selectUpdates(value) {
  updateOnly.value = value
  suspendOthers.value = false
  search.value = ''
  all(true)
}
function onlyMatches() {
  all(false)
  for (const row of matched.value) pick(row, true)
  search.value = ''
}
function running() { selected.value = rows.value.filter(row => row.active).map(key) }
function pick(row, flag) {
  const set = new Set(selected.value)
  function include(entry) {
    if (!entry || !selectable(entry) || set.has(key(entry))) return
    set.add(key(entry))
    for (const id of deps(entry)) include(rows.value.find(other => other.id === id && other.type === entry.type))
  }
  if (flag) include(row)
  else set.delete(key(row))
  selected.value = [...set]
}
async function perform(fn) {
  if (busy.value) return
  busy.value = true; error.value = ''
  try { await fn() } catch (err) { error.value = err.message }
  finally { busy.value = false }
}
function choose() { api.chooseFile('.zip,.json', receive, true) }
function legacy() { open.value = false; emit('legacy') }
function drop(event) { if (incoming.value && !repository.value && !local.value && !busy.value) receive(Array.from(event.dataTransfer.files)) }
function receive(list) {
  return perform(async () => {
    reset()
    files.value = await api.readTransfers(list)
    catalog.value = await api.inspectTransfer(files.value)
    search.value = ''
    all(true)
  })
}
function command() {
  const { revision, codeRevision } = catalog.value
  const input = local.value ? { local: local.value } : catalog.value.ticket ? { ticket: catalog.value.ticket } : { files: files.value }
  return { revision, codeRevision, ...input, selection: selected.value,
    restore: hasSettings.value && restore.value, settingsMode: settingsMode.value,
    restoreWorld: restoreWorld.value && picked.value.some(row => row.hasLore),
    updateOnly: updateOnly.value,
    resume: updateOnly.value ? picked.value.filter(row => row.type === 'code' && row.previouslyEnabled).map(row => row.id) : [],
    suspendOthers: suspendOthers.value }
}
function preview() {
  search.value = ''
  return perform(async () => { plan.value = await api.previewTransfer(command()) })
}
function pauseAndPreview() {
  return perform(async () => {
    const result = await api.editCode({
      action: 'switchMany', enabled: false, ids: plan.value.stops, revision: catalog.value.codeRevision,
    })
    plan.value = null
    catalog.value = { ...catalog.value, codeRevision: result.revision }
    await refreshMods()
    plan.value = await api.previewTransfer(command())
  })
}
function apply() {
  return perform(async () => {
    const result = await api.importTransfer({ ...command(), expect: plan.value.expect, allowCode: !!changedCode.value.length })
    catalog.value = { ...catalog.value, ticket: undefined }
    await refreshMods()
    open.value = false
    emit('imported', result)
    const blocked = changedCode.value.some(row => row.enabled && !result.code.order.includes(row.id))
    toast?.(blocked ? '已安装，部分扩展未启动，请查看详情' : '已安装所选 Mod', blocked ? 'warning' : 'success')
  })
}
function download() {
  return perform(async () => {
    const ids = type => picked.value.filter(row => row.type === type).map(row => row.id)
    const { revision, codeRevision } = catalog.value
    const individual = !personal.value && single.value && selected.value.length === 1
    const release = githubExport.value ? { github: true, name: releaseName.value, description: description.value, nsfw: nsfw.value } : {}
    const name = githubExport.value ? 'neighborly-github' : individual ? picked.value[0].id : personal.value ? 'neighborly-private-mods' : 'neighborly-mods'
    await api.downloadTransfer({ ...release, personal: personal.value, single: individual, revision, codeRevision,
      content: ids('content'), code: ids('code') }, name + '.zip')
    open.value = false
    toast?.(githubExport.value ? '仓库文件已下载' : '已生成 ZIP', 'success')
  })
}
</script>

<style scoped>
.transfer-scroll {
  overflow: auto; min-height: 0; overscroll-behavior: contain;
  scrollbar-width: thin; scrollbar-color: rgba(var(--accent-rgb), .3) transparent;
}
.transfer {
  display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; padding: 20px 24px;
  font-size: var(--fs-md); line-height: 1.65; color: var(--text-primary); overflow-wrap: anywhere;
}
.transfer p, .transfer h4 { margin: 0; }
.transfer h4 { font-size: var(--fs-lg); line-height: 1.5; color: var(--text-bright); }
.line, .repository { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }
.line strong, .count { margin-right: auto; }
.count, .hint, summary { color: color-mix(in srgb, var(--text-secondary) 70%, var(--text-primary)); font-size: var(--fs-base); }
.count { font-weight: 400; font-variant-numeric: tabular-nums; }
.count b { color: var(--text-bright); }
.file-drop {
  display: grid; grid-template-columns: 132px 1fr auto; align-items: center; gap: 16px; padding: 20px;
  border: 1.5px dashed color-mix(in srgb, var(--accent) 64%, var(--border)); border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--accent) 6%, var(--bg-secondary));
}
.parcel { width: 100%; }
.file-drop .hint { margin: 3px 0; }
.repository { margin-top: 10px; }
.repository > :first-child { flex: 1 1 180px; min-width: 0; }
.selection { margin-bottom: -6px; }
.list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
.list.many { max-height: clamp(180px, 32dvh, 360px); overflow-y: auto; padding-right: 4px; }
.list span.warn { display: block; }
.list .summary { margin-top: 8px; white-space: pre-wrap; font-size: var(--fs-md); line-height: 1.75; }
.programs, .list .dependencies { display: flex; flex-wrap: wrap; align-items: center; gap: 7px 16px; margin-top: 7px; }
.programs.separated { margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--border); }
summary { cursor: pointer; width: fit-content; }
summary:hover { color: var(--text-primary); }
.list details { margin-top: 3px; }
.list details[open] summary { margin-bottom: 6px; }
.setting { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.setting > label:first-child { cursor: pointer; }
.warn { color: color-mix(in srgb, var(--danger) 70%, var(--text-bright)); }
.result { display: grid; gap: 10px; padding-top: 16px; border-top: 1px dashed var(--border); scroll-margin-top: 12px; }
.result:has(> .permissions:only-child) { padding-top: 0; border-top: 0; }
.result h4 { display: flex; align-items: baseline; gap: 10px; }
.outcome { gap: 2px 10px; }
.outcome strong { margin: 0; }
.outcome b { margin-left: auto; font-size: var(--fs-base); }
.permissions {
  display: flex; align-items: flex-start; gap: 9px; border-radius: var(--radius-md); padding: 12px 14px;
  background: color-mix(in srgb, var(--warning) 11%, var(--bg-secondary)); font-size: var(--fs-base);
}
.permissions svg { flex: none; margin-top: 2px; color: color-mix(in srgb, var(--fun-orange) 68%, var(--text-primary)); }
.permissions strong { color: var(--text-bright); font-size: var(--fs-md); }
.permissions > div { min-width: 0; display: grid; gap: 7px; }
@media (prefers-reduced-motion: no-preference) {
  .list, .file-drop, .result, .transfer-scroll > header { animation: reveal var(--dur-interaction) var(--ease-standard); }
}
@keyframes reveal { from { opacity: 0; } to { opacity: 1; } }
@media (max-width: 600px) {
  .transfer { padding: 14px; gap: 14px; }
  .file-drop { grid-template-columns: 25% minmax(0, 1fr); gap: 12px; padding: 14px; }
  .file-drop > :last-child { grid-column: 1 / -1; }
  .outcome b { margin-left: 0; }
}
</style>
