/** 扫码即传协议常量：由网页和临时文件服务共同使用，避免接口约定漂移。 */

/** 文件服务的 HTTP 路由前缀，单位：URL 路径。 */
export const TRANSFER_API_PATH = '/api/scan-transfer'
/** 上传请求携带经过 URI 编码的原始文件名的请求头。 */
export const TRANSFER_FILENAME_HEADER = 'X-Transfer-Filename'
/** 撤销请求携带管理凭证的请求头；该凭证不会写入二维码。 */
export const TRANSFER_REVOKE_HEADER = 'X-Transfer-Revoke-Token'
/** KiB 与字节的换算倍率，用于文件容量计算。 */
export const BYTES_PER_KIB = 1024
/** MiB 与字节的换算倍率，用于文件容量限制。 */
export const BYTES_PER_MIB = BYTES_PER_KIB * BYTES_PER_KIB
/** 一秒的毫秒数，用于有效期和倒计时计算。 */
export const MILLISECONDS_PER_SECOND = 1000
/** 一分钟的秒数，用于有效期展示。 */
export const SECONDS_PER_MINUTE = 60
/** 默认单文件上限，单位：字节（100 MiB）。 */
export const DEFAULT_TRANSFER_MAX_BYTES = 100 * BYTES_PER_MIB
/** 默认文件保留时间，单位：毫秒（30 分钟）。 */
export const DEFAULT_TRANSFER_RETENTION_MS = 30 * SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND
/** 文件名允许的最大 Unicode 字符数，避免超长响应头。 */
export const MAX_TRANSFER_FILENAME_LENGTH = 180
/** 下载标识和撤销凭证使用的随机字节数。 */
export const TRANSFER_TOKEN_BYTES = 32
/** 下载标识和撤销凭证的十六进制格式，限制为 32 字节。 */
export const TRANSFER_TOKEN_PATTERN = /^[a-f0-9]{64}$/

/** 文件服务使用的 HTTP 状态码。 */
export const TransferHttpStatus = {
  Ok: 200, // 请求成功。
  Created: 201, // 文件上传成功。
  NoContent: 204, // 撤销或预检成功，无响应体。
  BadRequest: 400, // 请求参数不合法。
  Forbidden: 403, // 来源或撤销凭证不合法。
  NotFound: 404, // 文件不存在、已到期或已撤销。
  MethodNotAllowed: 405, // 路由不支持当前方法。
  PayloadTooLarge: 413, // 上传文件超过大小上限。
  TooManyRequests: 429, // 上传频率或并发超过限制。
  InternalError: 500, // 文件服务内部错误。
  Unavailable: 503, // 临时存储已满。
} as const
