/** 可替换传输通道及会话回调，协议实现不直接依赖 PeerJS。 */
import type { TransferFileInfo, TransferMessage } from './protocol.ts'

/** @param value 未经验证的通道数据。 @returns 无返回值。 */
export type TransferMessageHandler = (value: unknown) => void
/** @param cause 连接或协议错误。 @returns 无返回值。 */
export type TransferErrorHandler = (cause: Error) => void
/** @returns 无返回值。 */
export type TransferVoidHandler = () => void

/** 已经打开的、有序可靠的消息通道。 */
export abstract class TransferConnection {
  /** 建立连接时的配对元数据，不含文件正文。 */
  abstract readonly metadata: unknown
  /** @param message 已构造的协议消息。 @returns 消息入队完成的 Promise。 */
  abstract send(message: TransferMessage): Promise<void>
  /** @param handler 接收消息的回调。 @returns 无返回值。 */
  abstract onMessage(handler: TransferMessageHandler): void
  /** @param handler 连接错误回调。 @returns 无返回值。 */
  abstract onError(handler: TransferErrorHandler): void
  /** @param handler 连接关闭回调。 @returns 无返回值。 */
  abstract onClose(handler: TransferVoidHandler): void
  /** @returns 无返回值，关闭连接并释放监听器。 */
  abstract close(): void
}

/** 发送会话向界面报告的状态。 */
export type TransferSenderEvents = {
  /** @returns 无返回值，接收方已经同意开始。 */
  onStart(): void
  /** @param bytes 对端已确认的字节数。 @returns 无返回值。 */
  onProgress(bytes: number): void
  /** @returns 无返回值，对端已收到完整文件。 */
  onComplete(): void
  /** @returns 无返回值，对端取消了接收。 */
  onCancel(): void
  /** @param cause 传输错误。 @returns 无返回值。 */
  onError(cause: Error): void
}

/** 接收会话向界面报告的状态。 */
export type TransferReceiverEvents = {
  /** @param file 经过校验的文件声明。 @returns 无返回值。 */
  onFile(file: TransferFileInfo): void
  /** @param bytes 已接收的字节数。 @returns 无返回值。 */
  onProgress(bytes: number): void
  /** @param blob 完整的附件正文。 @returns 无返回值。 */
  onComplete(blob: Blob): void
  /** @param cause 连接或协议错误。 @returns 无返回值。 */
  onError(cause: Error): void
}
