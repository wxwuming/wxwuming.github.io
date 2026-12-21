# 扫码即传文件服务

服务接收网页选择的文件并生成临时下载地址。二维码只保存下载地址，接收方通过普通浏览器访问该地址即可下载；不依赖发送端页面保持打开。

## 运行

需要 Node.js 22.18+ 或 24+，使用 Node 原生 TypeScript 支持，不需要安装新的服务框架。

```bash
npm install
npm run start:transfer
```

开发时使用 `npm run dev:transfer` 可以监听源码变化。默认监听 `0.0.0.0:8787`，文件保存在项目的 `.data/scan-transfer/`，不进入 Git。该目录只能由一个服务进程使用；重新启动会恢复仍有效的文件，并删除未完成上传、到期文件和孤立的文件内容。

环境变量：

| 变量 | 默认值 | 用途 |
| --- | --- | --- |
| `TRANSFER_HOST` | `0.0.0.0` | 监听地址 |
| `TRANSFER_PORT` | `8787` | HTTP 端口 |
| `TRANSFER_STORAGE_DIR` | `.data/scan-transfer` | 专用临时存储目录 |
| `TRANSFER_ALLOWED_ORIGINS` | 本地 Vite 地址和 `https://wxwuming.github.io` | 逗号分隔的跨域网页来源，必须是没有末尾斜杠和路径的完整来源 |

服务通过进程环境读取变量；如使用文件配置，可在启动命令中给 Node 添加 `--env-file=.env.transfer`。

## 设计与依赖

文件通过 HTTP 正文逐块落盘，浏览器无需额外构建 multipart 表单，服务也不会把完整文件载入内存。每次上传生成独立的 32 字节随机下载标识和撤销凭证，原始文件名只作为经过校验、编码的附件名称使用。

依赖方向：`main.ts → config.ts / server.ts → http.ts / storage.ts → shared/scan-transfer`。所有服务运行依赖均来自 Node.js 内置模块。共享协议不依赖 Vue、DOM 或 Node.js。

| 模块 | 职责 |
| --- | --- |
| `main.ts` | 进程启动与退出信号 |
| `config.ts`、`types.ts` | 环境配置校验、稳定服务结构与公开错误 |
| `server.ts` | HTTP 路由和附件流 |
| `http.ts` | 来源检查、请求限流、响应头与附件名编码 |
| `storage.ts` | 流式落盘、容量预留、索引恢复、撤销和到期清理 |
| `constants.ts` | 服务容量、频率与超时边界 |
| `../../shared/scan-transfer/` | 路由、请求头、协议结构、文件名和响应校验 |

默认单文件上限 100 MiB，保留 30 分钟，总文件容量上限 1 GiB，最多保留 100 个文件，同时接收最多 4 个上传。每个直接连接 IP 每 10 分钟最多发起 10 次上传。服务每 30 秒清理到期内容，下载请求同时检查有效期，到期后立即停止接受新的下载。

反向代理后的请求按直接连接地址限流，因此多个用户可能共享额度。公开部署时应在代理层按真实来源设置请求速率和并发限制。跨域来源检查只控制浏览器接入，不作为用户身份认证。文件不会被转换、扫描或加密存储，应使用 HTTPS，并在受控目录运行服务。

撤销和到期可以阻止之后的下载，无法收回已经下载的文件或中断所有已经开始的响应。进程停止时不运行清理任务；再次启动时会清理到期文件。若不再运行服务，应由部署环境删除专用存储目录。

## 接口

| 方法与路径 | 说明 |
| --- | --- |
| `GET /api/scan-transfer/info` | 返回单文件大小上限和保留毫秒数 |
| `POST /api/scan-transfer/files` | 原始文件作为正文；`X-Transfer-Filename` 为 URI 编码文件名；返回上传凭据 |
| `GET /api/scan-transfer/files/:id` | 以附件形式下载；不要求 Origin 或撤销凭证 |
| `HEAD /api/scan-transfer/files/:id` | 查询附件响应头 |
| `DELETE /api/scan-transfer/files/:id` | 在 `X-Transfer-Revoke-Token` 中提供撤销凭证 |

上传、撤销与预检请求需要 `Origin` 与同域代理或配置的允许来源一致。下载地址中的标识本身授予有效期内的下载能力，持有链接的人都能下载。撤销凭证只交给发送端，不应写入二维码、日志或公开链接。

## 验证

`npm test` 包含真实 HTTP 上传下载测试，验证中文附件名、正文完整性、撤销权限、过期删除、重启恢复、跨域预检、零字节文件、上传频率、分块超限及非法输入。`npm run build` 同时校验服务端和共享协议的 TypeScript。
