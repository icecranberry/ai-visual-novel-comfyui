<template>
  <neighborly-button size="sm" :disabled="disabled" @click="open = true">核对扩展包</neighborly-button>
  <neighborly-modal v-model="open" wide title="核对代码扩展" :close-disabled="busy" @after-leave="reset">
    <section class="profile-check">
      <p class="trust-note">这里仅在本机读取 ZIP。启动后，扩展能以主程序权限读写凭据、存档和文件。摘要只用来核对文件是否变动，请先审查来源与全部代码。</p>
      <div class="choice">
        <neighborly-button :loading="busy" :disabled="rows.length >= maxExtensions" @click="choose">选择扩展 ZIP</neighborly-button>
        <span>{{ rows.length ? '可以追加多个扩展，按下方顺序试算。' : '只接受含 extension.json 的扩展包，可多选。' }}</span>
      </div>
      <p v-if="error" role="alert" class="issue">{{ error }}</p>
      <TransitionGroup name="packs" tag="div" class="pack-list">
        <article v-for="(row, i) in rows" :key="row.sha256" class="check-pack">
          <div class="choice">
            <h4>{{ i + 1 }} {{ row.manifest.name }} v{{ row.manifest.version }}</h4>
            <neighborly-button v-for="step in [-1, 1]" :key="step" size="sm"
              :aria-label="$ui(step < 0 ? '上移{0}' : '下移{0}', [row.manifest.name])" :disabled="busy || !rows[i + step]"
              @click="move(i, step)">{{ step < 0 ? '上移' : '下移' }}</neighborly-button>
            <neighborly-button size="sm" variant="link" :disabled="busy" :aria-label="$ui('移出{0}', [row.manifest.name])" @click="move(i, 0)">移出</neighborly-button>
          </div>
          <p>{{ row.file }} <strong v-if="row.file !== filename(row)"> {{ $ui('请另存为 {0}', [filename(row)]) }}</strong></p>
          <p>{{ row.manifest.description }}</p>
          <code>SHA-256 {{ row.sha256 }}</code>
          <details v-for="source in row.sources" :key="source.name">
            <summary>查看 {{ source.name }} · {{ source.size }} 字节</summary>
            <pre dir="ltr" tabindex="0">{{ source.text }}</pre>
          </details>
        </article>
      </TransitionGroup>
      <div v-if="plan" class="instructions">
        <p><strong>按依赖排序</strong> {{ plan.order.join(' → ') || '无可启动的扩展' }}</p>
        <p v-for="row in plan.blocked" :key="row.id" class="issue">{{ $ui('{0} 暂停，{1}', [row.id, modReason(row.reason)]) }}</p>
        <p>下载清单，将它与按上面命名的 ZIP 放在同一目录 <code>{{ folder }}</code>。清单只记录文件名、摘要和顺序，已停用的同版本扩展仍会保持停用。</p>
        <p>确认信任后，先关闭试装台，再从工具箱根目录启动。</p>
        <code class="command">{{ launch }}</code>
        <neighborly-button size="sm" variant="link" @click="copy">{{ feedback || '复制启动命令' }}</neighborly-button>
      </div>
    </section>
    <template #footer>
      <neighborly-button :disabled="busy" @click="open = false">关闭</neighborly-button>
      <neighborly-button variant="primary" :disabled="busy || !plan?.order.length" @click="download">下载启动清单</neighborly-button>
    </template>
  </neighborly-modal>
</template>

<script setup>
import { uiText, useDisplayMessage } from '../../i18n/display.js'
import { modReason } from '../../i18n/mods.js'
import { computed, ref, shallowRef } from 'vue'
import NeighborlyButton from '../ui/NeighborlyButton.vue'
import NeighborlyModal from '../ui/NeighborlyModal.vue'
import { chooseFile, downloadJson, inspectFile, planCode } from '../../api/mods.js'

const maxExtensions = 64
defineProps({ disabled: Boolean })
const open = ref(false), busy = ref(false), error = ref(''), feedback = useDisplayMessage()
const rows = shallowRef([]), plan = shallowRef(null)
const filename = row => row.manifest.id + '.zip'
const folder = 'extensions'
const listName = computed(() => 'neighborly-' + plan.value?.sha256.slice(0, 12) + '.json')
const launch = computed(() => 'node agent-core/scripts/mod.mjs sandbox'
  + ' "--mod-profile=' + plan.value?.sha256 + '@' + folder + '/' + listName.value + '"')
function reset() {
  if (open.value) return
  rows.value = []
  plan.value = null
  feedback.value = error.value = ''
}
async function review(next) {
  busy.value = true
  plan.value = null
  feedback.value = error.value = ''
  rows.value = next
  try {
    if (next.length) plan.value = await planCode(next.map(({ manifest, sha256 }) => ({ manifest, sha256 })))
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}
function choose() {
  chooseFile('.zip', async files => {
    if (!open.value || busy.value) return
    busy.value = true
    error.value = ''
    const next = [...rows.value]
    try {
      if (files.length + next.length > maxExtensions) throw Error(`每份清单最多 ${maxExtensions} 个扩展`)
      for (const file of files) {
        const pack = await inspectFile(file, true)
        if (next.some(row => row.manifest.id === pack.manifest.id)) throw Error(uiText('请先移出已有的 {0}', [pack.manifest.id]))
        next.push({ ...pack, file: file.name })
      }
      await review(next)
    } catch (e) { error.value = e.message }
    finally { busy.value = false }
  }, true)
}
function move(index, offset) {
  const next = [...rows.value]
  const [row] = next.splice(index, 1)
  if (offset) next.splice(index + offset, 0, row)
  review(next)
}
async function copy() {
  try { await navigator.clipboard.writeText(launch.value); feedback.value = () => uiText('已复制') }
  catch { feedback.value = () => uiText('请手动选择上方命令并复制') }
}
function download() {
  if (plan.value) downloadJson(listName.value, plan.value.profile)
}
</script>

<style scoped>
.profile-check, .pack-list, .check-pack, .instructions { display: grid; gap: 12px; min-width: 0; grid-template-columns: minmax(0, 1fr); }
.profile-check { line-height: 1.65; font-size: var(--fs-md); overflow-wrap: anywhere; }
.profile-check p, h4 { margin: 0; }
.trust-note, .check-pack { padding: 14px; border-radius: var(--radius-md); background: var(--bg-sunken); }
.check-pack { gap: 6px; }
.choice { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.choice h4 { margin-right: auto; color: var(--text-bright); font-size: var(--fs-lg); }
.choice span, summary, code { color: var(--text-secondary); font-size: var(--fs-base); }
summary { cursor: pointer; }
pre, .command { display: block; background: var(--bg-primary); padding: 12px; border-radius: var(--radius-sm); user-select: text; }
pre { max-height: 36vh; overflow: auto; white-space: pre; font-size: var(--fs-base); }
.command { color: var(--text-primary); white-space: pre-wrap; }
.issue { color: var(--danger); }
.instructions { justify-items: start; }
.packs-enter-active, .packs-leave-active, .packs-move { transition: opacity .3s ease, transform .3s ease; }
.packs-enter-from, .packs-leave-to { opacity: 0; transform: translateY(4px); }
</style>
