/** 一个发送窗口的确认等待器，统一管理超时与释放。 */
import { TRANSFER_IDLE_TIMEOUT_MS, type TransferMessageKind } from './constants.ts'
import type { TransferErrorHandler, TransferVoidHandler } from '../types/transport.ts'

/** 有且仅有一个待确认窗口，避免无限排队占用内存。 */
export class TransferPending {
  /** 预期收到的消息种类。 */
  readonly kind: TransferMessageKind
  /** 预期确认的数据块数量。 */
  readonly index: number
  /** 消费者等待的确认结果。 */
  readonly promise: Promise<void>
  /** 完成 Promise 的内部回调。 */
  private resolvePromise!: TransferVoidHandler
  /** 拒绝 Promise 的内部回调。 */
  private rejectPromise!: TransferErrorHandler
  /** 确认窗口的超时句柄。 */
  private readonly timer: ReturnType<typeof setTimeout>
  /** @param kind 预期确认种类。 @param index 预期数据块数量。 @returns 确认等待器实例。 */
  constructor(kind: TransferMessageKind, index: number) {
    this.kind = kind
    this.index = index
    this.promise = new Promise(
      /** @param resolve 确认成功回调。 @param reject 确认失败回调。 @returns 无返回值。 */
      (resolve, reject) => { this.resolvePromise = resolve; this.rejectPromise = reject })
    // 消费者可能仍在读取本地数据块；原 Promise 仍会向 await 抛错，提前注册处理避免未处理拒绝。
    void this.promise.catch(
      /** @returns 无返回值；错误由原 Promise 的消费者报告。 */
      () => undefined)
    this.timer = setTimeout(
      /** @returns 无返回值，明确报告远端确认超时。 */
      () => this.reject(new Error('对端响应超时，请保持双方页面打开并检查网络。')), TRANSFER_IDLE_TIMEOUT_MS)
  }
  /** @returns 无返回值，完成当前窗口并清除超时。 */
  resolve(): void { clearTimeout(this.timer); this.resolvePromise() }
  /** @param cause 窗口失败原因。 @returns 无返回值，拒绝当前窗口并清除超时。 */
  reject(cause: Error): void { clearTimeout(this.timer); this.rejectPromise(cause) }
}
