/** 公共 PeerJS 网关：使用官方默认信令与 ICE 配置，不需要个人服务器或 API 密钥。 */
import Peer, { type DataConnection } from 'peerjs'
import { TRANSFER_CONNECT_TIMEOUT_MS, TRANSFER_PROTOCOL_VERSION } from '../protocol/constants.ts'
import type { TransferInvite } from '../types/protocol.ts'
import type { PublicTransferPeerEvents } from '../types/peer.ts'
import type { TransferConnection, TransferErrorHandler } from '../types/transport.ts'
import { PeerTransferConnection } from './peerConnection.ts'

/** 在一个工具页面内管理公共信令身份及待建立的设备连接。 */
export class PublicTransferPeer {
  /** PeerJS 身份；仅在 open 时创建。 */
  private peer: Peer | null = null
  /** 页面事件回调。 */
  private readonly events: PublicTransferPeerEvents
  /** 尚在握手中的连接，关闭页面时统一释放。 */
  private readonly connecting = new Set<DataConnection>()
  /** 初始身份创建失败的回调。 */
  private rejectOpening: TransferErrorHandler | null = null
  /** 初始信令连接超时。 */
  private openTimer: ReturnType<typeof setTimeout> | undefined
  /** 当前网关是否已释放。 */
  private closed = false
  /** @param events 页面事件集合。 @returns 公共信令网关实例。 */
  constructor(events: PublicTransferPeerEvents) { this.events = events }

  /** @returns 公共服务分配的临时连接标识。 */
  open(): Promise<string> {
    if (this.peer || this.closed) return Promise.reject(new Error('当前连接已使用，请重新开始配对。'))
    return new Promise(
      /** @param resolve 公共身份就绪回调。 @param reject 身份创建失败回调。 @returns 无返回值。 */
      (resolve, reject) => {
        this.rejectOpening = reject
        const peer = new Peer({ secure: true })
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
              ? '发送端已经离线或二维码已失效，请重新获取二维码。'
              : '公共配对服务或设备连接失败，请检查网络后重试。'
            const error = new Error(message)
            if (this.rejectOpening) { clearTimeout(this.openTimer); this.rejectOpening(error); this.rejectOpening = null }
            else this.events.onError(error)
          })
      })
  }

  /** @param invite 从扫码地址读取的发送端信息。 @returns 点对点连接建立后的内部通道。 */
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
    for (const connection of this.connecting) connection.close()
    this.connecting.clear()
    this.peer?.destroy()
    this.peer = null
  }

  /** @param connection 正在建立的第三方连接。 @returns 成功适配的通道，或明确的握手失败。 */
  private waitForConnection(connection: DataConnection): Promise<TransferConnection> {
    this.connecting.add(connection)
    return new Promise(
      /** @param resolve 握手完成回调。 @param reject 握手失败回调。 @returns 无返回值。 */
      (resolve, reject) => {
        const timer = setTimeout(
          /** @returns 无返回值。 */
          () => fail(new Error('设备连接超时，当前网络可能无法穿透。请更换网络后重试。')), TRANSFER_CONNECT_TIMEOUT_MS)
        /** @returns 无返回值，移除仅用于握手的事件。 */
        const cleanup = (): void => {
          clearTimeout(timer)
          this.connecting.delete(connection)
          connection.off('open', opened)
          connection.off('close', closed)
          connection.off('error', fail)
        }
        /** @returns 无返回值，把后续数据事件交给通道适配器。 */
        const opened = (): void => { cleanup(); resolve(new PeerTransferConnection(connection)) }
        /** @param cause 握手失败原因。 @returns 无返回值，拒绝并释放底层连接。 */
        const fail = (cause: Error): void => { cleanup(); reject(cause); connection.close() }
        /** @returns 无返回值。 */
        const closed = (): void => fail(new Error('对端未接受连接或已经离线，请重新扫码。'))
        connection.once('open', opened)
        connection.once('close', closed)
        connection.once('error', fail)
      })
  }
}
