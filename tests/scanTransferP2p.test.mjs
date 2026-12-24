/** 浏览器直传协议集成验证：使用成对可靠通道覆盖正文、确认窗口、取消与非法输入。 */
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { setImmediate as nextTurn } from 'node:timers/promises'
import test from 'node:test'
import { pack, unpack } from 'peerjs-js-binarypack'
import { TRANSFER_CHUNK_BYTES, TRANSFER_IDLE_TIMEOUT_MS, TRANSFER_PROTOCOL_VERSION, TRANSFER_WINDOW_CHUNKS, LARGE_TRANSFER_WARNING_BYTES, MAX_TRANSFER_BYTES, TransferMessageKind } from '../src/features/scan-transfer/protocol/constants.ts'
import { createTransferInviteUrl } from '../src/features/scan-transfer/protocol/invite.ts'
import { TransferReceiverSession } from '../src/features/scan-transfer/protocol/receiver.ts'
import { TransferSenderSession } from '../src/features/scan-transfer/protocol/sender.ts'
import { PeerTransferConnection } from '../src/features/scan-transfer/transport/peerConnection.ts'
import { matchesTransferInvite, parseTransferFileInfo, parseTransferInvite, parseTransferMessage } from '../src/features/scan-transfer/protocol/validation.ts'
import { TransferConnection } from '../src/features/scan-transfer/types/transport.ts'

/** 测试异步通道状态的最大事件循环轮数。 */
const TEST_MAX_EVENT_TURNS = 100
/** 等待完整测试的上限，单位：毫秒。 */
const TEST_TIMEOUT_MS = 5000
/** 超过一个确认窗口的测试文件大小，单位：字节。 */
const TEST_FILE_BYTES = TRANSFER_CHUNK_BYTES * (TRANSFER_WINDOW_CHUNKS + 3) + 7

/** 通过结构化克隆异步投递消息的可靠通道，不模拟协议内部行为。 */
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
  /** @param message 发往另一端的消息。 @returns 消息入队完成的 Promise。 */
  async send(message) {
    if (this.closed) throw new Error('通道已经关闭。')
    this.sent.push(message)
    if (this.holdAcks && message.type === TransferMessageKind.Ack) return
    const copied = structuredClone(message)
    queueMicrotask(
      /** @returns 无返回值，以异步消息事件投递克隆后的数据。 */
      () => { if (!this.remote.closed) for (const handler of this.remote.messages) handler(copied) })
  }
  /** @param handler 消息处理器。 @returns 无返回值。 */
  onMessage(handler) { this.messages.add(handler) }
  /** @param handler 错误处理器。 @returns 无返回值。 */
  onError(handler) { this.errors.add(handler) }
  /** @param handler 关闭处理器。 @returns 无返回值。 */
  onClose(handler) { this.closures.add(handler) }
  /** @returns 无返回值，本地关闭同时通知对端。 */
  close() {
    if (this.closed) return
    this.closed = true
    if (!this.remote.closed) {
      this.remote.closed = true
      for (const handler of this.remote.closures) handler()
    }
  }
}

/** PeerJS 1.5.5 binary 连接的等效实现：超长消息经内部分块重装后以 Uint8Array 解码。 */
class PeerJsDataConnection extends EventEmitter {
  /** 通道是否打开。 */
  open = true
  /** 接入时的元数据。 */
  metadata = null
  /** 对端通道。 */
  remote = null
  /** @param message 发往对端的协议消息。 @returns 消息入队完成的 Promise。 */
  async send(message) {
    if (!this.open || !this.remote?.open) throw new Error('通道已经关闭。')
    const delivered = emulatePeerJsBinary(message)
    queueMicrotask(
      /** @returns 无返回值，把 PeerJS 解码结果投递给对端。 */
      () => { if (this.remote.open) this.remote.emit('data', delivered) })
  }
  /** @returns 无返回值，关闭本端并通知对端。 */
  close() {
    if (!this.open) return
    this.open = false
    if (this.remote?.open) {
      this.remote.open = false
      this.remote.emit('close')
    }
  }
}

/** @param message 协议消息。 @returns 模拟 PeerJS binary 序列化与分块解码后的消息。 */
function emulatePeerJsBinary(message) {
  const packed = pack(message)
  const chunkedMTU = 16300
  if (packed.byteLength <= chunkedMTU) return unpack(packed)
  const chunks = []
  for (let offset = 0; offset < packed.byteLength; offset += chunkedMTU) {
    chunks.push(new Uint8Array(packed.slice(offset, offset + chunkedMTU)))
  }
  const joined = new Uint8Array(packed.byteLength)
  let position = 0
  for (const chunk of chunks) {
    joined.set(chunk, position)
    position += chunk.byteLength
  }
  return unpack(joined)
}

/** @returns 使用真实 PeerJS 适配器包装的一对数据连接。 */
function createPeerJsConnections() {
  const sendingRaw = new PeerJsDataConnection()
  const receivingRaw = new PeerJsDataConnection()
  sendingRaw.remote = receivingRaw
  receivingRaw.remote = sendingRaw
  return { sending: new PeerTransferConnection(sendingRaw), receiving: new PeerTransferConnection(receivingRaw) }
}

/** @returns 一对通过内存消息异步投递的连接。 */
function createMemoryConnections() {
  const sending = new MemoryConnection()
  const receiving = new MemoryConnection()
  sending.remote = receiving
  receiving.remote = sending
  return { sending, receiving }
}

/** @param context 当前测试上下文。 @param bytes 文件字节数。 @param createConnections 连接创建函数。 @returns 两个真实协议会话和完成结果。 */
async function createFixture(context, bytes = TEST_FILE_BYTES, createConnections = createMemoryConnections) {
  const { sending, receiving } = createConnections()
  const content = Uint8Array.from({ length: bytes },
    /** @param _unused 未使用的数组占位值。 @param index 字节下标。 @returns 可复核的原始字节。 */
    (_unused, index) => index % 251)
  const file = new File([content], '中文 文件.bin')
  const announced = Promise.withResolvers()
  const sent = Promise.withResolvers()
  const received = Promise.withResolvers()
  // 失败场景会在稍后断言原 Promise 的拒绝，提前注册消费者防止事件循环报告未处理拒绝。
  void sent.promise.catch(
    /** @returns 无返回值，实际错误由测试对原 Promise 进行断言。 */
    () => undefined)
  void received.promise.catch(
    /** @returns 无返回值，实际错误由测试对原 Promise 进行断言。 */
    () => undefined)
  const progress = []
  const sender = new TransferSenderSession(sending, file, {
    /** @returns 无返回值。 */
    onStart() {},
    /** @param count 对端确认的字节数。 @returns 无返回值。 */
    onProgress(count) { progress.push(count) },
    /** @returns 无返回值。 */
    onComplete() { sent.resolve() },
    /** @returns 无返回值。 */
    onCancel() { sent.reject(new Error('对端取消。')) },
    /** @param cause 发送失败。 @returns 无返回值。 */
    onError(cause) { sent.reject(cause) },
  })
  const receiver = new TransferReceiverSession(receiving, {
    /** @param info 文件声明。 @returns 无返回值。 */
    onFile(info) { announced.resolve(info) },
    /** @param _count 已接收字节数。 @returns 无返回值。 */
    onProgress(_count) {},
    /** @param blob 完整接收结果。 @returns 无返回值。 */
    onComplete(blob) { received.resolve(blob) },
    /** @param cause 接收失败。 @returns 无返回值。 */
    onError(cause) { received.reject(cause) },
  })
  context.after(
    /** @returns 无返回值，测试成功和失败路径都释放会话。 */
    () => { sender.dispose(); receiver.dispose() })
  await sender.announce()
  const info = await announced.promise
  return { sending, receiving, sender, receiver, content, info, sent: sent.promise, received: received.promise, progress }
}

/** @param predicate 等待的外部可观察条件。 @returns 条件成立时结束的 Promise。 */
async function waitUntil(predicate) {
  for (let turn = 0; turn < TEST_MAX_EVENT_TURNS; turn += 1) {
    if (predicate()) return
    await nextTurn()
  }
  assert.ok(predicate(), '异步通道未达到预期状态')
}

test('实时直传：接收者确认前没有正文，跨窗口传输的中文文件逐字节一致', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await createFixture(context)
    assert.equal(fixture.sending.sent.length, 1)
    assert.equal(fixture.info.name, '中文 文件.bin')
    fixture.receiver.start()
    const blob = await fixture.received
    await fixture.sent
    assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), fixture.content)
    assert.equal(blob.type, 'application/octet-stream')
    assert.equal(fixture.progress.at(-1), fixture.content.length)
    assert.ok(fixture.receiving.sent.some(
      /** @param message 接收端消息。 @returns 是否存在窗口确认。 */
      (message) => message.type === TransferMessageKind.Ack))
  })

test('实时直传：PeerJS 分块重装后以 Uint8Array 解码的大数据块仍可完整接收', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await createFixture(context, TRANSFER_CHUNK_BYTES * 2 + 7, createPeerJsConnections)
    fixture.receiver.start()
    const blob = await fixture.received
    await fixture.sent
    assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), fixture.content)
  })

test('实时直传：零字节文件也需要最终确认并得到可保存结果', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await createFixture(context, 0)
    fixture.receiver.start()
    assert.equal((await fixture.received).size, 0)
    await fixture.sent
    assert.ok(!fixture.sending.sent.some(
      /** @param message 发送端消息。 @returns 是否是正文消息。 */
      (message) => message.type === TransferMessageKind.Chunk))
  })

test('实时直传：对端不确认时，最多发送一个窗口且进度不会假报完成', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await createFixture(context)
    fixture.receiving.holdAcks = true
    fixture.receiver.start()
    await waitUntil(
      /** @returns 是否已经发出窗口末尾确认请求。 */
      () => fixture.sending.sent.some(
        /** @param message 发送端消息。 @returns 是否为窗口确认请求。 */
        (message) => message.type === TransferMessageKind.Checkpoint))
    await nextTurn()
    assert.equal(fixture.sending.sent.filter(
      /** @param message 发送端消息。 @returns 是否为正文块。 */
      (message) => message.type === TransferMessageKind.Chunk).length, TRANSFER_WINDOW_CHUNKS)
    assert.deepEqual(fixture.progress, [])
    fixture.receiver.dispose()
    await assert.rejects(fixture.sent, /断开|取消/)
  })

test('实时直传：错误的块序号或提前正文不会生成残缺下载', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await createFixture(context)
    await fixture.sending.send({ type: TransferMessageKind.Chunk, id: fixture.info.id, index: 1, data: new ArrayBuffer(1) })
    await assert.rejects(fixture.received, /确认前/)
  })

test('实时直传：用户确认后仍拒绝乱序的正文数据块', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await createFixture(context)
    fixture.receiver.start()
    await fixture.sending.send({ type: TransferMessageKind.Chunk, id: fixture.info.id, index: 1, data: new ArrayBuffer(TRANSFER_CHUNK_BYTES) })
    await assert.rejects(fixture.received, /乱序|长度/)
  })

test('实时直传：未收到完整正文时拒绝完成消息', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await createFixture(context)
    fixture.receiver.start()
    await fixture.sending.send({ type: TransferMessageKind.Complete, id: fixture.info.id })
    await assert.rejects(fixture.received, /完整接收/)
  })

test('实时直传：待确认窗口超时后会明确失败并关闭连接', { timeout: TEST_TIMEOUT_MS },
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    context.mock.timers.enable({ apis: ['setTimeout'] })
    const fixture = await createFixture(context)
    fixture.receiving.holdAcks = true
    fixture.receiver.start()
    await waitUntil(
      /** @returns 是否已发出确认请求。 */
      () => fixture.sending.sent.some(
        /** @param message 已发送消息。 @returns 是否为窗口确认请求。 */
        (message) => message.type === TransferMessageKind.Checkpoint))
    context.mock.timers.tick(TRANSFER_IDLE_TIMEOUT_MS)
    await assert.rejects(fixture.sent, /超时|断开/)
    assert.equal(fixture.sending.closed, true)
  })

test('实时直传：非法容量、目录文件名、未知消息和错误配对凭证被拒绝',
  /** @returns 无返回值。 */
  () => {
    const id = crypto.randomUUID()
    assert.equal(parseTransferFileInfo({ id, name: 'large-file.bin', size: LARGE_TRANSFER_WARNING_BYTES + 1 }).size, LARGE_TRANSFER_WARNING_BYTES + 1)
    assert.equal(parseTransferFileInfo({ id, name: 'limit-file.bin', size: MAX_TRANSFER_BYTES }).size, MAX_TRANSFER_BYTES)
    assert.throws(
      /** @returns 超限文件的解析结果，预期抛错。 */
      () => parseTransferFileInfo({ id, name: 'file', size: MAX_TRANSFER_BYTES + 1 }), /文件声明/)
    assert.throws(
      /** @returns 含目录文件名的解析结果，预期抛错。 */
      () => parseTransferFileInfo({ id, name: '../file', size: 0 }), /文件名/)
    assert.throws(
      /** @returns 未知消息的解析结果，预期抛错。 */
      () => parseTransferMessage({ type: 'unknown', id }), /未知/)
    assert.throws(
      /** @returns 无效配对地址的解析结果，预期抛错。 */
      () => parseTransferInvite('peer', 'invalid'), /链接/)
    assert.equal(matchesTransferInvite({ version: TRANSFER_PROTOCOL_VERSION, token: id }, id), true)
    assert.equal(matchesTransferInvite({ version: TRANSFER_PROTOCOL_VERSION, token: crypto.randomUUID() }, id), false)
    assert.equal(matchesTransferInvite({ version: 0, token: id }, id), false)
  })

test('实时直传：接收链接保留独立项目路径，并将配对信息置于哈希路由',
  /** @returns 无返回值。 */
  () => {
    const invite = parseTransferInvite('peer-id', crypto.randomUUID())
    const url = new URL(createTransferInviteUrl('https://example.github.io/scan-transfer/?old=value#/receive?receive=old&key=old', invite))
    assert.equal(url.pathname, '/scan-transfer/')
    assert.equal(url.search, '')
    assert.ok(url.hash.startsWith('#/receive?receive=peer-id&key='))
  })
