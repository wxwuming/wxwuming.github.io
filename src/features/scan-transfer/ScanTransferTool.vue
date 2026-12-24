<!-- 扫码即传入口：根据哈希路由选择发送或接收页面，地址改变时释放旧接收会话。 -->
<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ScanTransferSender from './ScanTransferSender.vue'
import ScanTransferReceive from './ScanTransferReceive.vue'
import ScanTransferReceiveEntry from './ScanTransferReceiveEntry.vue'
import TransferNavigation from './TransferNavigation.vue'
import { TransferRoutePath } from './navigation/constants'

const route = useRoute()
const receiving = computed(
  /** @returns 路由是否包含接收信息，包括需要显示错误的残缺地址。 */
  () => route.query.receive !== undefined || route.query.key !== undefined)
const receiverKey = computed(
  /** @returns 配对地址变化时用于重建接收会话的键。 */
  () => JSON.stringify([route.query.receive, route.query.key]))
</script>

<template>
  <TransferNavigation v-if="!receiving" />
  <ScanTransferReceive v-if="receiving" :key="receiverKey" :peer-id="route.query.receive" :token="route.query.key" />
  <ScanTransferReceiveEntry v-else-if="route.path === TransferRoutePath.Receive" />
  <ScanTransferSender v-else />
</template>

<style src="./styles.css"></style>
