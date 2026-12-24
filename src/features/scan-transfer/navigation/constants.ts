/** 扫码即传的路由固定值；链接生成、页面入口和导航共用。 */

/** 独立项目的哈希路由路径。 */
export const TransferRoutePath = {
  Send: '/', // 默认文件发送页。
  Receive: '/receive', // 接收入口或带配对信息的接收页。
  SendTo: '/send', // 扫描接收设备二维码后向指定设备发送。
} as const

/** 独立项目的路由名称。 */
export const TransferRouteName = {
  Send: 'send', // 选择本地文件并分享。
  Receive: 'receive', // 粘贴链接或连接发送端。
  SendTo: 'send-to', // 主动连接配对的接收设备。
} as const
