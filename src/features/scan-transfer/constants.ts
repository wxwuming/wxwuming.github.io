/** 扫码即传网页的状态、展示和网络边界常量。 */
import { MILLISECONDS_PER_SECOND, SECONDS_PER_MINUTE } from '../../../shared/scan-transfer/constants.ts'

/** 文件传输的页面阶段。 */
export const TransferPhase = {
  Idle: 'idle', // 尚未上传或上一次上传已取消。
  Uploading: 'uploading', // 文件正在上传。
  Ready: 'ready', // 下载链接已生成且仍在有效期内。
  Expired: 'expired', // 文件有效期已经结束。
  Revoked: 'revoked', // 发送端已主动撤销下载。
} as const
/** 由阶段常量派生的页面阶段类型。 */
export type TransferPhase = (typeof TransferPhase)[keyof typeof TransferPhase]
/** 进度条的百分比上限。 */
export const TRANSFER_PERCENT_MAX = 100
/** 查询限制和撤销请求的超时时间，单位：毫秒。 */
export const TRANSFER_CONTROL_TIMEOUT_MS = 10 * MILLISECONDS_PER_SECOND
/** 上传超时时间，单位：毫秒（10 分钟）。 */
export const TRANSFER_UPLOAD_TIMEOUT_MS = 10 * SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND
/** 二维码导出边长，单位：像素。 */
export const TRANSFER_QR_SIZE_PX = 320
/** 二维码四周的留白，单位：二维码模块。 */
export const TRANSFER_QR_MARGIN = 4
/** 文件容量展示的小数位数。 */
export const TRANSFER_SIZE_PRECISION = 2
/** 无法直接供另一台设备访问的本机地址。 */
export const TRANSFER_LOOPBACK_HOSTS = [
  'localhost', // 本机主机名，手机访问会指向手机自身。
  '127.0.0.1', // IPv4 回环地址，仅供当前设备访问。
  '[::1]', // URL 中的 IPv6 回环主机名，仅供当前设备访问。
] as const
