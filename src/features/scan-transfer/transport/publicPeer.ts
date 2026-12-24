/** 公共 PeerJS 网关：使用官方默认信令与 ICE 配置，不需要个人服务器或 API 密钥。 */
import Peer, { type DataConnection } from 'peerjs'
import { TRANSFER_CONNECT_TIMEOUT_MS, TRANSFER_PROTOCOL_VERSION } from '../protocol/constants.ts'
import type { TransferInvite } from '../types/protocol.ts'
import type { PublicTransferPeerEvents, PublicTransferPeerFactory } from '../types/peer.ts'
import type { TransferConnection, TransferErrorHandler, TransferVoidHandler } from '../types/transport.ts'
import { PeerTransferConnection } from './peerConnection.ts'

/** 可以交由现有数据通道独立判断传输结果的信令网络错误。 */
const SIGNALING_NETWORK_ERRORS: readonly string[] = [
  'network', // 公共信令连接掉线。
  'socket-error', // 信令 WebSocket 发生网络错误。
  'socket-closed', // 信令 WebSocket 被关闭。
] as const

/** @returns 使用官方公共信令与默认 STUN/TURN 配置的身份。 */
function createDefaultPeer(): Peer { return new Peer({ secure: true }) }

/** 在一个工具页面内管理公共信令身份及待建立的设备连接。 */
export class PublicTransferPeer {
  /** PeerJS 身份；仅在 open 时创建。 */
  private peer: Peer | null = null
  /** 页面事件回调。 */
  private readonly events: PublicTransferPeerEvents
  /** 身份创建函数，隔离第三方实例构造并支持可靠的生命周期测试。 */
  private readonly createPeer: PublicTransferPeerFactory
  /** 尚在握手中的连接及其显式取消回调，不依赖底层未打开连接发送 close 事件。 */
  private readonly connecting = new Map<DataConnection, TransferVoidHandler>()
  /** 初始身份创建失败的回调。 */
  private rejectOpening: TransferErrorHandler | null = null
  /** 初始信令连接超时。 */
  private openTimer: ReturnType<typeof setTimeout> | undefined
  /** 当前网关是否已释放。 */
  private closed = false
  /** @param events 页面事件集合。 @param createPeer 身份创建函数，默认采用官方公共配置。 @returns 公共信令网关实例。 */
  constructor(events: PublicTransferPeerEvents, createPeer: PublicTransferPeerFactory = createDefaultPeer) { this.events = events; this.createPeer = createPeer }

  /** @returns 公共服务分配的临时连接标识。 */
  open(): Promise<string> {
    if (this.peer || this.closed) return Promise.reject(new Error('当前连接已使用，请重新开始配对。'))
    return new Promise(
      /** @param resolve 公共身份就绪回调。 @param reject 身份创建失败回调。 @returns 无返回值。 */
      (resolve, reject) => {
        this.rejectOpening = reject
        const peer = this.createPeer()
        this.peer = peer
        this.openTimer = setTimeout(
          /** @returns 无返回值，服务不可达时不无限等待。 */
          () => { reject(new Error('公共配对服务连接超时，请更换网络后重试。')); this.close() }, TRANSFER_CONNECT_TIMEOUT_MS)
        peer.once('open',
          /** @param id 服务分配的身份。 @returns 无返回值。 */
          (id) => { clearTimeout(this.openTimer); this.rejectOpening = null; resolve(id) })
        peer.on('connection',
          /** @param connection 新的入站连接。 @returns 无返回值。 */
          (connection) => {
            void this.waitForConnection(connection).then(
              /** @param channel 打开的内部通道。 @returns 无返回值。 */
              (channel) => { if (this.closed) channel.close(); else this.events.onConnection(channel) },
              /** @returns 无返回值，失败的入站握手已经由 waitForConnection 关闭，不影响其他配对。 */
              () => undefined)
          })
        peer.on('disconnected',
          /** @returns 无返回值。 */
          () => { if (!this.closed) this.events.onDisconnected() })
        peer.on('error',
          /** @param cause 第三方公共服务错误。 @returns 无返回值。 */
          (cause) => {
            if (this.closed) return
            const message = cause.type === 'peer-unavailable'
              ? '对端已经离线或配对已失效，请重新获取二维码或链接。'
              : '公共配对服务或设备连接失败，请检查网络后重试。'
            const error = new Error(message)
            if (this.rejectOpening) { clearTimeout(this.openTimer); this.rejectOpening(error); this.rejectOpening = null }
            else if (SIGNALING_NETWORK_ERRORS.includes(cause.type)) this.events.onDisconnected()
            else this.events.onError(error)
          })
      })
  }

  /** 主动连接任一文件角色的邀请设备。 @param invite 从配对地址读取的设备信息。 @returns 点对点连接建立后的内部通道。 */
  dial(invite: TransferInvite): Promise<TransferConnection> {
    if (!this.peer || this.closed) return Promise.reject(new Error('配对服务尚未连接。'))
    return this.waitForConnection(this.peer.connect(invite.peerId, {
      reliable: true,
      serialization: 'binary',
      metadata: { version: TRANSFER_PROTOCOL_VERSION, token: invite.token },
    }))
  }

  /** @returns 无返回值，释放身份、等待中的连接及已建立的数据通道。 */
  close(): void {
    if (this.closed) return
    this.closed = true
    clearTimeout(this.openTimer)
    this.rejectOpening?.(new Error('配对已经停止。'))
    this.rejectOpening = null
    for (const cancel of [...this.connecting.values()]) cancel()
    this.connecting.clear()
    this.peer?.destroy()
    this.peer = null
  }

  /** @param connection 正在建立的第三方连接。 @returns 成功适配的通道，或明确的握手失败。 */
  private waitForConnection(connection: DataConnection): Promise<TransferConnection> {
    if (this.closed) { connection.close(); return Promise.reject(new Error('配对已经停止。')) }
    return new Promise(
      /** @param resolve 握手完成回调。 @param reject 握手失败回调。 @returns 无返回值。 */
      (resolve, reject) => {
        let settled = false
        const timer = setTimeout(
          /** @returns 无返回值。 */
          () => fail(new Error('设备连接超时，当前网络可能无法穿透。请更换网络后重试。')), TRANSFER_CONNECT_TIMEOUT_MS)
        /** @returns 无返回值，移除仅用于握手的事件。 */
        const cleanup = (): void => {
          settled = true
          clearTimeout(timer)
          this.connecting.delete(connection)
          connection.off('open', opened)
          connection.off('close', closed)
          connection.off('error', fail)
        }
        /** @returns 无返回值，把后续数据事件交给通道适配器。 */
        const opened = (): void => { if (settled) return; cleanup(); resolve(new PeerTransferConnection(connection)) }
        /** @param cause 握手失败原因。 @returns 无返回值，拒绝并释放底层连接。 */
        const fail = (cause: Error): void => { if (settled) return; cleanup(); reject(cause); connection.close() }
        /** @returns 无返回值。 */
        const closed = (): void => fail(new Error('对端未接受连接或已经离线，请重新扫码。'))
        this.connecting.set(connection,
          /** @returns 无返回值，主动取消不等待底层 close 或超时。 */
          () => fail(new Error('配对已经停止。')))
        connection.once('open', opened)
        connection.once('close', closed)
        connection.once('error', fail)
      })
  }
}
