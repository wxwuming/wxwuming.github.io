/** 文件传输客户端：限制查询、可取消的进度上传和凭证撤销，不处理界面状态。 */
import { TRANSFER_API_PATH, TRANSFER_FILENAME_HEADER, TRANSFER_REVOKE_HEADER, TransferHttpStatus } from '../../../shared/scan-transfer/constants.ts'
import type { TransferLimits, TransferReceipt } from '../../../shared/scan-transfer/types.ts'
import { parseTransferLimits, parseTransferReceipt } from '../../../shared/scan-transfer/validation.ts'
import { TRANSFER_CONTROL_TIMEOUT_MS, TRANSFER_PERCENT_MAX, TRANSFER_UPLOAD_TIMEOUT_MS } from './constants'
import type { TransferUploadInput } from './types'

/** 基于一个明确来源访问扫码即传文件服务。 */
export class TransferApi {
  /** 文件服务的来源，用于构建手机可以访问的下载地址。 */
  readonly origin: string

  /**
   * 创建文件服务客户端。
   * @param origin 已校验的文件服务来源。
   * @returns 客户端实例。
   */
  constructor(origin: string) {
    this.origin = origin
  }

  /**
   * 获取当前服务的大小和有效期限制。
   * @param signal 页面卸载时取消连接的信号。
   * @returns 经过校验的服务限制。
   */
  async getLimits(signal: AbortSignal): Promise<TransferLimits> {
    const response = await fetch(`${this.origin}${TRANSFER_API_PATH}/info`, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(TRANSFER_CONTROL_TIMEOUT_MS)]), cache: 'no-store',
    })
    const value: unknown = await response.json()
    if (!response.ok) throw new Error(readServiceError(value))
    return parseTransferLimits(value)
  }

  /**
   * 使用 XMLHttpRequest 获取真实上传进度，并响应取消信号。
   * @param input 包含文件、取消信号和进度回调的输入。
   * @returns 经过校验的上传凭据。
   */
  upload(input: TransferUploadInput): Promise<TransferReceipt> {
    return new Promise(
      /** @param resolve 上传成功回调。 @param reject 上传失败回调。 @returns 无返回值。 */
      (resolve, reject) => {
        const request = new XMLHttpRequest()
        request.open('POST', `${this.origin}${TRANSFER_API_PATH}/files`)
        request.timeout = TRANSFER_UPLOAD_TIMEOUT_MS
        request.setRequestHeader('Content-Type', 'application/octet-stream')
        request.setRequestHeader(TRANSFER_FILENAME_HEADER, encodeURIComponent(input.file.name))

        /** @returns 无返回值，终止当前 HTTP 上传。 */
        function abort(): void { request.abort() }

        request.upload.onprogress =
          /** @param event 浏览器报告的实际上传字节数。 @returns 无返回值。 */
          (event) => {
            if (event.lengthComputable && event.total > 0) input.onProgress(Math.round(event.loaded / event.total * TRANSFER_PERCENT_MAX))
          }
        request.onload =
          /** @returns 无返回值。 */
          () => {
            try {
              const value: unknown = JSON.parse(request.responseText)
              if (request.status !== TransferHttpStatus.Created) throw new Error(readServiceError(value))
              const receipt = parseTransferReceipt(value)
              if (receipt.fileSize !== input.file.size || receipt.fileName !== input.file.name) throw new Error('上传结果与所选文件不一致，请重新上传。')
              resolve(receipt)
            } catch (cause) { reject(cause) }
          }
        request.onerror =
          /** @returns 无返回值。 */
          () => reject(new Error('上传连接失败，请检查网络和文件服务后重试。'))
        request.ontimeout =
          /** @returns 无返回值。 */
          () => reject(new Error('上传超时，请检查网络后重新上传。'))
        request.onabort =
          /** @returns 无返回值。 */
          () => reject(new DOMException('上传已取消。', 'AbortError'))
        request.onloadend =
          /** @returns 无返回值。 */
          () => input.signal.removeEventListener('abort', abort)
        if (input.signal.aborted) {
          reject(new DOMException('上传已取消。', 'AbortError'))
          return
        }
        input.signal.addEventListener('abort', abort, { once: true })
        request.send(input.file)
      })
  }

  /**
   * 使用发送端凭证撤销下载，已到期或已删除也视为撤销完成。
   * @param receipt 当前文件的发送端凭据。
   * @param signal 页面卸载时取消操作的信号。
   * @returns 撤销完成的 Promise。
   */
  async revoke(receipt: TransferReceipt, signal: AbortSignal): Promise<void> {
    const response = await fetch(new URL(receipt.downloadPath, this.origin), {
      method: 'DELETE', headers: { [TRANSFER_REVOKE_HEADER]: receipt.revokeToken },
      signal: AbortSignal.any([signal, AbortSignal.timeout(TRANSFER_CONTROL_TIMEOUT_MS)]),
    })
    if (response.status === TransferHttpStatus.NoContent || response.status === TransferHttpStatus.NotFound) return
    throw new Error(readServiceError(await response.json()))
  }
}

/**
 * 读取服务端公开错误，拒绝将未知结构展示为成功结果。
 * @param value 文件服务的错误 JSON。
 * @returns 可展示给用户的错误消息。
 */
function readServiceError(value: unknown): string {
  if (typeof value === 'object' && value !== null && 'error' in value && typeof value.error === 'string') return value.error
  return '文件服务返回了无法识别的响应，请稍后重试。'
}
