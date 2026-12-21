/** 可独立部署的临时文件 HTTP 服务：提供限制查询、上传、附件下载和撤销接口。 */
import { open } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { pipeline } from 'node:stream/promises'
import { TRANSFER_API_PATH, TRANSFER_FILENAME_HEADER, TRANSFER_REVOKE_HEADER, TRANSFER_TOKEN_PATTERN, TransferHttpStatus } from '../../shared/scan-transfer/constants.ts'
import { validateTransferFileName } from '../../shared/scan-transfer/validation.ts'
import { TRANSFER_CLEANUP_INTERVAL_MS, TRANSFER_HEADERS_TIMEOUT_MS, TRANSFER_REQUEST_TIMEOUT_MS } from './constants.ts'
import { checkTransferOrigin, encodeAttachmentFileName, sendTransferJson, setTransferResponseHeaders, TransferUploadLimiter } from './http.ts'
import { TransferStorage } from './storage.ts'
import { TransferHttpError, type TransferServerConfig } from './types.ts'

/**
 * 创建已初始化的文件服务；调用方负责监听端口与关闭服务。
 * @param config 经过校验的运行配置。
 * @returns 可以 listen 的 Node.js HTTP Server。
 */
export async function createTransferServer(config: TransferServerConfig): Promise<Server> {
  const storage = new TransferStorage(config)
  await storage.initialize()
  const limiter = new TransferUploadLimiter()
  const server = createServer({ requestTimeout: TRANSFER_REQUEST_TIMEOUT_MS, headersTimeout: TRANSFER_HEADERS_TIMEOUT_MS },
    /** @param request 当前 HTTP 请求。 @param response 当前 HTTP 响应。 @returns 无返回值。 */
    (request, response) => { void handleRequest(request, response) })
  const cleanup = setInterval(
    /** @returns 无返回值；清理失败会在服务日志中显式报告。 */
    () => { void storage.cleanupExpired().catch(reportCleanupError) }, TRANSFER_CLEANUP_INTERVAL_MS)
  cleanup.unref()
  server.once('close',
    /** @returns 无返回值。 */
    () => clearInterval(cleanup))

  /**
   * 分发单个请求并统一处理流中断和接口异常。
   * @param request 当前 HTTP 请求。
   * @param response 当前 HTTP 响应。
   * @returns 请求处理完成的 Promise。
   */
  async function handleRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
    setTransferResponseHeaders(response)
    try {
      checkTransferOrigin(request, response, config)
      const url = new URL(request.url ?? '/', 'http://transfer.invalid')
      if (request.method === 'OPTIONS' && url.pathname.startsWith(`${TRANSFER_API_PATH}/`)) {
        response.writeHead(TransferHttpStatus.NoContent, {
          'Access-Control-Allow-Methods': 'GET, HEAD, POST, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': `Content-Type, ${TRANSFER_FILENAME_HEADER}, ${TRANSFER_REVOKE_HEADER}`,
        })
        response.end()
        return
      }
      if (url.pathname === `${TRANSFER_API_PATH}/info` && request.method === 'GET') {
        sendTransferJson(response, TransferHttpStatus.Ok, config.limits)
        return
      }
      if (url.pathname === `${TRANSFER_API_PATH}/files` && request.method === 'POST') {
        limiter.consume(request.socket.remoteAddress ?? 'unknown')
        let fileName: string
        try {
          const header = request.headers[TRANSFER_FILENAME_HEADER.toLowerCase()]
          fileName = validateTransferFileName(typeof header === 'string' ? decodeURIComponent(header) : undefined)
        } catch {
          throw new TransferHttpError(TransferHttpStatus.BadRequest, '文件名无效，请调整文件名后重新上传。')
        }
        sendTransferJson(response, TransferHttpStatus.Created, await storage.receive(request, fileName))
        return
      }
      const prefix = `${TRANSFER_API_PATH}/files/`
      const id = url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) : ''
      if (!TRANSFER_TOKEN_PATTERN.test(id)) throw new TransferHttpError(TransferHttpStatus.NotFound, '下载地址无效或文件不存在。')
      if (request.method === 'DELETE') {
        const token = request.headers[TRANSFER_REVOKE_HEADER.toLowerCase()]
        await storage.revoke(id, typeof token === 'string' ? token : '')
        response.writeHead(TransferHttpStatus.NoContent)
        response.end()
        return
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.setHeader('Allow', 'GET, HEAD, DELETE')
        throw new TransferHttpError(TransferHttpStatus.MethodNotAllowed, '该下载地址不支持当前请求方式。')
      }
      const receipt = await storage.get(id)
      const file = await open(storage.path(id, 'bin'), 'r')
      response.writeHead(TransferHttpStatus.Ok, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': receipt.fileSize,
        'Content-Disposition': `attachment; filename="download"; filename*=UTF-8''${encodeAttachmentFileName(receipt.fileName)}`,
      })
      if (request.method === 'HEAD') {
        await file.close()
        response.end()
      } else {
        await pipeline(file.createReadStream(), response)
      }
    } catch (cause) {
      if (response.headersSent || response.destroyed) {
        response.destroy()
        return
      }
      const expected = cause instanceof TransferHttpError
      if (!expected) console.error('文件服务请求失败：', cause)
      sendTransferJson(response, expected ? cause.statusCode : TransferHttpStatus.InternalError,
        { error: expected ? cause.message : '文件服务暂时无法完成操作，请稍后重试。' })
      // 对超限或非法请求继续排空正文，保证客户端能读取明确的错误响应。
      request.resume()
    }
  }
  return server
}

/**
 * 在清理失败时报告实际异常，避免定时任务静默失效。
 * @param cause 文件系统或清理错误。
 * @returns 无返回值。
 */
function reportCleanupError(cause: unknown): void {
  console.error('临时文件清理失败：', cause)
}
