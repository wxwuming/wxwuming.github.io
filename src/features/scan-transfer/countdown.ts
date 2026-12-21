/** 下载有效期倒计时：用服务端时间差和单调时钟避免客户端系统时钟偏差。 */

/** 在一个页面会话内计算下载链接的剩余有效期。 */
export class TransferCountdown {
  /** 服务端报告的初始剩余有效期，单位：毫秒。 */
  private readonly initialRemainingMs: number
  /** 接收凭据时的单调时钟读数，单位：毫秒。 */
  private readonly startedAtMs: number

  /**
   * 建立不依赖客户端墙上时钟的有效期基准。
   * @param serverTime 文件接收完成时的服务端 Unix 毫秒数。
   * @param expiresAt 服务端报告的下载失效 Unix 毫秒数。
   * @param monotonicTime 接收凭据时 performance.now 的毫秒读数。
   * @returns 倒计时实例。
   */
  constructor(serverTime: number, expiresAt: number, monotonicTime: number) {
    if (!Number.isFinite(serverTime) || !Number.isFinite(expiresAt) || !Number.isFinite(monotonicTime) || monotonicTime < 0) {
      throw new Error('下载有效期的时间基准无效。')
    }
    this.initialRemainingMs = Math.max(0, expiresAt - serverTime)
    this.startedAtMs = monotonicTime
  }

  /**
   * 根据已经过去的单调时间计算剩余有效期。
   * @param monotonicTime 当前 performance.now 的毫秒读数。
   * @returns 不小于零的剩余毫秒数。
   */
  remaining(monotonicTime: number): number {
    if (!Number.isFinite(monotonicTime) || monotonicTime < this.startedAtMs) throw new Error('下载倒计时必须使用向前的单调时钟。')
    return Math.max(0, this.initialRemainingMs - (monotonicTime - this.startedAtMs))
  }
}
