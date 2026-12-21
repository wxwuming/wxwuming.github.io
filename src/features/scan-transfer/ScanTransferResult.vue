<!-- 扫码即传下载区：展示真实下载二维码、链接与有效期，并提供撤销操作。 -->
<script setup lang="ts">
import { computed } from 'vue'
import IconGlyph from '../../components/IconGlyph.vue'
import { MILLISECONDS_PER_SECOND, SECONDS_PER_MINUTE } from '../../../shared/scan-transfer/constants.ts'
import { TransferPhase } from './constants'
import type { ScanTransferResultProps } from './types'

const props = defineProps<ScanTransferResultProps>()
const state = props.transfer.state
const remaining = computed(
  /** @returns 当前文件剩余有效期的分秒文本。 */
  () => {
    const seconds = Math.max(0, Math.ceil(((state.receipt?.expiresAt ?? state.now) - state.now) / MILLISECONDS_PER_SECOND))
    return `${Math.floor(seconds / SECONDS_PER_MINUTE)}:${String(seconds % SECONDS_PER_MINUTE).padStart(2, '0')}`
  })

/**
 * 选中只读链接，供不支持剪贴板的局域网页面手动复制。
 * @param event 链接输入框的聚焦事件。
 * @returns 无返回值。
 */
function selectLink(event: FocusEvent): void {
  if (event.target instanceof HTMLInputElement) event.target.select()
}
</script>

<template>
  <section class="transfer-result" aria-label="扫码下载">
    <template v-if="state.phase === TransferPhase.Ready && state.receipt">
      <h3>用手机扫码下载</h3>
      <p class="transfer-result-description">打开相机或扫一扫，访问链接保存文件。</p>
      <img v-if="state.qrDataUrl" class="transfer-qr" :src="state.qrDataUrl" alt="扫码下载当前文件的二维码" width="320" height="320" />
      <div v-else class="transfer-qr-placeholder">
        <p>二维码正在准备，下载链接已可用。</p>
        <button class="button ghost" type="button" @click="transfer.generateQrCode">重新生成二维码</button>
      </div>
      <p class="transfer-expiry">剩余 <strong>{{ remaining }}</strong> · 到期后链接失效</p>
      <label class="transfer-link-label" for="scan-transfer-link">下载链接</label>
      <input id="scan-transfer-link" class="text-input transfer-link" :value="state.downloadUrl" readonly spellcheck="false" @focus="selectLink" />
      <div class="transfer-result-actions">
        <button class="button primary" type="button" @click="transfer.copyLink">复制链接</button>
        <a class="button ghost" :href="state.downloadUrl" target="_blank" rel="noreferrer">下载文件</a>
        <a v-if="state.qrDataUrl" class="transfer-text-button" :href="state.qrDataUrl" download="扫码即传.png">保存二维码</a>
      </div>
      <button class="transfer-revoke transfer-text-button" type="button" :disabled="state.revoking" @click="transfer.revoke">
        {{ state.revoking ? '正在撤销…' : '撤销链接并删除文件' }}
      </button>
    </template>
    <div v-else class="transfer-result-empty">
      <IconGlyph name="qr" :size="38" />
      <h3 v-if="state.phase === TransferPhase.Uploading">上传后即可扫码</h3>
      <h3 v-else-if="state.phase === TransferPhase.Expired">下载链接已到期</h3>
      <h3 v-else-if="state.phase === TransferPhase.Revoked">下载链接已撤销</h3>
      <h3 v-else>二维码会出现在这里</h3>
      <p v-if="state.phase === TransferPhase.Expired">如需继续传输，请重新上传文件。</p>
      <p v-else-if="state.phase === TransferPhase.Revoked">选择新文件，继续下一次传输。</p>
      <p v-else>上传完成后，手机扫码就能下载文件。</p>
    </div>
  </section>
</template>

<style scoped>
.transfer-result { min-width: 0; padding: 26px; border-radius: 13px; background: #f1f3ec; text-align: center; }
.transfer-result h3 { margin: 0; color: #303b35; font-size: 17px; }
.transfer-result-description { margin: 8px 0 12px; color: #59645d; font-size: 12px; line-height: 1.7; }
.transfer-qr { display: block; width: min(100%, 250px); height: auto; margin: 0 auto; border-radius: 9px; background: white; }
.transfer-qr-placeholder { min-height: 220px; display: grid; align-content: center; gap: 12px; color: #59645d; font-size: 12px; }
.transfer-expiry { margin: 15px 0 22px; color: #53634a; font-size: 12px; }
.transfer-expiry strong { font-variant-numeric: tabular-nums; }
.transfer-link-label { display: block; margin-bottom: 7px; color: #56605a; font-size: 11px; text-align: left; }
.transfer-link { width: 100%; min-width: 0; font-size: 11px; }
.transfer-result-actions { display: flex; justify-content: center; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
.transfer-result-actions .button { min-height: 40px; padding: 0 13px; font-size: 12px; }
.transfer-text-button { display: inline-flex; align-items: center; justify-content: center; min-height: 40px; padding: 8px 4px; border: 0; background: transparent; color: #56634e; font-size: 12px; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
.transfer-text-button:hover { color: #263424; }
.transfer-text-button:focus-visible { outline: 2px solid #53684a; outline-offset: 3px; border-radius: 4px; }
.transfer-text-button:disabled { opacity: .55; cursor: wait; }
.transfer-revoke { margin-top: 18px; color: #83463c; }
.transfer-result-empty { display: grid; min-height: 330px; align-content: center; justify-items: center; color: #687960; }
.transfer-result-empty h3 { margin-top: 20px; }
.transfer-result-empty p { max-width: 28ch; margin: 10px 0 0; color: #5d675f; font-size: 13px; line-height: 1.8; }
@media (max-width: 600px) { .transfer-result { padding: 22px 18px; } .transfer-result-empty { min-height: 220px; } }
</style>
