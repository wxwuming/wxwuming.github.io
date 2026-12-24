<!-- 通用收发导航：电脑和手机共用发送、接收入口，不持有网络会话。 -->
<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { TransferRoutePath } from './navigation/constants'
</script>

<template>
  <nav class="transfer-navigation" aria-label="文件收发">
    <RouterLink class="transfer-navigation-item" :to="TransferRoutePath.Send">发送文件</RouterLink>
    <RouterLink class="transfer-navigation-item" :to="TransferRoutePath.Receive">接收文件</RouterLink>
  </nav>
</template>

<style scoped>
.transfer-navigation { display: flex; gap: 8px; margin-bottom: 20px; }
.transfer-navigation-item { display: inline-flex; min-height: 44px; align-items: center; justify-content: center; padding: 10px 22px; border-radius: 9px; color: #56634e; text-decoration: none; font-size: 14px; font-weight: 650; }
.transfer-navigation-item:hover { background: #edf1e5; color: #35422f; }
.transfer-navigation-item.router-link-exact-active { background: #e4ecd9; color: #354b29; }
.transfer-navigation-item:focus-visible { outline: 2px solid #53684a; outline-offset: 3px; }
</style>
