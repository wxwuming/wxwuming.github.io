/** 文件服务 HTTP 边界：来源校验、上传频率限制、附件响应和可公开的错误。 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { TransferHttpStatus } from '../../shared/scan-transfer/constants.ts'
import { UPLOAD_RATE_LIMIT, UPLOAD_RATE_WINDOW_MS } from './constants.ts'
import { TransferHttpError, UploadRateWindow, type TransferServerConfig } from './types.ts'

/**
 * 设置下载与 JSON 接口通用响应头，防止文件内容被作为网页执行或缓存。
 * @param response 当前 HTTP 响应。
 * @returns 无返回值。
 */
export function setTransferResponseHeaders(response: ServerResponse): void {
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('Referrer-Policy', 'no-referrer')
  response.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
}

/**
 * 校验浏览器来源；同域反向代理和显式配置的跨域来源可以上传。
 * @param request 当前 HTTP 请求。
 * @param response 当前 HTTP 响应。
 * @param config 允许来源配置。
 * @returns 无返回值，非法来源通过异常显式拒绝。
 */
export function checkTransferOrigin(request: IncomingMessage, response: ServerResponse, config: TransferServerConfig): void {
  const origin = request.headers.origin
  const changesFiles = request.method === 'POST' || request.method === 'DELETE' || request.method === 'OPTIONS'
  if (!origin) {
    if (changesFiles) throw new TransferHttpError(TransferHttpStatus.Forbidden, '请通过工具箱网页上传或撤销文件。')
    return
  }
  let sameHost = false
  try {
    const url = new URL(origin)
    sameHost = ['http:', 'https:'].includes(url.protocol) && url.origin === origin && url.host === request.headers.host
  } catch {
    throw new TransferHttpError(TransferHttpStatus.Forbidden, '网页来源无效。')
  }
  if (!sameHost && !config.allowedOrigins.has(origin)) throw new TransferHttpError(TransferHttpStatus.Forbidden, '当前网页未被允许访问文件服务，请联系站点管理员。')
  response.setHeader('Access-Control-Allow-Origin', origin)
  response.setHeader('Vary', 'Origin')
}

/**
 * 输出固定 JSON 格式的接口响应。
 * @param response 当前 HTTP 响应。
 * @param status HTTP 状态码。
 * @param value 可 JSON 序列化的响应数据。
 * @returns 无返回值。
 */
export function sendTransferJson(response: ServerResponse, status: number, value: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(value))
}

/**
 * 将文件名编码为 RFC 5987 附件参数，兼容中文、空格和特殊字符。
 * @param fileName 已经校验的原始文件名。
 * @returns 可用于 filename* 参数的字符串。
 */
export function encodeAttachmentFileName(fileName: string): string {
  return encodeURIComponent(fileName).replace(/['()*]/g,
    /** @param character 需要补充百分号转义的字符。 @returns 大写十六进制转义。 */
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
}

/** 依据直接连接地址限流；不信任客户端可伪造的转发地址请求头。 */
export class TransferUploadLimiter {
  /** 当前仍有效的每 IP 上传计数窗口。 */
  private readonly windows = new Map<string, UploadRateWindow>()

  /**
   * 消耗一次上传额度，同时清除过期窗口。
   * @param address 直接连接的网络地址。
   * @returns 无返回值；额度用尽时抛出请求错误。
   */
  consume(address: string): void {
    const now = Date.now()
    for (const [key, window] of this.windows) {
      if (window.expiresAt <= now) this.windows.delete(key)
    }
    let window = this.windows.get(address)
    if (!window) {
      window = new UploadRateWindow(now + UPLOAD_RATE_WINDOW_MS)
      this.windows.set(address, window)
    }
    if (window.count >= UPLOAD_RATE_LIMIT) throw new TransferHttpError(TransferHttpStatus.TooManyRequests, '上传过于频繁，请稍后再试。')
    window.count += 1
  }
}
