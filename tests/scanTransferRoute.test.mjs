/** 扫码路由的真实服务端渲染验证：手机接收页直接展示文件流程，普通工具保留完整导航。 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { createServer } from 'vite'

/**
 * 在真实路由和 Vue 视图中渲染工具工作区，不挂载浏览器或连接公共服务。
 * @param view 编译后的真实工具视图。
 * @param path 要打开的工具路由。
 * @returns 渲染后的 HTML。
 */
async function renderTools(view, path) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/tools', component: view }] })
  const app = createSSRApp({
    /** @returns 真实路由出口的虚拟节点。 */
    render() { return h(RouterView) },
  })
  app.use(router)
  await router.push(path)
  await router.isReady()
  return renderToString(app)
}

test('扫码即传：接收链接直接显示文件面板，发送端和其他工具保留目录',
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
    context.after(
      /** @returns 释放构建器监听与缓存的 Promise。 */
      () => server.close())
    const { default: view } = await server.ssrLoadModule('/src/views/ToolsView.vue')
    const receiving = await renderTools(view, `/tools?tool=scan-transfer&receive=sender-test&key=${crypto.randomUUID()}`)
    assert.match(receiving, /<h1[^>]*>接收文件<\/h1>/)
    assert.ok(!receiving.includes('aria-label="工具导航"'))
    assert.ok(!receiving.includes('网页工具箱</h1>'))
    const sending = await renderTools(view, '/tools?tool=scan-transfer')
    assert.ok(sending.includes('aria-label="工具导航"'))
    assert.ok(sending.includes('生成接收二维码'))
    const ordinary = await renderTools(view, '/tools?tool=json')
    assert.ok(ordinary.includes('aria-label="工具导航"'))
    assert.ok(!ordinary.includes('scan-transfer-receive-heading'))
  })
