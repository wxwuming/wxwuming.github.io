import { createApp } from 'vue'
import ScanTransferApp from './ScanTransferApp.vue'
import router from './router'
import '../src/styles.css'
import './scan-transfer.css'

createApp(ScanTransferApp).use(router).mount('#app')