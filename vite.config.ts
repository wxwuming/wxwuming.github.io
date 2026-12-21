/** 工具箱的静态构建与开发配置；扫码即传直接使用浏览器及公共 PeerJS 服务。 */
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  base: '/',
  server: {
    host: '0.0.0.0',
  },
})
