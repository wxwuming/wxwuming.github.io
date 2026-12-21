/** 实时直传界面的角色、阶段与展示规格，类型均从固定值派生。 */

/** 当前页面承担的角色。 */
export const TransferRole = {
  Sender: 'sender', // 选择本地文件并等待扫码。
  Receiver: 'receiver', // 扫码连接发送端并保存文件。
} as const
/** 页面角色的派生类型。 */
export type TransferRole = (typeof TransferRole)[keyof typeof TransferRole]

/** 页面传输阶段。 */
export const TransferPhase = {
  Idle: 'idle', // 尚未生成分享或建立接收连接。
  Connecting: 'connecting', // 正在连接公共信令或远端设备。
  Waiting: 'waiting', // 发送端正在等待接收者扫码。
  Connected: 'connected', // 设备已连接，等待接收方确认文件。
  Transferring: 'transferring', // 正在发送或接收正文。
  Completed: 'completed', // 接收端已组装完整文件。
  Closed: 'closed', // 当前会话已经由用户停止。
  Failed: 'failed', // 网络、协议或浏览器出现错误。
} as const
/** 页面阶段的派生类型。 */
export type TransferPhase = (typeof TransferPhase)[keyof typeof TransferPhase]
/** 不允许更换文件或重复开始连接的活动阶段。 */
export const TRANSFER_ACTIVE_PHASES: readonly TransferPhase[] = [
  TransferPhase.Connecting, // 公共身份或设备连接正在建立。
  TransferPhase.Connected, // 已有接收者等待确认。
  TransferPhase.Transferring, // 正文正在传输。
] as const
/** 百分比的完整值。 */
export const TRANSFER_PERCENT_MAX = 100
/** 导出的二维码边长，单位：像素。 */
export const TRANSFER_QR_SIZE_PX = 320
/** 二维码的静区宽度，单位：模块。 */
export const TRANSFER_QR_MARGIN = 4
/** 文件容量展示的小数位数。 */
export const TRANSFER_SIZE_PRECISION = 2
/** 手机无法用来访问电脑开发页面的回环主机名。 */
export const TRANSFER_LOOPBACK_HOSTS = [
  'localhost', // 本机主机名。
  '127.0.0.1', // IPv4 回环地址。
  '[::1]', // IPv6 回环地址。
] as const
