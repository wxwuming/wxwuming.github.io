/** 工具标识校验：复用固定目录标识，不依赖工具组件或浏览器存储。 */
import { ToolId } from '../constants/tools'

/**
 * 检查外部输入是否为已注册的工具标识。
 * @param value 查询参数或浏览器存储中的未知值。
 * @returns 是否为可用的工具标识，并在成功时收窄类型。
 */
export function isToolId(value: unknown): value is ToolId {
  return typeof value === 'string' && Object.values<string>(ToolId).includes(value)
}
