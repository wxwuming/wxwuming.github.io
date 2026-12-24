/** 双向配对页面集成：验证反向扫码、原发送流程、确认、取消、结果保留和异步代次隔离。 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { TRANSFER_CHUNK_BYTES, TRANSFER_PROTOCOL_VERSION, TRANSFER_WINDOW_CHUNKS, TransferMessageKind } from '../src/features/scan-transfer/protocol/constants.ts'
import { parseTransferInviteUrl } from '../src/features/scan-transfer/protocol/invite.ts'
import { PublicTransferPeer } from '../src/features/scan-transfer/transport/publicPeer.ts'
import { TransferPeerInput, TransferSessionInput } from '../src/features/scan-transfer/types/session.ts'
import { TransferPhase, TransferRole } from '../src/features/scan-transfer/viewConstants.ts'
import { createMemoryConnections, createTransferPage, waitUntil } from './helpers/scanTransferHarness.mjs'
import { TransferGatewayHarness } from './helpers/scanTransferGateway.mjs'

/** 页面级集成测试允许的最大时长，单位：毫秒。 */
const TEST_TIMEOUT_MS = 5000
/** 跨越一个确认窗口的正文大小，单位：字节。 */
const TEST_FILE_BYTES = TRANSFER_CHUNK_BYTES * (TRANSFER_WINDOW_CHUNKS + 1)
/** 测试内容的循环范围，单位：字节值数量。 */
const TEST_BYTE_RANGE = 251

/** 创建双页面配对且不确认正文。 @param context 测试上下文。 @param hostRole 邀请设备的角色。 @returns 页面、配对、通道及原文件。 */
async function createPairingFixture(context, hostRole = TransferRole.Receiver) {
  const gateway = new TransferGatewayHarness(context)
  const content = Uint8Array.from({ length: TEST_FILE_BYTES },
    /** 生成可逐字节复核的正文。 @param _value 未使用的占位值。 @param index 字节位置。 @returns 测试字节值。 */
    (_value, index) => index % TEST_BYTE_RANGE)
  const file = new File([content], '跨设备 中文.bin')
  const host = await createTransferPage(context, new TransferSessionInput(hostRole))
  if (hostRole === TransferRole.Sender) host.selectFile(file)
  await host.createShare()
  assert.equal(host.state.phase, TransferPhase.Waiting)
  assert.match(host.state.qrDataUrl, /^data:image\/png;base64,/)
  const parsed = parseTransferInviteUrl(host.state.shareUrl, window.location.href)
  const target = new TransferPeerInput(parsed.invite.peerId, parsed.invite.token)
  const client = await createTransferPage(context, new TransferSessionInput(parsed.role, target))
  const sender = hostRole === TransferRole.Sender ? host : client
  const receiver = hostRole === TransferRole.Receiver ? host : client
  if (parsed.role === TransferRole.Sender) client.selectFile(file)
  await client.connectTarget()
  await waitUntil(
    /** 等待对方看到文件声明。 @returns 文件信息是否已到达。 */
    () => receiver.state.info !== null)
  return { gateway, host, sender, receiver, parsed, file, content }
}

for (const hostRole of [TransferRole.Receiver, TransferRole.Sender]) {
  test(hostRole === TransferRole.Receiver ? '双向快传：电脑邀请手机发送，确认前无正文，跨窗口文件完整送达' : '双向快传：原发送邀请继续支持电脑互传，确认前无正文，文件完整送达', { timeout: TEST_TIMEOUT_MS },
    /** 验证两个配对方向均复用完整收发协议。 @param context 测试上下文。 @returns 验证完成的 Promise。 */
    async (context) => {
      const { gateway, sender, receiver, content } = await createPairingFixture(context, hostRole)
      assert.equal(sender.state.phase, TransferPhase.Connected)
      assert.equal(receiver.state.phase, TransferPhase.Connected)
      assert.equal(receiver.state.downloadUrl, '')
      const pair = gateway.connections[0]
      const sendingChannel = hostRole === TransferRole.Receiver ? pair.sending : pair.receiving
      assert.deepEqual(sendingChannel.sent.map(
        /** 读取已发送消息种类。 @param message 协议消息。 @returns 消息种类。 */
        (message) => message.type), [TransferMessageKind.File])
      receiver.startReceiving()
      await waitUntil(
        /** 等待完整接收和最终发送确认。 @returns 两端是否均完成。 */
        () => receiver.state.phase === TransferPhase.Completed
          && sender.state.phase === (hostRole === TransferRole.Sender ? TransferPhase.Waiting : TransferPhase.Completed))
      assert.deepEqual(new Uint8Array(await (await fetch(receiver.state.downloadUrl)).arrayBuffer()), content)
      assert.equal(sender.state.transferredBytes, content.byteLength)
      assert.equal(receiver.state.transferredBytes, content.byteLength)
      assert.equal(sender.state.error, '')
      assert.equal(receiver.state.error, '')
    })
}

test('双向快传：接收端取消，发送端明确失败且没有可保存的残缺文件', { timeout: TEST_TIMEOUT_MS },
  /** 验证确认前取消的资源释放。 @param context 测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const { receiver, sender } = await createPairingFixture(context)
    receiver.stop()
    assert.equal(receiver.state.phase, TransferPhase.Closed)
    assert.equal(receiver.state.shareUrl, '')
    assert.equal(receiver.state.downloadUrl, '')
    assert.equal(sender.state.phase, TransferPhase.Failed)
    assert.ok(sender.state.error)
  })

test('双向快传：错误凭证与第二个连接不能占用或覆盖当前接收', { timeout: TEST_TIMEOUT_MS },
  /** 验证单连接边界与配对凭证。 @param context 测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const { gateway, host, parsed, file, sender } = await createPairingFixture(context)
    const info = host.state.info
    for (const token of [crypto.randomUUID(), parsed.invite.token]) {
      const another = await createTransferPage(context, new TransferSessionInput(TransferRole.Sender, new TransferPeerInput(parsed.invite.peerId, token)))
      another.selectFile(new File(['另一个文件'], '另一个.txt'))
      await another.connectTarget()
      assert.equal(another.state.phase, TransferPhase.Failed)
      assert.equal(host.state.info.id, info.id)
      assert.equal(host.state.phase, TransferPhase.Connected)
    }
    assert.equal(sender.state.info.name, file.name)
    assert.ok(gateway.connections.slice(1).every(
      /** 检查额外连接被关闭。 @param pair 成对通道。 @returns 两端是否均关闭。 */
      (pair) => pair.sending.closed && pair.receiving.closed))
  })

test('双向快传：信令断开仍可完成，完整结果保留到用户开始下一次接收', { timeout: TEST_TIMEOUT_MS },
  /** 验证断线隔离与下一次接收的显式结果释放。 @param context 测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const { host, sender, gateway, parsed, content } = await createPairingFixture(context)
    const originalInvite = host.state.shareUrl
    host.startReceiving()
    const hostGateway = gateway.gateways.get(parsed.invite.peerId)
    hostGateway.events.onDisconnected()
    assert.equal(host.state.phase, TransferPhase.Transferring)
    assert.equal(host.state.shareUrl, '')
    await waitUntil(
      /** 等待双方传输完成。 @returns 两端是否均完成。 */
      () => host.state.phase === TransferPhase.Completed && sender.state.phase === TransferPhase.Completed)
    const downloadUrl = host.state.downloadUrl
    hostGateway.events.onError(new Error('后续公共服务错误'))
    assert.equal(host.state.downloadUrl, downloadUrl)
    assert.deepEqual(new Uint8Array(await (await fetch(downloadUrl)).arrayBuffer()), content)
    await host.createShare()
    assert.equal(host.state.phase, TransferPhase.Waiting)
    assert.notEqual(host.state.shareUrl, originalInvite)
    assert.equal(host.state.downloadUrl, '')
    assert.equal(host.state.info, null)
    await assert.rejects(fetch(downloadUrl))
  })

test('双向快传：接收完成后拒绝新连接，不覆盖尚未保存的结果', { timeout: TEST_TIMEOUT_MS },
  /** 验证同一邀请只保留一个接收结果。 @param context 测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const { host, sender, parsed } = await createPairingFixture(context)
    host.startReceiving()
    await waitUntil(
      /** 等待结果就绪。 @returns 两端是否均完成。 */
      () => host.state.phase === TransferPhase.Completed && sender.state.phase === TransferPhase.Completed)
    const downloadUrl = host.state.downloadUrl
    const another = await createTransferPage(context, new TransferSessionInput(TransferRole.Sender, new TransferPeerInput(parsed.invite.peerId, parsed.invite.token)))
    another.selectFile(new File(['新的内容'], '新文件.txt'))
    await another.connectTarget()
    assert.equal(another.state.phase, TransferPhase.Failed)
    assert.equal(host.state.phase, TransferPhase.Completed)
    assert.equal(host.state.downloadUrl, downloadUrl)
  })

test('双向快传：停止等待后，迟到的身份创建不能恢复邀请', { timeout: TEST_TIMEOUT_MS },
  /** 验证异步身份创建的代次隔离。 @param context 测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    new TransferGatewayHarness(context)
    const pending = Promise.withResolvers()
    context.mock.method(PublicTransferPeer.prototype, 'open',
      /** 暂扣身份创建结果。 @returns 待测试释放的身份 Promise。 */
      () => pending.promise)
    const host = await createTransferPage(context, new TransferSessionInput(TransferRole.Receiver))
    const sharing = host.createShare()
    assert.equal(host.state.phase, TransferPhase.Connecting)
    host.stop()
    pending.resolve('late-receiver')
    await sharing
    assert.equal(host.state.phase, TransferPhase.Closed)
    assert.equal(host.state.shareUrl, '')
    assert.equal(host.state.qrDataUrl, '')
  })

test('双向快传：停止发送后，迟到的设备连接被关闭且不发送声明', { timeout: TEST_TIMEOUT_MS },
  /** 验证未完成连接的代次隔离。 @param context 测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    new TransferGatewayHarness(context)
    const pending = Promise.withResolvers()
    let dialing = false
    context.mock.method(PublicTransferPeer.prototype, 'dial',
      /** 暂扣设备连接结果。 @returns 待测试释放的通道 Promise。 */
      () => { dialing = true; return pending.promise })
    const sender = await createTransferPage(context, new TransferSessionInput(TransferRole.Sender, new TransferPeerInput('receiver-test', crypto.randomUUID())))
    sender.selectFile(new File(['停止后不发送'], '取消.txt'))
    const connecting = sender.connectTarget()
    await waitUntil(
      /** 等待进入设备连接阶段。 @returns 是否已开始连接。 */
      () => dialing)
    sender.stop()
    const pair = createMemoryConnections()
    pending.resolve(pair.sending)
    await connecting
    assert.equal(sender.state.phase, TransferPhase.Closed)
    assert.equal(pair.sending.closed, true)
    assert.deepEqual(pair.sending.sent, [])
  })

test('双向快传：空闲接收会话拒绝错误凭证，合法连接仍可进入', { timeout: TEST_TIMEOUT_MS },
  /** 验证非法配对不会占用等待中的接收端。 @param context 测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    new TransferGatewayHarness(context)
    const host = await createTransferPage(context, new TransferSessionInput(TransferRole.Receiver))
    await host.createShare()
    const parsed = parseTransferInviteUrl(host.state.shareUrl, window.location.href)
    const wrong = await createTransferPage(context, new TransferSessionInput(TransferRole.Sender, new TransferPeerInput(parsed.invite.peerId, crypto.randomUUID())))
    wrong.selectFile(new File(['非法连接'], '非法.txt'))
    await wrong.connectTarget()
    assert.equal(wrong.state.phase, TransferPhase.Failed)
    assert.equal(host.state.phase, TransferPhase.Waiting)
    assert.equal(host.state.info, null)
    const valid = await createTransferPage(context, new TransferSessionInput(TransferRole.Sender, new TransferPeerInput(parsed.invite.peerId, parsed.invite.token)))
    valid.selectFile(new File(['合法连接'], '合法.txt'))
    await valid.connectTarget()
    await waitUntil(
      /** 等待合法文件声明。 @returns 文件信息是否就绪。 */
      () => host.state.info !== null)
    assert.equal(host.state.info.name, '合法.txt')
    assert.equal(valid.state.phase, TransferPhase.Connected)
  })

test('双向快传：缺失或多值配对参数显式失败，不创建公共身份', { timeout: TEST_TIMEOUT_MS },
  /** 验证无效路由输入在联网前被拒绝。 @param context 测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const gateway = new TransferGatewayHarness(context)
    for (const target of [new TransferPeerInput(undefined, undefined), new TransferPeerInput(['receiver-a', 'receiver-b'], crypto.randomUUID())]) {
      const sender = await createTransferPage(context, new TransferSessionInput(TransferRole.Sender, target))
      sender.selectFile(new File(['测试'], '测试.txt'))
      await sender.connectTarget()
      assert.equal(sender.state.phase, TransferPhase.Failed)
      assert.ok(sender.state.error)
    }
    assert.equal(gateway.gateways.size, 0)
  })

test('双向快传：公共配对断开后，迟到的入站连接不能重新占用页面', { timeout: TEST_TIMEOUT_MS },
  /** 验证失效邀请不再接受新连接。 @param context 测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const gateway = new TransferGatewayHarness(context)
    const host = await createTransferPage(context, new TransferSessionInput(TransferRole.Receiver))
    await host.createShare()
    const parsed = parseTransferInviteUrl(host.state.shareUrl, window.location.href)
    const identity = gateway.gateways.get(parsed.invite.peerId)
    identity.events.onDisconnected()
    const pair = createMemoryConnections()
    pair.receiving.metadata = { version: TRANSFER_PROTOCOL_VERSION, token: parsed.invite.token }
    identity.events.onConnection(pair.receiving)
    assert.equal(pair.sending.closed, true)
    assert.equal(host.state.phase, TransferPhase.Failed)
    assert.equal(host.state.info, null)
    assert.equal(host.state.shareUrl, '')
  })
