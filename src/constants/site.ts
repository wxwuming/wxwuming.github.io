/** 站点展示常量：路由标题、搜索说明与文档元信息属性的固定值。 */

/** 未指定工具时使用的站点标题。 */
export const SITE_TITLE = 'Wuming Tools · 在线工具箱'
/** 首页与工具箱共用的站点描述，不包含外部服务能力承诺。 */
export const SITE_DESCRIPTION = 'Wuming Tools 提供文档、图片、JSON、正则、编码、时间戳与文本等常用在线工具，打开浏览器即可使用。'

/** HTML 元信息标签用于识别条目的属性。 */
export const MetaAttribute = {
  Name: 'name', // 标准页面描述等元信息。
  Property: 'property', // Open Graph 分享元信息。
} as const

/** 从合法元信息属性常量派生的类型。 */
export type MetaAttribute = (typeof MetaAttribute)[keyof typeof MetaAttribute]
