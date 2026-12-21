/** 公共信令网关向页面报告的事件，不泄露第三方实例到组件。 */
import type { TransferConnection } from './transport.ts'
import type Peer from 'peerjs'

/** @returns 使用公共服务配置的 PeerJS 身份，测试可注入受控身份。 */
export type PublicTransferPeerFactory = () => Peer

/** 公共信令及入站通道的事件集合。 */
export type PublicTransferPeerEvents = {
  /** @param connection 已打开的入站设备连接。 @returns 无返回值。 */
  onConnection(connection: TransferConnection): void
  /** @returns 无返回值，信令断开不必然终止已建立的数据通道。 */
  onDisconnected(): void
  /** @param cause 公共信令错误。 @returns 无返回值。 */
  onError(cause: Error): void
}
