/** 文件、配对地址和消息边界校验；拒绝路径文件名、超限内容和非法消息。 */
import { MAX_FILE_NAME_LENGTH, MAX_PROTOCOL_ERROR_LENGTH, MAX_TRANSFER_BYTES, MAX_TRANSFER_SIZE_LABEL, TRANSFER_CHUNK_BYTES, TRANSFER_PEER_ID_PATTERN, TRANSFER_PROTOCOL_VERSION, TRANSFER_UUID_PATTERN, TransferMessageKind } from './constants.ts'
import { TransferFileInfo, TransferInvite, type TransferMessage } from '../types/protocol.ts'

/** @param value 外部输入。 @returns 经过校验的普通对象。 */
function requireRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('传输消息格式无效。')
  return value as Record<string, unknown>
}

/** @param value 原始文件名。 @returns 可以用于附件名称的文件名。 */
export function validateTransferFileName(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value === '.' || value === '..'
    || Array.from(value).length > MAX_FILE_NAME_LENGTH || /[\x00-\x1f\x7f/\\]/u.test(value)) throw new Error(`文件名无效，请使用不含路径且不超过 ${MAX_FILE_NAME_LENGTH} 个字符的名称。`)
  encodeURIComponent(value)
  return value
}

/** @param value 外部提供的文件描述。 @returns 通过大小及名称校验的文件声明。 */
export function parseTransferFileInfo(value: unknown): TransferFileInfo {
  const data = requireRecord(value)
  if (typeof data.id !== 'string' || !TRANSFER_UUID_PATTERN.test(data.id) || !Number.isSafeInteger(data.size)
    || Number(data.size) < 0 || Number(data.size) > MAX_TRANSFER_BYTES) throw new Error(`文件声明无效，单文件最大支持 ${MAX_TRANSFER_SIZE_LABEL}。`)
  return new TransferFileInfo(data.id, validateTransferFileName(data.name), Number(data.size))
}

/** 校验任一方向的设备配对信息。 @param peerId 配对链接中的设备标识。 @param token 随机配对凭证。 @returns 经过校验的配对地址。 */
export function parseTransferInvite(peerId: unknown, token: unknown): TransferInvite {
  if (typeof peerId !== 'string' || !TRANSFER_PEER_ID_PATTERN.test(peerId)
    || typeof token !== 'string' || !TRANSFER_UUID_PATTERN.test(token)) throw new Error('配对链接不完整或无效，请重新扫描对方二维码或复制完整链接。')
  return new TransferInvite(peerId, token)
}

/** @param value 对端连接时提交的元数据。 @param token 当前会话的配对凭证。 @returns 是否属于当前会话。 */
export function matchesTransferInvite(value: unknown, token: string): boolean {
  if (typeof value !== 'object' || value === null) return false
  return 'version' in value && value.version === TRANSFER_PROTOCOL_VERSION && 'token' in value && value.token === token
}

/** @param value 未知的通道消息。 @returns 按种类校验后的协议消息。 */
export function parseTransferMessage(value: unknown): TransferMessage {
  const data = requireRecord(value)
  if (typeof data.type !== 'string' || !Object.values<string>(TransferMessageKind).includes(data.type)
    || typeof data.id !== 'string' || !TRANSFER_UUID_PATTERN.test(data.id)) throw new Error('收到未知或无效的传输消息。')
  const type = data.type as TransferMessageKind
  if (type === TransferMessageKind.File) {
    const file = parseTransferFileInfo(data.file)
    if (file.id !== data.id) throw new Error('文件标识不一致。')
    return { type, id: data.id, file }
  }
  if (type === TransferMessageKind.Chunk || type === TransferMessageKind.Checkpoint || type === TransferMessageKind.Ack) {
    if (!Number.isSafeInteger(data.index) || Number(data.index) < 0) throw new Error('数据块序号无效。')
    if (type === TransferMessageKind.Chunk) {
      if (!(data.data instanceof ArrayBuffer) || data.data.byteLength === 0 || data.data.byteLength > TRANSFER_CHUNK_BYTES) throw new Error('数据块大小或格式无效。')
      return { type, id: data.id, index: Number(data.index), data: data.data }
    }
    return { type, id: data.id, index: Number(data.index) }
  }
  if (type === TransferMessageKind.Error) {
    if (typeof data.message !== 'string' || !data.message.trim() || data.message.length > MAX_PROTOCOL_ERROR_LENGTH) throw new Error('协议错误说明无效。')
    return { type, id: data.id, message: data.message }
  }
  return { type, id: data.id }
}
