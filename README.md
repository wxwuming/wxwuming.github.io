# Wuming Tools

`wxwuming.github.io` 的个人项目主页与浏览器端工具集合，使用 Vue 3 + TypeScript + Vite 构建。站点根路径 `/` 是项目门户主页，下设两个同级子项目：在线工具箱 `https://wxwuming.github.io/tools/` 与扫码即传 `https://wxwuming.github.io/scan-transfer/`。

## 当前工具

- Markdown → Word（DOCX）
- PDF ↔ Word（DOCX）：支持 PDF 文字提取为可编辑 Word、逐页保留 PDF 页面外观、Word 页面导出为 PDF
- 图片格式转换（PNG / JPEG / WebP）
- 图片高清增强：图片 1× / 2× / 4× 本地放大、降噪、锐化、前后预览与 PNG / JPEG / WebP 下载（非 AI 超分辨率）
- 数据格式转换（JSON / CSV / TSV）
- 二进制表示转换（Text / Hex / Base64 / Bytes）

所有转换均优先在浏览器本地完成，不上传用户文件。

## 扫码即传（独立子项目）

「扫码即传」是部署在站点同级路径 `https://wxwuming.github.io/scan-transfer/` 的独立子项目，项目入口位于 `scan-transfer/`，功能实现位于 `src/features/scan-transfer/`。它使用公共配对及网络辅助服务（PeerJS）建立浏览器连接，正文通过 WebRTC 传输，网络需要时可能由公共 TURN 中继转发，不提供云端文件留存。

### 使用说明

1. 发送设备（电脑或手机）打开 `https://wxwuming.github.io/scan-transfer/`（本地开发为 `http://localhost:5174/scan-transfer/`），选择一个文件，点击「生成分享链接与二维码」。
2. 手机可以扫码；电脑可以打开发送端复制的接收链接，也可以打开快传的「接收文件」入口，粘贴链接后点击「打开配对链接」。核对文件名称和大小后，点击「接收文件」。
3. 接收完成后点击「保存文件」。传输期间双方页面需保持打开，避免设备休眠。
4. 发送端点击「停止分享」或关闭页面后，原二维码和链接失效。停止分享不会收回已经接收或保存的文件。

电脑传电脑时，由电脑 A 分享链接、电脑 B 打开或粘贴链接接收。手机传电脑推荐使用反向扫码：

1. 电脑打开「接收文件」，点击「生成发送二维码」。
2. 手机扫描电脑上的二维码，在发送页选择文件，点击「发送到对方设备」。另一台电脑也可以打开电脑生成的发送链接。
3. 电脑核对手机发送的文件名称和大小，点击「接收文件」；确认前不传输正文。
4. 完成后，电脑点击「保存文件」。如需继续，先保存当前文件，再点击「接收下一份文件」，让手机重新扫描新的二维码。

也可以由手机在默认发送页生成分享链接，让电脑打开或粘贴链接接收。所有方向复用相同的分块、确认、取消和保存协议。

接收链接形如 `https://wxwuming.github.io/scan-transfer/#/receive?receive=…&key=…`，配对信息只放在哈希中。旧版工具箱地址（`/tools/#/tools?tool=scan-transfer…` 或 `/#/tools?tool=scan-transfer…`）会自动跳转到新项目并保留配对参数。

反向扫码使用 `https://wxwuming.github.io/scan-transfer/#/send?peer=…&key=…`，链接打开方负责发送文件。电脑的等待接收页面一次只接受一个连接；传输完成后会保留当前文件，其他设备不能覆盖，开始下一次接收时才释放结果并生成新的配对邀请。

网页直接部署到 GitHub Pages，无需文件服务、云存储账号或部署环境变量；`npm run build` 会同时构建工具箱和扫码即传。WebRTC 要求安全上下文，本机 `localhost` 属于安全上下文，手机联调与正式使用需通过可访问的 HTTPS 网站。

默认单文件最大 500 MiB，接收端会在内存中组装文件。超过 100 MiB 时，发送和接收页面会提示内存占用；提高程序上限不代表所有手机都能稳定接收大文件。文件按 16 KiB 数据块传输，每 16 块等待一次接收确认，避免一次性排入整个文件。一个发送页面同一时间服务一个接收设备；完成或取消后，可以继续扫描仍有效的二维码。

发送端与公共配对服务意外断开时，当前二维码和接收链接失效，已建立的数据通道仍可继续传输。已经完整接收的文件会保留在接收页面中，发送端离线或配对服务断开后仍可保存；关闭或离开接收页面会释放本地结果。

PeerJS 官方公共服务无需个人账号，客户端沿用官方默认的 STUN/TURN 配置。服务可用性、网络策略和浏览器能力仍会影响连接；部分公网环境可能失败，界面会提示超时、对端离线或重新连接。部分扫码应用需要选择「在浏览器中打开」才能使用 WebRTC 或保存附件。

功能设计、模块职责、协议边界、测试与公共能力索引见 [扫码即传模块说明](src/features/scan-transfer/README.md)。

### 图片高清增强使用说明

在工具箱的「文件与格式」中打开「图片高清增强」，选择或拖入 PNG、JPEG 或 WebP 图片（最大 25 MB），设定 1× / 2× / 4× 放大倍数、锐化和降噪强度，点击「开始增强」，对比结果后下载。最多支持 1600 万输出像素、最长边 8192 px；超出限制时请降低放大倍数或换用小尺寸图片。JPEG 导出时透明区域会以白色填充。

图片处理完全在浏览器本地完成，不需要上传或调用外部接口。当前为插值重采样和像素优化方案，适用于适度放大和改善清晰度；无法像 AI 超分辨率模型一样推断原图缺失的真实细节。

### PDF ↔ Word 使用说明

在网页工具箱的「文件与格式」分类中打开「PDF ↔ Word」，选择或拖入文件，点击「转换并下载」。支持 `.pdf` 和 `.docx`（不支持旧版 `.doc`）。PDF 文件上限 35 MB，Word 文件上限 20 MB，单个文档最多 80 页。

- **PDF → 可编辑 Word**：提取 PDF 文本为真正可修改的 Word 段落，支持常见文字版 PDF。PDF 不是结构化的 Word 文档，因此复杂表格、图片、分栏和字体排版可能无法完整还原；扫描件没有可提取文本时，请选「保留页面外观」或先进行 OCR。
- **PDF → 保留页面外观的 Word**：将 PDF 每页绘制成图像嵌入 DOCX，更接近原始视觉效果，但正文不可直接编辑。
- **Word → PDF**：在浏览器内预览 DOCX 页面并转换为图片型 PDF；适合常见文档，但文字不能直接选取复制，自动分页、页眉页脚、复杂布局及字体可能与 Microsoft Word 的原生导出有差异。

以上功能均在浏览器执行，无需独立服务器或外部转换接口。

## 视觉系统与界面模块

页面沿用 Wuming 的墨绿与荧光绿，以暖白背景、明确的字号层级和列表分隔线组织内容。强调色用于品牌、主要入口和选中状态；工具工作区优先保证扫描效率和表单可读性。手机端工具目录默认收起，可通过「切换工具」展开。

- `shared/styles/`：跨门户、工具箱与扫码即传共用的设计变量、基础控件和页头页脚；不依赖 Vue。
- `shared/styles/motion.css`：首页品牌笔触、快捷工作台展开、页面/工具切换、搜索弹层与收藏反馈；动效使用 CSS 和 Vue 内置 Transition，不引入动画依赖，不运行常驻循环。系统开启减少动态效果时取消空间位移，保留简短的颜色与透明度反馈。
- `src/styles.css`：工具站样式入口，按职责导入样式。
- `src/styles/home.css`、`workspace.css`、`search.css`：首页、工具工作区和搜索界面。
- `src/styles/controls.css`：工具组件共用的输入、上传、编辑器与结果展示。
- `src/styles/tool-utilities.css`、`media-tools.css`：文本/数据类和媒体类工具的专属布局。
- `src/constants/ui.ts`：快捷工具、键盘操作与弹层焦点范围常量。
- `src/utils/toolCatalog.ts`：复用工具目录的搜索、标识解析和链接生成；新增工具查询逻辑应先检查此模块。
- `src/utils/domTarget.ts`：复用可编辑事件目标判断和主要内容聚焦，避免快捷键打断输入或跳转链接修改哈希路由。
- `src/constants/site.ts`：站点标题、说明和元信息属性常量；工具切换保留视口位置，浏览器前进后退恢复历史滚动位置。

依赖方向为「页面 / 组件 → 目录查询与交互常量 → 工具目录」，样式依赖方向为「页面样式 → 共享设计变量」。目录仍由 `src/data/tools.ts` 提供，收藏和最近使用仍由 `src/services/toolPreferences.ts` 管理。

门户通过 `/shared/styles/` 引用相同的样式源；工具箱与扫码即传由 Vite 打包共享样式。部署工作流会将共享 CSS 复制到 `dist/shared/styles/`，静态预览整站时也需要包含此目录。全局搜索支持 Ctrl/Command K、方向键、Enter、Esc 和 Tab 焦点循环，关闭后恢复原控件焦点。

## 本地开发

```bash
npm install
npm run dev               # 工具箱：http://localhost:5173/tools/
npm run dev:scan-transfer # 扫码即传：http://localhost:5174/scan-transfer/
```

两个子项目可同时启动，各自独立预览。

## 构建

```bash
npm run build
npm test
```

`npm run build` 先执行 `vue-tsc -b` 类型检查（覆盖 `src/` 与 `scan-transfer/`），再依次构建：

- `dist/tools/`：在线工具箱（`vite.config.ts`，`base: '/tools/'`）
- `dist/scan-transfer/`：扫码即传（`vite.scan-transfer.config.ts`，`base: '/scan-transfer/'`）

`portal/` 是站点根门户主页（纯静态，无构建步骤），发布时由工作流复制到 `dist/` 根目录。

## GitHub Pages 部署

仓库需命名为 `wxwuming.github.io`，站点结构如下：

| 路径 | 内容 | 来源 |
| --- | --- | --- |
| `/` | 个人项目主页（门户） | `portal/` |
| `/tools/` | Wuming Tools 在线工具箱 | `vite.config.ts` 构建产物 `dist/tools/` |
| `/scan-transfer/` | 扫码即传（独立子项目） | `vite.scan-transfer.config.ts` 构建产物 `dist/scan-transfer/` |
| `/<name>/` | 后续子项目 | 同仓库子目录，或独立仓库开启 Pages 后自动挂载 |

推送到 `main` 分支后，`.github/workflows/deploy.yml` 会自动运行测试、构建两个子项目，并把 `portal/` 复制到 `dist/` 根目录后发布整个 `dist/`。旧地址 `https://wxwuming.github.io/#/tools?...` 会由根主页脚本自动跳转到 `https://wxwuming.github.io/tools/#/tools?...`；旧版扫码即传链接会被工具箱路由或根主页脚本引导到 `/scan-transfer/`。

首次使用 GitHub Actions 发布时，请在仓库 Settings → Pages 中将 Source 设置为 **GitHub Actions**。改造方案与验收清单见 [GitHub Pages 多子项目改造方案](docs/github-pages-subproject-plan.md)。
