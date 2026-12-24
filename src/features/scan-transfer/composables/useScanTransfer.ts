/** 实时直传页面控制：连接公共服务、管理单接收会话、保存结果并释放所有资源。 */
import { onBeforeUnmount, onMounted, reactive } from 'vue'
import QRCode from 'qrcode'
import { MAX_TRANSFER_BYTES, MAX_TRANSFER_SIZE_LABEL } from '../protocol/constants.ts'
import { createTransferInviteUrl } from '../protocol/invite.ts'
import { TransferFileSessions } from '../session/TransferFileSessions.ts'
import { matchesTransferInvite, parseTransferInvite, validateTransferFileName } from '../protocol/validation.ts'
import { PublicTransferPeer } from '../transport/publicPeer.ts'
import { TransferInvite } from '../types/protocol.ts'
import { ScanTransferState, type ScanTransferContext } from '../types/state.ts'
import { TransferSessionInput } from '../types/session.ts'
import type { TransferConnection } from '../types/transport.ts'
import { TRANSFER_ACTIVE_PHASES, TRANSFER_LOOPBACK_HOSTS, TRANSFER_QR_MARGIN, TRANSFER_QR_SIZE_PX, TransferPhase, TransferRole } from '../viewConstants.ts'

/** 管理任一收发角色的配对生命周期。 @param input 文件角色与可选连接目标；默认等待对方连接的发送端。 @returns 生命周期受控的直传页面上下文。 */
export function useScanTransfer(input: TransferSessionInput = new TransferSessionInput(TransferRole.Sender)): ScanTransferContext {
  const state = reactive(new ScanTransferState(input.role))
  let peer: PublicTransferPeer | null = null
  let invite: TransferInvite | null = null
  let generation = 0
  let disposed = false
  const sessions = new TransferFileSessions(state, fail)

  /** @returns 无返回值，使旧异步任务失效并释放当前连接和下载引用。 */
  function release(): void {
    generation += 1
    sessions.dispose()
    peer?.close()
    peer = null
    invite = null
    if (state.downloadUrl) URL.revokeObjectURL(state.downloadUrl)
    state.downloadUrl = ''
    state.shareUrl = ''
    state.qrDataUrl = ''
    state.signalingOnline = false
    state.loopbackAddress = false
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
    state.notice = state.role === TransferRole.Sender
      ? (input.target ? '已取消发送，可以重新配对。' : '分享已停止，原二维码和接收链接已失效。')
      : (input.target ? '已停止接收，可以重新连接。' : '已取消等待，原发送二维码和链接已失效。')
  }

  /** @param file 本地选择的文件，取消选择时为 null。 @returns 无返回值。 */
  function selectFile(file: File | null): void {
    if (!file) return
    if (state.role !== TransferRole.Sender) { state.error = '当前页面用于接收文件，请从发送入口选择文件。'; return }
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
    if (disposed || input.target || !invite || sessions.busy || !state.signalingOnline
      || !state.shareUrl || state.phase !== TransferPhase.Waiting
      || !matchesTransferInvite(channel.metadata, invite.token)) { channel.close(); return }
    if (state.role === TransferRole.Receiver) sessions.receive(channel)
    else if (state.file) sessions.send(channel, state.file, true)
    else channel.close()
  }

  /** @param cause 信令失败的公开说明。 @param canContinue 是否可以让已有数据通道继续判断结果。 @returns 无返回值，已接收完整的本地文件始终保留。 */
  function handleSignalingFailure(cause: Error, canContinue: boolean): void {
    state.signalingOnline = false
    state.shareUrl = ''
    state.qrDataUrl = ''
    if (state.phase === TransferPhase.Completed) {
      state.notice = state.downloadUrl ? '文件已完整接收，配对连接已结束。仍可点击“保存文件”。' : '对方已完整接收文件，配对连接已结束。'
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

  /** 生成当前配对链接对应的二维码。 @returns 二维码准备完成的 Promise。 */
  async function generateQrCode(): Promise<void> {
    const url = state.shareUrl
    if (!url) return
    try {
      const result = await QRCode.toDataURL(url, { width: TRANSFER_QR_SIZE_PX, margin: TRANSFER_QR_MARGIN, errorCorrectionLevel: 'M' })
      if (!disposed && state.shareUrl === url) state.qrDataUrl = result
    } catch { if (!disposed && state.shareUrl === url) state.error = '二维码生成失败，可复制配对链接或重新生成二维码。' }
  }

  /** 为任一文件角色创建在线邀请。 @returns 公共身份、配对链接和二维码准备完成的 Promise。 */
  async function createShare(): Promise<void> {
    if (input.target || TRANSFER_ACTIVE_PHASES.includes(state.phase)) return
    if (state.role === TransferRole.Sender && !state.file) { state.error = '请先选择要发送的文件。'; return }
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
      const invitedRole = state.role === TransferRole.Sender ? TransferRole.Receiver : TransferRole.Sender
      state.shareUrl = createTransferInviteUrl(window.location.href, invite, invitedRole)
      state.loopbackAddress = TRANSFER_LOOPBACK_HOSTS.some(
        /** @param host 回环主机名。 @returns 是否为当前页面主机。 */
        (host) => host === window.location.hostname)
      state.phase = TransferPhase.Waiting
      await generateQrCode()
    } catch (cause) { if (current === generation) fail(cause) }
  }

  /** 连接邀请中的设备，并按本地文件角色挂载协议。 @returns 建立连接及挂载协议完成的 Promise。 */
  async function connectTarget(): Promise<void> {
    if (!input.target || TRANSFER_ACTIVE_PHASES.includes(state.phase)) return
    if (state.role === TransferRole.Sender && !state.file) { state.error = '请先选择要发送的文件。'; return }
    release()
    const current = generation
    state.phase = TransferPhase.Connecting
    state.error = ''
    state.notice = ''
    try {
      const address = parseTransferInvite(input.target.peerId, input.target.token)
      const instance = createPeer(current)
      peer = instance
      await instance.open()
      if (disposed || current !== generation) return
      state.signalingOnline = true
      const channel = await instance.dial(address)
      if (disposed || current !== generation) { channel.close(); return }
      if (state.role === TransferRole.Receiver) sessions.receive(channel)
      else if (state.file) sessions.send(channel, state.file, false)
      else { channel.close(); throw new Error('待发送文件已失效，请重新选择。') }
    } catch (cause) { if (current === generation) fail(cause) }
  }

  /** 复制当前页面的配对链接。 @returns 复制完成的 Promise。 */
  async function copyLink(): Promise<void> {
    const url = state.shareUrl
    if (!url) return
    try {
      if (!navigator.clipboard) throw new Error('当前浏览器不能自动复制，请手动选择下方配对链接。')
      await navigator.clipboard.writeText(url)
      if (!disposed && state.shareUrl === url) state.notice = '配对链接已复制。'
    } catch (cause) { if (!disposed && state.shareUrl === url) state.error = cause instanceof Error ? cause.message : '复制失败，请手动选择配对链接。' }
  }

  /** @param event 用户关闭正在传输的页面时的事件。 @returns 无返回值，请浏览器提示传输将中断。 */
  function beforeUnload(event: BeforeUnloadEvent): void {
    if (state.phase === TransferPhase.Transferring) { event.preventDefault(); event.returnValue = '' }
  }

  onMounted(
    /** 注册关闭提示并校验目标；接收角色自动连接，发送角色等待选择文件。 @returns 无返回值。 */
    () => {
      window.addEventListener('beforeunload', beforeUnload)
      if (!input.target) return
      if (state.role === TransferRole.Receiver) void connectTarget()
      else {
        try { parseTransferInvite(input.target.peerId, input.target.token) }
        catch (cause) { fail(cause) }
      }
    })
  onBeforeUnmount(
    /** @returns 无返回值，清理网络、监听器与对象 URL。 */
    () => { disposed = true; release(); window.removeEventListener('beforeunload', beforeUnload) })
  return { state, selectFile, createShare, connectTarget, startReceiving: sessions.startReceiving.bind(sessions), stop, copyLink, generateQrCode }
}
