/** 扫码即传独立子项目路由的真实服务端渲染验证，以及工具箱目录退出与旧地址映射。 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { createServer } from 'vite'
import { legacyScanTransferPath } from '../src/utils/scanTransferRedirect.ts'

/**
 * 在真实路由和 Vue 视图中渲染扫码即传页面，不挂载浏览器或连接公共服务。
 * @param view 编译后的扫码即传入口组件。
 * @param path 要打开的子项目路由。
 * @returns 渲染后的 HTML。
 */
async function renderTransfer(view, path) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: view },
      { path: '/receive', component: view },
      { path: '/send', component: view },
    ],
  })
  const app = createSSRApp({
    /** @returns 真实路由出口的虚拟节点。 */
    render() { return h(RouterView) },
  })
  app.use(router)
  await router.push(path)
  await router.isReady()
  return renderToString(app)
}

test('扫码即传：独立项目路由区分发送页与接收页',
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    // SSR 测试不需要浏览器依赖预扫描，关闭前不启动无关的后台优化任务。
    const server = await createServer({ server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true }, appType: 'custom', logLevel: 'error' })
    context.after(
      /** @returns 释放构建器监听与缓存的 Promise。 */
      () => server.close())
    const { default: view } = await server.ssrLoadModule('/src/features/scan-transfer/ScanTransferTool.vue')
    const sending = await renderTransfer(view, '/')
    assert.ok(sending.includes('生成分享链接与二维码'))
    assert.ok(sending.includes('电脑和手机都能发送'))
    assert.ok(sending.includes('aria-label="文件收发"'))
    assert.ok(!sending.includes('scan-transfer-receive-heading'))
    const entry = await renderTransfer(view, '/receive')
    assert.ok(entry.includes('粘贴对方的配对链接'))
    assert.ok(entry.includes('生成发送二维码'))
    assert.ok(entry.includes('打开配对链接'))
    assert.ok(!entry.includes('等待重新连接'))
    const receiving = await renderTransfer(view, `/receive?receive=sender-test&key=${crypto.randomUUID()}`)
    assert.match(receiving, /<h1[^>]*>接收文件<\/h1>/)
    assert.ok(!receiving.includes('粘贴对方的配对链接'))
    const reverseSending = await renderTransfer(view, `/send?peer=receiver-test&key=${crypto.randomUUID()}`)
    assert.ok(reverseSending.includes('发送到对方设备'))
    assert.ok(!reverseSending.includes('scan-transfer-receive-heading'))
    assert.ok(!reverseSending.includes('生成分享链接与二维码'))
    assert.ok(!reverseSending.includes('aria-label="文件收发"'))
    const missingSending = await renderTransfer(view, '/send')
    assert.ok(missingSending.includes('发送到对方设备'))
  })

test('扫码即传：工具箱目录不再包含该工具，旧地址映射到独立项目',
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    // SSR 测试不需要浏览器依赖预扫描，关闭前不启动无关的后台优化任务。
    const server = await createServer({ server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true }, appType: 'custom', logLevel: 'error' })
    context.after(
      /** @returns 释放构建器监听与缓存的 Promise。 */
      () => server.close())
    const { allTools } = await server.ssrLoadModule('/src/data/tools.ts')
    assert.ok(!allTools.some(
      /** @param tool 目录中的工具。 @returns 是否为已迁出的扫码即传。 */
      (tool) => tool.id === 'scan-transfer'))
    assert.equal(legacyScanTransferPath({ tool: 'scan-transfer' }), '/scan-transfer/')
    assert.equal(
      legacyScanTransferPath({ tool: 'scan-transfer', receive: 'peer-id', key: 'token' }),
      '/scan-transfer/#/receive?receive=peer-id&key=token')
  })
