/** 页面级快传测试的受控公共网关；复用可靠通道连接真实收发页面，不访问公网。 */
import { TRANSFER_PROTOCOL_VERSION } from '../../src/features/scan-transfer/protocol/constants.ts'
import { PublicTransferPeer } from '../../src/features/scan-transfer/transport/publicPeer.ts'
import { createMemoryConnections } from './scanTransferHarness.mjs'

/** 通过公共网关的同一接口配对页面，支持双向发起和真实凭证校验。 */
export class TransferGatewayHarness {
  /** 临时设备标识对应的真实网关实例。 */
  gateways = new Map()
  /** 已创建的通道，供测试观察正文是否提前发送。 */
  connections = []
  /** 下一个测试身份的编号。 */
  nextIdentity = 0

  /** 安装受控网关并在测试结束时恢复环境。 @param context 测试上下文。 @returns 测试网关实例。 */
  constructor(context) {
    const originalWindow = globalThis.window
    globalThis.window = {
      isSecureContext: true,
      RTCPeerConnection: Object,
      location: { href: 'https://wxwuming.github.io/scan-transfer/', hostname: 'wxwuming.github.io' },
    }
    context.after(
      /** 恢复浏览器能力声明。 @returns 无返回值。 */
      () => { if (originalWindow === undefined) delete globalThis.window; else globalThis.window = originalWindow })
    const harness = this
    context.mock.method(PublicTransferPeer.prototype, 'open',
      /** 为实际页面网关分配测试身份。 @returns 临时身份标识。 */
      async function open() {
        const id = `test-device-${harness.nextIdentity++}`
        harness.gateways.set(id, this)
        return id
      })
    context.mock.method(PublicTransferPeer.prototype, 'dial',
      /** 通过成对通道连接在线设备。 @param invite 目标设备与凭证。 @returns 已打开的本地通道。 */
      async function dial(invite) {
        const remote = harness.gateways.get(invite.peerId)
        if (!remote || remote.closed) throw new Error('对端已离线或邀请已失效。')
        const pair = createMemoryConnections()
        pair.receiving.metadata = { version: TRANSFER_PROTOCOL_VERSION, token: invite.token }
        harness.connections.push(pair)
        remote.events.onConnection(pair.receiving)
        return pair.sending
      })
  }
}
