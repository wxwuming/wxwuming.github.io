/** 校验网页使用的文件服务地址，禁止错误地址进入二维码和上传请求。 */

/**
 * 解析文件服务地址；开发模式使用同域代理，静态部署要求显式配置服务。
 * @param configuredUrl 构建时指定的文件服务来源。
 * @param development 是否为 Vite 开发模式。
 * @param pageOrigin 当前页面的来源。
 * @returns 不含路径和末尾斜杠的文件服务来源。
 */
export function resolveTransferOrigin(configuredUrl: string | undefined, development: boolean, pageOrigin: string): string {
  if (!configuredUrl?.trim()) {
    if (development) return pageOrigin
    throw new Error('扫码即传服务尚未开通，请联系站点管理员。')
  }
  let parsed: URL
  try {
    parsed = new URL(configuredUrl.trim())
  } catch {
    throw new Error('文件服务地址无效，请联系站点管理员。')
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password
    || parsed.pathname !== '/' || parsed.search || parsed.hash
    || (pageOrigin.startsWith('https:') && parsed.protocol !== 'https:')) {
    throw new Error('文件服务地址需要使用可访问的 HTTPS 来源，请联系站点管理员。')
  }
  return parsed.origin
}
