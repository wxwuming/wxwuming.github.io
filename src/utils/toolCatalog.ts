/** 工具目录查询能力：首页和全局搜索共用关键词匹配、标识解析及工具链接。 */
import type { RouteLocationRaw } from 'vue-router'
import { allTools, getToolGroup } from '../data/tools'
import type { ToolId } from '../constants/tools'
import type { ToolItem } from '../types/tools/catalog'

/**
 * 按工具名称、说明、分组及关键词查询目录。
 * @param query 用户输入的搜索词；空白搜索返回全部工具。
 * @returns 保持目录顺序的匹配工具列表。
 */
export function searchTools(query: string): readonly ToolItem[] {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return allTools
  return allTools.filter(
    /** @param tool 当前目录工具。 @returns 是否包含搜索词。 */
    (tool) => [tool.label, tool.description, getToolGroup(tool.id)?.label ?? '', ...tool.keywords]
      .join(' ').toLowerCase().includes(normalized))
}

/**
 * 将已保存的工具标识转换为目录记录，并剔除失效及重复标识。
 * @param ids 已排序的收藏、最近使用或快捷工具标识。
 * @returns 与输入顺序一致的有效工具列表。
 */
export function resolveTools(ids: readonly ToolId[]): ToolItem[] {
  const seen = new Set<ToolId>()
  const tools: ToolItem[] = []
  for (const id of ids) {
    if (seen.has(id)) continue
    const tool = allTools.find(
      /** @param item 当前目录记录。 @returns 是否为目标工具。 */
      (item) => item.id === id)
    if (tool) {
      tools.push(tool)
      seen.add(id)
    }
  }
  return tools
}

/**
 * 创建可打开、收藏与分享的工具路由。
 * @param id 已验证的工具标识。
 * @returns 工具箱查询路由。
 */
export function toolRoute(id: ToolId): RouteLocationRaw {
  return { path: '/tools', query: { tool: id } }
}
