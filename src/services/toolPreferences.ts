/** 浏览器工具偏好：集中读写收藏与最近使用，向现有页面发送变更事件。 */
import { FAVORITE_TOOLS_STORAGE_KEY, RECENT_TOOLS_LIMIT, RECENT_TOOLS_STORAGE_KEY, ToolId, ToolPreferenceEvent } from '../constants/tools'
import { isToolId } from '../utils/toolId'

/**
 * 读取并验证浏览器保存的工具列表。
 * @param storageKey 浏览器存储键。
 * @param limit 最多返回的工具数量。
 * @returns 去重并过滤失效标识后的工具列表。
 */
function readStoredToolIds(storageKey: string, limit = Object.keys(ToolId).length): ToolId[] {
  if (typeof window === 'undefined') return []
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    if (!Array.isArray(value)) throw new Error('工具偏好必须保存为数组。')
    return [...new Set(value.filter(isToolId))].slice(0, limit)
  } catch (cause) {
    console.warn(`工具偏好读取失败（${storageKey}）：`, cause)
    return []
  }
}

/**
 * 统一保存工具偏好并通知当前页面。
 * @param storageKey 浏览器存储键。
 * @param next 更新后的工具列表。
 * @param eventName 偏好变更事件名称。
 * @returns 无返回值，存储错误交由调用方显式处理。
 */
function writeStoredToolIds(storageKey: string, next: readonly ToolId[], eventName: ToolPreferenceEvent): void {
  window.localStorage.setItem(storageKey, JSON.stringify(next))
  window.dispatchEvent(new CustomEvent(eventName, { detail: next }))
}

/** @returns 按使用时间倒序排列的最近工具标识。 */
export function readRecentToolIds(): ToolId[] {
  return readStoredToolIds(RECENT_TOOLS_STORAGE_KEY, RECENT_TOOLS_LIMIT)
}

/**
 * 将工具移动到最近使用列表首位。
 * @param toolId 刚打开的工具标识。
 * @returns 无返回值。
 */
export function recordRecentTool(toolId: ToolId): void {
  if (typeof window === 'undefined') return
  const remaining = readRecentToolIds().filter(
    /** @param id 原列表中的标识。 @returns 是否需要保留。 */
    (id) => id !== toolId)
  writeStoredToolIds(RECENT_TOOLS_STORAGE_KEY, [toolId, ...remaining].slice(0, RECENT_TOOLS_LIMIT), ToolPreferenceEvent.RecentChanged)
}

/** @returns 当前浏览器收藏的工具标识。 */
export function readFavoriteToolIds(): ToolId[] {
  return readStoredToolIds(FAVORITE_TOOLS_STORAGE_KEY)
}

/**
 * 切换工具的收藏状态并保存。
 * @param toolId 需要收藏或取消收藏的工具。
 * @returns 切换后的收藏列表。
 */
export function toggleFavoriteTool(toolId: ToolId): ToolId[] {
  if (typeof window === 'undefined') return []
  const current = readFavoriteToolIds()
  const next = current.includes(toolId) ? current.filter(
    /** @param id 当前收藏标识。 @returns 是否保留收藏。 */
    (id) => id !== toolId) : [...current, toolId]
  writeStoredToolIds(FAVORITE_TOOLS_STORAGE_KEY, next, ToolPreferenceEvent.FavoritesChanged)
  return next
}
