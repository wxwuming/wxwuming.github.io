/** 快传测试共用的可靠内存通道、异步等待和真实 Vue 页面上下文工厂。 */
import assert from 'node:assert/strict'
import { setImmediate as nextTurn } from 'node:timers/promises'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { useScanTransfer } from '../../src/features/scan-transfer/composables/useScanTransfer.ts'
import { TransferMessageKind } from '../../src/features/scan-transfer/protocol/constants.ts'
import { TransferConnection } from '../../src/features/scan-transfer/types/transport.ts'

/** 测试异步通道状态的最大事件循环轮数，单位：轮。 */
const TEST_MAX_EVENT_TURNS = 100

/** 通过结构化克隆异步投递消息的可靠通道，不模拟文件协议内部行为。 */
class MemoryConnection extends TransferConnection {
  /** 接入时的元数据。 */
  metadata = null
  /** 另一个端点。 */
  remote = null
  /** 本端发送的消息记录。 */
  sent = []
  /** 是否暂扣 ACK，用于验证发送队列上限。 */
  holdAcks = false
  /** 消息消费者。 */
  messages = new Set()
  /** 错误消费者。 */
  errors = new Set()
  /** 关闭消费者。 */
  closures = new Set()
  /** 当前是否关闭。 */
  closed = false

  /** 异步向对端投递消息。 @param message 协议消息。 @returns 消息入队完成的 Promise。 */
  async send(message) {
    if (this.closed) throw new Error('通道已经关闭。')
    this.sent.push(message)
    if (this.holdAcks && message.type === TransferMessageKind.Ack) return
    const copied = structuredClone(message)
    setImmediate(
      /** 在独立事件任务中投递数据，与浏览器网络事件一致。 @returns 无返回值。 */
      () => { if (!this.remote.closed) for (const handler of this.remote.messages) handler(copied) })
  }
  /** 注册消息处理器。 @param handler 消息处理器。 @returns 无返回值。 */
  onMessage(handler) { this.messages.add(handler) }
  /** 注册错误处理器。 @param handler 错误处理器。 @returns 无返回值。 */
  onError(handler) { this.errors.add(handler) }
  /** 注册关闭处理器。 @param handler 关闭处理器。 @returns 无返回值。 */
  onClose(handler) { this.closures.add(handler) }
  /** 本地关闭同时通知对端。 @returns 无返回值。 */
  close() {
    if (this.closed) return
    this.closed = true
    if (!this.remote.closed) {
      this.remote.closed = true
      for (const handler of this.remote.closures) handler()
    }
  }
}

/** 创建可互通的可靠通道。 @returns 一对通过内存消息异步投递的连接。 */
export function createMemoryConnections() {
  const sending = new MemoryConnection()
  const receiving = new MemoryConnection()
  sending.remote = receiving
  receiving.remote = sending
  return { sending, receiving }
}

/** 等待可观察的异步条件。 @param predicate 等待的条件。 @returns 条件成立时结束的 Promise。 */
export async function waitUntil(predicate) {
  for (let turn = 0; turn < TEST_MAX_EVENT_TURNS; turn += 1) {
    if (predicate()) return
    await nextTurn()
  }
  assert.ok(predicate(), '异步通道未达到预期状态')
}

/** 创建使用真实组合式状态的 Vue 页面，并注册资源清理。 @param context 测试上下文。 @param input 会话角色与连接目标。 @returns 页面状态和操作。 */
export async function createTransferPage(context, input) {
  let transfer
  const app = createSSRApp({
    /** 在真实 setup 中注册生命周期，不启动浏览器网络。 @returns 空渲染函数。 */
    setup() {
      transfer = useScanTransfer(input)
      return renderEmpty
    },
  })
  await renderToString(app)
  context.after(
    /** 结束页面并释放协议和 Blob URL。 @returns 无返回值。 */
    () => transfer.stop())
  return transfer
}

/** 提供 SSR 的空占位内容。 @returns 空虚拟节点。 */
function renderEmpty() { return null }
