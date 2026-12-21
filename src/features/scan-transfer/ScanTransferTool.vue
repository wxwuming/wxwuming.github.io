<!-- 扫码即传工具入口：提供文件选择与上传操作，将下载展示交给独立结果组件。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import IconGlyph from '../../components/IconGlyph.vue'
import { BYTES_PER_MIB, MILLISECONDS_PER_SECOND, SECONDS_PER_MINUTE } from '../../../shared/scan-transfer/constants.ts'
import { TRANSFER_PERCENT_MAX, TRANSFER_SIZE_PRECISION, TransferPhase } from './constants'
import ScanTransferResult from './ScanTransferResult.vue'
import { useScanTransfer } from './useScanTransfer'

const transfer = useScanTransfer()
const state = transfer.state
const isDragging = ref(false)
const sizeFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: TRANSFER_SIZE_PRECISION })
const canSelect = computed(
  /** @returns 是否可以选择新文件。 */
  () => Boolean(state.limits) && !state.checking && !state.revoking
    && state.phase !== TransferPhase.Uploading && state.phase !== TransferPhase.Ready)
const maxSizeLabel = computed(
  /** @returns 服务允许的最大 MiB 数。 */
  () => sizeFormat.format((state.limits?.maxFileBytes ?? 0) / BYTES_PER_MIB))
const retentionMinutes = computed(
  /** @returns 上传后的保留分钟数。 */
  () => Math.ceil((state.limits?.retentionMs ?? 0) / MILLISECONDS_PER_SECOND / SECONDS_PER_MINUTE))

/**
 * 接收系统文件选择器的结果。
 * @param event 文件输入变更事件。
 * @returns 无返回值。
 */
function chooseFile(event: Event): void {
  if (!(event.target instanceof HTMLInputElement)) return
  transfer.selectFile(event.target.files?.[0] ?? null)
  event.target.value = ''
}

/**
 * 接收单文件拖放，多文件时明确要求重新选择。
 * @param event 拖放事件。
 * @returns 无返回值。
 */
function handleDrop(event: DragEvent): void {
  isDragging.value = false
  if (!canSelect.value) return
  const files = event.dataTransfer?.files
  if (!files?.length) return
  if (files.length !== 1) {
    state.error = '请一次选择一个文件；多个文件可以先压缩为 ZIP 再上传。'
    return
  }
  transfer.selectFile(files[0] ?? null)
}
</script>

<template>
  <div class="tool-panel scan-transfer-tool">
    <div class="tool-title-row">
      <div>
        <h2>扫码即传</h2>
        <p>电脑选文件，手机扫一扫，轻松传到另一台设备。</p>
      </div>
      <span class="privacy-chip">临时上传 / 到期删除</span>
    </div>

    <div class="transfer-service" role="status">
      <span v-if="state.checking">正在连接文件服务…</span>
      <span v-else-if="state.limits">单文件不超过 {{ maxSizeLabel }} MB · 上传后保留 {{ retentionMinutes }} 分钟</span>
      <span v-else>文件服务暂不可用</span>
      <button v-if="!state.limits && !state.checking" class="button ghost" type="button" @click="transfer.connect">重新连接</button>
    </div>

    <p v-if="state.loopbackAddress" class="transfer-network-note">
      当前使用本机地址。请通过电脑的局域网 IP 打开本页，并让手机和电脑连接同一 Wi-Fi，手机才能访问下载链接。
    </p>

    <div class="scan-transfer-layout">
      <section class="transfer-upload" aria-label="选择并上传文件">
        <h3>选择要传的文件</h3>
        <label
          class="transfer-drop-zone"
          :class="{ dragging: isDragging, disabled: !canSelect }"
          @dragover.prevent="isDragging = canSelect"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="handleDrop"
        >
          <input type="file" :disabled="!canSelect" aria-label="选择要传输的文件" @change="chooseFile" />
          <IconGlyph name="document" :size="30" />
          <strong>{{ state.file ? '文件已选择' : '拖入文件，或点击选择' }}</strong>
          <span v-if="state.phase === TransferPhase.Ready">撤销当前链接后，可以选择新文件</span>
          <span v-else>支持文档、图片、视频、压缩包等文件</span>
        </label>

        <div v-if="state.file" class="transfer-file" aria-live="polite">
          <IconGlyph name="document" :size="20" />
          <div>
            <strong>{{ state.file.name }}</strong>
            <span>{{ sizeFormat.format(state.file.size / BYTES_PER_MIB) }} MB<span v-if="state.file.size === 0"> · 空文件</span></span>
          </div>
        </div>

        <p class="transfer-upload-note">点击上传后，文件将临时保存在传输服务中。持有二维码或链接的人均可在有效期内下载。</p>

        <div v-if="state.phase === TransferPhase.Uploading" class="transfer-progress" role="status">
          <div><span>{{ state.progress === TRANSFER_PERCENT_MAX ? '正在生成下载链接…' : '正在上传…' }}</span><strong>{{ state.progress }}%</strong></div>
          <progress :max="TRANSFER_PERCENT_MAX" :value="state.progress" aria-label="文件上传进度"></progress>
          <button class="button ghost" type="button" @click="transfer.cancelUpload">取消上传</button>
        </div>
        <div v-else class="transfer-upload-actions">
          <button class="button primary" type="button" :disabled="!state.file || !canSelect" @click="transfer.upload">
            {{ state.phase === TransferPhase.Expired ? '重新上传并生成二维码' : '上传并生成二维码' }}
          </button>
        </div>

        <p class="transfer-help">上传成功后可关闭本页，文件在到期前仍可下载。手机需要能访问下载链接；局域网地址需在同一网络内使用。</p>
      </section>
      <ScanTransferResult :transfer="transfer" />
    </div>

    <p v-if="state.error" class="error-text" role="alert">{{ state.error }}</p>
    <p v-if="state.notice" class="transfer-notice" role="status">{{ state.notice }}</p>
    <p class="transfer-browser-note">部分手机扫码应用可能需要选择“在浏览器中打开”，再确认保存文件。</p>
  </div>
</template>

<style scoped>
.scan-transfer-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(240px, .95fr); gap: 28px; align-items: start; }
.transfer-service { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px; margin-bottom: 22px; color: #56644e; font-size: 12px; }
.transfer-service .button { min-height: 36px; padding: 0 12px; font-size: 12px; }
.transfer-network-note { margin: 0 0 22px; padding: 13px 15px; border-radius: 9px; background: #fff5dc; color: #73511d; font-size: 12px; line-height: 1.8; }
.transfer-upload { min-width: 0; }
.transfer-upload h3 { margin: 0 0 14px; color: #303b35; font-size: 16px; }
.transfer-drop-zone { position: relative; display: grid; min-height: 200px; justify-items: center; align-content: center; gap: 14px; padding: 24px 16px; border: 1px dashed #a8b49f; border-radius: 13px; background: #f7f8f3; color: #65745c; text-align: center; }
.transfer-drop-zone input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.transfer-drop-zone strong { color: #35422f; font-size: 14px; }
.transfer-drop-zone > span { font-size: 11px; line-height: 1.7; }
.transfer-drop-zone:focus-within { outline: 2px solid #5d754a; outline-offset: 3px; }
.transfer-drop-zone.dragging { border-color: #5b793c; background: #edf5e2; }
.transfer-drop-zone.disabled { border-style: solid; border-color: #d9dfd2; color: #697163; }
.transfer-drop-zone.disabled input { cursor: default; }
.transfer-file { display: flex; align-items: flex-start; gap: 10px; margin-top: 18px; color: #56694a; }
.transfer-file > svg { flex: 0 0 auto; margin-top: 3px; }
.transfer-file > div { display: grid; min-width: 0; gap: 5px; }
.transfer-file strong { color: #35402f; font-size: 13px; overflow-wrap: anywhere; }
.transfer-file span { color: #66705f; font-size: 12px; font-variant-numeric: tabular-nums; }
.transfer-upload-note, .transfer-help { color: #626b5d; font-size: 12px; line-height: 1.85; }
.transfer-upload-note { margin: 20px 0; }
.transfer-upload-actions .button { width: 100%; }
.transfer-help { margin-top: 22px; }
.transfer-progress > div { display: flex; justify-content: space-between; gap: 10px; color: #50613f; font-size: 12px; }
.transfer-progress strong { font-variant-numeric: tabular-nums; }
.transfer-progress progress { display: block; width: 100%; height: 8px; margin: 12px 0 16px; accent-color: #647f42; }
.transfer-progress .button { min-height: 38px; font-size: 12px; }
.transfer-notice { margin: 20px 0 0; color: #435e32; font-size: 13px; line-height: 1.8; }
.transfer-browser-note { margin: 26px 0 0; padding-top: 20px; border-top: 1px solid #dfe3d9; color: #66705f; font-size: 11px; line-height: 1.8; }
@media (max-width: 1100px) { .scan-transfer-layout { grid-template-columns: minmax(0, 1fr); gap: 24px; } }
</style>
