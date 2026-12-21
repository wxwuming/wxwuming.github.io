/** PeerJS 数据连接适配器：把第三方事件和异步编码收敛到内部可靠通道接口。 */
import type { DataConnection } from 'peerjs'
import type { TransferMessage } from '../types/protocol.ts'
import { TransferConnection, type TransferErrorHandler, type TransferMessageHandler, type TransferVoidHandler } from '../types/transport.ts'

/** 已打开的 PeerJS 数据连接，不在 Vue 响应式系统中代理。 */
export class PeerTransferConnection extends TransferConnection {
  /** 原始连接上的配对信息。 */
  readonly metadata: unknown
  /** PeerJS 的底层数据连接。 */
  private readonly connection: DataConnection
  /** 消息消费者集合。 */
  private readonly messageHandlers = new Set<TransferMessageHandler>()
  /** 错误消费者集合。 */
  private readonly errorHandlers = new Set<TransferErrorHandler>()
  /** 关闭消费者集合。 */
  private readonly closeHandlers = new Set<TransferVoidHandler>()
  /** 连接是否已关闭。 */
  private closed = false
  /** @param connection 已完成 open 的 PeerJS 连接。 @returns 通道适配器实例。 */
  constructor(connection: DataConnection) {
    super()
    this.connection = connection
    this.metadata = connection.metadata
    connection.on('data', this.handleData)
    connection.on('error', this.handleError)
    connection.on('close', this.handleClose)
  }
  /** @param message 协议消息。 @returns 编码与入队完成的 Promise。 */
  async send(message: TransferMessage): Promise<void> {
    if (this.closed || !this.connection.open) throw new Error('设备连接已经断开，请重新扫码。')
    await this.connection.send(message)
  }
  /** @param handler 消息回调。 @returns 无返回值。 */
  onMessage(handler: TransferMessageHandler): void { this.messageHandlers.add(handler) }
  /** @param handler 错误回调。 @returns 无返回值。 */
  onError(handler: TransferErrorHandler): void { this.errorHandlers.add(handler) }
  /** @param handler 关闭回调。 @returns 无返回值。 */
  onClose(handler: TransferVoidHandler): void { this.closeHandlers.add(handler) }
  /** @returns 无返回值，主动关闭时不再向本地报告被动断开。 */
  close(): void {
    if (this.closed) return
    this.closed = true
    this.detach()
    this.connection.close()
  }
  /** @param value PeerJS 解码后的未知数据。 @returns 无返回值。 */
  private readonly handleData = (value: unknown): void => {
    for (const handler of this.messageHandlers) handler(value)
  }
  /** @param cause 底层错误。 @returns 无返回值。 */
  private readonly handleError = (cause: Error): void => {
    for (const handler of this.errorHandlers) handler(cause)
  }
  /** @returns 无返回值，先释放监听器，再通知通道已经断开。 */
  private readonly handleClose = (): void => {
    if (this.closed) return
    this.closed = true
    const handlers = [...this.closeHandlers]
    this.detach()
    for (const handler of handlers) handler()
  }
  /** @returns 无返回值，移除第三方连接监听器并释放所有消费者。 */
  private detach(): void {
    this.connection.off('data', this.handleData)
    this.connection.off('error', this.handleError)
    this.connection.off('close', this.handleClose)
    this.messageHandlers.clear()
    this.errorHandlers.clear()
    this.closeHandlers.clear()
  }
}
