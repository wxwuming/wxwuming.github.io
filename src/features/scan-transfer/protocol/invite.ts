/** 构建独立扫码即传项目的哈希路由接收链接。 */
import type { TransferInvite } from '../types/protocol.ts'

/** @param pageUrl 当前页面地址。 @param invite 经过校验的配对信息。 @returns 同站点的完整接收链接。 */
export function createTransferInviteUrl(pageUrl: string, invite: TransferInvite): string {
  const url = new URL(pageUrl)
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('请通过 HTTP 或 HTTPS 网站使用扫码即传。')
  url.search = ''
  url.hash = `/receive?${new URLSearchParams({ receive: invite.peerId, key: invite.token })}`
  return url.href
}