<!-- 扫码接收页面：连接发送者、确认文件、接收正文，并通过本地附件链接保存。 -->
<script setup lang="ts">
import IconGlyph from '../../components/IconGlyph.vue'
import TransferProgress from './TransferProgress.vue'
import { useScanTransfer } from './composables/useScanTransfer'
import { TransferReceiverInput, type ScanTransferReceiverProps } from './types/state'
import { TransferPhase } from './viewConstants'
import { LARGE_TRANSFER_WARNING_BYTES } from './protocol/constants'

const props = defineProps<ScanTransferReceiverProps>()
const transfer = useScanTransfer(new TransferReceiverInput(props.peerId, props.token))
const state = transfer.state
</script>

<template>
  <div class="tool-panel scan-transfer-tool">
    <div class="tool-title-row"><div><h1 class="scan-transfer-receive-heading">接收文件</h1><p>连接发送端，确认文件后开始接收。</p></div><span class="privacy-chip">扫码即传</span></div>
    <p class="scan-transfer-session-note">请保持发送端和当前页面打开。接收完成后，点击“保存文件”。</p>
    <section class="scan-transfer-receive" aria-label="文件接收状态" :aria-busy="state.phase === TransferPhase.Connecting">
      <IconGlyph name="document" :size="32" />
      <template v-if="state.info">
        <h3>{{ state.info.name }}</h3><p>{{ state.info.size.toLocaleString() }} 字节</p>
        <p v-if="state.info.size > LARGE_TRANSFER_WARNING_BYTES" class="scan-transfer-warning">这个文件较大，接收时会占用较多浏览器内存。请确认设备有足够内存，保持页面在前台；内存不足时可能接收失败。</p>
        <TransferProgress v-if="state.phase === TransferPhase.Transferring || state.phase === TransferPhase.Completed" :label="state.phase === TransferPhase.Completed ? '接收完成' : '正在接收文件'" :bytes="state.transferredBytes" :total="state.info.size" :completed="state.phase === TransferPhase.Completed" />
        <div class="scan-transfer-actions">
          <button v-if="state.phase === TransferPhase.Connected" class="button primary" type="button" @click="transfer.startReceiving">接收文件</button>
          <a v-if="state.downloadUrl" class="button primary" :href="state.downloadUrl" :download="state.info.name">保存文件</a>
          <button v-if="state.phase === TransferPhase.Transferring || state.phase === TransferPhase.Connected" class="button ghost" type="button" @click="transfer.stop">取消接收</button>
        </div>
      </template>
      <template v-else><h3>{{ state.phase === TransferPhase.Connecting ? '正在连接发送端…' : '等待重新连接' }}</h3><p>发送端需保持在线，并允许当前设备连接。</p></template>
      <button v-if="state.phase === TransferPhase.Failed || state.phase === TransferPhase.Closed" class="button primary" type="button" @click="transfer.connectReceiver">重新连接</button>
    </section>
    <p v-if="state.error" class="error-text" role="alert">{{ state.error }}</p>
    <p v-if="state.notice" class="scan-transfer-notice" role="status">{{ state.notice }}</p>
    <p class="scan-transfer-footnote">部分扫码应用不支持 WebRTC 或附件保存，请选择“在浏览器中打开”。跨网络连接依赖公共配对和中继服务，失败时可以更换网络或让发送者重新生成二维码。</p>
  </div>
</template>
