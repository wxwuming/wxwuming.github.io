<!-- 通用接收页面：主动连接发送端，或生成扫码发送邀请；确认正文后保存完整附件。 -->
<script setup lang="ts">
import IconGlyph from '../../components/IconGlyph.vue'
import TransferProgress from './TransferProgress.vue'
import { useScanTransfer } from './composables/useScanTransfer'
import { TransferSessionInput } from './types/session'
import type { ScanTransferPageProps } from './types/state'
import { TRANSFER_DOCUMENT_ICON_SIZE_PX, TransferPhase, TransferRole } from './viewConstants'
import { LARGE_TRANSFER_WARNING_BYTES } from './protocol/constants'
import ScanTransferResult from './ScanTransferResult.vue'

const props = defineProps<ScanTransferPageProps>()
const transfer = useScanTransfer(new TransferSessionInput(TransferRole.Receiver, props.target))
const state = transfer.state
</script>

<template>
  <div class="tool-panel scan-transfer-tool">
    <div class="tool-title-row"><div><h1 class="scan-transfer-receive-heading">接收文件</h1><p>{{ props.target ? '连接发送端，确认文件后开始接收。' : '让手机扫码发送，也可以接收另一台电脑的文件。' }}</p></div><span class="privacy-chip">扫码即传</span></div>
    <p class="scan-transfer-session-note">请保持发送端和当前页面打开。接收完成后，点击“保存文件”。</p>
    <p v-if="state.loopbackAddress && state.shareUrl" class="scan-transfer-warning">当前邀请指向本机开发地址，其他设备无法访问。请在部署后的 HTTPS 网站生成邀请。</p>
    <template v-if="!props.target && !state.info && (state.phase === TransferPhase.Idle || state.phase === TransferPhase.Closed || state.phase === TransferPhase.Failed)">
      <section class="scan-transfer-receive" aria-label="邀请对方发送文件">
        <h3>让对方扫码发送</h3>
        <p>生成发送二维码，手机扫码后选择文件发送到这里。另一台电脑也可以打开生成的发送链接。</p>
        <div class="scan-transfer-actions"><button class="button primary" type="button" @click="transfer.createShare">生成发送二维码</button></div>
      </section>
      <slot />
    </template>
    <ScanTransferResult v-else-if="!props.target && state.shareUrl && state.phase === TransferPhase.Waiting" :transfer="transfer" />
    <section v-else class="scan-transfer-receive" aria-label="文件接收状态" :aria-busy="state.phase === TransferPhase.Connecting">
      <IconGlyph name="document" :size="TRANSFER_DOCUMENT_ICON_SIZE_PX" />
      <template v-if="state.info">
        <h3>{{ state.info.name }}</h3><p>{{ state.info.size.toLocaleString() }} 字节</p>
        <p v-if="state.info.size > LARGE_TRANSFER_WARNING_BYTES" class="scan-transfer-warning">这个文件较大，接收时会占用较多浏览器内存。请确认设备有足够内存，保持页面在前台；内存不足时可能接收失败。</p>
        <TransferProgress v-if="state.phase === TransferPhase.Transferring || state.phase === TransferPhase.Completed" :label="state.phase === TransferPhase.Completed ? '接收完成' : '正在接收文件'" :bytes="state.transferredBytes" :total="state.info.size" :completed="state.phase === TransferPhase.Completed" />
        <div class="scan-transfer-actions">
          <button v-if="state.phase === TransferPhase.Connected" class="button primary" type="button" @click="transfer.startReceiving">接收文件</button>
          <a v-if="state.downloadUrl" class="button primary" :href="state.downloadUrl" :download="state.info.name">保存文件</a>
          <button v-if="state.phase === TransferPhase.Transferring || state.phase === TransferPhase.Connected" class="button ghost" type="button" @click="transfer.stop">取消接收</button>
          <button v-if="!props.target && state.phase === TransferPhase.Completed" class="button ghost" type="button" @click="transfer.createShare">接收下一份文件</button>
        </div>
        <p v-if="!props.target && state.phase === TransferPhase.Completed" class="scan-transfer-help">请先保存当前文件，再接收下一份；开始下一次接收会释放当前文件。</p>
      </template>
      <template v-else>
        <h3>{{ state.phase === TransferPhase.Connecting ? (props.target ? '正在连接发送端…' : '正在准备发送邀请…') : (state.phase === TransferPhase.Connected ? '正在读取文件信息…' : '等待重新连接') }}</h3>
        <p>{{ !props.target && state.phase === TransferPhase.Connecting ? '正在连接公共配对服务，准备在线接收。' : '发送端需保持在线，并允许当前设备连接。' }}</p>
      </template>
      <button v-if="props.target && (state.phase === TransferPhase.Failed || state.phase === TransferPhase.Closed)" class="button primary" type="button" @click="transfer.connectTarget">重新连接</button>
    </section>
    <div v-if="!props.target && (state.shareUrl || state.phase === TransferPhase.Connecting) && !state.info" class="scan-transfer-actions"><button class="button ghost" type="button" @click="transfer.stop">取消等待</button></div>
    <p v-if="state.error" class="error-text" role="alert">{{ state.error }}</p>
    <p v-if="state.notice" class="scan-transfer-notice" role="status">{{ state.notice }}</p>
    <p class="scan-transfer-footnote">部分扫码应用不支持 WebRTC 或附件保存，请选择“在浏览器中打开”。跨网络连接依赖公共配对和中继服务，失败时可以更换网络或让发送者重新生成二维码。</p>
  </div>
</template>
