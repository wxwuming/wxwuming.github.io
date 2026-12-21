/** 临时文件存储：流式落盘、容量预留、重启恢复、撤销和到期清理。 */
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { mkdir, open, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import { join } from 'node:path'
import { TRANSFER_API_PATH, TRANSFER_TOKEN_BYTES, TRANSFER_TOKEN_PATTERN, TransferHttpStatus } from '../../shared/scan-transfer/constants.ts'
import { TransferReceipt } from '../../shared/scan-transfer/types.ts'
import { parseTransferReceipt, validateTransferFileName } from '../../shared/scan-transfer/validation.ts'
import { MAX_ACTIVE_UPLOADS, MAX_STORED_TRANSFERS, MAX_TRANSFER_STORAGE_BYTES } from './constants.ts'
import { TransferHttpError, type TransferServerConfig } from './types.ts'

/** 存储文件权限：仅运行文件服务的操作系统用户可读写。 */
const PRIVATE_FILE_MODE = 0o600
/** 存储目录权限：仅运行文件服务的操作系统用户可访问。 */
const PRIVATE_DIRECTORY_MODE = 0o700
/** 本服务生成的磁盘文件名，用于恢复和清理，不处理其他文件。 */
const STORED_FILE_PATTERN = /^([a-f0-9]{64})\.(json|bin|part)$/

/** 管理一个专用目录中的临时文件；一个目录只能由一个服务进程使用。 */
export class TransferStorage {
  /** 不包含文件内容的可用文件索引。 */
  private readonly receipts = new Map<string, TransferReceipt>()
  /** 当前占用的文件字节数。 */
  private storedBytes = 0
  /** 正在接收的文件数量。 */
  private activeUploads = 0
  /** 每个上传按单文件上限预留的总字节数。 */
  private reservedBytes = 0
  /** 本存储实例的配置。 */
  private readonly config: TransferServerConfig

  /**
   * 创建文件索引；使用前需要执行 initialize。
   * @param config 服务的目录和容量配置。
   * @returns 文件存储实例。
   */
  constructor(config: TransferServerConfig) {
    this.config = config
  }

  /**
   * 创建专用目录，恢复未过期文件，清理未完成上传和孤立文件。
   * @returns 初始化完成时结束的 Promise。
   */
  async initialize(): Promise<void> {
    await mkdir(this.config.storageDirectory, { recursive: true, mode: PRIVATE_DIRECTORY_MODE })
    const names = await readdir(this.config.storageDirectory)
    for (const name of names) {
      const match = STORED_FILE_PATTERN.exec(name)
      if (!match || match[2] !== 'json') continue
      const id = match[1]!
      const receipt = parseTransferReceipt(JSON.parse(await readFile(this.path(id, 'json'), 'utf8')))
      if (receipt.downloadPath !== `${TRANSFER_API_PATH}/files/${id}`) throw new Error(`临时文件索引不一致：${name}`)
      if (receipt.expiresAt <= Date.now()) {
        await rm(this.path(id, 'json'), { force: true })
        continue
      }
      try {
        const details = await stat(this.path(id, 'bin'))
        if (!details.isFile() || details.size !== receipt.fileSize) throw new Error(`临时文件内容与索引不一致：${name}`)
      } catch (cause) {
        if (!(cause instanceof Error) || !('code' in cause) || cause.code !== 'ENOENT') throw cause
        await rm(this.path(id, 'json'), { force: true })
        continue
      }
      this.receipts.set(id, receipt)
      this.storedBytes += receipt.fileSize
    }
    for (const name of names) {
      const match = STORED_FILE_PATTERN.exec(name)
      if (match && (match[2] === 'part' || (match[2] === 'bin' && !this.receipts.has(match[1]!)))) {
        await rm(join(this.config.storageDirectory, name), { force: true })
      }
    }
  }

  /**
   * 将上传正文逐块写入磁盘，仅在全部接收成功后公开下载路径。
   * @param request 提供文件内容的 HTTP 请求。
   * @param fileName 原始文件名。
   * @returns 上传完成后的凭据。
   */
  async receive(request: IncomingMessage, fileName: string): Promise<TransferReceipt> {
    validateTransferFileName(fileName)
    const declaredLength = request.headers['content-length']
    if (declaredLength !== undefined && (!/^\d+$/.test(declaredLength) || !Number.isSafeInteger(Number(declaredLength)))) {
      throw new TransferHttpError(TransferHttpStatus.BadRequest, '文件大小无效。')
    }
    if (declaredLength !== undefined && Number(declaredLength) > this.config.limits.maxFileBytes) {
      throw new TransferHttpError(TransferHttpStatus.PayloadTooLarge, '文件超过服务允许的大小，请选择更小的文件。')
    }
    if (this.activeUploads >= MAX_ACTIVE_UPLOADS) throw new TransferHttpError(TransferHttpStatus.TooManyRequests, '当前上传较多，请稍后重试。')
    if (this.receipts.size + this.activeUploads >= MAX_STORED_TRANSFERS
      || this.storedBytes + this.reservedBytes + this.config.limits.maxFileBytes > MAX_TRANSFER_STORAGE_BYTES) {
      throw new TransferHttpError(TransferHttpStatus.Unavailable, '临时文件空间已满，请稍后重试。')
    }
    this.activeUploads += 1
    this.reservedBytes += this.config.limits.maxFileBytes
    const id = randomBytes(TRANSFER_TOKEN_BYTES).toString('hex')
    let receivedBytes = 0
    try {
      const file = await open(this.path(id, 'part'), 'wx', PRIVATE_FILE_MODE)
      try {
        for await (const chunk of request.iterator({ destroyOnReturn: false })) {
          receivedBytes += chunk.length
          if (receivedBytes > this.config.limits.maxFileBytes) {
            throw new TransferHttpError(TransferHttpStatus.PayloadTooLarge, '文件超过服务允许的大小，请选择更小的文件。')
          }
          await file.writeFile(chunk)
        }
      } finally {
        await file.close()
      }
      if (!request.complete) throw new TransferHttpError(TransferHttpStatus.BadRequest, '上传连接中断，请重新上传。')
      const createdAt = Date.now()
      const receipt = new TransferReceipt(fileName, receivedBytes, createdAt, createdAt + this.config.limits.retentionMs,
        `${TRANSFER_API_PATH}/files/${id}`, randomBytes(TRANSFER_TOKEN_BYTES).toString('hex'))
      await rename(this.path(id, 'part'), this.path(id, 'bin'))
      await writeFile(this.path(id, 'json'), JSON.stringify(receipt), { flag: 'wx', mode: PRIVATE_FILE_MODE })
      this.receipts.set(id, receipt)
      this.storedBytes += receivedBytes
      return receipt
    } catch (cause) {
      await Promise.all(['part', 'bin', 'json'].map(
        /** @param extension 本次上传可能创建的文件扩展名。 @returns 清理完成的 Promise。 */
        (extension) => rm(this.path(id, extension), { force: true }),
      ))
      throw cause
    } finally {
      this.activeUploads -= 1
      this.reservedBytes -= this.config.limits.maxFileBytes
    }
  }

  /**
   * 获取仍处于有效期内的文件索引；到期文件立即禁止下载。
   * @param id 下载标识。
   * @returns 有效的上传凭据。
   */
  async get(id: string): Promise<TransferReceipt> {
    const receipt = this.receipts.get(id)
    if (!receipt) throw new TransferHttpError(TransferHttpStatus.NotFound, '文件不存在、已到期或已被撤销，请让发送方重新上传。')
    if (receipt.expiresAt <= Date.now()) {
      await this.remove(id)
      throw new TransferHttpError(TransferHttpStatus.NotFound, '文件已到期，请让发送方重新上传。')
    }
    return receipt
  }

  /**
   * 核对发送端的独立管理凭证后撤销文件。
   * @param id 下载标识。
   * @param token 发送端提供的撤销凭证。
   * @returns 撤销完成时结束的 Promise。
   */
  async revoke(id: string, token: string): Promise<void> {
    const receipt = await this.get(id)
    if (!TRANSFER_TOKEN_PATTERN.test(token)
      || !timingSafeEqual(Buffer.from(token, 'hex'), Buffer.from(receipt.revokeToken, 'hex'))) {
      throw new TransferHttpError(TransferHttpStatus.Forbidden, '撤销凭证无效，无法删除该文件。')
    }
    await this.remove(id)
  }

  /**
   * 清理当前索引内所有已经到期的文件。
   * @returns 清理完成时结束的 Promise。
   */
  async cleanupExpired(): Promise<void> {
    for (const [id, receipt] of this.receipts) {
      if (receipt.expiresAt <= Date.now()) await this.remove(id)
    }
  }

  /**
   * 定位本服务生成的磁盘文件，不接收任意相对路径。
   * @param id 32 字节十六进制下载标识。
   * @param extension 内部使用的磁盘扩展名。
   * @returns 专用目录中的绝对文件路径。
   */
  path(id: string, extension: string): string {
    if (!TRANSFER_TOKEN_PATTERN.test(id) || !['bin', 'json', 'part'].includes(extension)) throw new Error('临时文件路径无效。')
    return join(this.config.storageDirectory, `${id}.${extension}`)
  }

  /**
   * 先移除恢复索引，再取消下载资格并删除文件内容。
   * @param id 待移除的下载标识。
   * @returns 磁盘文件移除完成的 Promise。
   */
  private async remove(id: string): Promise<void> {
    const receipt = this.receipts.get(id)
    if (!receipt) return
    await rm(this.path(id, 'json'), { force: true })
    if (this.receipts.delete(id)) this.storedBytes -= receipt.fileSize
    await rm(this.path(id, 'bin'), { force: true })
  }
}
