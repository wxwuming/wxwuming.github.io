/** 工具组件懒加载目录：只在用户打开对应工具时加载其实现。 */
import { defineAsyncComponent, type Component } from 'vue'
import { ToolId } from '../constants/tools'

/** 与工具标识一一对应的异步组件，缺失注册会触发类型错误。 */
export const toolComponents: Record<ToolId, Component> = {
  [ToolId.Markdown]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/MarkdownWordTool.vue')),
  [ToolId.PdfWord]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/PdfWordTool.vue')),
  [ToolId.Image]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/ImageConvertTool.vue')),
  [ToolId.ImageEnhance]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/ImageEnhanceTool.vue')),
  [ToolId.ScanTransfer]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../features/scan-transfer/ScanTransferTool.vue')),
  [ToolId.Ocr]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/ImageOcrTool.vue')),
  [ToolId.Translate]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/TranslateTool.vue')),
  [ToolId.Data]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/DataConvertTool.vue')),
  [ToolId.Json]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/JsonFormatTool.vue')),
  [ToolId.Yaml]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/YamlConvertTool.vue')),
  [ToolId.Jwt]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/JwtTool.vue')),
  [ToolId.Regex]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/RegexTool.vue')),
  [ToolId.Diff]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/TextDiffTool.vue')),
  [ToolId.Cron]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/CronTool.vue')),
  [ToolId.Color]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/ColorConvertTool.vue')),
  [ToolId.Binary]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/BinaryConvertTool.vue')),
  [ToolId.Base]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/BaseConvertTool.vue')),
  [ToolId.Html]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/HtmlEntityTool.vue')),
  [ToolId.Url]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/UrlCodecTool.vue')),
  [ToolId.Hash]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/HashTool.vue')),
  [ToolId.Qr]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/QrCodeTool.vue')),
  [ToolId.Timestamp]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/TimestampTool.vue')),
  [ToolId.Uuid]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/UuidTool.vue')),
  [ToolId.Random]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/RandomStringTool.vue')),
  [ToolId.Password]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/PasswordTool.vue')),
  [ToolId.Text]: defineAsyncComponent(
    /** @returns 对应工具的异步组件模块。 */
    () => import('../components/tools/TextTool.vue')),
}
