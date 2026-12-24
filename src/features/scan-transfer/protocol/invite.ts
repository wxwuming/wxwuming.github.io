/** 生成与读取同项目的双向配对链接，不导航到外部站点。 */
import { TransferInviteLink, type TransferInvite } from '../types/protocol.ts'
import { TransferRoutePath } from '../navigation/constants.ts'
import { parseTransferInvite } from './validation.ts'
import { TransferRole } from '../viewConstants.ts'

/** 分享链接允许的网页协议，用于排除非网页地址。 */
const TRANSFER_WEB_PROTOCOLS: readonly string[] = [
  'http:', // 本机开发网页地址。
  'https:', // 正式部署网页地址。
] as const
/** 每个配对字段在链接中允许出现的次数，单位：次。 */
const TRANSFER_INVITE_FIELD_OCCURRENCES = 1

/** 构建配对链接。 @param pageUrl 当前页面地址。 @param invite 经过校验的配对信息。 @param role 打开链接的设备角色，默认接收文件。 @returns 同站点的完整配对链接。 */
export function createTransferInviteUrl(pageUrl: string, invite: TransferInvite, role: TransferRole = TransferRole.Receiver): string {
  const url = new URL(pageUrl)
  if (!TRANSFER_WEB_PROTOCOLS.includes(url.protocol)) throw new Error('请通过 HTTP 或 HTTPS 网站使用扫码即传。')
  url.search = ''
  const path = role === TransferRole.Receiver ? TransferRoutePath.Receive : TransferRoutePath.SendTo
  const query: Record<string, string> = role === TransferRole.Receiver ? { receive: invite.peerId, key: invite.token } : { peer: invite.peerId, key: invite.token }
  url.hash = `${path}?${new URLSearchParams(query)}`
  return url.href
}

/** 读取同项目的完整配对链接。 @param value 用户粘贴的链接。 @param pageUrl 当前页面地址。 @returns 通过校验的文件角色及配对信息。 */
export function parseTransferInviteUrl(value: string, pageUrl: string): TransferInviteLink {
  let url: URL
  try { url = new URL(value.trim()) }
  catch { throw new Error('请粘贴完整的配对链接，以 http:// 或 https:// 开头。') }
  const current = new URL(pageUrl)
  if (!TRANSFER_WEB_PROTOCOLS.includes(url.protocol) || url.origin !== current.origin
    || url.pathname.replace(/\/$/, '') !== current.pathname.replace(/\/$/, '')) {
    throw new Error('请使用当前快传网站生成的配对链接。')
  }
  const [path, ...queryParts] = url.hash.replace(/^#/, '').split('?')
  const params = new URLSearchParams(queryParts.join('?'))
  const role = path === TransferRoutePath.SendTo ? TransferRole.Sender : TransferRole.Receiver
  const peerField = role === TransferRole.Sender ? 'peer' : 'receive'
  if ((path !== TransferRoutePath.Receive && path !== TransferRoutePath.SendTo)
    || params.getAll(peerField).length !== TRANSFER_INVITE_FIELD_OCCURRENCES
    || params.has(role === TransferRole.Sender ? 'receive' : 'peer')
    || params.getAll('key').length !== TRANSFER_INVITE_FIELD_OCCURRENCES) {
    throw new Error('配对链接不完整或包含重复参数，请重新复制对方的链接。')
  }
  return new TransferInviteLink(role, parseTransferInvite(params.get(peerField), params.get('key')))
}
