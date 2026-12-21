/** 工具箱构建与开发配置；开发时将扫码即传 API 代理到独立文件服务。 */
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { TRANSFER_API_PATH } from './shared/scan-transfer/constants'

export default defineConfig({
  plugins: [vue()],
  base: '/',
  server: {
    host: '0.0.0.0',
    proxy: {
      [TRANSFER_API_PATH]: {
        target: 'http://127.0.0.1:8787',
        changeOrigin: false,
      },
    },
  },
})
