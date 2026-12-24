<!-- 工具站应用外壳：共享导航、路由切换、全局搜索与页脚。 -->
<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, RouterView } from 'vue-router'
import CommandPalette from './components/CommandPalette.vue'
import IconGlyph from './components/IconGlyph.vue'
import { focusMainContent } from './utils/domTarget'

const commandPalette = ref<InstanceType<typeof CommandPalette> | null>(null)

/** @returns 无返回值，通过导航按钮打开全局工具搜索。 */
function openCommandPalette(): void {
  commandPalette.value?.openPalette()
}
</script>

<template>
  <div class="site-shell">
    <a class="skip-link" href="#main-content" @click.prevent="focusMainContent">跳到主要内容</a>
    <header class="site-header">
      <div class="site-header-inner">
        <RouterLink class="brand" to="/" aria-label="Wuming Tools 首页">
          <span class="brand-mark">W</span>
          <span class="brand-lockup">
            <strong>Wuming</strong>
            <small>在线工具</small>
          </span>
        </RouterLink>

        <nav class="nav-links" aria-label="主导航">
          <RouterLink class="nav-item" to="/">主页</RouterLink>
          <RouterLink class="nav-item" to="/tools">工具箱</RouterLink>
          <button class="nav-command" type="button" aria-label="打开工具搜索" @click="openCommandPalette">
            <IconGlyph name="search" :size="16" />
            <span>搜索</span>
            <kbd>Ctrl K</kbd>
          </button>
          <a class="nav-item nav-item-external" href="https://github.com/wxwuming" target="_blank" rel="noreferrer">
            <IconGlyph name="github" :size="16" />
            <span>GitHub</span>
          </a>
        </nav>
      </div>
    </header>

    <main id="main-content" tabindex="-1">
      <RouterView v-slot="{ Component, route }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="route.path" />
        </Transition>
      </RouterView>
    </main>

    <footer class="site-footer">
      <div class="site-footer-inner">
        <div class="footer-brand">
          <span class="footer-mark">W</span>
          <div>
            <strong>Wuming 在线工具</strong>
            <span>轻量、直接、在浏览器里完成。</span>
          </div>
        </div>
        <div class="footer-meta">
          <span>© {{ new Date().getFullYear() }} Wuming</span>
          <a href="https://github.com/wxwuming" target="_blank" rel="noreferrer">GitHub <IconGlyph name="arrow" :size="13" /></a>
        </div>
      </div>
    </footer>

    <CommandPalette ref="commandPalette" />
  </div>
</template>
