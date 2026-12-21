<!-- 工具箱工作区：管理导航、收藏和布局，工具组件与目录由专用模块注册。 -->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import IconGlyph from '../components/IconGlyph.vue'
import { ToolId, TOOL_COUNT_DIGITS } from '../constants/tools'
import { toolComponents } from '../data/toolComponents'
import type { ToolWorkspaceMetadata } from '../types/tools/catalog'

import {
  allTools,
  favoritesChangedEvent,
  isToolId,
  readFavoriteToolIds,
  recordRecentTool,
  toggleFavoriteTool,
  toolGroups,
} from '../data/tools'

const route = useRoute()
const router = useRouter()
const initialTool: ToolId = isToolId(route.query.tool) ? route.query.tool : ToolId.Markdown
const activeTool = ref<ToolId>(initialTool)
const workspaceRef = ref<HTMLElement | null>(null)
const workspaceMinHeight = ref(0)
const favoriteIds = ref<ToolId[]>(readFavoriteToolIds())
const receivingTransfer = computed(
  /** @returns 是否应直接展示紧凑接收面板，避免手机先浏览完整工具目录。 */
  () => activeTool.value === ToolId.ScanTransfer && (route.query.receive !== undefined || route.query.key !== undefined))

recordRecentTool(initialTool)

const activeToolMeta = computed<ToolWorkspaceMetadata | null>(
  /** @returns 当前工具与分组信息，未找到时为 null。 */
  () => {
    for (const group of toolGroups) {
      const tool = group.tools.find(
        /** @param item 当前工具描述。 @returns 是否为当前选中工具。 */
        (item) => item.id === activeTool.value)
      if (tool) return { ...tool, group: group.label, code: group.code }
    }
    return null
  })

const activeIsFavorite = computed(
  /** @returns 当前工具是否已收藏。 */
  () => favoriteIds.value.includes(activeTool.value))
const processingTitle = computed(
  /** @returns 当前工具实际采用的处理方式。 */
  () => activeTool.value === ToolId.ScanTransfer ? '浏览器实时直传' : '浏览器内处理')
const processingDescription = computed(
  /** @returns 与当前工具一致的隐私说明。 */
  () => activeTool.value === ToolId.ScanTransfer ? '双方在线实时传输，使用公共配对与网络辅助服务。' : '文件与内容在当前页面完成处理。')

/** @returns 无返回值，同步当前浏览器的收藏列表。 */
function syncFavorites(): void {
  favoriteIds.value = readFavoriteToolIds()
}

/** @returns 无返回值，切换当前工具的收藏状态。 */
function toggleActiveFavorite(): void {
  favoriteIds.value = toggleFavoriteTool(activeTool.value)
}

/** @returns 无返回值，保留工作区高度以减少切换工具时的滚动跳动。 */
function preserveWorkspaceHeight(): void {
  const workspace = workspaceRef.value
  if (!workspace) return

  workspaceMinHeight.value = Math.max(
    workspaceMinHeight.value,
    Math.ceil(workspace.getBoundingClientRect().height),
  )
}

/** @param toolId 要显示的工具标识。 @returns 工具和布局更新完成的 Promise。 */
async function setActiveTool(toolId: ToolId): Promise<void> {
  if (activeTool.value === toolId) {
    recordRecentTool(toolId)
    return
  }

  const scrollTop = window.scrollY
  preserveWorkspaceHeight()
  activeTool.value = toolId
  recordRecentTool(toolId)
  await nextTick()
  preserveWorkspaceHeight()

  requestAnimationFrame(
    /** @returns 无返回值，在布局完成后恢复原滚动位置。 */
    () => {
      window.scrollTo({ top: scrollTop, left: 0, behavior: 'auto' })
    })
}

/** @param toolId 用户选择的工具标识。 @returns 工作区及路由更新完成的 Promise。 */
async function selectTool(toolId: ToolId): Promise<void> {
  await setActiveTool(toolId)
  if (route.query.tool !== toolId || route.query.receive !== undefined || route.query.key !== undefined) {
    const query: LocationQueryRaw = { ...route.query, tool: toolId }
    delete query.receive
    delete query.key
    await router.replace({ query })
  }
}

watch(
  /** @returns 当前路由中的工具查询参数。 */
  () => route.query.tool,
  /** @param toolId 新路由提供的工具标识。 @returns 无返回值。 */
  (toolId) => {
    if (isToolId(toolId)) void setActiveTool(toolId)
  },
)

onMounted(
  /** @returns 无返回值，注册收藏同步事件。 */
  () => window.addEventListener(favoritesChangedEvent, syncFavorites))
onBeforeUnmount(
  /** @returns 无返回值，移除收藏同步事件。 */
  () => window.removeEventListener(favoritesChangedEvent, syncFavorites))
</script>

<template>
  <section class="toolbox-page page-width">
    <header v-if="!receivingTransfer" class="toolbox-intro">
      <div>
        <p class="eyebrow">工具箱 / {{ allTools.length }} 项工具</p>
        <h1>网页工具箱</h1>
      </div>
      <p>选择一个工具，在同一工作区完成转换、编码、校验与文本处理。每个工具都有独立链接，可以直接打开、分享或收藏。</p>
    </header>

    <div v-if="!receivingTransfer" class="toolbox-statusbar" aria-label="工具箱状态">
      <span><i></i> 工具可用</span>
      <span>Ctrl K 快速搜索</span>
      <span>{{ processingTitle }}</span>
      <span>无需安装</span>
    </div>

    <div class="tools-layout" :class="{ 'transfer-receive-layout': receivingTransfer }">
      <aside v-if="!receivingTransfer" class="tool-sidebar" aria-label="工具导航">
        <div class="sidebar-heading">
          <span>全部工具</span>
          <code>{{ String(allTools.length).padStart(TOOL_COUNT_DIGITS, '0') }}</code>
        </div>
        <div class="tool-menu">
          <div v-for="group in toolGroups" :key="group.label" class="tool-menu-group">
            <div class="tool-menu-group-title">
              <span>{{ group.label }}</span>
              <code>{{ group.code }}</code>
            </div>
            <button
              v-for="tool in group.tools"
              :key="tool.id"
              class="tool-menu-item"
              :class="{ active: activeTool === tool.id }"
              type="button"
              :aria-pressed="activeTool === tool.id"
              @click="selectTool(tool.id)"
            >
              <span class="tool-menu-icon"><IconGlyph :name="tool.icon" :size="17" /></span>
              <span class="tool-menu-copy">
                <strong>{{ tool.label }}</strong>
                <small>{{ tool.description }}</small>
              </span>
              <IconGlyph class="tool-menu-arrow" name="arrow" :size="15" />
            </button>
          </div>
        </div>
        <div class="sidebar-note">
          <span class="sidebar-note-icon"><IconGlyph name="shield" :size="17" /></span>
          <p><strong>{{ processingTitle }}</strong><span>{{ processingDescription }}</span></p>
        </div>
      </aside>

      <div
        ref="workspaceRef"
        class="tool-workspace"
        :style="!receivingTransfer && workspaceMinHeight ? { minHeight: `${workspaceMinHeight}px` } : undefined"
      >
        <div v-if="!receivingTransfer" class="workspace-toolbar" aria-live="polite">
          <div class="workspace-current">
            <span class="workspace-icon"><IconGlyph :name="activeToolMeta?.icon || 'document'" :size="16" /></span>
            <span><small>当前工具</small><strong>{{ activeToolMeta?.label }}</strong></span>
          </div>
          <div class="workspace-actions">
            <div class="workspace-meta"><span>{{ activeToolMeta?.group }}</span><code>{{ activeToolMeta?.code }}</code></div>
            <button
              class="workspace-favorite"
              :class="{ active: activeIsFavorite }"
              type="button"
              :aria-pressed="activeIsFavorite"
              :title="activeIsFavorite ? '取消收藏' : '收藏当前工具'"
              @click="toggleActiveFavorite"
            >
              <IconGlyph name="star" :size="15" />
              <span>{{ activeIsFavorite ? '已收藏' : '收藏' }}</span>
            </button>
          </div>
        </div>
        <component :is="toolComponents[activeTool]" :key="activeTool" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.transfer-receive-layout { grid-template-columns: minmax(0, 1fr); max-width: 760px; margin: 0 auto; padding-top: 0; }
.transfer-receive-layout .tool-workspace { min-height: 0; }
</style>
