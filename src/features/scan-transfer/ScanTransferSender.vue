<!-- 实时直传发送页：选择文件、生成接收二维码、显示确认进度和停止分享。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import IconGlyph from '../../components/IconGlyph.vue'
import { BYTES_PER_MIB, LARGE_TRANSFER_WARNING_BYTES, MAX_TRANSFER_SIZE_LABEL } from './protocol/constants'
import { TRANSFER_ACTIVE_PHASES, TRANSFER_DOCUMENT_ICON_SIZE_PX, TRANSFER_FILES_PER_SELECTION, TRANSFER_INLINE_ICON_SIZE_PX, TRANSFER_SIZE_PRECISION, TransferPhase, TransferRole } from './viewConstants'
import { useScanTransfer } from './composables/useScanTransfer'
import { TransferSessionInput } from './types/session'
import type { ScanTransferPageProps } from './types/state'
import ScanTransferResult from './ScanTransferResult.vue'
import TransferProgress from './TransferProgress.vue'

const props = defineProps<ScanTransferPageProps>()
const transfer = useScanTransfer(new TransferSessionInput(TransferRole.Sender, props.target))
const state = transfer.state
const isDragging = ref(false)
const sizeFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: TRANSFER_SIZE_PRECISION })
const canSelect = computed(
  /** @returns 当前是否可以更换文件。 */
  () => !state.shareUrl && state.phase !== TransferPhase.Completed && !TRANSFER_ACTIVE_PHASES.includes(state.phase))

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
  if (files.length !== TRANSFER_FILES_PER_SELECTION) { state.error = '请一次选择一个文件，多个文件可以先压缩为 ZIP。'; return }
  transfer.selectFile(files[0] ?? null)
}
</script>

<template>
  <div class="tool-panel scan-transfer-tool">
    <div class="tool-title-row">
      <div><h2>发送文件</h2><p>{{ props.target ? '已打开对方的发送邀请。选择文件，发送到等待接收的设备。' : '电脑和手机都能发送，对方扫码或打开链接即可接收。' }}</p></div>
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
          <IconGlyph name="document" :size="TRANSFER_DOCUMENT_ICON_SIZE_PX" />
          <strong>{{ state.file ? '文件已选择' : '点击选择文件，或拖入文件' }}</strong>
          <span>{{ canSelect ? '支持文档、图片、视频、压缩包等文件' : (props.target ? '当前文件发送结束前，请保持页面打开' : '停止当前分享后，可以选择新文件') }}</span>
        </label>
        <div v-if="state.file" class="scan-transfer-file" aria-live="polite">
          <IconGlyph name="document" :size="TRANSFER_INLINE_ICON_SIZE_PX" />
          <div><strong>{{ state.file.name }}</strong><span>{{ state.file.size.toLocaleString() }} 字节<span v-if="state.file.size >= BYTES_PER_MIB"> · {{ sizeFormat.format(state.file.size / BYTES_PER_MIB) }} MiB</span></span></div>
        </div>
        <p v-if="state.file && state.file.size > LARGE_TRANSFER_WARNING_BYTES" class="scan-transfer-warning">文件较大，接收方需要在浏览器内存中组装完整文件。手机内存不足时可能中断，建议使用内存充足的设备并保持页面在前台。</p>

        <TransferProgress v-if="(state.phase === TransferPhase.Transferring || state.phase === TransferPhase.Completed) && state.file" :label="state.phase === TransferPhase.Completed ? '发送完成' : '正在发送，等待对方确认'" :bytes="state.transferredBytes" :total="state.file.size" :completed="state.phase === TransferPhase.Completed" />
        <div class="scan-transfer-actions">
          <button v-if="canSelect || state.phase === TransferPhase.Connecting" class="button primary" type="button" :disabled="!state.file || state.phase === TransferPhase.Connecting" @click="props.target ? transfer.connectTarget() : transfer.createShare()">
            {{ state.phase === TransferPhase.Connecting ? '正在连接…' : (props.target ? '发送到对方设备' : '生成分享链接与二维码') }}
          </button>
          <button v-if="!canSelect && state.phase !== TransferPhase.Completed" class="button ghost" type="button" @click="transfer.stop">{{ props.target ? '取消发送' : (state.phase === TransferPhase.Transferring ? '停止传输与分享' : '停止分享') }}</button>
        </div>
        <p class="scan-transfer-help">{{ props.target ? '对方会先看到文件名称和大小，确认接收后才发送正文。请保持双方页面打开。' : '接收方确认文件后才发送正文。关闭本页或停止分享后，原二维码失效；已经接收的文件仍可由对方保存。' }}</p>
      </section>
      <section v-if="props.target" class="scan-transfer-destination" aria-label="发送目标">
        <IconGlyph name="document" :size="TRANSFER_DOCUMENT_ICON_SIZE_PX" />
        <h3>{{ state.phase === TransferPhase.Completed ? '文件已送达' : '发送到邀请你的设备' }}</h3>
        <p>{{ state.phase === TransferPhase.Completed ? '接收端现在可以保存文件。继续发送时，请让对方开始下一次接收，并重新扫描新的二维码。' : '选好文件后，点击“发送到对方设备”。对方确认接收后会显示传输进度。' }}</p>
      </section>
      <ScanTransferResult v-else :transfer="transfer" />
    </div>
    <p v-if="state.error" class="error-text" role="alert">{{ state.error }}</p>
    <p v-if="state.notice" class="scan-transfer-notice" role="status">{{ state.notice }}</p>
    <p class="scan-transfer-footnote">使用 PeerJS 官方公共配对与网络辅助服务，无需个人账号。文件经 WebRTC 传输，必要时可能走公共中继，不提供云端留存。部分网络仍可能连接失败，可更换网络重试。</p>
  </div>
</template>
