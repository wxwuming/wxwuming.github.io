/** 将文件协议会话连接到页面状态；不创建公共身份、配对链接或 Vue 生命周期。 */
import { TransferReceiverSession } from '../protocol/receiver.ts'
import { TransferSenderSession } from '../protocol/sender.ts'
import type { ScanTransferState } from '../types/state.ts'
import type { TransferConnection, TransferErrorHandler } from '../types/transport.ts'
import { TransferPhase } from '../viewConstants.ts'

/** 一个页面内的单文件会话，隔离旧协议回调并保留完整的本地接收结果。 */
export class TransferFileSessions {
  /** 由视图持有的响应式状态。 */
  private readonly state: ScanTransferState
  /** 当前会话无法继续时交给页面关闭身份并报告错误。 */
  private readonly onFailure: TransferErrorHandler
  /** 当前发送协议；为 null 时没有发送连接。 */
  private sender: TransferSenderSession | null = null
  /** 当前接收协议；完成后继续保留以阻止其他连接覆盖结果。 */
  private receiver: TransferReceiverSession | null = null
  /** 协议代次，释放后使旧回调失效。 */
  private generation = 0

  /** 绑定页面状态及失败处理。 @param state 页面状态。 @param onFailure 需要终止页面会话的错误处理。 @returns 文件会话管理实例。 */
  constructor(state: ScanTransferState, onFailure: TransferErrorHandler) { this.state = state; this.onFailure = onFailure }

  /** 判断是否已有连接或需要保留的完整接收结果。 @returns 是否占用当前页面的单连接名额。 */
  get busy(): boolean { return this.sender !== null || this.receiver !== null }

  /** 释放协议连接并使旧回调失效。 @returns 无返回值；对象 URL 由页面会话释放。 */
  dispose(): void {
    this.generation += 1
    this.sender?.dispose()
    this.receiver?.dispose()
    this.sender = null
    this.receiver = null
  }

  /** 在已有通道上声明文件并等待对方确认。 @param channel 已打开的通道。 @param file 本地文件。 @param keepSharing 完成后是否保留分享供下一个设备连接。 @returns 无返回值。 */
  send(channel: TransferConnection, file: File, keepSharing: boolean): void {
    const current = this.generation
    const state = this.state
    state.phase = TransferPhase.Connected
    state.transferredBytes = 0
    state.error = ''
    state.notice = '接收端已连接，等待对方点击“接收文件”。'
    /** 结束发送并按配对方式恢复页面。 @param error 当前传输的可选错误。 @returns 无返回值。 */
    const finish = (error?: Error): void => {
      if (current !== this.generation) return
      const sender = this.sender
      this.sender = null
      sender?.dispose()
      if (error && !keepSharing) { this.onFailure(error); return }
      state.phase = keepSharing
        ? (state.signalingOnline ? TransferPhase.Waiting : TransferPhase.Closed)
        : TransferPhase.Completed
      state.error = error?.message ?? ''
      state.notice = ''
    }
    this.sender = new TransferSenderSession(channel, file, {
      /** 显示正文发送阶段。 @returns 无返回值。 */
      onStart: () => { if (current === this.generation) { state.phase = TransferPhase.Transferring; state.notice = '' } },
      /** 更新对端已确认的字节数。 @param bytes 已确认的字节数。 @returns 无返回值。 */
      onProgress: (bytes) => { if (current === this.generation) state.transferredBytes = bytes },
      /** 报告完整送达并结束当前连接。 @returns 无返回值。 */
      onComplete: () => {
        if (current !== this.generation) return
        finish()
        state.notice = keepSharing && state.signalingOnline
          ? '对方已完整接收文件。保持分享可供下一台设备连接。'
          : '对方已完整接收文件。'
      },
      /** 结束对方取消的传输并提供恢复路径。 @returns 无返回值。 */
      onCancel: () => {
        if (current !== this.generation) return
        finish(new Error('对方已取消接收，请重新配对。'))
      },
      /** 处理当前文件失败。 @param cause 协议或通道错误。 @returns 无返回值。 */
      onError: (cause) => finish(cause),
    })
    state.info = this.sender.info
    void this.sender.announce()
  }

  /** 在已有通道上等待文件声明和用户确认。 @param channel 已打开的通道。 @returns 无返回值。 */
  receive(channel: TransferConnection): void {
    const current = this.generation
    const state = this.state
    state.phase = TransferPhase.Connected
    state.notice = '发送端已连接，正在读取文件信息。'
    this.receiver = new TransferReceiverSession(channel, {
      /** 展示通过校验的文件信息。 @param info 文件声明。 @returns 无返回值。 */
      onFile: (info) => {
        if (current !== this.generation) return
        state.info = info
        state.phase = TransferPhase.Connected
        state.notice = '请核对文件名称和大小，确认后接收。'
      },
      /** 更新实际收到的字节数。 @param bytes 已接收的字节数。 @returns 无返回值。 */
      onProgress: (bytes) => { if (current === this.generation) state.transferredBytes = bytes },
      /** 保留完整附件供用户保存。 @param blob 完整文件。 @returns 无返回值。 */
      onComplete: (blob) => {
        if (current !== this.generation) return
        state.downloadUrl = URL.createObjectURL(blob)
        state.phase = TransferPhase.Completed
        state.notice = '文件已完整接收，请点击保存文件。'
      },
      /** 报告失败并保留已完成的本地结果。 @param cause 接收或最终确认错误。 @returns 无返回值。 */
      onError: (cause) => {
        if (current !== this.generation) return
        if (state.downloadUrl) state.notice = '文件已完整接收，可以保存；发送端可能未收到最终确认。'
        else this.onFailure(cause)
      },
    })
  }

  /** 在用户确认后请求文件正文。 @returns 无返回值。 */
  startReceiving(): void {
    if (!this.receiver || this.state.phase !== TransferPhase.Connected || !this.state.info) return
    this.state.phase = TransferPhase.Transferring
    this.state.notice = ''
    this.receiver.start()
  }
}
