/** 实时直传页面的稳定运行状态、组件输入及操作上下文。 */
import { TransferPhase, type TransferRole } from '../viewConstants.ts'
import type { TransferFileInfo } from './protocol.ts'
import type { TransferPeerInput } from './session.ts'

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
  /** 邀请另一台设备发送或接收的链接，生命周期不超过当前页面会话。 */
  shareUrl = ''
  /** 当前配对链接的二维码 PNG。 */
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
  /** @returns 生成与当前角色配套的在线邀请链接与二维码的 Promise。 */
  createShare(): Promise<void>
  /** 按本地收发角色连接配对设备。 @returns 建立连接并挂载文件协议的 Promise。 */
  connectTarget(): Promise<void>
  /** @returns 无返回值，请求开始接收。 */
  startReceiving(): void
  /** @returns 无返回值，停止当前会话。 */
  stop(): void
  /** @returns 复制当前配对链接完成的 Promise。 */
  copyLink(): Promise<void>
  /** @returns 为当前链接准备二维码的 Promise。 */
  generateQrCode(): Promise<void>
}

/** 配对链接与二维码组件的稳定输入。 */
export type ScanTransferResultProps = {
  /** 当前发送或等待接收页面的状态和操作。 */
  readonly transfer: ScanTransferContext
}

/** 文件发送页与接收页共用的配对输入。 */
export type ScanTransferPageProps = {
  /** 未校验的目标设备；未提供时由当前页面创建邀请并等待另一端连接。 */
  readonly target?: TransferPeerInput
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
