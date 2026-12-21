/** 扫码即传独立子项目的构建与开发配置；产物输出到 dist/scan-transfer。 */
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  root: fileURLToPath(new URL('./scan-transfer', import.meta.url)),
  plugins: [vue()],
  // 与工具箱同级部署：https://wxwuming.github.io/scan-transfer/
  base: '/scan-transfer/',
  publicDir: fileURLToPath(new URL('./public', import.meta.url)),
  build: {
    outDir: fileURLToPath(new URL('./dist/scan-transfer', import.meta.url)),
    emptyOutDir: true,
  },
  server: {
    host: '0.0.0.0',
    port: 5174,
  },
})