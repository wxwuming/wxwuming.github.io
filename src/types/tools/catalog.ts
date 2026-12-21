/** 工具目录的只读描述类型；目录数据是静态配置，不承载可变运行状态。 */
import type { ToolId } from '../../constants/tools'

/** 一个工具的只读目录描述。 */
export type ToolItem = {
  /** 路由和浏览器偏好使用的稳定标识。 */
  readonly id: ToolId
  /** IconGlyph 中的图标名称。 */
  readonly icon: string
  /** 展示给用户的工具名称。 */
  readonly label: string
  /** 搜索和导航使用的简短说明。 */
  readonly description: string
  /** 快速搜索可匹配的关键词。 */
  readonly keywords: readonly string[]
}

/** 一组职责相关的工具。 */
export type ToolGroup = {
  /** 分组的中文名称。 */
  readonly label: string
  /** 工具栏显示的分组简称。 */
  readonly code: string
  /** 分组功能说明。 */
  readonly description: string
  /** 属于该组的工具描述。 */
  readonly tools: readonly ToolItem[]
}

/** 工作区顶部显示的当前工具信息。 */
export type ToolWorkspaceMetadata = ToolItem & {
  /** 当前工具所属分组的名称。 */
  readonly group: string
  /** 当前工具所属分组的简称。 */
  readonly code: string
}
