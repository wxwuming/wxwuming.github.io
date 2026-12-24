/** 实时直传协议的固定值和资源边界，发送端、接收端与测试共用。 */

/** KiB 对应的字节数。 */
export const BYTES_PER_KIB = 1024
/** MiB 对应的字节数。 */
export const BYTES_PER_MIB = BYTES_PER_KIB * BYTES_PER_KIB
/** 单文件上限，单位：MiB；发送和接收共用此容量配置。 */
export const MAX_TRANSFER_MIB = 500
/** 单文件上限，单位：字节；实际可接收量还受接收浏览器内存影响。 */
export const MAX_TRANSFER_BYTES = MAX_TRANSFER_MIB * BYTES_PER_MIB
/** 页面与错误信息共用的文件容量上限说明。 */
export const MAX_TRANSFER_SIZE_LABEL = `${MAX_TRANSFER_MIB} MiB`
/** 提醒接收内存占用的文件大小阈值，单位：字节（100 MiB）。 */
export const LARGE_TRANSFER_WARNING_BYTES = 100 * BYTES_PER_MIB
/** 每个数据块的最大正文长度，单位：字节。 */
export const TRANSFER_CHUNK_BYTES = 16 * BYTES_PER_KIB
/** 每次等待接收确认前最多发送的数据块数，限制发送队列。 */
export const TRANSFER_WINDOW_CHUNKS = 16
/** 数据窗口等待确认或接收新数据的超时，单位：毫秒。 */
export const TRANSFER_IDLE_TIMEOUT_MS = 30_000
/** 等待接收方点击开始的上限，单位：毫秒。 */
export const TRANSFER_ACCEPT_TIMEOUT_MS = 120_000
/** 公共信令和点对点建立连接的超时，单位：毫秒。 */
export const TRANSFER_CONNECT_TIMEOUT_MS = 25_000
/** 同一次扫码会话允许的协议版本。 */
export const TRANSFER_PROTOCOL_VERSION = 1
/** 文件名最多包含的 Unicode 字符数。 */
export const MAX_FILE_NAME_LENGTH = 180
/** 协议错误说明允许的最大字符数。 */
export const MAX_PROTOCOL_ERROR_LENGTH = 300
/** 配对凭证与文件标识采用的 UUID 格式。 */
export const TRANSFER_UUID_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
/** PeerServer 分配的连接标识允许的格式，最多 128 个字符。 */
export const TRANSFER_PEER_ID_PATTERN = /^[a-z0-9](?:[a-z0-9_-]{0,126}[a-z0-9])?$/i
/** 有序可靠数据通道上的消息种类。 */
export const TransferMessageKind = {
  File: 'file', // 文件名和大小声明，接收方确认前不发送正文。
  Start: 'start', // 接收方同意开始传输。
  Chunk: 'chunk', // 带序号的二进制文件数据块。
  Checkpoint: 'checkpoint', // 发送方请求确认当前窗口。
  Ack: 'ack', // 接收方确认已经接收的数据块数量。
  Complete: 'complete', // 发送方已经发送全部正文。
  Received: 'received', // 接收方已验证完整大小并组装文件。
  Cancel: 'cancel', // 任一方取消当前传输。
  Error: 'error', // 明确的协议错误。
} as const
/** 从消息常量派生的消息种类。 */
export type TransferMessageKind = (typeof TransferMessageKind)[keyof typeof TransferMessageKind]
