/** 临时文件服务的运行边界和默认配置，不向前端暴露部署细节。 */
import { BYTES_PER_MIB, MILLISECONDS_PER_SECOND, SECONDS_PER_MINUTE } from '../../shared/scan-transfer/constants.ts'

/** 文件服务默认监听端口，单位：TCP 端口号。 */
export const DEFAULT_TRANSFER_PORT = 8787
/** TCP 端口可使用的最大值。 */
export const MAX_TCP_PORT = 65535
/** 全部临时文件的磁盘容量上限，单位：字节（1 GiB）。 */
export const MAX_TRANSFER_STORAGE_BYTES = 1024 * BYTES_PER_MIB
/** 同时接收文件的最大请求数。 */
export const MAX_ACTIVE_UPLOADS = 4
/** 允许保留的最大文件数，包含零字节文件。 */
export const MAX_STORED_TRANSFERS = 100
/** 清理到期文件的周期，单位：毫秒。 */
export const TRANSFER_CLEANUP_INTERVAL_MS = 30 * MILLISECONDS_PER_SECOND
/** 接收完整上传请求的超时时间，单位：毫秒（10 分钟）。 */
export const TRANSFER_REQUEST_TIMEOUT_MS = 10 * SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND
/** 接收 HTTP 请求头的超时时间，单位：毫秒。 */
export const TRANSFER_HEADERS_TIMEOUT_MS = 15 * MILLISECONDS_PER_SECOND
/** 每个直接连接 IP 的上传计数窗口，单位：毫秒（10 分钟）。 */
export const UPLOAD_RATE_WINDOW_MS = 10 * SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND
/** 每个计数窗口允许的最大上传次数，包括被取消的上传。 */
export const UPLOAD_RATE_LIMIT = 10
/** 默认允许发起跨域上传的网页来源；同域代理另行自动匹配。 */
export const DEFAULT_TRANSFER_ORIGINS = [
  'http://localhost:5173', // 本机开发网页的主机名来源。
  'http://127.0.0.1:5173', // 本机开发网页的 IPv4 回环来源。
  'https://wxwuming.github.io', // 当前工具箱的 GitHub Pages 来源。
] as const
