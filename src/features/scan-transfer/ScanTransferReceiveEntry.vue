<!-- 通用接收入口：校验粘贴的同项目接收链接，并导航到现有接收会话。 -->
<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { TransferRouteName } from './navigation/constants'
import { parseTransferInviteUrl } from './protocol/invite'

const router = useRouter()
const link = ref('')
const error = ref('')

/** 校验用户粘贴的接收链接并进入配对页面。 @returns 路由切换完成的 Promise。 */
async function openLink(): Promise<void> {
  error.value = ''
  try {
    const invite = parseTransferInviteUrl(link.value, window.location.href)
    await router.push({ name: TransferRouteName.Receive, query: { receive: invite.peerId, key: invite.token } })
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '链接无法打开，请重新复制完整的接收链接。'
  }
}
</script>

<template>
  <div class="tool-panel scan-transfer-tool">
    <div class="tool-title-row"><div><h1 class="scan-transfer-receive-heading">接收文件</h1><p>接收来自另一台电脑或手机的文件。</p></div></div>
    <form class="transfer-link-form" @submit.prevent="openLink">
      <label for="transfer-invite-input">粘贴发送端的接收链接</label>
      <p id="transfer-invite-help">让对方选好文件并生成分享，点击“复制链接”。在这里粘贴后连接，核对文件再接收。</p>
      <input id="transfer-invite-input" v-model="link" class="text-input" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://…/scan-transfer/#/receive?…" aria-describedby="transfer-invite-help transfer-invite-error" :aria-invalid="Boolean(error)" />
      <p v-if="error" id="transfer-invite-error" class="error-text" role="alert">{{ error }}</p>
      <div class="scan-transfer-actions"><button class="button primary" type="submit">连接发送端</button></div>
    </form>
    <p class="scan-transfer-footnote">也可以直接在当前浏览器打开接收链接。手机接收时，可以扫描发送端的二维码。传输期间请保持双方页面打开。</p>
  </div>
</template>

<style scoped>
.transfer-link-form { margin-top: 24px; }
.transfer-link-form label { color: #35422f; font-size: 15px; font-weight: 650; }
.transfer-link-form > p { color: #59645d; font-size: 13px; line-height: 1.8; }
.transfer-link-form input { width: 100%; min-width: 0; min-height: 44px; font-size: 14px; }
.transfer-link-form > .error-text { color: #9e3e35; }
</style>
