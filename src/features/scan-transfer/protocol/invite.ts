/** 生成与读取同项目的哈希路由接收链接，不导航到外部站点。 */
import type { TransferInvite } from '../types/protocol.ts'
import { TransferRoutePath } from '../navigation/constants.ts'
import { parseTransferInvite } from './validation.ts'

/** 分享链接允许的网页协议，用于排除非网页地址。 */
const TRANSFER_WEB_PROTOCOLS: readonly string[] = [
  'http:', // 本机开发网页地址。
  'https:', // 正式部署网页地址。
] as const
/** 每个配对字段在链接中允许出现的次数，单位：次。 */
const TRANSFER_INVITE_FIELD_OCCURRENCES = 1

/** @param pageUrl 当前页面地址。 @param invite 经过校验的配对信息。 @returns 同站点的完整接收链接。 */
export function createTransferInviteUrl(pageUrl: string, invite: TransferInvite): string {
  const url = new URL(pageUrl)
  if (!TRANSFER_WEB_PROTOCOLS.includes(url.protocol)) throw new Error('请通过 HTTP 或 HTTPS 网站使用扫码即传。')
  url.search = ''
  url.hash = `${TransferRoutePath.Receive}?${new URLSearchParams({ receive: invite.peerId, key: invite.token })}`
  return url.href
}

/** 读取同项目的完整接收链接。 @param value 用户粘贴的链接。 @param pageUrl 当前页面地址。 @returns 通过字段和来源校验的配对信息。 */
export function parseTransferInviteUrl(value: string, pageUrl: string): TransferInvite {
  let url: URL
  try { url = new URL(value.trim()) }
  catch { throw new Error('请粘贴完整的接收链接，以 http:// 或 https:// 开头。') }
  const current = new URL(pageUrl)
  if (!TRANSFER_WEB_PROTOCOLS.includes(url.protocol) || url.origin !== current.origin
    || url.pathname.replace(/\/$/, '') !== current.pathname.replace(/\/$/, '')) {
    throw new Error('请使用当前快传网站生成的接收链接。')
  }
  const [path, query] = url.hash.replace(/^#/, '').split('?')
  const params = new URLSearchParams(query)
  if (path !== TransferRoutePath.Receive || params.getAll('receive').length !== TRANSFER_INVITE_FIELD_OCCURRENCES
    || params.getAll('key').length !== TRANSFER_INVITE_FIELD_OCCURRENCES) {
    throw new Error('接收链接不完整或包含重复参数，请重新复制发送端的链接。')
  }
  return parseTransferInvite(params.get('receive'), params.get('key'))
}
