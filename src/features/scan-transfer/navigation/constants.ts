/** 扫码即传的路由固定值；链接生成、页面入口和导航共用。 */

/** 独立项目的哈希路由路径。 */
export const TransferRoutePath = {
  Send: '/', // 默认文件发送页。
  Receive: '/receive', // 接收入口或带配对信息的接收页。
} as const

/** 独立项目的路由名称。 */
export const TransferRouteName = {
  Send: 'send', // 选择本地文件并分享。
  Receive: 'receive', // 粘贴链接或连接发送端。
} as const
