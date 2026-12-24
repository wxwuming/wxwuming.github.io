<!-- 实时直传发送页：选择文件、生成接收二维码、显示确认进度和停止分享。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import IconGlyph from '../../components/IconGlyph.vue'
import { BYTES_PER_MIB, LARGE_TRANSFER_WARNING_BYTES, MAX_TRANSFER_SIZE_LABEL } from './protocol/constants'
import { TRANSFER_ACTIVE_PHASES, TRANSFER_SIZE_PRECISION, TransferPhase } from './viewConstants'
import { useScanTransfer } from './composables/useScanTransfer'
import ScanTransferResult from './ScanTransferResult.vue'
import TransferProgress from './TransferProgress.vue'

const transfer = useScanTransfer()
const state = transfer.state
const isDragging = ref(false)
const sizeFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: TRANSFER_SIZE_PRECISION })
const canSelect = computed(
  /** @returns 当前是否可以更换文件。 */
  () => !state.shareUrl && !TRANSFER_ACTIVE_PHASES.includes(state.phase))

/** @param event 系统文件选择器变更事件。 @returns 无返回值。 */
function chooseFile(event: Event): void {
  if (!(event.target instanceof HTMLInputElement)) return
  transfer.selectFile(event.target.files?.[0] ?? null)
  event.target.value = ''
}

/** @param event 单文件拖放事件。 @returns 无返回值，多个文件必须先压缩后传输。 */
function handleDrop(event: DragEvent): void {
  isDragging.value = false
  if (!canSelect.value) return
  const files = event.dataTransfer?.files
  if (!files?.length) return
  if (files.length !== 1) { state.error = '请一次选择一个文件，多个文件可以先压缩为 ZIP。'; return }
  transfer.selectFile(files[0] ?? null)
}
</script>

<template>
  <div class="tool-panel scan-transfer-tool">
    <div class="tool-title-row">
      <div><h2>发送文件</h2><p>电脑和手机都能发送，对方扫码或打开链接即可接收。</p></div>
      <span class="privacy-chip">WebRTC 实时直传</span>
    </div>

    <p class="scan-transfer-session-note">传输期间请保持双方页面打开，避免设备休眠。单文件最大 {{ MAX_TRANSFER_SIZE_LABEL }}。</p>
    <p v-if="state.loopbackAddress && state.shareUrl" class="scan-transfer-warning">当前分享指向本机开发地址，其他设备无法访问。请在部署后的 HTTPS 网站生成分享。</p>

    <div class="scan-transfer-layout">
      <section class="scan-transfer-upload" aria-label="选择并分享文件">
        <h3>选择要传的文件</h3>
        <label class="scan-transfer-drop" :class="{ dragging: isDragging, disabled: !canSelect }"
          @dragover.prevent="isDragging = canSelect" @dragleave.prevent="isDragging = false" @drop.prevent="handleDrop">
          <input type="file" :disabled="!canSelect" aria-label="选择要传输的文件" @change="chooseFile" />
          <IconGlyph name="document" :size="30" />
          <strong>{{ state.file ? '文件已选择' : '点击选择文件，或拖入文件' }}</strong>
          <span>{{ canSelect ? '支持文档、图片、视频、压缩包等文件' : '停止当前分享后，可以选择新文件' }}</span>
        </label>
        <div v-if="state.file" class="scan-transfer-file" aria-live="polite">
          <IconGlyph name="document" :size="20" />
          <div><strong>{{ state.file.name }}</strong><span>{{ state.file.size.toLocaleString() }} 字节<span v-if="state.file.size >= BYTES_PER_MIB"> · {{ sizeFormat.format(state.file.size / BYTES_PER_MIB) }} MiB</span></span></div>
        </div>
        <p v-if="state.file && state.file.size > LARGE_TRANSFER_WARNING_BYTES" class="scan-transfer-warning">文件较大，接收方需要在浏览器内存中组装完整文件。手机内存不足时可能中断，建议使用内存充足的设备并保持页面在前台。</p>

        <TransferProgress v-if="state.phase === TransferPhase.Transferring && state.file" label="正在发送，等待对方确认" :bytes="state.transferredBytes" :total="state.file.size" :completed="false" />
        <p v-if="state.phase === TransferPhase.Connected" class="scan-transfer-status" role="status">接收端已连接，等待对方点击“接收文件”。</p>
        <div class="scan-transfer-actions">
          <button v-if="canSelect || state.phase === TransferPhase.Connecting" class="button primary" type="button" :disabled="!state.file || state.phase === TransferPhase.Connecting" @click="transfer.createShare">
            {{ state.phase === TransferPhase.Connecting ? '正在连接公共配对服务…' : '生成分享链接与二维码' }}
          </button>
          <button v-if="!canSelect" class="button ghost" type="button" @click="transfer.stop">{{ state.phase === TransferPhase.Transferring ? '停止传输与分享' : '停止分享' }}</button>
        </div>
        <p class="scan-transfer-help">接收方确认文件后才发送正文。关闭本页或停止分享后，原二维码失效；已经接收的文件仍可由对方保存。</p>
      </section>
      <ScanTransferResult :transfer="transfer" />
    </div>
    <p v-if="state.error" class="error-text" role="alert">{{ state.error }}</p>
    <p v-if="state.notice" class="scan-transfer-notice" role="status">{{ state.notice }}</p>
    <p class="scan-transfer-footnote">使用 PeerJS 官方公共配对与网络辅助服务，无需个人账号。文件经 WebRTC 传输，必要时可能走公共中继，不提供云端留存。部分网络仍可能连接失败，可更换网络重试。</p>
  </div>
</template>
