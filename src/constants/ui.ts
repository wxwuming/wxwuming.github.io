/** 界面交互常量：集中管理首页快捷入口、键盘命令与弹层焦点范围。 */
import { ToolId } from './tools'

/** 首页快捷工作台展示的工具标识，按常用任务排序。 */
export const POPULAR_TOOL_IDS: readonly ToolId[] = [ToolId.Json, ToolId.Timestamp, ToolId.Data, ToolId.Binary, ToolId.Regex]

/** 全站键盘操作使用的浏览器按键名称。 */
export const KeyboardKey = {
  Search: '/', // 聚焦首页工具搜索。
  Command: 'k', // 配合 Ctrl 或 Command 打开全局搜索。
  Escape: 'Escape', // 关闭当前搜索弹层。
  Next: 'ArrowDown', // 选中下一条搜索结果。
  Previous: 'ArrowUp', // 选中上一条搜索结果。
  Confirm: 'Enter', // 打开当前搜索结果。
  Tab: 'Tab', // 在弹层内循环移动键盘焦点。
} as const

/** 搜索弹层可聚焦控件的选择器；仅用于已打开的弹层。 */
export const DIALOG_FOCUSABLE_SELECTOR = 'button:not(:disabled), input:not(:disabled), a[href], [tabindex="0"]'
