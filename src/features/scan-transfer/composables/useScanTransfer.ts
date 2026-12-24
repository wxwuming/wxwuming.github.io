/** 实时直传页面控制：连接公共服务、管理单接收会话、保存结果并释放所有资源。 */
import { onBeforeUnmount, onMounted, reactive } from 'vue'
import QRCode from 'qrcode'
import { MAX_TRANSFER_BYTES, MAX_TRANSFER_SIZE_LABEL } from '../protocol/constants.ts'
import { createTransferInviteUrl } from '../protocol/invite.ts'
import { TransferReceiverSession } from '../protocol/receiver.ts'
import { TransferSenderSession } from '../protocol/sender.ts'
import { matchesTransferInvite, parseTransferInvite, validateTransferFileName } from '../protocol/validation.ts'
import { PublicTransferPeer } from '../transport/publicPeer.ts'
import { TransferInvite } from '../types/protocol.ts'
import { ScanTransferState, type ScanTransferContext, type TransferReceiverInput } from '../types/state.ts'
import type { TransferConnection } from '../types/transport.ts'
import { TRANSFER_ACTIVE_PHASES, TRANSFER_LOOPBACK_HOSTS, TRANSFER_QR_MARGIN, TRANSFER_QR_SIZE_PX, TransferPhase, TransferRole } from '../viewConstants.ts'

/** @param input 接收角色的路由输入；未提供时作为发送端。 @returns 生命周期受控的直传页面上下文。 */
export function useScanTransfer(input?: TransferReceiverInput): ScanTransferContext {
  const state = reactive(new ScanTransferState(input ? TransferRole.Receiver : TransferRole.Sender))
  let peer: PublicTransferPeer | null = null
  let sender: TransferSenderSession | null = null
  let receiver: TransferReceiverSession | null = null
  let invite: TransferInvite | null = null
  let generation = 0
  let disposed = false

  /** @returns 无返回值，使旧异步任务失效并释放当前连接和下载引用。 */
  function release(): void {
    generation += 1
    sender?.dispose()
    receiver?.dispose()
    peer?.close()
    sender = null
    receiver = null
    peer = null
    invite = null
    if (state.downloadUrl) URL.revokeObjectURL(state.downloadUrl)
    state.downloadUrl = ''
    state.shareUrl = ''
    state.qrDataUrl = ''
    state.signalingOnline = false
    state.info = null
    state.transferredBytes = 0
  }

  /** @param cause 需要展示的错误。 @returns 无返回值，清理失败会话并报告实际问题。 */
  function fail(cause: unknown): void {
    if (disposed) return
    const message = cause instanceof Error ? cause.message : '传输失败，请重新连接。'
    release()
    state.phase = TransferPhase.Failed
    state.error = message
  }

  /** @returns 无返回值，主动停止分享或接收。 */
  function stop(): void {
    release()
    state.phase = TransferPhase.Closed
    state.error = ''
    state.notice = state.role === TransferRole.Sender ? '分享已停止，原二维码和接收链接已失效。' : '已停止接收，可以重新连接。'
  }

  /** @param file 本地选择的文件，取消选择时为 null。 @returns 无返回值。 */
  function selectFile(file: File | null): void {
    if (!file) return
    if (TRANSFER_ACTIVE_PHASES.includes(state.phase)
      || state.shareUrl) { state.error = '请先停止当前分享，再选择新文件。'; return }
    try {
      validateTransferFileName(file.name)
      if (file.size > MAX_TRANSFER_BYTES) throw new Error(`单文件最大支持 ${MAX_TRANSFER_SIZE_LABEL}，请选择更小的文件。`)
      release()
      state.file = file
      state.phase = TransferPhase.Idle
      state.error = ''
      state.notice = ''
    } catch (cause) { state.error = cause instanceof Error ? cause.message : '文件无效，请重新选择。' }
  }

  /** @param channel 新入站设备通道。 @returns 无返回值，只有当前随机凭证才可读取文件声明。 */
  function acceptConnection(channel: TransferConnection): void {
    if (disposed || state.role !== TransferRole.Sender || !state.file || !invite || sender
      || !matchesTransferInvite(channel.metadata, invite.token)) { channel.close(); return }
    const current = generation
    state.phase = TransferPhase.Connected
    state.transferredBytes = 0
    state.error = ''
    state.notice = '接收端已连接，等待对方确认文件。'
    /** @param error 可选的失败原因。 @returns 无返回值，保留仍然有效的分享以便重试。 */
    const finish = (error?: Error): void => {
      if (disposed || current !== generation) return
      sender?.dispose()
      sender = null
      state.phase = state.signalingOnline ? TransferPhase.Waiting : TransferPhase.Closed
      if (error) state.error = error.message
    }
    sender = new TransferSenderSession(channel, state.file, {
      /** @returns 无返回值。 */
      onStart() { if (current === generation) { state.phase = TransferPhase.Transferring; state.notice = '' } },
      /** @param bytes 接收者确认的字节数。 @returns 无返回值。 */
      onProgress(bytes) { if (current === generation) state.transferredBytes = bytes },
      /** @returns 无返回值。 */
      onComplete() { finish(); state.notice = '对方已完整接收文件。保持分享可供下一台设备连接。' },
      /** @returns 无返回值。 */
      onCancel() { finish(); state.notice = '对方已取消接收，可以重新连接。' },
      /** @param cause 当前设备传输失败。 @returns 无返回值。 */
      onError(cause) { finish(cause) },
    })
    state.info = sender.info
    void sender.announce()
  }

  /** @param cause 信令失败的公开说明。 @param canContinue 是否可以让已有数据通道继续判断结果。 @returns 无返回值，已接收完整的本地文件始终保留。 */
  function handleSignalingFailure(cause: Error, canContinue: boolean): void {
    state.signalingOnline = false
    state.shareUrl = ''
    state.qrDataUrl = ''
    if (state.phase === TransferPhase.Completed && state.downloadUrl) {
      state.notice = '文件已完整接收，配对连接已结束。仍可点击“保存文件”。'
    } else if (canContinue && (state.phase === TransferPhase.Transferring || state.phase === TransferPhase.Connected)) {
      state.notice = '公共配对服务已断开，已建立的设备连接将继续传输。请保持双方页面打开。'
    } else fail(cause)
  }

  /** @param current 当前异步会话序号。 @returns 使用官方公共服务的新网关。 */
  function createPeer(current: number): PublicTransferPeer {
    if (!window.isSecureContext || !window.RTCPeerConnection) throw new Error('请使用支持 WebRTC 的现代浏览器，并通过 HTTPS 网站打开。')
    return new PublicTransferPeer({
      /** @param channel 已打开的入站通道。 @returns 无返回值。 */
      onConnection(channel) { if (current !== generation) channel.close(); else acceptConnection(channel) },
      /** @returns 无返回值，保留已建立的直传连接。 */
      onDisconnected() {
        if (disposed || current !== generation) return
        handleSignalingFailure(new Error('公共配对服务已断开，请重新开始。'), true)
      },
      /** @param cause 公共服务或设备协商错误。 @returns 无返回值。 */
      onError(cause) { if (!disposed && current === generation) handleSignalingFailure(cause, false) },
    })
  }

  /** @returns 当前接收链接二维码准备完成的 Promise。 */
  async function generateQrCode(): Promise<void> {
    const url = state.shareUrl
    if (!url) return
    try {
      const result = await QRCode.toDataURL(url, { width: TRANSFER_QR_SIZE_PX, margin: TRANSFER_QR_MARGIN, errorCorrectionLevel: 'M' })
      if (!disposed && state.shareUrl === url) state.qrDataUrl = result
    } catch { if (!disposed && state.shareUrl === url) state.error = '二维码生成失败，可复制接收链接或重新生成二维码。' }
  }

  /** @returns 公共身份、接收链接和二维码准备完成的 Promise。 */
  async function createShare(): Promise<void> {
    if (!state.file || state.phase === TransferPhase.Connecting) return
    release()
    const current = generation
    state.phase = TransferPhase.Connecting
    state.error = ''
    state.notice = ''
    try {
      const instance = createPeer(current)
      peer = instance
      const id = await instance.open()
      if (disposed || current !== generation) return
      state.signalingOnline = true
      invite = parseTransferInvite(id, crypto.randomUUID())
      state.shareUrl = createTransferInviteUrl(window.location.href, invite)
      state.loopbackAddress = TRANSFER_LOOPBACK_HOSTS.some(
        /** @param host 回环主机名。 @returns 是否为当前页面主机。 */
        (host) => host === window.location.hostname)
      state.phase = TransferPhase.Waiting
      await generateQrCode()
    } catch (cause) { if (current === generation) fail(cause) }
  }

  /** @returns 连接发送端并接收文件声明的 Promise。 */
  async function connectReceiver(): Promise<void> {
    if (!input || state.phase === TransferPhase.Connecting || state.phase === TransferPhase.Transferring) return
    release()
    const current = generation
    state.phase = TransferPhase.Connecting
    state.error = ''
    state.notice = ''
    try {
      const address = parseTransferInvite(input.peerId, input.token)
      const instance = createPeer(current)
      peer = instance
      await instance.open()
      if (disposed || current !== generation) return
      state.signalingOnline = true
      const channel = await instance.dial(address)
      if (disposed || current !== generation) { channel.close(); return }
      receiver = new TransferReceiverSession(channel, {
        /** @param info 经过校验的文件信息。 @returns 无返回值。 */
        onFile(info) { if (current === generation) { state.info = info; state.phase = TransferPhase.Connected } },
        /** @param bytes 实际收到的字节数。 @returns 无返回值。 */
        onProgress(bytes) { if (current === generation) state.transferredBytes = bytes },
        /** @param blob 完整文件。 @returns 无返回值。 */
        onComplete(blob) {
          if (disposed || current !== generation) return
          state.downloadUrl = URL.createObjectURL(blob)
          state.phase = TransferPhase.Completed
          state.notice = '文件已完整接收，请点击保存文件。'
        },
        /** @param cause 接收或最终确认错误。 @returns 无返回值。 */
        onError(cause) {
          if (disposed || current !== generation) return
          if (state.downloadUrl) state.notice = '文件已完整接收，可以保存；发送端可能未收到最终确认。'
          else fail(cause)
        },
      })
    } catch (cause) { if (current === generation) fail(cause) }
  }

  /** @returns 无返回值，在用户确认文件后开始接收。 */
  function startReceiving(): void {
    if (!receiver || state.phase !== TransferPhase.Connected) return
    state.phase = TransferPhase.Transferring
    state.notice = ''
    receiver.start()
  }

  /** @returns 复制接收链接完成的 Promise。 */
  async function copyLink(): Promise<void> {
    if (!state.shareUrl) return
    try {
      if (!navigator.clipboard) throw new Error('当前浏览器不能自动复制，请手动选择下方接收链接。')
      await navigator.clipboard.writeText(state.shareUrl)
      if (!disposed) state.notice = '接收链接已复制。'
    } catch (cause) { if (!disposed) state.error = cause instanceof Error ? cause.message : '复制失败，请手动选择接收链接。' }
  }

  /** @param event 用户关闭正在传输的页面时的事件。 @returns 无返回值，请浏览器提示传输将中断。 */
  function beforeUnload(event: BeforeUnloadEvent): void {
    if (state.phase === TransferPhase.Transferring) { event.preventDefault(); event.returnValue = '' }
  }

  onMounted(
    /** @returns 无返回值，接收链接自动配对但不自动接收正文。 */
    () => { window.addEventListener('beforeunload', beforeUnload); if (input) void connectReceiver() })
  onBeforeUnmount(
    /** @returns 无返回值，清理网络、监听器与对象 URL。 */
    () => { disposed = true; release(); window.removeEventListener('beforeunload', beforeUnload) })
  return { state, selectFile, createShare, connectReceiver, startReceiving, stop, copyLink, generateQrCode }
}
