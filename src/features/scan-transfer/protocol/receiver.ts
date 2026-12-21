/** 接收会话：校验声明、顺序、窗口与总字节数，确认完整后才提供文件。 */
import { TRANSFER_CHUNK_BYTES, TRANSFER_IDLE_TIMEOUT_MS, TransferMessageKind } from './constants.ts'
import { parseTransferMessage } from './validation.ts'
import type { TransferFileInfo } from '../types/protocol.ts'
import type { TransferConnection, TransferReceiverEvents } from '../types/transport.ts'

/** 在容量边界内接收一个文件，取消后立即释放已缓存的数据块。 */
export class TransferReceiverSession {
  /** 对端声明的文件。 */
  private info: TransferFileInfo | null = null
  /** 已经打开的数据通道。 */
  private readonly connection: TransferConnection
  /** 接收状态事件。 */
  private readonly events: TransferReceiverEvents
  /** 尚未组装的正文数据块。 */
  private chunks: ArrayBuffer[] = []
  /** 已接收的正文总字节数。 */
  private receivedBytes = 0
  /** 下一个允许的数据块序号。 */
  private nextIndex = 0
  /** 是否由用户明确开始接收。 */
  private started = false
  /** 是否已提供完整文件。 */
  private completed = false
  /** 是否已停止当前会话。 */
  private closed = false
  /** 连接无响应的计时器。 */
  private timer: ReturnType<typeof setTimeout> | undefined

  /** @param connection 已打开的通道。 @param events 接收状态事件。 @returns 接收会话实例。 */
  constructor(connection: TransferConnection, events: TransferReceiverEvents) {
    this.connection = connection
    this.events = events
    connection.onMessage(
      /** @param value 未验证的通道消息。 @returns 无返回值。 */
      (value) => this.handle(value))
    connection.onError(
      /** @param cause 通道错误。 @returns 无返回值。 */
      (cause) => this.fail(cause))
    connection.onClose(
      /** @returns 无返回值。 */
      () => { if (!this.completed) this.fail(new Error('发送端已经关闭或停止分享，请重新获取二维码。')) })
    this.refreshTimeout()
  }

  /** @returns 无返回值，用户确认后才请求传输正文。 */
  start(): void {
    if (this.closed || this.completed || this.started) return
    if (!this.info) { this.fail(new Error('文件信息尚未就绪，请重新连接。')); return }
    this.started = true
    this.refreshTimeout()
    void this.connection.send({ type: TransferMessageKind.Start, id: this.info.id }).catch(
      /** @param cause 发送开始请求的错误。 @returns 无返回值。 */
      (cause: unknown) => this.fail(cause))
  }

  /** @returns 无返回值，释放计时器、接收缓存和数据通道。 */
  dispose(): void {
    if (this.closed) return
    this.closed = true
    clearTimeout(this.timer)
    this.chunks = []
    this.connection.close()
  }

  /** @param value 原始通道数据。 @returns 无返回值，任何不完整或乱序输入都会显式失败。 */
  private handle(value: unknown): void {
    if (this.closed || this.completed) return
    try {
      const message = parseTransferMessage(value)
      if (message.type === TransferMessageKind.File && !this.info) {
        this.info = message.file!
        clearTimeout(this.timer)
        this.events.onFile(this.info)
        return
      }
      if (!this.info || message.id !== this.info.id) throw new Error('收到不属于当前文件的数据。')
      if (message.type === TransferMessageKind.Error || message.type === TransferMessageKind.Cancel) throw new Error(message.message || '发送方已经取消传输。')
      if (!this.started) throw new Error('接收确认前不能传输文件正文。')
      this.refreshTimeout()
      if (message.type === TransferMessageKind.Chunk) {
        const expectedBytes = Math.min(TRANSFER_CHUNK_BYTES, this.info.size - this.receivedBytes)
        if (message.index !== this.nextIndex || message.data!.byteLength !== expectedBytes) throw new Error('文件数据乱序、重复或长度不符合声明。')
        this.chunks.push(message.data!)
        this.receivedBytes += message.data!.byteLength
        this.nextIndex += 1
        this.events.onProgress(this.receivedBytes)
      } else if (message.type === TransferMessageKind.Checkpoint && message.index === this.nextIndex) {
        void this.connection.send({ type: TransferMessageKind.Ack, id: this.info.id, index: this.nextIndex }).catch(
          /** @param cause 发送窗口确认时的错误。 @returns 无返回值。 */
          (cause: unknown) => this.fail(cause))
      } else if (message.type === TransferMessageKind.Complete && this.receivedBytes === this.info.size) {
        clearTimeout(this.timer)
        const blob = new Blob(this.chunks, { type: 'application/octet-stream' })
        this.chunks = []
        this.completed = true
        // 完整文件已可保存，即使最终确认发送失败也不丢弃本地结果。
        this.events.onComplete(blob)
        void this.connection.send({ type: TransferMessageKind.Received, id: this.info.id }).catch(
          /** @param cause 最终确认失败。 @returns 无返回值，保留已完成的本地文件。 */
          (cause: unknown) => this.events.onError(cause instanceof Error ? cause : new Error('文件已接收，但发送端未收到确认。')))
      } else throw new Error('文件尚未完整接收，或消息不符合当前阶段。')
    } catch (cause) { this.fail(cause) }
  }

  /** @returns 无返回值，每次收到有效阶段消息时重置无响应计时器。 */
  private refreshTimeout(): void {
    clearTimeout(this.timer)
    this.timer = setTimeout(
      /** @returns 无返回值。 */
      () => this.fail(new Error('连接长时间没有响应，请保持发送端在线或更换网络重试。')), TRANSFER_IDLE_TIMEOUT_MS)
  }

  /** @param cause 接收、网络或协议错误。 @returns 无返回值，清理未完成内容并报告一次。 */
  private fail(cause: unknown): void {
    if (this.closed || this.completed) return
    this.dispose()
    this.events.onError(cause instanceof Error ? cause : new Error('文件接收失败，请重新连接。'))
  }
}
