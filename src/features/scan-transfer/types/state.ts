/** 实时直传页面的稳定运行状态、组件输入及操作上下文。 */
import { TransferPhase, type TransferRole } from '../viewConstants.ts'
import type { TransferFileInfo } from './protocol.ts'

/** 接收页面从哈希路由读取的未知输入。 */
export class TransferReceiverInput {
  /** 待校验的发送端标识。 */
  readonly peerId: unknown
  /** 待校验的配对凭证。 */
  readonly token: unknown
  /** @param peerId 路由中的发送端标识。 @param token 路由中的配对凭证。 @returns 接收输入实例。 */
  constructor(peerId: unknown, token: unknown) { this.peerId = peerId; this.token = token }
}

/** 不写入持久化存储的页面状态。 */
export class ScanTransferState {
  /** 当前页面角色。 */
  readonly role: TransferRole
  /** 当前交互阶段。 */
  phase: TransferPhase = TransferPhase.Idle
  /** 发送者选择的浏览器文件。 */
  file: File | null = null
  /** 当前接收连接已声明的文件信息。 */
  info: TransferFileInfo | null = null
  /** 经接收方确认或实际收到的正文长度，单位：字节。 */
  transferredBytes = 0
  /** 发送端接收链接，生命周期不超过当前页面会话。 */
  shareUrl = ''
  /** 接收链接的二维码 PNG。 */
  qrDataUrl = ''
  /** 接收完成后用于保存文件的本地 Blob URL。 */
  downloadUrl = ''
  /** 公共信令是否仍可用于新配对。 */
  signalingOnline = false
  /** 可恢复错误提示。 */
  error = ''
  /** 成功、停止或网络变化提示。 */
  notice = ''
  /** 当前分享地址是否只能由本机访问。 */
  loopbackAddress = false
  /** @param role 页面承担的角色。 @returns 页面状态实例。 */
  constructor(role: TransferRole) { this.role = role }
}

/** 页面使用的状态与生命周期安全操作。 */
export type ScanTransferContext = {
  /** 响应式页面状态。 */
  readonly state: ScanTransferState
  /** @param file 选择的本地文件。 @returns 无返回值。 */
  selectFile(file: File | null): void
  /** @returns 生成在线接收链接与二维码的 Promise。 */
  createShare(): Promise<void>
  /** @returns 连接扫码地址对应发送端的 Promise。 */
  connectReceiver(): Promise<void>
  /** @returns 无返回值，请求开始接收。 */
  startReceiving(): void
  /** @returns 无返回值，停止当前会话。 */
  stop(): void
  /** @returns 复制接收链接完成的 Promise。 */
  copyLink(): Promise<void>
  /** @returns 为当前链接准备二维码的 Promise。 */
  generateQrCode(): Promise<void>
}

/** 下载二维码组件的稳定输入。 */
export type ScanTransferResultProps = {
  /** 当前发送页面的状态和操作。 */
  readonly transfer: ScanTransferContext
}

/** 接收页面的路由输入。 */
export type ScanTransferReceiverProps = {
  /** 未经校验的连接标识。 */
  readonly peerId: unknown
  /** 未经校验的配对凭证。 */
  readonly token: unknown
}

/** 发送和接收共用的字节进度展示输入。 */
export type ScanTransferProgressProps = {
  /** 当前操作的用户可读说明。 */
  readonly label: string
  /** 对端确认或本端收到的字节数。 */
  readonly bytes: number
  /** 文件总字节数。 */
  readonly total: number
  /** 是否已经完成最终接收确认。 */
  readonly completed: boolean
}
