# 扫码即传前端

## 设计

这是现有工具工作区中的功能扩展，沿用工具箱的浅色、绿色强调和原有按钮、输入框与图标。页面先提供选择文件和明确的上传动作，再展示二维码、有效期和下载链接；窄屏按照相同顺序垂直排列。

界面明确区分本地选文件与上传文件，只有用户点击“上传并生成二维码”后发送正文。上传回包及其中的独立撤销凭证只在当前组件内存中保存，不写入 localStorage。二维码只包含下载地址，不含撤销凭证。

## 架构与依赖

```text
ToolsView.vue
  → data/toolComponents.ts
    → ScanTransferTool.vue
      → useScanTransfer.ts → api.ts → 临时文件服务
      → ScanTransferResult.vue

shared/scan-transfer
  → 前端和后端共同使用的协议、常量和边界校验
```

| 模块 | 功能与范围 |
| --- | --- |
| `ScanTransferTool.vue` | 服务状态、单文件选择/拖放、上传进度与取消、上传处理说明 |
| `ScanTransferResult.vue` | 二维码、下载链接、剩余时间、复制与主动撤销入口 |
| `useScanTransfer.ts` | 响应式状态与生命周期、上传/撤销流程、到期检查、二维码生成 |
| `api.ts` | HTTP 限制查询、可取消的 XHR 上传、独立凭证撤销、响应校验 |
| `configuration.ts` | 文件服务来源解析与 HTTPS 页面配置校验 |
| `countdown.ts` | 服务端时间差与单调时钟的倒计时，不要求两端系统时钟同步 |
| `types.ts` | 上传输入、稳定页面状态、上下文和组件属性类型 |
| `constants.ts` | 页面阶段、请求超时和二维码输出规格 |

运行依赖只有已有的 Vue 3 与 `qrcode`，共享协议使用原生 TypeScript。浏览器的 XMLHttpRequest 提供上传进度，AbortController 管理取消与卸载，剪贴板不可用时保留只读链接供手动选择。

## 配置

`configuration.ts` 读取构建时的 `VITE_TRANSFER_API_URL`。开发模式留空时，由根目录 [vite.config.ts](../../../vite.config.ts) 将 `/api/scan-transfer` 同域代理到 `http://127.0.0.1:8787`；生产构建必须配置不含路径的文件服务来源，HTTPS 网页只接受 HTTPS 服务。变量示例见 [.env.example](../../../.env.example)。

GitHub Pages 的 [发布流程](../../../.github/workflows/deploy.yml) 将仓库变量 `TRANSFER_API_URL` 注入 `VITE_TRANSFER_API_URL`；未配置时禁用上传。Pages 仅发布前端，文件服务需要独立部署，并将临时文件持久化到专用存储目录。运行方式、服务端变量及重启恢复规则见 [文件服务说明](../../../server/scan-transfer/README.md)。

## 状态

`TransferPhase` 固定值使用 `as const` 并派生类型。连接成功后才允许选择和上传；上传期间可以取消。链接有效时保留当前文件，撤销后才能换文件，避免无意遗留多个未撤销上传。到期时移除可用链接与二维码，保留重新上传入口。

组件卸载会中止进行中的上传和控制请求，并释放事件监听和计时器。已成功上传的文件继续由服务端按有效期管理；重新打开工具不会找回上次会话的撤销凭证。

取消请求时，文件正文可能已被服务端完整接收，网页尚未拿到回包。此时不能承诺文件立即删除，界面会明确提示已接收内容仍按有效期清理。倒计时采用回包中的 `createdAt` / `expiresAt` 时间差和 `performance.now()`，避免客户端系统时钟提前、落后或被调整导致状态跳变；网络回包耗时可能造成少量显示偏差，实际下载资格始终由服务端检查。

## 公共能力索引

增加工具或通用能力前，可先在以下位置查询，避免重复实现：

| 需求 | 现有位置与能力 |
| --- | --- |
| 工具固定标识、最近使用数量、偏好事件 | `src/constants/tools.ts`：`ToolId`、`RECENT_TOOLS_LIMIT`、`ToolPreferenceEvent` |
| 工具分组、描述与关键词 | `src/data/tools.ts`：`toolGroups`、`allTools`、`getToolGroup` |
| 工具标识校验 | `src/utils/toolId.ts`：`isToolId` |
| 收藏与最近使用 | `src/services/toolPreferences.ts`：`readRecentToolIds`、`recordRecentTool`、`readFavoriteToolIds`、`toggleFavoriteTool` |
| 工具组件懒加载 | `src/data/toolComponents.ts`：`toolComponents`；按 `ToolId` 完整校验注册 |
| 共享传输路径、请求头与时间/容量单位 | `shared/scan-transfer/constants.ts` |
| 文件名与接口响应校验 | `shared/scan-transfer/validation.ts`：`validateTransferFileName`、`parseTransferLimits`、`parseTransferReceipt` |
| 临时文件 HTTP 服务、存储与删除 | `server/scan-transfer`，见该目录 README |

现有 `src/data/tools.ts` 继续转导出原有类型、偏好事件与方法，已有首页和快速搜索不需要更换导入路径。
