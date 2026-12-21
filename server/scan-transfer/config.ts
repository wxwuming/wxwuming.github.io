/** 从环境变量读取并校验临时文件服务配置；非法配置会阻止启动。 */
import { resolve } from 'node:path'
import { DEFAULT_TRANSFER_MAX_BYTES, DEFAULT_TRANSFER_RETENTION_MS } from '../../shared/scan-transfer/constants.ts'
import { TransferLimits } from '../../shared/scan-transfer/types.ts'
import { DEFAULT_TRANSFER_ORIGINS, DEFAULT_TRANSFER_PORT, MAX_TCP_PORT } from './constants.ts'
import { TransferServerConfig } from './types.ts'

/**
 * 读取文件服务部署配置。
 * @param environment 进程环境变量。
 * @returns 经过校验的运行配置。
 */
export function readTransferServerConfig(environment: NodeJS.ProcessEnv): TransferServerConfig {
  const port = environment.TRANSFER_PORT === undefined ? DEFAULT_TRANSFER_PORT : Number(environment.TRANSFER_PORT)
  if (!Number.isInteger(port) || port < 1 || port > MAX_TCP_PORT) throw new Error('TRANSFER_PORT 必须是有效的 TCP 端口。')
  const host = environment.TRANSFER_HOST ?? '0.0.0.0'
  if (!host.trim()) throw new Error('TRANSFER_HOST 不能为空。')
  const origins = environment.TRANSFER_ALLOWED_ORIGINS === undefined
    ? DEFAULT_TRANSFER_ORIGINS : environment.TRANSFER_ALLOWED_ORIGINS.split(',').map(trimOrigin)
  for (const origin of origins) {
    const parsed = new URL(origin)
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin) throw new Error(`无效的网页来源：${origin}`)
  }
  return new TransferServerConfig(host, port,
    resolve(environment.TRANSFER_STORAGE_DIR ?? '.data/scan-transfer'), new Set(origins),
    new TransferLimits(DEFAULT_TRANSFER_MAX_BYTES, DEFAULT_TRANSFER_RETENTION_MS))
}

/**
 * 去除配置中来源地址两侧的空白。
 * @param origin 逗号分隔的单个来源。
 * @returns 去除空白后的来源。
 */
function trimOrigin(origin: string): string {
  return origin.trim()
}
