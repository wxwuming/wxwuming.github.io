<!-- 扫码即传独立项目外壳：复用工具箱的视觉与页头页脚，导航指向门户与工具箱。 -->
<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { TransferRoutePath } from '../src/features/scan-transfer/navigation/constants'
import { focusMainContent } from '../src/utils/domTarget'

const route = useRoute()
const receiving = computed(
  /** @returns 是否展示紧凑的通用接收布局。 */
  () => route.path !== TransferRoutePath.SendTo
    && (route.path === TransferRoutePath.Receive || route.query.receive !== undefined || route.query.key !== undefined))
</script>

<template>
  <div class="site-shell">
    <a class="skip-link" href="#main-content" @click.prevent="focusMainContent">跳到主要内容</a>
    <header class="site-header">
      <div class="site-header-inner">
        <RouterLink class="brand" to="/" aria-label="扫码即传首页">
          <span class="brand-mark">W</span>
          <span class="brand-lockup">
            <strong>Wuming</strong>
            <small>扫码即传</small>
          </span>
        </RouterLink>

        <nav class="nav-links" aria-label="主导航">
          <a class="nav-item" href="/">主页</a>
          <a class="nav-item" href="/tools/">工具箱</a>
          <a class="nav-item nav-item-external" href="https://github.com/wxwuming" target="_blank" rel="noreferrer">GitHub</a>
        </nav>
      </div>
    </header>

    <main id="main-content" class="page-width scan-transfer-page" :class="{ 'is-receive': receiving }" tabindex="-1">
      <RouterView />
    </main>

    <footer class="site-footer">
      <div class="site-footer-inner">
        <div class="footer-brand">
          <span class="footer-mark">W</span>
          <div>
            <strong>扫码即传</strong>
            <span>浏览器实时直传，文件不落地云端。</span>
          </div>
        </div>
        <div class="footer-meta">
          <span>© {{ new Date().getFullYear() }} Wuming</span>
          <a href="https://github.com/wxwuming" target="_blank" rel="noreferrer">GitHub ↗</a>
        </div>
      </div>
    </footer>
  </div>
</template>
