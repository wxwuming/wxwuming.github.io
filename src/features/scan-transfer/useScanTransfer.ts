/** 扫码即传交互控制：管理文件选择、服务连接、上传取消、二维码和到期生命周期。 */
import { onBeforeUnmount, onMounted, reactive } from 'vue'
import QRCode from 'qrcode'
import { MILLISECONDS_PER_SECOND } from '../../../shared/scan-transfer/constants.ts'
import { validateTransferFileName } from '../../../shared/scan-transfer/validation.ts'
import { TransferApi } from './api'
import { TransferCountdown } from './countdown'
import { resolveTransferOrigin } from './configuration'
import { TRANSFER_LOOPBACK_HOSTS, TRANSFER_QR_MARGIN, TRANSFER_QR_SIZE_PX, TransferPhase } from './constants'
import { ScanTransferState, TransferUploadInput, type ScanTransferContext } from './types'

/**
 * 在工具视图生命周期内创建传输上下文。
 * @returns 响应式状态与经过统一错误处理的操作。
 */
export function useScanTransfer(): ScanTransferContext {
  const state = reactive(new ScanTransferState())
  const lifetime = new AbortController()
  let api: TransferApi | null = null
  let uploadController: AbortController | null = null
  let clock: ReturnType<typeof setInterval> | undefined
  let countdown: TransferCountdown | null = null
  let disposed = false

  /** @returns 连接并获取真实服务限制的 Promise。 */
  async function connect(): Promise<void> {
    state.checking = true
    state.error = ''
    try {
      const origin = resolveTransferOrigin(import.meta.env.VITE_TRANSFER_API_URL, import.meta.env.DEV, window.location.origin)
      api = new TransferApi(origin)
      state.loopbackAddress = TRANSFER_LOOPBACK_HOSTS.some(
        /** @param host 无法供手机访问的本机主机名。 @returns 是否与当前服务主机匹配。 */
        (host) => host === new URL(origin).hostname)
      const limits = await api.getLimits(lifetime.signal)
      if (!disposed) state.limits = limits
    } catch (cause) {
      if (!disposed) {
        state.limits = null
        state.error = cause instanceof Error ? cause.message : '文件服务连接失败，请稍后重试。'
      }
    } finally {
      if (!disposed) state.checking = false
    }
  }

  /** @param file 本次选择的文件，取消选择时为 null。 @returns 无返回值。 */
  function selectFile(file: File | null): void {
    if (!file) return
    if (state.phase === TransferPhase.Uploading || state.phase === TransferPhase.Ready || state.revoking) {
      state.error = '请先取消上传或撤销当前链接，再选择新文件。'
      return
    }
    state.error = ''
    state.notice = ''
    try {
      validateTransferFileName(file.name)
      if (!state.limits) throw new Error('请先连接文件服务，再选择文件。')
      if (file.size > state.limits.maxFileBytes) throw new Error('文件超过当前大小上限，请选择更小的文件。')
      state.file = file
      state.receipt = null
      state.downloadUrl = ''
      state.qrDataUrl = ''
      state.remainingMs = 0
      countdown = null
      state.phase = TransferPhase.Idle
    } catch (cause) {
      state.error = cause instanceof Error ? cause.message : '文件无法使用，请重新选择。'
    }
  }

  /** @returns 当前下载链接的二维码准备完成的 Promise。 */
  async function generateQrCode(): Promise<void> {
    const receipt = state.receipt
    if (!receipt || state.phase !== TransferPhase.Ready) return
    try {
      const dataUrl = await QRCode.toDataURL(state.downloadUrl, { width: TRANSFER_QR_SIZE_PX, margin: TRANSFER_QR_MARGIN, errorCorrectionLevel: 'M' })
      if (!disposed && state.receipt === receipt && state.phase === TransferPhase.Ready) state.qrDataUrl = dataUrl
    } catch {
      if (!disposed) state.error = '二维码生成失败，可复制下载链接，或点击重新生成二维码。'
    }
  }

  /** @returns 文件上传和下载二维码准备完成的 Promise。 */
  async function upload(): Promise<void> {
    if (state.phase === TransferPhase.Uploading || state.phase === TransferPhase.Ready || state.revoking) return
    if (!state.file || !state.limits || !api) {
      state.error = '请先连接文件服务并选择一个文件。'
      return
    }
    state.error = ''
    state.notice = ''
    state.progress = 0
    state.receipt = null
    state.downloadUrl = ''
    state.qrDataUrl = ''
    countdown = null
    state.phase = TransferPhase.Uploading
    const controller = new AbortController()
    uploadController = controller
    try {
      const receipt = await api.upload(new TransferUploadInput(state.file, controller.signal,
        /** @param percent 浏览器报告的上传百分比。 @returns 无返回值。 */
        (percent) => { if (!disposed) state.progress = percent }))
      if (disposed) return
      state.receipt = receipt
      state.downloadUrl = new URL(receipt.downloadPath, api.origin).href
      const receivedAt = performance.now()
      countdown = new TransferCountdown(receipt.createdAt, receipt.expiresAt, receivedAt)
      state.remainingMs = countdown.remaining(receivedAt)
      state.phase = TransferPhase.Ready
      await generateQrCode()
    } catch (cause) {
      if (disposed) return
      state.phase = TransferPhase.Idle
      if (controller.signal.aborted) state.notice = '上传请求已停止。若服务已接收文件，文件仍会在有效期结束后删除。'
      else state.error = cause instanceof Error ? cause.message : '上传失败，请重试。'
    } finally {
      uploadController = null
    }
  }

  /** @returns 无返回值，取消尚未结束的文件上传。 */
  function cancelUpload(): void { uploadController?.abort() }

  /** @returns 当前文件撤销完成的 Promise。 */
  async function revoke(): Promise<void> {
    if (!api || !state.receipt || state.revoking) return
    state.revoking = true
    state.error = ''
    try {
      await api.revoke(state.receipt, lifetime.signal)
      if (disposed) return
      state.phase = TransferPhase.Revoked
      state.qrDataUrl = ''
      state.downloadUrl = ''
      state.receipt = null
      state.file = null
      state.remainingMs = 0
      countdown = null
      state.notice = '链接已撤销，文件已删除。可以继续选择新文件。'
    } catch (cause) {
      if (!disposed) state.error = cause instanceof Error ? cause.message : '撤销失败，请重试。'
    } finally {
      if (!disposed) state.revoking = false
    }
  }

  /** @returns 复制下载链接完成的 Promise。 */
  async function copyLink(): Promise<void> {
    if (!state.downloadUrl || state.phase !== TransferPhase.Ready) return
    state.error = ''
    try {
      if (!navigator.clipboard) throw new Error('当前环境无法自动复制，请手动选择下方下载链接。')
      await navigator.clipboard.writeText(state.downloadUrl)
      if (!disposed) state.notice = '下载链接已复制。'
    } catch (cause) {
      if (!disposed) state.error = cause instanceof Error ? cause.message : '复制失败，请手动选择下载链接。'
    }
  }

  /** @returns 无返回值，刷新倒计时并移除到期二维码。 */
  function tick(): void {
    if (state.phase !== TransferPhase.Ready || !countdown) return
    state.remainingMs = countdown.remaining(performance.now())
    if (state.remainingMs <= 0) {
      state.phase = TransferPhase.Expired
      state.qrDataUrl = ''
      state.downloadUrl = ''
    }
  }

  /** @returns 无返回值，开始服务连接与到期时钟。 */
  function mount(): void {
    void connect()
    clock = setInterval(tick, MILLISECONDS_PER_SECOND)
    document.addEventListener('visibilitychange', tick)
  }

  /** @returns 无返回值，解除页面事件并取消仍在进行的网络操作。 */
  function dispose(): void {
    disposed = true
    lifetime.abort()
    uploadController?.abort()
    clearInterval(clock)
    document.removeEventListener('visibilitychange', tick)
  }

  onMounted(mount)
  onBeforeUnmount(dispose)
  return { state, connect, selectFile, upload, cancelUpload, revoke, copyLink, generateQrCode }
}
