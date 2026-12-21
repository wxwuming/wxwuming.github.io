/** 旧版工具箱内扫码即传地址的迁移映射：保留配对参数并指向独立子项目。 */

/** 读取旧地址中需要带走的配对查询参数。 */
const LEGACY_QUERY_KEYS = ['receive', 'key'] as const

/**
 * 将旧工具箱链接中扫码即传的查询参数转换为独立子项目地址。
 * @param query 旧路由的查询参数。
 * @returns 独立子项目的站内路径；不含配对参数时指向发送页。
 */
export function legacyScanTransferPath(query: Record<string, unknown>): string {
  const params = new URLSearchParams()
  for (const key of LEGACY_QUERY_KEYS) {
    const value = query[key]
    if (typeof value === 'string' && value) params.set(key, value)
  }
  const search = params.toString()
  return search ? `/scan-transfer/#/receive?${search}` : '/scan-transfer/'
}