<!-- 通用接收入口：显示扫码发送邀请，校验粘贴的双向配对链接并进入对应角色。 -->
<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { TransferRouteName } from './navigation/constants'
import { parseTransferInviteUrl } from './protocol/invite'
import { TransferRole } from './viewConstants'
import ScanTransferReceive from './ScanTransferReceive.vue'

const router = useRouter()
const link = ref('')
const error = ref('')

/** 校验用户粘贴的配对链接并进入对应收发页面。 @returns 路由切换完成的 Promise。 */
async function openLink(): Promise<void> {
  error.value = ''
  try {
    const parsed = parseTransferInviteUrl(link.value, window.location.href)
    const invite = parsed.invite
    const receiving = parsed.role === TransferRole.Receiver
    await router.push({
      name: receiving ? TransferRouteName.Receive : TransferRouteName.SendTo,
      query: receiving ? { receive: invite.peerId, key: invite.token } : { peer: invite.peerId, key: invite.token },
    })
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '链接无法打开，请重新复制完整的配对链接。'
  }
}
</script>

<template>
  <ScanTransferReceive>
    <form class="transfer-link-form" @submit.prevent="openLink">
      <label for="transfer-invite-input">已有链接？粘贴对方的配对链接</label>
      <p id="transfer-invite-help">粘贴对方复制的接收或发送链接，进入对应页面。接收文件时，核对文件后再确认。</p>
      <input id="transfer-invite-input" v-model="link" class="text-input" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://…/scan-transfer/#/receive?…" aria-describedby="transfer-invite-help transfer-invite-error" :aria-invalid="Boolean(error)" />
      <p v-if="error" id="transfer-invite-error" class="error-text" role="alert">{{ error }}</p>
      <div class="scan-transfer-actions"><button class="button primary" type="submit">打开配对链接</button></div>
    </form>
  </ScanTransferReceive>
</template>

<style scoped>
.transfer-link-form { margin-top: 28px; padding-top: 24px; border-top: 1px solid #dfe3d9; }
.transfer-link-form label { color: #35422f; font-size: 15px; font-weight: 650; }
.transfer-link-form > p { color: #59645d; font-size: 13px; line-height: 1.8; }
.transfer-link-form input { width: 100%; min-width: 0; min-height: 44px; font-size: 16px; }
.transfer-link-form > .error-text { color: #9e3e35; }
</style>
