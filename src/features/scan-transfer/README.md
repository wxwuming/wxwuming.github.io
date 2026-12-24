# 扫码即传

## 设计思路

功能作为独立子项目部署在 GitHub Pages 的 `/scan-transfer/` 路径下（与工具箱 `/tools/` 同级），项目入口位于仓库根目录 `scan-transfer/`，使用 PeerJS 官方公共信令建立 WebRTC 数据连接，不需要个人云平台账号、API 密钥或自建文件服务。发送端选择本地文件并生成接收二维码，接收端扫码连接、核对文件名称与大小，主动确认后接收正文，最后点击保存文件。

页面沿用既有工具工作区的浅色、绿色强调、按钮与图标。发送端按文件选择、分享动作、二维码的顺序组织；接收链接直接展示单列文件面板，以“接收文件”为主标题，隐藏工具箱简介、目录和工作区工具栏，让手机扫码后直接进入连接、确认、进度和保存流程。窄屏按阅读顺序堆叠。

电脑和手机共用“发送文件 / 接收文件”入口。默认发送页不限定设备；无配对参数的 `#/receive` 提供“生成发送二维码”和配对链接粘贴表单，只接受当前站点、当前子项目且配对字段完整唯一的链接。电脑互传、手机传电脑均可由发送端分享链接后，在接收设备打开或粘贴链接。带配对信息的旧接收链接保持原行为。

反向扫码把文件角色与连接发起方向分开：电脑作为接收端创建在线邀请，手机打开 `#/send?peer=…&key=…` 后先选文件，再主动连接电脑；电脑的入站通道挂载接收协议，手机的出站通道挂载发送协议。电脑核对文件并确认接收后，手机才发送正文。发送链接也可在另一台电脑打开。无需增加文件服务或改变正文协议。

接收邀请一次服务一个文件：连接建立后隐藏邀请二维码，拒绝额外连接；完成后保留结果，只有用户主动点击“接收下一份文件”才释放旧 Blob URL、关闭旧身份并生成新邀请。重新接收前应先保存当前文件，手机需要重新扫描新的二维码。

双方需在传输期间保持页面打开。链接只对应当前在线会话，停止分享或关闭发送页面后失效，不提供临时云端文件留存，也不依赖服务端定时删除。已经接收完成的文件保存在接收页面的本地 Blob 中，保存前需保持接收页面打开。

## 架构与模块职责

```text
scan-transfer/ScanTransferApp.vue → scan-transfer/router.ts → ScanTransferTool.vue
  ├─ ScanTransferSender.vue → ScanTransferResult.vue
  ├─ ScanTransferReceiveEntry.vue → ScanTransferReceive.vue → ScanTransferResult.vue
  └─ ScanTransferReceive.vue（带配对参数）

发送与接收组件 → composables/useScanTransfer.ts
  ├─ transport/publicPeer.ts → PeerJS 官方公共服务
  ├─ transport/peerConnection.ts → WebRTC 可靠数据通道
  └─ session/TransferFileSessions.ts → protocol/sender.ts ↔ protocol/receiver.ts
```

| 模块 | 功能与作用范围 |
| --- | --- |
| `scan-transfer/ScanTransferApp.vue`、`router.ts` | 独立子项目外壳与哈希路由（`#/` 通用发送、`#/receive` 通用接收、`#/send` 向指定设备发送），导航指向门户与工具箱 |
| `ScanTransferTool.vue` | 按明确路由区分扫码发送与原扫码接收；地址或角色变化时重建页面 |
| `TransferNavigation.vue`、`ScanTransferReceiveEntry.vue` | 通用收发入口、扫码发送邀请、粘贴并校验双向配对链接后进入对应角色 |
| `navigation/constants.ts` | 收发路由路径与名称，供链接、路由和导航共用 |
| `ScanTransferSender.vue` | 单文件选择/拖放、生成分享或主动向配对设备发送、发送确认进度 |
| `ScanTransferReceive.vue` | 创建接收邀请或自动连接发送端、核对文件并接收、保存和下一次接收 |
| `ScanTransferResult.vue` | 根据文件角色展示发送/接收链接、二维码、复制和保存动作 |
| `TransferProgress.vue` | 两个角色共用的真实字节进度 |
| `composables/useScanTransfer.ts` | 页面状态、收发角色与连接方向编排、异步代次隔离、身份与 Blob URL 生命周期 |
| `session/TransferFileSessions.ts` | 在已有通道上挂载单文件收发协议、更新状态、隔离旧回调并保留完整结果 |
| `transport/publicPeer.ts` | 公共信令身份、入站/出站握手、连接超时与关闭 |
| `transport/peerConnection.ts` | 将 PeerJS 异步编码和事件适配成内部可靠消息通道 |
| `protocol/sender.ts` | 本地文件分块读取、窗口确认、最终完整接收确认 |
| `protocol/receiver.ts` | 接收确认、序号与长度校验、组装完整附件、取消时释放缓存 |
| `protocol/pending.ts` | 单个窗口的确认等待与超时释放 |
| `protocol/validation.ts` | 配对地址、文件名、文件容量、消息字段和版本边界 |
| `protocol/invite.ts` | 保留项目路径的双向配对链接生成、角色解析与同项目粘贴链接校验 |
| `protocol/constants.ts` | 协议版本、消息种类、容量、窗口与超时 |
| `viewConstants.ts` | 页面角色、交互阶段与二维码规格 |
| `types/` | 按协议、通道、公共信令和页面状态分层的稳定类型 |
| `types/session.ts` | 将文件收发角色和可选连接目标独立定义；无目标时等待入站连接 |
| `styles.css` | 限定在功能根节点内的表单和接收页共享样式 |

依赖方向为视图 → composable → transport/session → protocol → 类型与常量。页面会话通过同一个 `connectTarget` 操作按本地角色选择发送或接收，不为两个方向复制连接函数。协议不依赖 Vue 或 PeerJS，可以使用成对可靠通道独立验证。运行依赖复用已有 Vue 3、Vue Router、qrcode 与 PeerJS（当前锁定 1.5.5）；PeerJS 内部使用 BinaryPack 编码混合控制消息与二进制数据。

## 连接与部署

`new Peer({ secure: true })` 使用官方公共信令以及 SDK 默认 STUN/TURN 配置。TURN 在需要时转发传输数据，因此界面明确说明可能经过公共中继；不声称文件永远不经过其他服务器。公共服务的可用性和网络策略不受本站控制，部分公网环境仍可能无法连接。

执行 `npm run build` 会同时构建工具箱与扫码即传：扫码即传由 `vite.scan-transfer.config.ts` 以 `base: '/scan-transfer/'` 输出到 `dist/scan-transfer/`，再由既有 [.github/workflows/deploy.yml](../../../.github/workflows/deploy.yml) 发布整个 `dist/`。无需设置传输服务来源环境变量，也无需启动其他进程。本机开发使用 `npm run dev:scan-transfer`，访问 `http://localhost:5174/scan-transfer/`，`localhost` 属于浏览器认可的开发安全上下文；手机使用应打开已部署的 HTTPS 地址。浏览器会拒绝非安全上下文中的连接。

接收链接位于 `https://wxwuming.github.io/scan-transfer/#/receive?receive=…&key=…`，配对信息处于 URL 哈希中，不作为 Pages 的 HTTP 查询参数。`createTransferInviteUrl` 会保留当前页面路径（`/scan-transfer/`）并只替换哈希。旧版工具箱扫码链接（`/tools/#/tools?tool=scan-transfer…`）由工具箱路由或根主页脚本重定向到新地址并保留配对参数。信令协商仍会交换版本和随机配对凭证；该凭证仅用于隔离当前会话，不等价于接收者身份认证。持有链接的人可以连接接收。页面不将配对状态或文件正文写入 localStorage。

发送邀请位于 `https://wxwuming.github.io/scan-transfer/#/send?peer=…&key=…`，同样仅在哈希中携带配对信息。`/send` 路由优先确定发送角色，携带 `key` 不会再被误判为接收页；残缺或多值配对参数会显式报错。链接只作用于当前在线会话，持有接收端邀请链接的人可以请求向该设备发送文件，文件正文仍需接收端主动确认。

## 协议与资源边界

- 单文件最多 500 MiB，由 `protocol/constants.ts` 的 `MAX_TRANSFER_MIB` 统一配置；容量校验、页面说明与错误提示均派生自此配置。
- 接收端仍需在内存中组装完整文件；超过 100 MiB 时双方页面提示内存占用。500 MiB 是程序上限，并非所有手机的稳定接收能力，低内存设备可能失败。
- 每个正文块最多 16 KiB，每 16 块等待一次接收确认，使网络队列按窗口推进。
- 接收端点击开始前只交换文件名称与大小，不传正文。
- 每块校验文件标识、顺序和预期长度，总字节数一致后才提供保存链接。正文以 `application/octet-stream` 组装，不渲染为页面内容。
- 发送端以对端确认更新进度；最后收到 `Received` 才宣布完整送达。
- 每个发送页面同时服务一个接收设备，其他连接被拒绝；完成或取消后可重新扫码。
- 每个等待接收页面一次接受一个发送设备；完成后拒绝其他连接，保留结果直至用户停止或主动开始下一次接收。
- 公共信令和设备握手最多等待 25 秒，传输窗口/新数据最多等待 30 秒，已连接但未确认接收的占用最多保留 2 分钟。
- 公共信令掉线后不再提供新配对链接，已经建立的数据通道继续独立判断传输结果。完整接收后的本地文件不会因后续信令错误或发送端离线而丢失；保存前仍需保持接收页面打开。
- 停止、切换工具、换接收链接或卸载组件时关闭连接，取消计时器，释放未完成缓存和对象 URL。停止分享不能收回对方已经接收的文件。

## 验证

`npm test` 包含以下直传验证：

- `tests/scanTransferP2p.test.mjs`：接收确认前无正文、跨窗口中文文件的逐字节一致性、空文件、未确认时的窗口上限、取消断连、未知/非法消息、超时、容量和配对凭证、独立项目 `/scan-transfer/` 路径链接。
- `tests/scanTransferLifecycle.test.mjs`：完整结果在信令结束后仍可保存、信令掉线后当前接收继续、信令网络错误分类，以及未打开的握手在停止时立即拒绝并清理监听器。
- `tests/scanTransferRoute.test.mjs`：扫码即传独立路由的发送/接收页面服务端渲染，工具箱目录不再包含该工具，旧地址映射到 `/scan-transfer/`。
- `tests/scanTransferInvite.test.mjs`：接收链接往返、同站点和项目边界、错误路由、缺失/重复/非法配对参数。
- `tests/scanTransferPairing.test.mjs`：原发送邀请与反向扫码的双页面集成、确认前无正文、跨窗口逐字节一致性、取消、错误凭证、额外连接、断线保留结果、下一次接收及停止后迟到回调。
- `tests/helpers/scanTransferHarness.mjs`、`scanTransferGateway.mjs`：协议与页面测试共享的可靠通道、异步等待、Vue 页面工厂及受控信令网关，避免复制测试基础逻辑。

`npm run build` 校验前端 TypeScript（覆盖 `src/` 与 `scan-transfer/`）并生成完全静态产物；Pages 工作流先运行测试，再构建并发布。

自动化使用受控通道与信令身份，不覆盖完整的浏览器文件传输、移动端视觉或真机公网连通性，也不能证明公共 TURN 在实际网络中可达。发布后仍需使用真实的电脑宽带和手机移动网络检查连接、传输和保存，并检查窄屏显示；扫码应用能力不够时应切换系统浏览器。

本次开发另用本机两个真实浏览器页面，经公共配对建立 WebRTC 连接，分别验证原发送邀请的粘贴链接接收和反向扫码邀请，覆盖合成文本文件选择、接收确认、双方完成、下载保存及取消下一次等待；下载结果与原文件内容一致。同时检查桌面与手机窄屏布局。该验证不等同于手机真机或跨网络传输验证。

## 公共能力索引

增加或修改通用能力前，先在以下位置查询并复用：

| 需求 | 现有能力 |
| --- | --- |
| 工具标识、目录、组件懒加载 | `src/constants/tools.ts`、`src/data/tools.ts`、`src/data/toolComponents.ts` |
| 收藏与最近使用 | `src/services/toolPreferences.ts` |
| 消息固定值、容量与时间边界 | `protocol/constants.ts` |
| 文件名、文件声明、配对凭证、消息校验 | `protocol/validation.ts` |
| 双向配对链接生成、角色解析与粘贴链接校验 | `protocol/invite.ts` |
| 收发路由路径与名称 | `navigation/constants.ts` |
| 公共信令身份、握手超时与取消 | `transport/publicPeer.ts` |
| PeerJS 数据消息适配与监听器释放 | `transport/peerConnection.ts` |
| 可替换可靠通道 | `types/transport.ts` 的 `TransferConnection` |
| 传输确认与失败边界 | `protocol/sender.ts`、`protocol/receiver.ts`、`protocol/pending.ts` |
| 页面会话与下载对象 URL 生命周期 | `composables/useScanTransfer.ts` |
| 文件协议到页面状态的绑定与单连接管理 | `session/TransferFileSessions.ts` |
| 页面测试上下文、成对可靠通道、异步等待 | `tests/helpers/scanTransferHarness.mjs` |
