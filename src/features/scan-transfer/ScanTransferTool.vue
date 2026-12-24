<!-- 扫码即传入口：区分通用收发与扫码发送角色，配对地址改变时释放旧页面会话。 -->
<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ScanTransferSender from './ScanTransferSender.vue'
import ScanTransferReceive from './ScanTransferReceive.vue'
import ScanTransferReceiveEntry from './ScanTransferReceiveEntry.vue'
import TransferNavigation from './TransferNavigation.vue'
import { TransferRoutePath } from './navigation/constants'
import { TransferPeerInput } from './types/session'

const route = useRoute()
const sendingTo = computed(
  /** 判断是否为向指定设备发送的配对入口。 @returns 是否为扫码发送页。 */
  () => route.path === TransferRoutePath.SendTo)
const receiving = computed(
  /** @returns 路由是否包含接收信息，包括需要显示错误的残缺地址。 */
  () => route.query.receive !== undefined || route.query.key !== undefined)
const target = computed(
  /** 提取当前角色对应的未知配对参数。 @returns 待校验的设备输入。 */
  () => new TransferPeerInput(sendingTo.value ? route.query.peer : route.query.receive, route.query.key))
const pairingKey = computed(
  /** 在配对地址或角色变化时重建页面。 @returns 当前配对的组件键。 */
  () => JSON.stringify([route.path, route.query.receive, route.query.peer, route.query.key]))
</script>

<template>
  <TransferNavigation v-if="!sendingTo && !receiving" />
  <ScanTransferSender v-if="sendingTo" :key="pairingKey" :target="target" />
  <ScanTransferReceive v-else-if="receiving" :key="pairingKey" :target="target" />
  <ScanTransferReceiveEntry v-else-if="route.path === TransferRoutePath.Receive" />
  <ScanTransferSender v-else />
</template>

<style src="./styles.css"></style>
