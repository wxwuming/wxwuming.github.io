/** 工具目录：仅定义工具分组和展示信息，偏好存储和类型均由独立模块维护。 */
import { ToolId, ToolPreferenceEvent } from '../constants/tools'
import type { ToolGroup, ToolItem } from '../types/tools/catalog'

export { ToolId } from '../constants/tools'
export type { ToolGroup, ToolItem } from '../types/tools/catalog'
export { isToolId } from '../utils/toolId'
export { readRecentToolIds, recordRecentTool, readFavoriteToolIds, toggleFavoriteTool } from '../services/toolPreferences'

/** 收藏列表更新事件；保留原导出名供现有页面使用。 */
export const favoritesChangedEvent = ToolPreferenceEvent.FavoritesChanged
/** 最近使用列表更新事件；保留原导出名供现有页面使用。 */
export const recentToolsChangedEvent = ToolPreferenceEvent.RecentChanged

/** 按功能职责分组的全部工具。 */
export const toolGroups = [
  {
    label: '文件与格式',
    code: '文件',
    description: '处理文档、图片与结构化数据格式。',
    tools: [
      { id: ToolId.Markdown, icon: 'document', label: 'Markdown → Word', description: '导出标准 DOCX', keywords: ['markdown', 'word', 'docx', '文档'] },
      { id: ToolId.PdfWord, icon: 'document', label: 'PDF ↔ Word', description: 'PDF / DOCX 双向转换', keywords: ['pdf', 'word', 'docx', '文档', '转换', '互转', '双向'] },
      { id: ToolId.Image, icon: 'image', label: '图片处理', description: '转换 / 缩放 / 压缩', keywords: ['图片', 'png', 'jpg', 'jpeg', 'webp', '压缩', '缩放'] },
      { id: ToolId.ImageEnhance, icon: 'image', label: '图片高清增强', description: '像素放大 / 锐化 / 降噪', keywords: ['图片', '超清', '高清', '分辨率', '像素', '清晰度', '放大', '锐化', '降噪', 'upscale', 'enhance'] },
      { id: ToolId.ScanTransfer, icon: 'qr', label: '扫码即传', description: '实时直传 / 手机扫码接收', keywords: ['扫码即传', '传输', '手机', '下载', '上传', '文件', '二维码', 'transfer', 'webrtc', 'p2p', '直传'] },
      { id: ToolId.Ocr, icon: 'scan', label: '图片转文字', description: 'OCR / 截图翻译', keywords: ['ocr', '图片', '文字识别', '图片转文字', '截图翻译', '中文', '英文', '扫描件'] },
      { id: ToolId.Translate, icon: 'translate', label: '文本翻译', description: '自动检测 / 多语言', keywords: ['翻译', 'translate', '中文', '英文', '日语', '韩语', '多语言'] },
      { id: ToolId.Data, icon: 'data', label: '数据转换', description: 'JSON / CSV / TSV', keywords: ['json', 'csv', 'tsv', '数据', '表格'] },
    ],
  },
  {
    label: '开发与调试',
    code: '开发',
    description: '格式化数据、测试表达式并处理开发常用值。',
    tools: [
      { id: ToolId.Json, icon: 'code', label: 'JSON 格式化', description: '美化 / 压缩 / 排序', keywords: ['json', '格式化', '美化', '压缩', 'pretty', 'minify'] },
      { id: ToolId.Yaml, icon: 'data', label: 'JSON ↔ YAML', description: '双向转换 / 配置文件', keywords: ['yaml', 'yml', 'json', '配置', '转换'] },
      { id: ToolId.Jwt, icon: 'token', label: 'JWT 解析', description: 'Header / Payload / 时间', keywords: ['jwt', 'token', '令牌', 'payload', 'header', 'exp'] },
      { id: ToolId.Regex, icon: 'regex', label: '正则测试', description: '匹配 / 分组 / 位置', keywords: ['正则', 'regex', 'regexp', '匹配', '测试'] },
      { id: ToolId.Diff, icon: 'diff', label: '文本 Diff', description: '新增 / 删除 / 行比较', keywords: ['diff', '文本', '比较', '差异', '对比'] },
      { id: ToolId.Cron, icon: 'calendar', label: 'Cron 表达式', description: '解析 / 下次执行', keywords: ['cron', '计划任务', '定时', '表达式', 'crontab'] },
      { id: ToolId.Color, icon: 'color', label: '颜色转换', description: 'HEX / RGB / HSL', keywords: ['颜色', 'color', 'hex', 'rgb', 'hsl'] },
    ],
  },
  {
    label: '编码与校验',
    code: '编码',
    description: '处理常见编码、链接参数与文件摘要。',
    tools: [
      { id: ToolId.Binary, icon: 'binary', label: '编码转换', description: '文本 / Hex / Base64', keywords: ['base64', 'hex', '文本', '编码', '二进制'] },
      { id: ToolId.Base, icon: 'radix', label: '进制转换', description: '2 / 8 / 10 / 16 进制', keywords: ['进制', '二进制', '八进制', '十进制', '十六进制', 'hex'] },
      { id: ToolId.Html, icon: 'html', label: 'HTML Entity', description: '实体编码 / 解码', keywords: ['html', 'entity', '实体', '编码', '转义'] },
      { id: ToolId.Url, icon: 'link', label: 'URL 编解码', description: '链接 / 参数', keywords: ['url', 'encode', 'decode', '链接', '参数'] },
      { id: ToolId.Hash, icon: 'hash', label: '哈希校验', description: 'SHA-256 / 384 / 512', keywords: ['hash', 'sha', 'sha256', '校验', '摘要'] },
    ],
  },
  {
    label: '日常工具',
    code: '效率',
    description: '覆盖时间、标识符、随机值与文本整理等高频任务。',
    tools: [
      { id: ToolId.Qr, icon: 'qr', label: '二维码工具', description: '生成 / 图片识别', keywords: ['二维码', 'qr', 'qrcode', '生成', '识别'] },
      { id: ToolId.Timestamp, icon: 'time', label: '时间戳转换', description: 'Unix / 日期时间', keywords: ['时间戳', 'unix', '日期', '时间'] },
      { id: ToolId.Uuid, icon: 'uuid', label: 'UUID 生成器', description: 'UUID v4', keywords: ['uuid', 'guid', '随机', '标识符'] },
      { id: ToolId.Random, icon: 'random', label: '随机字符串', description: '长度 / 数量 / 字符集', keywords: ['随机', '字符串', 'token', 'random'] },
      { id: ToolId.Password, icon: 'key', label: '密码生成器', description: '安全随机 / 字符集', keywords: ['密码', 'password', '安全', '随机', 'crypto'] },
      { id: ToolId.Text, icon: 'text', label: '文本处理', description: '统计 / 去重 / 排序', keywords: ['文本', '统计', '去重', '排序', '字符'] },
    ],
  },
] satisfies readonly ToolGroup[]

/** 展平后的工具列表，供首页与快速搜索使用。 */
export const allTools: readonly ToolItem[] = toolGroups.flatMap<ToolItem>(
  /** @param group 当前功能分组。 @returns 该组全部工具。 */
  (group) => group.tools)

/**
 * 查询某个工具所属的分组。
 * @param toolId 已验证的工具标识。
 * @returns 对应分组，未找到时为 null。
 */
export function getToolGroup(toolId: ToolId): ToolGroup | null {
  return toolGroups.find(
    /** @param group 当前功能分组。 @returns 是否包含目标工具。 */
    (group) => group.tools.some(
      /** @param tool 分组内的工具描述。 @returns 是否为目标工具。 */
      (tool) => tool.id === toolId)) ?? null
}
