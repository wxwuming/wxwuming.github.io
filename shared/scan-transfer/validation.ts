/** 扫码即传边界校验：验证文件名与接口响应，供服务端和网页复用。 */
import { MAX_TRANSFER_FILENAME_LENGTH, TRANSFER_API_PATH, TRANSFER_TOKEN_PATTERN } from './constants.ts'
import { TransferLimits, TransferReceipt } from './types.ts'

/**
 * 将未知值校验为 JSON 对象。
 * @param value 待检查的外部数据。
 * @returns 具有字符串键的对象。
 */
export function requireTransferRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('文件服务返回了无效数据。')
  return value as Record<string, unknown>
}

/**
 * 验证原始文件名，不允许目录、控制字符或空白名称。
 * @param value 待验证的文件名。
 * @returns 可用于附件响应头的文件名。
 */
export function validateTransferFileName(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value === '.' || value === '..'
    || Array.from(value).length > MAX_TRANSFER_FILENAME_LENGTH || /[\x00-\x1f\x7f/\\]/u.test(value)) {
    throw new Error(`文件名无效：请使用不含路径、控制字符且不超过 ${MAX_TRANSFER_FILENAME_LENGTH} 个字符的名称。`)
  }
  // encodeURIComponent 同时拒绝不完整的 Unicode 代理字符。
  encodeURIComponent(value)
  return value
}

/**
 * 验证服务返回的上传限制。
 * @param value 解析后的 JSON 数据。
 * @returns 通过校验的限制实例。
 */
export function parseTransferLimits(value: unknown): TransferLimits {
  const data = requireTransferRecord(value)
  if (!Number.isSafeInteger(data.maxFileBytes) || Number(data.maxFileBytes) <= 0
    || !Number.isSafeInteger(data.retentionMs) || Number(data.retentionMs) <= 0) {
    throw new Error('文件服务返回了无效的容量或有效期。')
  }
  return new TransferLimits(Number(data.maxFileBytes), Number(data.retentionMs))
}

/**
 * 验证上传凭据，下载地址仅接受本协议的相对路径。
 * @param value 解析后的 JSON 数据。
 * @returns 通过校验的上传凭据。
 */
export function parseTransferReceipt(value: unknown): TransferReceipt {
  const data = requireTransferRecord(value)
  const prefix = `${TRANSFER_API_PATH}/files/`
  if (typeof data.downloadPath !== 'string' || !data.downloadPath.startsWith(prefix)
    || !TRANSFER_TOKEN_PATTERN.test(data.downloadPath.slice(prefix.length))
    || typeof data.revokeToken !== 'string' || !TRANSFER_TOKEN_PATTERN.test(data.revokeToken)
    || !Number.isSafeInteger(data.fileSize) || Number(data.fileSize) < 0
    || !Number.isSafeInteger(data.createdAt) || Number(data.createdAt) <= 0
    || !Number.isSafeInteger(data.expiresAt) || Number(data.expiresAt) <= Number(data.createdAt)) {
    throw new Error('文件服务返回了无效的下载凭据。')
  }
  return new TransferReceipt(validateTransferFileName(data.fileName), Number(data.fileSize), Number(data.createdAt), Number(data.expiresAt), data.downloadPath, data.revokeToken)
}
