# Wuming Tools

`wxwuming.github.io` 的个人主页与浏览器端工具箱，使用 Vue 3 + TypeScript + Vite 构建。

## 当前工具

- Markdown → Word（DOCX）
- PDF ↔ Word（DOCX）：支持 PDF 文字提取为可编辑 Word、逐页保留 PDF 页面外观、Word 页面导出为 PDF
- 图片格式转换（PNG / JPEG / WebP）
- 图片高清增强：图片 1× / 2× / 4× 本地放大、降噪、锐化、前后预览与 PNG / JPEG / WebP 下载（非 AI 超分辨率）
- 扫码即传：上传文件后生成手机可直接下载的二维码，支持上传进度、取消、链接复制、保存二维码和主动撤销
- 数据格式转换（JSON / CSV / TSV）
- 二进制表示转换（Text / Hex / Base64 / Bytes）

所有转换均优先在浏览器本地完成，不上传用户文件。

“扫码即传”会在明确点击上传后将所选文件发送到独立的临时文件服务，与本地转换工具采用不同的处理方式。默认单文件最大 100 MiB，上传成功后保留 30 分钟，到期删除；持有二维码或链接的人可在有效期内下载。

### 扫码即传使用与部署

本地运行需要同时启动网页和文件服务，在两个终端分别执行：

```bash
npm run dev:transfer
```

```bash
npm run dev
```

在电脑浏览器打开 Vite 输出的实际局域网地址，例如 `http://电脑的局域网IP:5173/#/tools?tool=scan-transfer`。选择文件并点击“上传并生成二维码”，再用连接同一网络的手机扫码。请使用电脑实际联网网卡的地址；`localhost`、`127.0.0.1` 和虚拟机专用网卡地址无法让普通手机直接访问。操作系统防火墙需要允许手机访问网页端口。

二维码中只包含下载地址，文件作为附件下载，不需要接收方登录或安装软件。上传成功后可以关闭发送页面；关闭页面会丢失当前页面中的撤销凭证，但文件会按原有效期清理。部分扫码应用可能需要在系统浏览器中打开链接并确认保存。到期或撤销无法收回已经下载的文件。

取消上传会停止网页的上传请求；如果服务端已经收完文件、回包尚未到达，已接收文件仍会按有效期删除。

当前 GitHub Pages 仅发布前端，文件服务需要另行部署：

1. 在具备 Node.js 22.18+ 或 24+ 的服务器上部署本仓库，用 `npm run start:transfer` 启动文件服务，并为它配置可被手机访问的 HTTPS 地址。
2. 为后端设置 `TRANSFER_ALLOWED_ORIGINS`，允许工具箱的实际来源，例如 `https://wxwuming.github.io`。使用专用存储目录且只启动一个服务进程。
3. 在 GitHub 仓库的 **Settings → Secrets and variables → Actions → Variables** 中增加 `TRANSFER_API_URL`，值为文件服务的 HTTPS 来源，例如 `https://transfer.example.com`，不包含路径。
4. 重新运行 Pages 发布流程；工作流会把该变量注入 `VITE_TRANSFER_API_URL`。没有配置时，工具展示服务尚未开通并禁用上传。

自行构建时可以参考 [.env.example](.env.example)，在 `.env.local` 中配置 `VITE_TRANSFER_API_URL` 后执行 `npm run build`。公网使用需要相应的服务器、存储与带宽；没有在仓库中绑定第三方文件托管服务。更多环境变量、HTTP 接口、容量边界和部署要求见 [文件服务说明](server/scan-transfer/README.md)。

设计与依赖：前端 `src/features/scan-transfer` 负责上传和二维码交互，后端 `server/scan-transfer` 负责存储与下载，`shared/scan-transfer` 约束二者的协议和输入边界。前端复用已有 `qrcode` 依赖，后端使用 Node.js 内置模块。功能结构及公共能力索引见 [扫码即传模块说明](src/features/scan-transfer/README.md)。

### 图片高清增强使用说明

在工具箱的「文件与格式」中打开「图片高清增强」，选择或拖入 PNG、JPEG 或 WebP 图片（最大 25 MB），设定 1× / 2× / 4× 放大倍数、锐化和降噪强度，点击「开始增强」，对比结果后下载。最多支持 1600 万输出像素、最长边 8192 px；超出限制时请降低放大倍数或换用小尺寸图片。JPEG 导出时透明区域会以白色填充。

图片处理完全在浏览器本地完成，不需要上传或调用外部接口。当前为插值重采样和像素优化方案，适用于适度放大和改善清晰度；无法像 AI 超分辨率模型一样推断原图缺失的真实细节。

### PDF ↔ Word 使用说明

在网页工具箱的「文件与格式」分类中打开「PDF ↔ Word」，选择或拖入文件，点击「转换并下载」。支持 `.pdf` 和 `.docx`（不支持旧版 `.doc`）。PDF 文件上限 35 MB，Word 文件上限 20 MB，单个文档最多 80 页。

- **PDF → 可编辑 Word**：提取 PDF 文本为真正可修改的 Word 段落，支持常见文字版 PDF。PDF 不是结构化的 Word 文档，因此复杂表格、图片、分栏和字体排版可能无法完整还原；扫描件没有可提取文本时，请选「保留页面外观」或先进行 OCR。
- **PDF → 保留页面外观的 Word**：将 PDF 每页绘制成图像嵌入 DOCX，更接近原始视觉效果，但正文不可直接编辑。
- **Word → PDF**：在浏览器内预览 DOCX 页面并转换为图片型 PDF；适合常见文档，但文字不能直接选取复制，自动分页、页眉页脚、复杂布局及字体可能与 Microsoft Word 的原生导出有差异。

以上功能均在浏览器执行，无需独立服务器或外部转换接口。

## 本地开发

```bash
npm install
npm run dev
```

## 构建

```bash
npm run build
npm test
```

产物位于 `dist/`。

## GitHub Pages 部署

仓库建议直接命名为 `wxwuming.github.io`。推送到 `main` 分支后，`.github/workflows/deploy.yml` 会自动构建并发布 `dist/`。

首次使用 GitHub Actions 发布时，请在仓库 Settings → Pages 中将 Source 设置为 **GitHub Actions**。
