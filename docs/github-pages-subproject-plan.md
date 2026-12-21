# GitHub Pages 多子项目改造方案

> 目标：把当前工具箱从 `https://wxwuming.github.io/` 迁移到 `https://wxwuming.github.io/tools/`，把根路径 `https://wxwuming.github.io/` 留给门户主页，后续各子项目统一挂在 `https://wxwuming.github.io/<子项目>/`。
>
> 依据：仓库 remote 为 `ssh://git@github.com/wxwuming/wxwuming.github.io.git`，实际用户名为 `wxwuming`，下文均用真实地址。
>
> 状态：**已按方案 A 完成代码改造**（分支 `feat/subpath-tools`），待提交推送并在线上验收。

## 1. 结论

**可以，而且改造成本很低。** 工具箱是 Vue 3 + Vite 单页应用：路由使用 hash 模式（`createWebHashHistory`），所有静态资源都通过 Vite 构建、没有硬编码的根路径引用。只要把 Vite 的 `base` 改为 `/tools/`、把构建产物放进站点根目录下的 `tools/` 子目录，再在根目录放一个门户静态页即可。业务代码（工具组件、扫码即传、PDF/OCR 等）**零改动**。

构建产物中：

- `index.html` 的 `/favicon.svg` → `/tools/favicon.svg`
- 入口脚本 `/assets/index-*.js`、样式 → `/tools/assets/...`
- pdf.js Worker `pdf.worker.min-*.mjs` → `/tools/assets/pdf.worker.min-*.mjs`（`pdfWordConvert.ts` 用 `?url` 导入，Vite 自动拼接 base）
- 各工具懒加载 chunk 使用相对导入（`import("./xxx.js")`），自动适配任意 base

### 两种落地方案对比

| 维度 | 方案 A：单仓库多子目录（推荐并已采用） | 方案 B：独立仓库（项目站点） |
| --- | --- | --- |
| 仓库结构 | 沿用 `wxwuming.github.io` 一个仓库 | 根门户留在 `wxwuming.github.io`，工具箱迁到新仓库 `wxwuming/tools` |
| 发布方式 | 一个 workflow 产出 `dist/index.html` + `dist/tools/` | 每个子项目一个仓库、一套 workflow |
| 工具箱代码改动 | 改 `vite.config.ts`、`deploy.yml`、`README.md`，新增 `portal/` | 同左，另需拆仓库、迁移代码 |
| 新增子项目 | 在 `dist/<name>/` 增加目录和构建步骤 | 新建同名仓库并开启 Pages，自动出现在 `/<仓库名>/` |
| 适用场景 | 子项目数量不多、希望一处维护、统一视觉 | 各子项目独立迭代、独立协作者、独立发布节奏 |

**推荐方案 A**。并且方案 A 与「独立仓库项目站点」可以混用：以后想用一个独立仓库发布某个子项目（如 `wxwuming/blog`），只要该仓库开启 Pages，GitHub 会自动把它挂在 `https://wxwuming.github.io/blog/`，根仓库无需任何改动，门户主页加一张卡片链接即可。

## 2. GitHub Pages 机制要点

- **根路径只属于 `wxwuming.github.io` 仓库**：账号下只有名为 `wxwuming.github.io` 的仓库发布在 `/`；其他仓库开启 Pages 后自动发布在 `/<仓库名>/`，仓库名即 URL 路径（建议全小写，如 `tools`）。
- **当前发布方式**：`.github/workflows/deploy.yml` 使用 `actions/upload-pages-artifact` + `actions/deploy-pages`，上传的 artifact 目录结构**原样映射为 URL 路径**。站点根放 `index.html` 就是根主页，放 `tools/index.html` 就是 `/tools/`。
- **自定义域名不影响路径**：以后绑定自己的域名，`/tools/` 结构仍然成立。
- **配额**：单个 Pages 站点建议不超过 1 GB、每月 100 GB 软带宽、每小时约 10 次构建；当前 `dist/` 只有几 MB，无压力。
- **不要重命名 `wxwuming.github.io` 仓库**：一旦改名，根站点就消失（会变成 `/<新名字>/` 项目站点）。要走方案 B，应新建仓库推送代码，而不是改名现有仓库。

## 3. 目标 URL 结构

```text
https://wxwuming.github.io/                                 → 根门户主页（静态页）
https://wxwuming.github.io/tools/                           → 工具箱首页（原 https://wxwuming.github.io/#/）
https://wxwuming.github.io/tools/#/tools?tool=scan-transfer → 工具箱内的某个工具（hash 路由）
https://wxwuming.github.io/<其他子项目>/                    → 其他子项目
```

注意：工具箱使用 hash 路由，迁移只改变 `#` 之前的前缀；`#` 之后的路径与参数不变。hash 路由的好处是子路径下不需要服务端 SPA 回退，刷新任何页面都不会 404。

## 4. 代码改动清单（方案 A，已实施）

| 文件 | 是否改动 | 说明 |
| --- | --- | --- |
| `vite.config.ts` | 已改 | `base: '/'` → `base: '/tools/'`；新增 `build: { outDir: 'dist/tools', emptyOutDir: true }` |
| `index.html` | 不改 | Vite 自动给 `/favicon.svg` 加 base（已验证） |
| `src/router.ts`、`src/views/*`、`src/components/*` | 不改 | hash 路由，`RouterLink` 用路由路径，与部署路径无关 |
| `src/utils/pdfWordConvert.ts` | 不改 | `?url` 导入自动带 base，Worker 地址为 `/tools/assets/pdf.worker.min-*.mjs` |
| `src/components/tools/ImageOcrTool.vue` | 不改 | tesseract.js 默认从 CDN 加载引擎和语言包，与页面路径无关 |
| `src/features/scan-transfer/*` | 不改 | 纯静态 WebRTC 直传；接收链接生成函数保留 `pathname`、只替换 hash，`/tools/` 路径自动保留 |
| `.github/workflows/deploy.yml` | 已改 | Build 之后新增 Assemble site 步骤，把 `portal/` 拷到 `dist/` 根并校验两个 `index.html` |
| `portal/`（新增） | 已增 | 根门户主页：`index.html`、`portal.css`、`favicon.svg`，内含旧链接跳转脚本 |
| `README.md` | 已改 | 更新站点结构、访问地址、本地开发地址、构建产物与部署说明 |

### 4.1 `vite.config.ts`（当前实现）

```ts
export default defineConfig({
  plugins: [vue()],
  // 工具箱部署在站点根的子路径下：https://wxwuming.github.io/tools/
  base: '/tools/',
  build: {
    outDir: 'dist/tools',
    emptyOutDir: true,
  },
  server: {
    host: '0.0.0.0',
  },
})
```

> 不要写成相对 base（`./`）：hash 路由配合相对 base 容易在深层地址下出现资源 404，固定 `/tools/` 最稳。
> 本地开发访问地址随之变为 `http://localhost:5173/tools/`，`npm run preview` 变为 `http://localhost:4173/tools/`。

### 4.2 `.github/workflows/deploy.yml`（当前实现）

在 `Build` 与 `Setup Pages` 之间新增组装步骤，其余步骤不变：

```yaml
      - name: Build
        run: npm run build
      - name: Assemble site
        run: |
          cp -r portal/. dist/
          test -f dist/index.html
          test -f dist/tools/index.html
      - name: Setup Pages
        uses: actions/configure-pages@v5
      - name: Upload artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist
```

组装后的 artifact 结构：

```text
dist/
├── index.html        → https://wxwuming.github.io/
├── portal.css
├── favicon.svg
└── tools/
    ├── index.html    → https://wxwuming.github.io/tools/
    ├── favicon.svg
    └── assets/...
```

### 4.3 扫码即传（scan-transfer）影响分析

- 当前版本已改为纯静态的浏览器 WebRTC 直传（PeerJS 公共信令），没有自建文件服务、CORS 白名单或部署环境变量，迁移不涉及任何后端配置。
- 接收链接由 `src/features/scan-transfer/protocol/invite.ts` 的 `createTransferInviteUrl(pageUrl, invite)` 生成：它基于当前页面地址，清空查询参数后只替换 hash，因此页面位于 `/tools/` 时生成的链接自动是 `https://wxwuming.github.io/tools/#/tools?tool=scan-transfer&receive=…&key=…`。`tests/scanTransferP2p.test.mjs` 已覆盖「保留 Pages 项目路径」的断言。
- 唯一需要同步的是文档中的示例地址（`/#/tools?tool=scan-transfer` → `/tools/#/tools?tool=scan-transfer`）。

## 5. 根门户主页（`portal/`）设计（已实现）

- **形态**：纯静态 `portal/index.html` + `portal/portal.css` + `portal/favicon.svg`，无构建步骤、无依赖，改起来就是改 HTML。沿用工具箱的品牌色（`#18201f` 深色、`#b8ff5a` 强调色、浅灰绿背景、圆角卡片）与字体栈，无外部字体/CDN 依赖。
- **内容**：顶部品牌栏 + 标语「一些小项目，都在这里。」+ 项目卡片网格：
  - 工具箱卡片 → `/tools/`，列出 Markdown→Word、PDF↔Word、图片转换与增强、OCR、扫码即传等能力
  - 「更多项目」虚线占位卡片，说明后续子项目统一挂在 `wxwuming.github.io/<项目名>/`
  - 页脚版权年份由脚本自动取当前年
- **链接一律用根绝对路径**（`href="/tools/"`、`/portal.css`、`/favicon.svg`）。
- 已用无头 Chrome 在 1280×900 与 390×844 视口截图检查：桌面双列卡片、移动端单列堆叠，无横向溢出（`scrollWidth === innerWidth`）。

## 6. 旧链接兼容（已实现）

旧地址形如 `https://wxwuming.github.io/#/tools?tool=xxx`。URL 的 hash 片段不会发送给服务器，GitHub Pages 无法做 HTTP 重定向，因此在根 `portal/index.html` 的 `<head>` 里放了内联脚本：

```html
<script>
  // 旧书签（/#/ 或 /#/tools?tool=xxx）迁移到 /tools/ 下对应的哈希路由
  if (/^#\/(?:tools(?:\?|$)|$)/.test(location.hash)) {
    location.replace('/tools/' + location.hash)
  }
</script>
```

效果：旧书签、聊天记录里的旧链接打开后自动跳到 `https://wxwuming.github.io/tools/#/...`。只匹配 `#/` 与 `#/tools...`，不影响门户以后自己的锚点。
浏览器实测：访问 `/#/tools?tool=json` 跳到 `/tools/#/tools?tool=json` 且标题变为 `JSON 格式化 · Wuming Tools`；访问 `/#/` 跳到 `/tools/#/`。

## 7. 后续新增子项目的两种接法

**方式一：同仓库子目录（方案 A 主推）**

1. 子项目源码放在独立目录（如 `apps/<name>/`）。
2. 该类子项目若是 Vite 应用，设置 `base: '/<name>/'`、输出到 `dist/<name>/`，在 `deploy.yml` 的 Assemble 之前增加对应构建步骤。
3. 若是纯静态页面，直接把目录拷入 `dist/<name>/`。
4. 门户主页加卡片链接。
5. **SPA 注意**：GitHub Pages 没有服务端重写。子项目如果要用前端路由，推荐和工具箱一样用 hash 路由；或者在全站根目录放唯一的 `404.html` 做路径前缀回退（较麻烦）。目录名全小写英文/短横线。

**方式二：独立仓库项目站点（GitHub 原生，可与方式一混用）**

1. 新建仓库 `wxwuming/<name>`（仓库名即 URL 路径，小写）。
2. Settings → Pages → Source 选 **GitHub Actions**，仓库内放与当前同结构的 `deploy.yml`（构建时 `base: '/<name>/'`）。
3. 推送后自动可访问 `https://wxwuming.github.io/<name>/`，根仓库无需改动，只需在门户加链接。
4. 不要为了「让路径叫 tools」去重命名 `wxwuming.github.io` 仓库（会丢根站点）；要拆出工具箱应新建 `tools` 仓库并把代码推过去。

## 8. 实施与验证记录（2026-12-21，已完成本地部分）

已完成：

1. 新建分支 `feat/subpath-tools`（从 `codex/scan-transfer` 切出）。
2. 修改 `vite.config.ts`：`base: '/tools/'`、`build.outDir: 'dist/tools'`。
3. 新增 `portal/index.html`、`portal/portal.css`、`portal/favicon.svg`（含旧链接跳转脚本）。
4. 修改 `.github/workflows/deploy.yml`：增加 `Assemble site` 步骤。
5. 更新 `README.md` 的站点结构、访问地址、构建与部署章节。

本地验证结果：

- `npm test`：21 项全部通过（含「接收链接保留 Pages 项目路径」用例）。
- `npm run build`：生成 `dist/tools/index.html`；入口、样式、favicon、pdf.js Worker 均为 `/tools/...` 前缀；懒加载 chunk 为相对导入；未发现残留的根绝对 `/assets/` 引用。
- 模拟 Pages 静态服务（含目录补斜杠 301）访问组装后的 `dist/`：
  - `/`、`/portal.css`、`/favicon.svg` → 200
  - `/tools` → 301 → `/tools/`；`/tools/` → 200
  - `/tools/favicon.svg`、`/tools/assets/index-*.js`、`/tools/assets/index-*.css`、`/tools/assets/pdf.worker.min-*.mjs` → 200
- `npm run dev`：`http://localhost:5199/tools/` 200 且脚本前缀为 `/tools/`；`/` 会重定向到 `/tools/`。
- 无头 Chrome：`/tools/` 首页、`/tools/#/tools?tool=json` 工作区正常渲染；旧书签 `/#/tools?tool=json` 与 `/#/` 自动跳转正确；门户桌面/移动端布局正常、无横向溢出。

待线上执行（合并到 `main` 触发 Actions 后）：

- [ ] `https://wxwuming.github.io/` 显示门户，卡片可点进 `/tools/`。
- [ ] `https://wxwuming.github.io/tools/` 首页、`#/tools?tool=...` 各工具均可打开。
- [ ] 直接访问 `/tools`（无斜杠）跳转到 `/tools/`。
- [ ] 刷新 `/tools/#/tools?tool=pdf-word` 不 404；PDF↔Word 转换正常（Network 中 `/tools/assets/pdf.worker.min-*.mjs` 返回 200）。
- [ ] OCR 识别正常；图片增强、格式转换等本地工具正常。
- [ ] 扫码即传：电脑打开 `/tools/#/tools?tool=scan-transfer` 生成二维码，手机扫码进入接收页并可完成传输。
- [ ] 旧书签 `https://wxwuming.github.io/#/tools?tool=scan-transfer` 自动跳到 `/tools/#/tools?tool=scan-transfer`。

回滚：revert 本次提交并重新运行 deploy 即恢复根路径部署；无数据迁移、无服务端改动，回滚成本极低。

## 9. 风险与注意事项

- **旧链接变化**：`/` 下的 hash 链接可用 §6 脚本兜底；外部若引用过 `/assets/...` 绝对资源地址会失效（仓库内无此引用，属于一次性缓存问题）。
- **`og:` 元信息**：当前没有绝对 URL，不受影响；以后若加 `og:url`、`canonical`，记得写 `/tools/` 前缀。
- **本地开发地址**：变为 `http://localhost:5173/tools/`，README 已同步。
- **项目站点仓库名**：需与期望路径完全一致（小写）；改名仓库会导致其 URL 变化。
- **GitHub Pages 路径大小写敏感**：外链统一小写。
- **后续如要迁回根路径或换域名**：只需改 `base` 与输出目录/工作流，业务代码仍然不用动。

## 10. 工作量

改动 3 个现有文件（`vite.config.ts`、`deploy.yml`、`README.md`）+ 新增 3 个门户静态文件 + 更新本文档，核心业务代码 0 改动。

## 11. 后续变更：扫码即传独立为与 tools 同级的子项目（已完成）

为满足「扫码即传单独实现为与 tools 同级的项目」，已将其从工具箱目录迁出为独立子项目：

- **新地址**：`https://wxwuming.github.io/scan-transfer/`；发送页 `#/`，手机接收页 `#/receive?receive=<peerId>&key=<token>`（配对信息仍在哈希中）。
- **独立构建**：新增 `vite.scan-transfer.config.ts`（root 为 `scan-transfer/`，`base: '/scan-transfer/'`，`publicDir` 复用 `public/`，输出 `dist/scan-transfer/`）。`npm run build` 依次构建工具箱与扫码即传；本地开发 `npm run dev:scan-transfer` → `http://localhost:5174/scan-transfer/`，`npm run preview:scan-transfer` 同理。
- **新项目入口**：`scan-transfer/index.html`、`main.ts`、`ScanTransferApp.vue`、`router.ts`、`scan-transfer.css`。外壳复用 `src/styles.css` 的页头、页脚、按钮和工具面板样式；功能复用 `src/features/scan-transfer/*`，协议、传输和组件零改动，仅 `protocol/invite.ts` 去掉对 `ToolId` 的依赖并把接收哈希改为 `#/receive?receive=…&key=…`。
- **工具箱退出**：`src/constants/tools.ts` 移除 `ToolId.ScanTransfer`，`src/data/tools.ts`、`src/data/toolComponents.ts` 移除注册，`src/views/ToolsView.vue` 删除手机接收页特判（工具箱现为 25 项工具，旧收藏/最近使用中的失效标识会被自动过滤）。
- **旧链接兼容**：`src/router.ts` 增加 `beforeEach` 守卫，`/tools/#/tools?tool=scan-transfer&receive=…&key=…`（含门户脚本跳来的 `/#/tools?tool=scan-transfer…`）自动重定向到 `/scan-transfer/#/receive?...` 或 `/scan-transfer/`；目标地址由 `src/utils/scanTransferRedirect.ts` 生成并单测覆盖。
- **门户主页**：新增 `/scan-transfer/` 卡片，项目数更新为 2 个项目。
- **部署**：`deploy.yml` 的 Assemble 步骤新增 `test -f dist/scan-transfer/index.html`；`package.json` 的 `build` 串联两次 Vite 构建；`tsconfig.app.json` / `tsconfig.node.json` 纳入 `scan-transfer/` 与 `vite.scan-transfer.config.ts`。
- **验证**：`npm test` 22 项通过；`npm run build` 生成 `dist/tools/` 与 `dist/scan-transfer/`；静态服务与无头 Chrome 实测门户 3 张卡片、独立发送/接收页（桌面与 390px 移动端无横向溢出）、旧链接三条重定向路径及 `/tools/` 其余工具正常。

后续若希望扫码即传完全独立成仓库，可把 `scan-transfer/` 与 `src/features/scan-transfer/` 迁到新仓库 `wxwuming/scan-transfer` 并开启 Pages（`base` 仍为 `/scan-transfer/`），门户卡片与 URL 无需改动。