/** 扫码即传的稳定协议结构；仅包含可序列化字段，不依赖浏览器或 Node.js。 */

/** 临时文件服务向网页公布的上传限制。 */
export class TransferLimits {
  /** 单文件大小上限，单位：字节。 */
  readonly maxFileBytes: number
  /** 上传成功后的保留时间，单位：毫秒。 */
  readonly retentionMs: number

  /**
   * 创建服务限制。
   * @param maxFileBytes 单文件字节数上限。
   * @param retentionMs 文件保留的毫秒数。
   * @returns 服务限制实例。
   */
  constructor(maxFileBytes: number, retentionMs: number) {
    this.maxFileBytes = maxFileBytes
    this.retentionMs = retentionMs
  }
}

/** 上传完成后返回的文件凭据；撤销凭证仅供发送端保存。 */
export class TransferReceipt {
  /** 原始文件名，用于下载附件名称。 */
  readonly fileName: string
  /** 文件大小，单位：字节。 */
  readonly fileSize: number
  /** 文件完成接收时的服务端时间，单位：Unix 毫秒，用于无时钟同步的倒计时。 */
  readonly createdAt: number
  /** 下载失效时刻，单位：Unix 毫秒。 */
  readonly expiresAt: number
  /** 不包含域名的下载地址，由发送端结合文件服务地址生成二维码。 */
  readonly downloadPath: string
  /** 独立的撤销凭证，绝不能加入下载链接。 */
  readonly revokeToken: string

  /**
   * 创建上传凭据。
   * @param fileName 原始文件名。
   * @param fileSize 文件字节数。
   * @param createdAt 文件接收完成时的服务端 Unix 毫秒数。
   * @param expiresAt 失效时刻的 Unix 毫秒数。
   * @param downloadPath 文件服务的下载路径。
   * @param revokeToken 发送端的撤销凭证。
   * @returns 上传凭据实例。
   */
  constructor(fileName: string, fileSize: number, createdAt: number, expiresAt: number, downloadPath: string, revokeToken: string) {
    this.fileName = fileName
    this.fileSize = fileSize
    this.createdAt = createdAt
    this.expiresAt = expiresAt
    this.downloadPath = downloadPath
    this.revokeToken = revokeToken
  }
}
