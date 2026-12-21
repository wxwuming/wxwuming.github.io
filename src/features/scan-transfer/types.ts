/** 扫码即传网页的状态和交互类型，与 HTTP 协议类型分层管理。 */
import type { TransferLimits, TransferReceipt } from '../../../shared/scan-transfer/types.ts'
import { TransferPhase } from './constants'

/**
 * 上传进度回调。
 * @param percent 已发送字节对应的整数百分比。
 * @returns 无返回值。
 */
export type TransferProgressHandler = (percent: number) => void

/** 一次文件上传所需的输入。 */
export class TransferUploadInput {
  /** 浏览器选择的原始文件。 */
  readonly file: File
  /** 控制用户取消上传的信号。 */
  readonly signal: AbortSignal
  /** 接收上传进度的回调。 */
  readonly onProgress: TransferProgressHandler

  /**
   * 创建一次上传的输入。
   * @param file 待上传文件。
   * @param signal 取消信号。
   * @param onProgress 进度接收函数。
   * @returns 上传输入实例。
   */
  constructor(file: File, signal: AbortSignal, onProgress: TransferProgressHandler) {
    this.file = file
    this.signal = signal
    this.onProgress = onProgress
  }
}

/** 页面可观察的传输状态，不保存到 localStorage。 */
export class ScanTransferState {
  /** 当前选择的文件。 */
  file: File | null = null
  /** 文件服务实际允许的限制，连接成功后才允许上传。 */
  limits: TransferLimits | null = null
  /** 当前文件的发送端凭据。 */
  receipt: TransferReceipt | null = null
  /** 当前交互阶段。 */
  phase: TransferPhase = TransferPhase.Idle
  /** 文件服务是否正在连接。 */
  checking = true
  /** 是否正在撤销文件。 */
  revoking = false
  /** 已发送文件内容的百分比。 */
  progress = 0
  /** 包含可访问域名的完整下载地址。 */
  downloadUrl = ''
  /** 下载二维码的 PNG data URL。 */
  qrDataUrl = ''
  /** 可供用户操作恢复的错误说明。 */
  error = ''
  /** 取消、复制、撤销等操作的反馈。 */
  notice = ''
  /** 服务地址是否为只能由当前电脑访问的本机地址。 */
  loopbackAddress = false
  /** 用于到期检查和倒计时的当前 Unix 毫秒数。 */
  now = Date.now()
}

/** 供视图使用的传输状态和操作集合。 */
export type ScanTransferContext = {
  /** Vue 响应式页面状态。 */
  readonly state: ScanTransferState
  /** @returns 连接并获取服务限制的 Promise。 */
  connect(): Promise<void>
  /** @param file 用户选择的文件，取消选择时为 null。 @returns 无返回值。 */
  selectFile(file: File | null): void
  /** @returns 上传并准备下载二维码的 Promise。 */
  upload(): Promise<void>
  /** @returns 无返回值。 */
  cancelUpload(): void
  /** @returns 撤销当前文件的 Promise。 */
  revoke(): Promise<void>
  /** @returns 复制下载地址的 Promise。 */
  copyLink(): Promise<void>
  /** @returns 重新生成当前文件二维码的 Promise。 */
  generateQrCode(): Promise<void>
}

/** 下载结果组件所需的输入。 */
export type ScanTransferResultProps = {
  /** 当前工具的状态与交互操作。 */
  readonly transfer: ScanTransferContext
}
