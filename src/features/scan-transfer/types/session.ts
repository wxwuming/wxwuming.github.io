/** 文件收发角色与连接目标；角色独立于主动连接或等待连接。 */
import type { TransferRole } from '../viewConstants.ts'

/** 从路由读取、在连接前必须校验的目标设备信息。 */
export class TransferPeerInput {
  /** 对端公共信令标识，可能缺失或包含非法路由值。 */
  readonly peerId: unknown
  /** 对端在线会话的随机配对凭证。 */
  readonly token: unknown

  /** 保存未校验的配对输入。 @param peerId 对端标识。 @param token 配对凭证。 @returns 配对输入实例。 */
  constructor(peerId: unknown, token: unknown) { this.peerId = peerId; this.token = token }
}

/** 决定文件方向与连接方式的页面会话配置。 */
export class TransferSessionInput {
  /** 当前页面发送文件或接收文件的角色。 */
  readonly role: TransferRole
  /** 主动连接的目标；为 null 时由当前页面生成配对链接并等待入站连接。 */
  readonly target: TransferPeerInput | null

  /** 配置当前页面的会话。 @param role 文件收发角色。 @param target 主动连接目标；省略时等待连接。 @returns 会话配置实例。 */
  constructor(role: TransferRole, target: TransferPeerInput | null = null) { this.role = role; this.target = target }
}
