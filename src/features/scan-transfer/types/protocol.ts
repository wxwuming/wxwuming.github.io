/** 实时直传协议的数据结构，只描述会话地址、文件和有序消息。 */
import type { TransferMessageKind } from '../protocol/constants.ts'
import type { TransferRole } from '../viewConstants.ts'

/** 一个短期在线收发会话的配对地址信息。 */
export class TransferInvite {
  /** 公共信令分配给邀请设备的连接标识。 */
  readonly peerId: string
  /** 链接持有者使用的随机配对凭证。 */
  readonly token: string
  /** 创建配对地址。 @param peerId 邀请设备连接标识。 @param token 随机配对凭证。 @returns 配对地址实例。 */
  constructor(peerId: string, token: string) { this.peerId = peerId; this.token = token }
}

/** 链接要求打开它的设备承担的文件角色及目标配对信息。 */
export class TransferInviteLink {
  /** 链接打开方的文件收发角色。 */
  readonly role: TransferRole
  /** 链接打开方需要连接的设备信息。 */
  readonly invite: TransferInvite
  /** 创建已解析的配对链接。 @param role 链接打开方角色。 @param invite 配对地址。 @returns 配对链接实例。 */
  constructor(role: TransferRole, invite: TransferInvite) { this.role = role; this.invite = invite }
}

/** 接收方确认前看到的文件描述，不含正文。 */
export class TransferFileInfo {
  /** 当前传输的随机文件标识。 */
  readonly id: string
  /** 保存文件时使用的原始文件名。 */
  readonly name: string
  /** 文件大小，单位：字节。 */
  readonly size: number
  /** @param id 文件标识。 @param name 原始文件名。 @param size 文件字节数。 @returns 文件描述实例。 */
  constructor(id: string, name: string, size: number) { this.id = id; this.name = name; this.size = size }
}

/** 仅在点对点数据通道中交换的消息；可选字段按消息种类严格校验。 */
export type TransferMessage = {
  /** 决定消息字段和处理阶段的固定种类。 */
  readonly type: TransferMessageKind
  /** 防止不同传输的消息混用的文件标识。 */
  readonly id: string
  /** File 消息中的文件声明。 */
  readonly file?: TransferFileInfo
  /** Chunk 的序号，或 Checkpoint/Ack 已发送/接收的数据块数量。 */
  readonly index?: number
  /** Chunk 消息携带的二进制正文。 */
  readonly data?: ArrayBuffer
  /** Error 消息中的可公开错误说明。 */
  readonly message?: string
}
