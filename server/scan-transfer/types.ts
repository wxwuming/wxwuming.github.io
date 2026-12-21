/** 临时文件服务的配置与错误结构，集中管理服务端稳定类型。 */
import type { TransferLimits } from '../../shared/scan-transfer/types.ts'

/** 临时文件服务实例的完整运行配置。 */
export class TransferServerConfig {
  /** 监听的网络地址。 */
  readonly host: string
  /** HTTP 服务端口。 */
  readonly port: number
  /** 仅供本服务使用的持久化临时目录。 */
  readonly storageDirectory: string
  /** 允许跨域上传的网页来源集合。 */
  readonly allowedOrigins: ReadonlySet<string>
  /** 单文件容量和保留时间。 */
  readonly limits: TransferLimits

  /**
   * 创建运行配置。
   * @param host 监听地址。
   * @param port HTTP 端口。
   * @param storageDirectory 专用临时文件目录。
   * @param allowedOrigins 允许跨域上传的来源。
   * @param limits 上传大小与有效期限制。
   * @returns 服务配置实例。
   */
  constructor(host: string, port: number, storageDirectory: string, allowedOrigins: ReadonlySet<string>, limits: TransferLimits) {
    this.host = host
    this.port = port
    this.storageDirectory = storageDirectory
    this.allowedOrigins = allowedOrigins
    this.limits = limits
  }
}

/** 可直接转换为客户端 HTTP 错误响应的业务错误。 */
export class TransferHttpError extends Error {
  /** 返回给客户端的 HTTP 状态码。 */
  readonly statusCode: number

  /**
   * 创建可公开的请求错误。
   * @param statusCode HTTP 状态码。
   * @param message 解释问题和处理方式的公开文本。
   * @returns 请求错误实例。
   */
  constructor(statusCode: number, message: string) {
    super(message)
    this.name = 'TransferHttpError'
    this.statusCode = statusCode
  }
}

/** 单个来源 IP 在当前窗口内的上传次数。 */
export class UploadRateWindow {
  /** 计数窗口结束的 Unix 毫秒数。 */
  readonly expiresAt: number
  /** 当前窗口已经接收的上传次数。 */
  count = 0

  /**
   * 创建上传计数窗口。
   * @param expiresAt 计数窗口结束时间。
   * @returns 计数窗口实例。
   */
  constructor(expiresAt: number) {
    this.expiresAt = expiresAt
  }
}
