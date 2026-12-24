/** 扫码即传独立子项目路由：提供通用收发入口与配对接收页，避免 Pages 服务端回退。 */
import { createRouter, createWebHashHistory } from 'vue-router'
import ScanTransferTool from '../src/features/scan-transfer/ScanTransferTool.vue'
import { TransferRouteName, TransferRoutePath } from '../src/features/scan-transfer/navigation/constants'

const senderTitle = '扫码即传 · 浏览器实时直传'
const receiverTitle = '接收文件 · 扫码即传'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: TransferRoutePath.Send, name: TransferRouteName.Send, component: ScanTransferTool },
    { path: TransferRoutePath.Receive, name: TransferRouteName.Receive, component: ScanTransferTool },
    { path: TransferRoutePath.SendTo, name: TransferRouteName.SendTo, component: ScanTransferTool },
  ],
})

router.afterEach(
  /** 更新收发页面标题。 @param to 已进入的路由。 @returns 无返回值。 */
  (to) => {
    const receiving = to.path !== TransferRoutePath.SendTo
      && (to.path === TransferRoutePath.Receive || to.query.receive !== undefined || to.query.key !== undefined)
    document.title = receiving ? receiverTitle : senderTitle
  })

export default router
