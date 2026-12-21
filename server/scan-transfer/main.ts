/** 文件服务命令行入口：加载部署配置、监听端口并处理退出信号。 */
import { readTransferServerConfig } from './config.ts'
import { createTransferServer } from './server.ts'

const config = readTransferServerConfig(process.env)
const server = await createTransferServer(config)
server.listen(config.port, config.host,
  /** @returns 无返回值。 */
  () => console.info(`扫码即传文件服务已启动：http://${config.host}:${config.port}`))

/**
 * 停止接收新请求，等待当前请求结束后退出；未过期文件下次启动会恢复。
 * @returns 无返回值。
 */
function shutdown(): void {
  server.close()
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
