/** 工具目录和浏览器偏好的固定标识，供目录、导航与存储共同使用。 */

/** 工具的稳定标识；路由查询、收藏和最近使用均由此派生类型。 */
export const ToolId = {
  Markdown: 'markdown', // Markdown 转 Word。
  PdfWord: 'pdf-word', // PDF 与 Word 互转。
  Image: 'image', // 图片格式和尺寸处理。
  ImageEnhance: 'image-enhance', // 图片高清增强。
  ScanTransfer: 'scan-transfer', // 通过二维码建立浏览器实时直传连接。
  Ocr: 'ocr', // 图片文字识别。
  Translate: 'translate', // 文本翻译。
  Data: 'data', // 数据格式转换。
  Json: 'json', // JSON 格式化。
  Yaml: 'yaml', // JSON 与 YAML 互转。
  Jwt: 'jwt', // JWT 内容解析。
  Regex: 'regex', // 正则表达式测试。
  Diff: 'diff', // 文本差异比较。
  Cron: 'cron', // Cron 表达式解析。
  Color: 'color', // 颜色表示转换。
  Binary: 'binary', // 文本和二进制编码转换。
  Base: 'base', // 数字进制转换。
  Html: 'html', // HTML 实体编解码。
  Url: 'url', // URL 编解码。
  Hash: 'hash', // 文件和文本摘要计算。
  Qr: 'qr', // 二维码生成与识别。
  Timestamp: 'timestamp', // 时间戳转换。
  Uuid: 'uuid', // UUID 生成。
  Random: 'random', // 随机字符串生成。
  Password: 'password', // 随机密码生成。
  Text: 'text', // 文本整理。
} as const

/** 由固定工具标识派生的类型。 */
export type ToolId = (typeof ToolId)[keyof typeof ToolId]

/** 浏览器保留的最近使用工具数量，单位：项。 */
export const RECENT_TOOLS_LIMIT = 5
/** 工具数量在导航中展示的最少位数。 */
export const TOOL_COUNT_DIGITS = 2
/** 浏览器最近使用记录的存储键。 */
export const RECENT_TOOLS_STORAGE_KEY = 'wuming:recent-tools'
/** 浏览器收藏记录的存储键。 */
export const FAVORITE_TOOLS_STORAGE_KEY = 'wuming:favorite-tools'
/** 浏览器内工具偏好发生变化的事件名称。 */
export const ToolPreferenceEvent = {
  RecentChanged: 'wuming:recent-tools-changed', // 最近使用列表已经更新。
  FavoritesChanged: 'wuming:favorite-tools-changed', // 收藏列表已经更新。
} as const
/** 工具偏好事件的派生类型。 */
export type ToolPreferenceEvent = (typeof ToolPreferenceEvent)[keyof typeof ToolPreferenceEvent]
