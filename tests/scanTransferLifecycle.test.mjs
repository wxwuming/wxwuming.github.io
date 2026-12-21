/** 实时直传生命周期回归：保留已接收文件、隔离信令掉线，并立即取消未完成握手。 */
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { useScanTransfer } from '../src/features/scan-transfer/composables/useScanTransfer.ts'
import { TransferMessageKind } from '../src/features/scan-transfer/protocol/constants.ts'
import { PublicTransferPeer } from '../src/features/scan-transfer/transport/publicPeer.ts'
import { TransferFileInfo, TransferInvite } from '../src/features/scan-transfer/types/protocol.ts'
import { TransferReceiverInput } from '../src/features/scan-transfer/types/state.ts'
import { TransferConnection } from '../src/features/scan-transfer/types/transport.ts'
import { TransferPhase } from '../src/features/scan-transfer/viewConstants.ts'

/** 单个异步回归允许等待的最长时间，单位：毫秒。 */
const TEST_TIMEOUT_MS = 3000

/** 可主动投递远端消息的页面测试通道。 */
class ReceiverConnection extends TransferConnection {
  /** 当前测试无需握手元数据。 */
  metadata = null
  /** 接收回调。 */
  messages = new Set()
  /** 本地关闭标志。 */
  closed = false
  /** @param _message 发送到对端的控制消息。 @returns 入队完成的 Promise。 */
  async send(_message) {}
  /** @param handler 数据回调。 @returns 无返回值。 */
  onMessage(handler) { this.messages.add(handler) }
  /** @param _handler 当前测试不会主动触发的通道错误回调。 @returns 无返回值。 */
  onError(_handler) {}
  /** @param _handler 当前测试不会主动触发的被动关闭回调。 @returns 无返回值。 */
  onClose(_handler) {}
  /** @returns 无返回值。 */
  close() { this.closed = true }
  /** @param message 由外部设备投递的协议消息。 @returns 无返回值。 */
  deliver(message) { for (const handler of this.messages) handler(message) }
}

/** @param context 测试上下文。 @returns 已连接接收页面、真实接收协议与受控信令身份。 */
async function createReceiverFixture(context) {
  const originalWindow = globalThis.window
  globalThis.window = { isSecureContext: true, RTCPeerConnection: Object }
  context.after(
    /** @returns 无返回值，恢复全局浏览器能力声明。 */
    () => { if (originalWindow === undefined) delete globalThis.window; else globalThis.window = originalWindow })
  const connection = new ReceiverConnection()
  let gateway
  context.mock.method(PublicTransferPeer.prototype, 'open',
    /** @returns 模拟公共身份，捕获实际网关事件供网络事件复现。 */
    async function open() { gateway = this; return 'receiver-test' })
  context.mock.method(PublicTransferPeer.prototype, 'dial',
    /** @returns 已打开的受控通道。 */
    async function dial() { return connection })
  let transfer
  const app = createSSRApp({
    /** @returns 空渲染函数；使用真实 Vue setup 注册生命周期，不运行浏览器网络。 */
    setup() {
      transfer = useScanTransfer(new TransferReceiverInput('sender-test', crypto.randomUUID()))
      return renderEmpty
    },
  })
  await renderToString(app)
  await transfer.connectReceiver()
  context.after(
    /** @returns 无返回值，显式停止会话并释放本地结果。 */
    () => transfer.stop())
  const info = new TransferFileInfo(crypto.randomUUID(), '保留结果.txt', 3)
  connection.deliver({ type: TransferMessageKind.File, id: info.id, file: info })
  return { transfer, connection, gateway, info }
}

/** @returns SSR 的空占位内容。 */
function renderEmpty() { return null }

/** 尚未 open 时 close 不发事件，准确模拟 PeerJS 1.5.5 的行为。 */
class PendingDataConnection extends EventEmitter {
  /** 通道是否已经打开。 */
  open = false
  /** 底层 close 被调用的次数。 */
  closeCalls = 0
  /** @returns 无返回值，不伪造未打开连接本来就没有的关闭事件。 */
  close() { this.closeCalls += 1 }
}

/** 支持真实网关逻辑的受控第三方身份。 */
class ControlledPeer extends EventEmitter {
  /** 固定的未完成设备连接。 */
  connection = new PendingDataConnection()
  /** 身份是否被销毁。 */
  destroyed = false
  /** @returns 未打开的设备连接。 */
  connect() { return this.connection }
  /** @returns 无返回值，结束当前身份。 */
  destroy() { this.destroyed = true }
}

test('实时直传：完整接收后发生任意信令结束，文件仍可保存', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const { transfer, connection, gateway, info } = await createReceiverFixture(context)
    transfer.startReceiving()
    connection.deliver({ type: TransferMessageKind.Chunk, id: info.id, index: 0, data: new Uint8Array([1, 2, 3]).buffer })
    connection.deliver({ type: TransferMessageKind.Complete, id: info.id })
    const url = transfer.state.downloadUrl
    assert.equal(transfer.state.phase, TransferPhase.Completed)
    gateway.events.onDisconnected()
    gateway.events.onError(new Error('模拟后续信令失败'))
    assert.equal(transfer.state.phase, TransferPhase.Completed)
    assert.equal(transfer.state.downloadUrl, url)
    assert.equal(transfer.state.info.name, info.name)
    assert.deepEqual(new Uint8Array(await (await fetch(url)).arrayBuffer()), new Uint8Array([1, 2, 3]))
    transfer.stop()
    await assert.rejects(fetch(url))
  })

test('实时直传：信令断开后，已经建立的数据通道仍可继续接收', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const { transfer, connection, gateway, info } = await createReceiverFixture(context)
    transfer.startReceiving()
    gateway.events.onDisconnected()
    assert.equal(transfer.state.phase, TransferPhase.Transferring)
    assert.equal(connection.closed, false)
    connection.deliver({ type: TransferMessageKind.Chunk, id: info.id, index: 0, data: new Uint8Array([4, 5, 6]).buffer })
    connection.deliver({ type: TransferMessageKind.Complete, id: info.id })
    assert.equal(transfer.state.phase, TransferPhase.Completed)
    assert.equal((await fetch(transfer.state.downloadUrl)).status, 200)
  })

test('实时直传：已连接身份的 network 错误被归为信令断开', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const identity = new ControlledPeer()
    let disconnected = 0
    const errors = []
    const gateway = new PublicTransferPeer({
      /** @param connection 入站设备通道。 @returns 无返回值。 */
      onConnection(connection) { connection.close() },
      /** @returns 无返回值。 */
      onDisconnected() { disconnected += 1 },
      /** @param cause 非信令网络错误。 @returns 无返回值。 */
      onError(cause) { errors.push(cause) },
    },
    /** @returns 受控身份，不访问真实公共服务。 */
    () => identity)
    context.after(
      /** @returns 无返回值。 */
      () => gateway.close())
    const opened = gateway.open()
    identity.emit('open', 'test-peer')
    await opened
    identity.emit('error', Object.assign(new Error('network lost'), { type: 'network' }))
    identity.emit('disconnected')
    assert.equal(disconnected, 2)
    assert.deepEqual(errors, [])
    assert.equal(identity.destroyed, false)
  })

test('实时直传：停止未完成握手立即拒绝等待并移除监听器', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const identity = new ControlledPeer()
    const gateway = new PublicTransferPeer({
      /** @param connection 入站通道。 @returns 无返回值。 */
      onConnection(connection) { connection.close() },
      /** @returns 无返回值。 */
      onDisconnected() {},
      /** @param cause 不应出现的网关错误。 @returns 无返回值。 */
      onError(cause) { assert.fail(cause.message) },
    },
    /** @returns 受控第三方身份。 */
    () => identity)
    context.after(
      /** @returns 无返回值。 */
      () => gateway.close())
    const opened = gateway.open()
    identity.emit('open', 'test-peer')
    await opened
    const connecting = gateway.dial(new TransferInvite('sender-test', crypto.randomUUID()))
    gateway.close()
    await assert.rejects(connecting, /配对已经停止/)
    assert.equal(identity.connection.listenerCount('open'), 0)
    assert.equal(identity.connection.listenerCount('close'), 0)
    assert.equal(identity.connection.listenerCount('error'), 0)
    assert.equal(identity.connection.closeCalls, 1)
  })
