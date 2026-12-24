/** 实时直传界面的角色、阶段与展示规格，类型均从固定值派生。 */

/** 当前页面承担的角色。 */
export const TransferRole = {
  Sender: 'sender', // 选择本地文件，主动连接或等待连接后发送。
  Receiver: 'receiver', // 主动连接或等待连接，确认文件后接收保存。
} as const
/** 页面角色的派生类型。 */
export type TransferRole = (typeof TransferRole)[keyof typeof TransferRole]

/** 页面传输阶段。 */
export const TransferPhase = {
  Idle: 'idle', // 尚未生成分享或建立接收连接。
  Connecting: 'connecting', // 正在连接公共信令或远端设备。
  Waiting: 'waiting', // 当前页面正在等待对端扫码或打开配对链接。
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
/** 一次选择或拖放允许传输的文件数量，单位：个。 */
export const TRANSFER_FILES_PER_SELECTION = 1
/** 文件选择与独立状态图标的边长，单位：像素。 */
export const TRANSFER_DOCUMENT_ICON_SIZE_PX = 32
/** 文件名称旁内联图标的边长，单位：像素。 */
export const TRANSFER_INLINE_ICON_SIZE_PX = 20
/** 分享占位区二维码图标的边长，单位：像素。 */
export const TRANSFER_EMPTY_QR_ICON_SIZE_PX = 38
/** 手机无法用来访问电脑开发页面的回环主机名。 */
export const TRANSFER_LOOPBACK_HOSTS = [
  'localhost', // 本机主机名。
  '127.0.0.1', // IPv4 回环地址。
  '[::1]', // IPv6 回环地址。
] as const
