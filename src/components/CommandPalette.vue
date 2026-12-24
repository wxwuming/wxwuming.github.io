<!-- 全局工具搜索：复用目录查询，管理搜索、收藏、键盘选择和弹层焦点。 -->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import IconGlyph from './IconGlyph.vue'
import { DIALOG_FOCUSABLE_SELECTOR, KeyboardKey } from '../constants/ui'
import { isEditableTarget } from '../utils/domTarget'
import { resolveTools, searchTools, toolRoute } from '../utils/toolCatalog'
import {
  allTools, favoritesChangedEvent, getToolGroup, readFavoriteToolIds,
  readRecentToolIds, recentToolsChangedEvent, recordRecentTool,
  toggleFavoriteTool, type ToolId,
} from '../data/tools'

const router = useRouter()
const isOpen = ref(false)
const query = ref('')
const activeIndex = ref(0)
const inputRef = ref<HTMLInputElement | null>(null)
const dialogRef = ref<HTMLElement | null>(null)
const resultsRef = ref<HTMLElement | null>(null)
const favoriteIds = ref<ToolId[]>([])
const recentIds = ref<ToolId[]>([])
let returnFocus: HTMLElement | null = null

const normalizedQuery = computed(
  /** @returns 去除空白后的查询文本。 */
  () => query.value.trim())
const orderedTools = computed(
  /** @returns 按搜索匹配或收藏、最近使用、目录顺序排列的工具。 */
  () => normalizedQuery.value
    ? searchTools(normalizedQuery.value)
    : resolveTools([...favoriteIds.value, ...recentIds.value, ...allTools.map(
      /** @param tool 当前目录工具。 @returns 工具的稳定标识。 */
      (tool) => tool.id)]))

/** @returns 无返回值，同步当前浏览器保存的工具偏好。 */
function syncStoredTools(): void {
  favoriteIds.value = readFavoriteToolIds()
  recentIds.value = readRecentToolIds()
}

/** @returns 无返回值，在弹层挂载完成后聚焦搜索输入。 */
function focusSearchInput(): void {
  inputRef.value?.focus()
}

/** @returns 无返回值，在弹层关闭后恢复仍然存在的原始焦点。 */
function restoreFocus(): void {
  if (returnFocus?.isConnected) returnFocus.focus()
}

/** @returns 无返回值，初始化并打开搜索弹层。 */
function openPalette(): void {
  if (isOpen.value) return
  returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  syncStoredTools()
  query.value = ''
  activeIndex.value = 0
  isOpen.value = true
  document.body.classList.add('command-palette-open')
  void nextTick(focusSearchInput)
}

/** @returns 无返回值，关闭搜索弹层并恢复页面滚动和键盘焦点。 */
function closePalette(): void {
  if (!isOpen.value) return
  isOpen.value = false
  document.body.classList.remove('command-palette-open')
  void nextTick(restoreFocus)
}

/** @param toolId 用户选中的工具标识。 @returns 导航完成的 Promise。 */
async function openTool(toolId: ToolId): Promise<void> {
  recordRecentTool(toolId)
  closePalette()
  await router.push(toolRoute(toolId))
}

/** @param toolId 需要切换收藏的工具标识。 @returns 无返回值，刷新收藏结果。 */
function toggleFavorite(toolId: ToolId): void {
  favoriteIds.value = toggleFavoriteTool(toolId)
}

/** @param event 当前 Tab 按键事件。 @returns 无返回值，使焦点始终留在打开的弹层中。 */
function containDialogFocus(event: KeyboardEvent): void {
  const controls = dialogRef.value?.querySelectorAll<HTMLElement>(DIALOG_FOCUSABLE_SELECTOR)
  if (!controls?.length) return
  const first = controls[0]
  const last = controls[controls.length - 1]
  const active = document.activeElement
  if (event.shiftKey && active === first) {
    event.preventDefault()
    last?.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first?.focus()
  }
}

/** @param event 页面收到的键盘事件。 @returns 无返回值，处理搜索快捷键和结果导航。 */
function onGlobalKeydown(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === KeyboardKey.Command) {
    event.preventDefault()
    isOpen.value ? closePalette() : openPalette()
    return
  }
  if (!isOpen.value) return
  if (event.key === KeyboardKey.Escape) {
    event.preventDefault()
    closePalette()
    return
  }
  if (event.key === KeyboardKey.Tab) {
    containDialogFocus(event)
    return
  }
  if (isEditableTarget(event.target) && event.target !== inputRef.value) return
  // 操作按钮保留原生 Enter 行为，避免收藏按钮误触发工具导航。
  if (event.target instanceof HTMLButtonElement) return
  if (event.key === KeyboardKey.Next) {
    event.preventDefault()
    activeIndex.value = Math.min(activeIndex.value + 1, Math.max(orderedTools.value.length - 1, 0))
  } else if (event.key === KeyboardKey.Previous) {
    event.preventDefault()
    activeIndex.value = Math.max(activeIndex.value - 1, 0)
  } else if (event.key === KeyboardKey.Confirm) {
    const tool = orderedTools.value[activeIndex.value]
    if (!tool) return
    event.preventDefault()
    void openTool(tool.id)
  }
}

/** @returns 无返回值，结果变化后确保当前索引仍然有效。 */
function clampActiveIndex(): void {
  activeIndex.value = Math.min(activeIndex.value, Math.max(orderedTools.value.length - 1, 0))
}

/** @returns 选中结果滚入弹层可视范围后的 Promise。 */
async function revealActiveResult(): Promise<void> {
  await nextTick()
  resultsRef.value?.querySelector<HTMLElement>('.command-result-row.active')?.scrollIntoView({ block: 'nearest' })
}

watch(orderedTools, clampActiveIndex)
watch(activeIndex, revealActiveResult)
onMounted(
  /** @returns 无返回值，初始化偏好并注册键盘和偏好同步事件。 */
  () => {
    syncStoredTools()
    window.addEventListener('keydown', onGlobalKeydown)
    window.addEventListener(favoritesChangedEvent, syncStoredTools)
    window.addEventListener(recentToolsChangedEvent, syncStoredTools)
  })
onBeforeUnmount(
  /** @returns 无返回值，清理弹层滚动锁与全局监听。 */
  () => {
    document.body.classList.remove('command-palette-open')
    window.removeEventListener('keydown', onGlobalKeydown)
    window.removeEventListener(favoritesChangedEvent, syncStoredTools)
    window.removeEventListener(recentToolsChangedEvent, syncStoredTools)
  })

defineExpose({ openPalette })
</script>

<template>
  <Teleport to="body">
    <Transition name="command">
      <div v-if="isOpen" class="command-backdrop" @mousedown.self="closePalette">
        <section ref="dialogRef" class="command-dialog" role="dialog" aria-modal="true" aria-label="搜索并打开工具">
          <div class="command-search-row">
            <IconGlyph name="search" :size="19" />
            <input
              ref="inputRef"
              v-model="query"
              type="search"
              autocomplete="off"
              placeholder="搜索工具、格式或任务…"
              aria-label="搜索工具"
            />
            <button class="command-close" type="button" aria-label="关闭工具搜索" @click="closePalette"><kbd>Esc</kbd></button>
          </div>

          <div class="command-context">
            <span v-if="normalizedQuery">搜索结果</span>
            <span v-else-if="favoriteIds.length">收藏、最近使用与全部工具</span>
            <span v-else>最近使用与全部工具</span>
            <strong>{{ orderedTools.length }} 项</strong>
          </div>

          <div v-if="orderedTools.length" ref="resultsRef" class="command-results" role="list" aria-label="匹配工具">
            <div
              v-for="(tool, index) in orderedTools"
              :key="tool.id"
              class="command-result-row"
              role="listitem"
              :class="{ active: index === activeIndex }"
              @mouseenter="activeIndex = index"
            >
              <button class="command-result-main" type="button" @click="openTool(tool.id)">
                <span class="command-result-icon"><IconGlyph :name="tool.icon" :size="17" /></span>
                <span class="command-result-copy">
                  <strong>{{ tool.label }}</strong>
                  <small>{{ getToolGroup(tool.id)?.label }} · {{ tool.description }}</small>
                </span>
                <span v-if="recentIds.includes(tool.id)" class="command-result-tag">最近</span>
                <IconGlyph name="arrow" :size="15" />
              </button>
              <button
                class="command-favorite-button"
                :class="{ active: favoriteIds.includes(tool.id) }"
                type="button"
                :aria-label="favoriteIds.includes(tool.id) ? `取消收藏 ${tool.label}` : `收藏 ${tool.label}`"
                :title="favoriteIds.includes(tool.id) ? '取消收藏' : '收藏工具'"
                @click="toggleFavorite(tool.id)"
              >
                <IconGlyph name="star" :size="16" />
              </button>
            </div>
          </div>
          <div v-else class="command-empty">
            <IconGlyph name="search" :size="22" />
            <strong>没有找到匹配工具</strong>
            <span>尝试输入 JSON、时间戳、Base64、正则等关键词。</span>
          </div>

          <footer class="command-footer">
            <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
            <span><kbd>Enter</kbd> 打开</span>
            <span><IconGlyph name="star" :size="13" /> 收藏保存在当前浏览器</span>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>
