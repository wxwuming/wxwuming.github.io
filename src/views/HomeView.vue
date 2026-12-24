<!-- 工具箱首页：工具搜索、快捷入口、浏览器偏好与分类目录的展示。 -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import IconGlyph from '../components/IconGlyph.vue'
import { KeyboardKey, POPULAR_TOOL_IDS } from '../constants/ui'
import { TOOL_COUNT_DIGITS } from '../constants/tools'
import { isEditableTarget } from '../utils/domTarget'
import { resolveTools, searchTools, toolRoute } from '../utils/toolCatalog'
import {
  allTools,
  favoritesChangedEvent,
  readFavoriteToolIds,
  readRecentToolIds,
  recentToolsChangedEvent,
  toolGroups,
  type ToolId,
} from '../data/tools'

const searchText = ref('')
const searchInputRef = ref<HTMLInputElement | null>(null)
const recentToolIds = ref<ToolId[]>([])
const favoriteToolIds = ref<ToolId[]>([])

const popularTools = resolveTools(POPULAR_TOOL_IDS)
const normalizedSearch = computed(
  /** @returns 去除首尾空白后的搜索词。 */
  () => searchText.value.trim())
const filteredTools = computed(
  /** @returns 搜索词对应的工具列表。 */
  () => searchTools(searchText.value))
const recentTools = computed(
  /** @returns 当前浏览器最近使用的有效工具。 */
  () => resolveTools(recentToolIds.value))
const favoriteTools = computed(
  /** @returns 当前浏览器收藏的有效工具。 */
  () => resolveTools(favoriteToolIds.value))

/** @param event 页面收到的按键事件。 @returns 无返回值，按斜杠聚焦搜索。 */
function focusSearch(event: KeyboardEvent): void {
  if (event.key !== KeyboardKey.Search || isEditableTarget(event.target)) return
  event.preventDefault()
  searchInputRef.value?.focus()
  searchInputRef.value?.select()
}

/** @returns 无返回值，从浏览器偏好中刷新收藏与最近使用。 */
function syncStoredTools(): void {
  recentToolIds.value = readRecentToolIds()
  favoriteToolIds.value = readFavoriteToolIds()
}

onMounted(
  /** @returns 无返回值，初始化偏好并注册搜索与偏好同步事件。 */
  () => {
    syncStoredTools()
    window.addEventListener('keydown', focusSearch)
    window.addEventListener(favoritesChangedEvent, syncStoredTools)
    window.addEventListener(recentToolsChangedEvent, syncStoredTools)
  })

onBeforeUnmount(
  /** @returns 无返回值，清理页面注册的全局监听。 */
  () => {
    window.removeEventListener('keydown', focusSearch)
    window.removeEventListener(favoritesChangedEvent, syncStoredTools)
    window.removeEventListener(recentToolsChangedEvent, syncStoredTools)
  })
</script>

<template>
  <div class="home-page">
    <section class="hero home-hero page-width">
      <div class="hero-copy">
        <h1>常用在线工具，<br /><span>打开即可使用。</span></h1>
        <p class="hero-text">
          文档、图片、数据、开发调试、编码与文本工具集中在一个页面。无需安装软件，无需注册账号，常见处理任务尽量在浏览器本地完成。
        </p>

        <div class="tool-search-shell">
          <div class="tool-search-input-wrap">
            <IconGlyph name="search" :size="18" />
            <input
              ref="searchInputRef"
              v-model="searchText"
              class="tool-search-input"
              type="search"
              autocomplete="off"
              placeholder="搜索工具：JSON、时间戳…"
              aria-label="搜索工具"
            />
            <kbd>/</kbd>
          </div>
          <Transition name="search">
            <div v-if="normalizedSearch" class="tool-search-results" aria-live="polite">
              <RouterLink
                v-for="tool in filteredTools"
                :key="tool.id"
                class="tool-search-result"
                :to="toolRoute(tool.id)"
              >
                <span class="search-result-icon"><IconGlyph :name="tool.icon" :size="17" /></span>
                <span><strong>{{ tool.label }}</strong><small>{{ tool.description }}</small></span>
                <IconGlyph name="arrow" :size="15" />
              </RouterLink>
              <p v-if="filteredTools.length === 0" class="search-empty">没有找到匹配工具，可以尝试其他关键词。</p>
            </div>
          </Transition>
        </div>

        <div class="hero-actions">
          <RouterLink class="button primary" to="/tools">浏览全部工具 <IconGlyph name="arrow" :size="16" /></RouterLink>
          <a class="hero-secondary-link" href="/scan-transfer/">试试扫码即传 <IconGlyph name="arrow" :size="15" /></a>
        </div>
        <div class="hero-facts" aria-label="站点特点">
          <span><IconGlyph name="shield" :size="13" /> 浏览器内处理</span>
          <span><IconGlyph name="key" :size="13" /> 无需账号</span>
          <span><IconGlyph name="search" :size="13" /> Ctrl K 全局搜索</span>
        </div>
      </div>

      <div class="utility-console" aria-label="常用工具">
        <div class="console-topbar">
          <span><IconGlyph name="code" :size="16" /> Wuming Tools</span>
          <code>/tools/</code>
        </div>
        <div class="console-body">
          <div class="console-heading">
            <h2>从这里，开始。</h2>
            <span class="console-count">{{ allTools.length }} 项工具可用</span>
          </div>
          <div class="console-list">
            <RouterLink v-for="tool in popularTools" :key="tool.id" class="console-item" :to="toolRoute(tool.id)">
              <span class="console-icon"><IconGlyph :name="tool.icon" :size="17" /></span>
              <span class="console-item-copy"><strong class="console-name">{{ tool.label }}</strong><small>{{ tool.description }}</small></span>
              <IconGlyph class="console-arrow" name="arrow" :size="15" />
            </RouterLink>
          </div>
          <div class="console-footer"><span><IconGlyph name="shield" :size="13" /> 数据尽量留在本地</span><span>无需安装 · 打开即用</span></div>
        </div>
      </div>
    </section>

    <section v-if="favoriteTools.length" class="recent-section favorite-section page-width">
      <div class="recent-heading">
        <div><h2>我的收藏</h2></div>
        <span>收藏保存在当前浏览器</span>
      </div>
      <div class="recent-tools">
        <RouterLink v-for="tool in favoriteTools" :key="tool.id" class="recent-tool favorite-tool" :to="toolRoute(tool.id)">
          <span class="recent-tool-icon"><IconGlyph :name="tool.icon" :size="17" /></span>
          <span><strong>{{ tool.label }}</strong><small>{{ tool.description }}</small></span>
          <IconGlyph name="star" :size="15" />
        </RouterLink>
      </div>
    </section>

    <section v-if="recentTools.length" class="recent-section page-width">
      <div class="recent-heading">
        <div><h2>最近使用</h2></div>
        <span>保存在当前浏览器</span>
      </div>
      <div class="recent-tools">
        <RouterLink v-for="tool in recentTools" :key="tool.id" class="recent-tool" :to="toolRoute(tool.id)">
          <span class="recent-tool-icon"><IconGlyph :name="tool.icon" :size="17" /></span>
          <span><strong>{{ tool.label }}</strong><small>{{ tool.description }}</small></span>
          <IconGlyph name="arrow" :size="15" />
        </RouterLink>
      </div>
    </section>

    <section class="capability-section page-width">
      <div class="section-heading-row">
        <div class="section-heading">
          <h2>按任务快速找到工具。</h2>
        </div>
        <p>工具按实际任务分类，每个入口都可以直接打开和分享。进入工具后可使用星标收藏，或按 Ctrl K 在任意页面快速搜索。</p>
      </div>

      <div class="tool-category-grid">
        <article v-for="group in toolGroups" :key="group.label" class="tool-category-card">
          <div class="category-card-head">
            <h3>{{ group.label }}</h3>
            <code>{{ String(group.tools.length).padStart(TOOL_COUNT_DIGITS, '0') }}</code>
          </div>
          <p>{{ group.description }}</p>
          <div class="category-tool-list">
            <RouterLink v-for="tool in group.tools" :key="tool.id" :to="toolRoute(tool.id)">
              <span class="category-tool-icon"><IconGlyph :name="tool.icon" :size="16" /></span>
              <span><strong>{{ tool.label }}</strong><small>{{ tool.description }}</small></span>
              <IconGlyph name="arrow" :size="14" />
            </RouterLink>
          </div>
        </article>
      </div>
    </section>

    <section class="about-section trust-section page-width">
      <div class="about-main">
        <h2>简单、直接，<br /><span>也更关注数据边界。</span></h2>
      </div>
      <div class="about-copy trust-points">
        <p>当前工具以浏览器端处理为主，常见文本和文件任务无需额外安装软件，也不要求登录账号。</p>
        <div class="trust-list">
          <span><IconGlyph name="shield" :size="16" /> 浏览器内处理</span>
          <span><IconGlyph name="document" :size="16" /> 无需上传即可完成的任务尽量不上传</span>
          <span><IconGlyph name="star" :size="16" /> 收藏与最近使用仅保存在当前浏览器</span>
        </div>
      </div>
      <div class="about-signature" aria-hidden="true">W</div>
    </section>
  </div>
</template>
