<!-- 实时直传二维码区：分享在线接收地址、保存二维码和明确会话有效范围。 -->
<script setup lang="ts">
import IconGlyph from '../../components/IconGlyph.vue'
import { TRANSFER_EMPTY_QR_ICON_SIZE_PX, TRANSFER_QR_SIZE_PX, TransferPhase, TransferRole } from './viewConstants'
import type { ScanTransferResultProps } from './types/state'

defineProps<ScanTransferResultProps>()

/** @param event 只读接收链接的聚焦事件。 @returns 无返回值，供剪贴板不可用时手动复制。 */
function selectLink(event: FocusEvent): void {
  if (event.target instanceof HTMLInputElement) event.target.select()
}
</script>

<template>
  <section class="transfer-result" aria-label="配对链接与二维码">
    <template v-if="transfer.state.shareUrl">
      <h3>{{ transfer.state.role === TransferRole.Receiver ? '扫码或打开链接发送' : '扫码或打开链接接收' }}</h3>
      <p class="transfer-result-description">{{ transfer.state.role === TransferRole.Receiver ? '手机扫码后选择文件，发送到当前设备。电脑也可以打开下方链接发送，当前设备确认后才传输正文。' : '手机可扫码，电脑可打开下方链接。确认文件后开始传输，持有链接的人可以连接接收。' }}</p>
      <img v-if="transfer.state.qrDataUrl" class="transfer-qr" :src="transfer.state.qrDataUrl" :alt="transfer.state.role === TransferRole.Receiver ? '扫码向当前设备发送文件' : '扫码连接发送端的接收二维码'" :width="TRANSFER_QR_SIZE_PX" :height="TRANSFER_QR_SIZE_PX" />
      <div v-else class="transfer-qr-placeholder"><p>配对链接已就绪，正在准备二维码。</p><button class="button ghost" type="button" @click="transfer.generateQrCode">重新生成二维码</button></div>
      <p class="transfer-session-label">当前页面在线时有效</p>
      <label class="transfer-link-label" for="scan-transfer-link">{{ transfer.state.role === TransferRole.Receiver ? '发送链接' : '接收链接' }}</label>
      <input id="scan-transfer-link" class="text-input transfer-link" :value="transfer.state.shareUrl" readonly spellcheck="false" @focus="selectLink" />
      <div class="transfer-result-actions">
        <button class="button primary" type="button" @click="transfer.copyLink">复制链接</button>
        <a v-if="transfer.state.qrDataUrl" class="button ghost" :href="transfer.state.qrDataUrl" :download="transfer.state.role === TransferRole.Receiver ? '扫码发送到本机.png' : '扫码即传.png'">保存二维码</a>
        <a class="transfer-text-button" :href="transfer.state.shareUrl" target="_blank" rel="noreferrer">{{ transfer.state.role === TransferRole.Receiver ? '打开发送页' : '打开接收页' }}</a>
      </div>
    </template>
    <div v-else class="transfer-result-empty">
      <IconGlyph name="qr" :size="TRANSFER_EMPTY_QR_ICON_SIZE_PX" />
      <h3>{{ transfer.state.phase === TransferPhase.Connecting ? '正在准备接收链接…' : '分享链接与二维码会出现在这里' }}</h3>
      <p>选好文件并生成分享，让对方扫码或打开链接接收。</p>
    </div>
  </section>
</template>

<style scoped>
.transfer-result { min-width: 0; padding: 26px; border-radius: 13px; background: #f1f3ec; text-align: center; }
.transfer-result h3 { margin: 0; color: #303b35; font-size: 17px; }
.transfer-result-description { margin: 8px 0 12px; color: #59645d; font-size: 12px; line-height: 1.7; }
.transfer-qr { display: block; width: min(100%, 250px); height: auto; margin: 0 auto; border-radius: 9px; background: white; }
.transfer-qr-placeholder { min-height: 220px; display: grid; align-content: center; gap: 12px; color: #59645d; font-size: 12px; }
.transfer-session-label { margin: 15px 0 22px; color: #53634a; font-size: 12px; }
.transfer-link-label { display: block; margin-bottom: 7px; color: #56605a; font-size: 11px; text-align: left; }
.transfer-link { width: 100%; min-width: 0; font-size: 11px; }
.transfer-result-actions { display: flex; justify-content: center; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
.transfer-result-actions .button { min-height: 40px; padding: 0 13px; font-size: 12px; }
.transfer-text-button { display: inline-flex; align-items: center; justify-content: center; min-height: 40px; padding: 8px 4px; color: #56634e; font-size: 12px; text-decoration: underline; text-underline-offset: 4px; }
.transfer-text-button:hover { color: #263424; }
.transfer-text-button:focus-visible { outline: 2px solid #53684a; outline-offset: 3px; border-radius: 4px; }
.transfer-result-empty { display: grid; min-height: 330px; align-content: center; justify-items: center; color: #687960; }
.transfer-result-empty h3 { margin-top: 20px; }
.transfer-result-empty p { max-width: 28ch; margin: 10px 0 0; color: #5d675f; font-size: 13px; line-height: 1.8; }
@media (max-width: 600px) { .transfer-result { padding: 22px 18px; } .transfer-result-empty { min-height: 220px; } }
</style>
