/** 发送会话：按窗口读取本地文件，等待接收确认后推进，避免把整文件排入网络队列。 */
import { TRANSFER_ACCEPT_TIMEOUT_MS, TRANSFER_CHUNK_BYTES, TRANSFER_WINDOW_CHUNKS, TransferMessageKind } from './constants.ts'
import { TransferPending } from './pending.ts'
import { parseTransferFileInfo, parseTransferMessage } from './validation.ts'
import { TransferFileInfo } from '../types/protocol.ts'
import type { TransferConnection, TransferSenderEvents } from '../types/transport.ts'

/** 一个文件、一个接收者的发送状态机。 */
export class TransferSenderSession {
  /** 当前对端可看到的文件描述。 */
  readonly info: TransferFileInfo
  /** 提供内容的浏览器文件。 */
  private readonly file: File
  /** 已经打开的数据通道。 */
  private readonly connection: TransferConnection
  /** 界面状态回调。 */
  private readonly events: TransferSenderEvents
  /** 当前待确认的窗口。 */
  private pending: TransferPending | null = null
  /** 等待接收方确认文件的超时。 */
  private acceptTimer: ReturnType<typeof setTimeout> | undefined
  /** 是否已经开始发送正文。 */
  private started = false
  /** 是否已经关闭当前会话。 */
  private closed = false
  /** 是否收到完整文件的最终确认。 */
  private completed = false

  /** @param connection 有序可靠通道。 @param file 用户选择的文件。 @param events 界面事件。 @returns 发送会话实例。 */
  constructor(connection: TransferConnection, file: File, events: TransferSenderEvents) {
    this.connection = connection
    this.file = file
    this.events = events
    this.info = parseTransferFileInfo(new TransferFileInfo(crypto.randomUUID(), file.name, file.size))
    connection.onMessage(
      /** @param value 未验证的消息。 @returns 无返回值。 */
      (value) => this.handle(value))
    connection.onError(
      /** @param cause 通道错误。 @returns 无返回值。 */
      (cause) => this.fail(cause))
    connection.onClose(
      /** @returns 无返回值，完成前断开必须报告。 */
      () => { if (!this.completed) this.fail(new Error('接收端已断开或取消，请重新扫码连接。')) })
  }

  /** @returns 文件声明发送完成的 Promise，等待接收方主动开始。 */
  async announce(): Promise<void> {
    this.acceptTimer = setTimeout(
      /** @returns 无返回值。 */
      () => this.fail(new Error('接收方长时间未确认，连接已释放，请重新扫码。')), TRANSFER_ACCEPT_TIMEOUT_MS)
    try { await this.connection.send({ type: TransferMessageKind.File, id: this.info.id, file: this.info }) }
    catch (cause) { this.fail(cause) }
  }

  /** @returns 无返回值，释放读取、确认计时器与通道。 */
  dispose(): void {
    this.closed = true
    clearTimeout(this.acceptTimer)
    this.pending?.reject(new Error('当前传输已经停止。'))
    this.pending = null
    this.connection.close()
  }

  /** @param value 原始通道消息。 @returns 无返回值，非法阶段或消息立即终止会话。 */
  private handle(value: unknown): void {
    if (this.closed || this.completed) return
    try {
      const message = parseTransferMessage(value)
      if (message.id !== this.info.id) throw new Error('收到不属于当前文件的消息。')
      if (message.type === TransferMessageKind.Cancel) {
        this.dispose()
        this.events.onCancel()
      } else if (message.type === TransferMessageKind.Start && !this.started) {
        this.started = true
        clearTimeout(this.acceptTimer)
        void this.transmit()
      } else if (this.started && this.pending && message.type === this.pending.kind
        && (message.type === TransferMessageKind.Received || message.index === this.pending.index)) {
        if (message.type === TransferMessageKind.Ack) this.events.onProgress(Math.min(this.file.size, this.pending.index * TRANSFER_CHUNK_BYTES))
        this.pending.resolve()
      } else if (message.type === TransferMessageKind.Error) {
        throw new Error(message.message)
      } else throw new Error('接收方返回了不符合当前阶段的确认。')
    } catch (cause) { this.fail(cause) }
  }

  /** @returns 所有窗口与最终接收确认完成的 Promise。 */
  private async transmit(): Promise<void> {
    try {
      this.events.onStart()
      const count = Math.ceil(this.file.size / TRANSFER_CHUNK_BYTES)
      let index = 0
      while (index < count) {
        const end = Math.min(count, index + TRANSFER_WINDOW_CHUNKS)
        const pending = new TransferPending(TransferMessageKind.Ack, end)
        this.pending = pending
        while (index < end) {
          if (this.closed) return
          const offset = index * TRANSFER_CHUNK_BYTES
          const data = await this.file.slice(offset, offset + TRANSFER_CHUNK_BYTES).arrayBuffer()
          if (this.closed) return
          await this.connection.send({ type: TransferMessageKind.Chunk, id: this.info.id, index, data })
          index += 1
        }
        await this.connection.send({ type: TransferMessageKind.Checkpoint, id: this.info.id, index })
        await pending.promise
        this.pending = null
      }
      if (this.closed) return
      const pending = new TransferPending(TransferMessageKind.Received, count)
      this.pending = pending
      await this.connection.send({ type: TransferMessageKind.Complete, id: this.info.id })
      await pending.promise
      this.pending = null
      if (this.closed) return
      this.completed = true
      this.events.onProgress(this.file.size)
      this.events.onComplete()
    } catch (cause) { this.fail(cause) }
  }

  /** @param cause 通道、读取或协议异常。 @returns 无返回值，错误仅报告一次。 */
  private fail(cause: unknown): void {
    if (this.closed || this.completed) return
    this.dispose()
    this.events.onError(cause instanceof Error ? cause : new Error('文件发送失败，请重新连接。'))
  }
}
