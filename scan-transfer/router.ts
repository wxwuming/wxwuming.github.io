/** 扫码即传独立子项目路由：哈希路由区分发送页与手机接收页，避免 Pages 服务端回退。 */
import { createRouter, createWebHashHistory } from 'vue-router'
import ScanTransferTool from '../src/features/scan-transfer/ScanTransferTool.vue'

const senderTitle = '扫码即传 · 浏览器实时直传'
const receiverTitle = '接收文件 · 扫码即传'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'send', component: ScanTransferTool },
    {
      path: '/receive',
      name: 'receive',
      component: ScanTransferTool,
      /** @param to 目标路由。 @returns 缺少配对参数时回到发送页。 */
      beforeEnter: (to) => (to.query.receive === undefined && to.query.key === undefined ? { name: 'send' } : true),
    },
  ],
})

router.afterEach((to) => {
  const receiving = to.query.receive !== undefined || to.query.key !== undefined
  document.title = receiving ? receiverTitle : senderTitle
})

export default router