<!-- 直传字节进度：统一展示真实进度与已确认字节，供发送和接收页面复用。 -->
<script setup lang="ts">
import { computed } from 'vue'
import { TRANSFER_PERCENT_MAX } from './viewConstants'
import type { ScanTransferProgressProps } from './types/state'

const props = defineProps<ScanTransferProgressProps>()
const percent = computed(
  /** @returns 经过确认的整数百分比，零字节文件在完成前保持零。 */
  () => props.completed ? TRANSFER_PERCENT_MAX : props.total > 0
    ? Math.min(TRANSFER_PERCENT_MAX, Math.floor(props.bytes / props.total * TRANSFER_PERCENT_MAX)) : 0)
</script>

<template>
  <div class="scan-progress" role="status">
    <div><span>{{ label }}</span><strong>{{ percent }}%</strong></div>
    <progress :max="TRANSFER_PERCENT_MAX" :value="percent" :aria-label="label"></progress>
    <small>{{ bytes.toLocaleString() }} / {{ total.toLocaleString() }} 字节</small>
  </div>
</template>

<style scoped>
.scan-progress { margin: 24px 0; color: #4f6247; font-size: 13px; font-variant-numeric: tabular-nums; }
.scan-progress > div { display: flex; justify-content: space-between; gap: 12px; }
.scan-progress progress { display: block; width: 100%; height: 9px; margin: 12px 0 10px; accent-color: #607d43; }
.scan-progress small { color: #5c6856; font-size: 11px; }
</style>
