/** 扫码即传网页边界验证：服务地址校验及不依赖客户端系统时钟的有效期计算。 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_TRANSFER_RETENTION_MS, MILLISECONDS_PER_SECOND, SECONDS_PER_MINUTE } from '../shared/scan-transfer/constants.ts'
import { resolveTransferOrigin } from '../src/features/scan-transfer/configuration.ts'
import { TransferCountdown } from '../src/features/scan-transfer/countdown.ts'

/** 测试使用的服务端 Unix 毫秒数。 */
const TEST_SERVER_TIME = 1_800_000_000_000
/** 测试接收凭据时的单调时钟读数，单位：毫秒。 */
const TEST_MONOTONIC_START = 5000
/** 上传完成后实际流逝的测试时间，单位：毫秒。 */
const TEST_ELAPSED_MS = 90 * MILLISECONDS_PER_SECOND
/** 用于复现早于到期判定的系统时钟偏差，单位：毫秒（31 分钟）。 */
const TEST_CLOCK_SKEW_MS = 31 * SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND

test('扫码即传：客户端系统时钟提前或落后都不会改变剩余有效期',
  /** @param context 当前测试上下文。 @returns 无返回值。 */
  (context) => {
    let clientWallTime = TEST_SERVER_TIME + TEST_CLOCK_SKEW_MS
    context.mock.method(Date, 'now',
      /** @returns 当前模拟的客户端系统时间。 */
      () => clientWallTime)
    const countdown = new TransferCountdown(TEST_SERVER_TIME, TEST_SERVER_TIME + DEFAULT_TRANSFER_RETENTION_MS, TEST_MONOTONIC_START)
    assert.equal(countdown.remaining(TEST_MONOTONIC_START), DEFAULT_TRANSFER_RETENTION_MS)
    clientWallTime = TEST_SERVER_TIME - TEST_CLOCK_SKEW_MS
    assert.equal(countdown.remaining(TEST_MONOTONIC_START + TEST_ELAPSED_MS), DEFAULT_TRANSFER_RETENTION_MS - TEST_ELAPSED_MS)
    assert.equal(countdown.remaining(TEST_MONOTONIC_START + DEFAULT_TRANSFER_RETENTION_MS), 0)
  })

test('扫码即传：非法时间基准和倒退的单调时间显式拒绝',
  /** @returns 无返回值。 */
  () => {
    assert.throws(
      /** @returns 无效的倒计时构造结果，预期抛出异常。 */
      () => new TransferCountdown(Number.NaN, TEST_SERVER_TIME, TEST_MONOTONIC_START), /时间基准/)
    const countdown = new TransferCountdown(TEST_SERVER_TIME, TEST_SERVER_TIME + DEFAULT_TRANSFER_RETENTION_MS, TEST_MONOTONIC_START)
    assert.throws(
      /** @returns 倒退时间的计算结果，预期抛出异常。 */
      () => countdown.remaining(0), /单调时钟/)
  })

test('扫码即传：本地同域代理和生产 HTTPS 来源按部署方式解析',
  /** @returns 无返回值。 */
  () => {
    assert.equal(resolveTransferOrigin(undefined, true, 'http://192.168.1.20:5173'), 'http://192.168.1.20:5173')
    assert.equal(resolveTransferOrigin('https://files.example/', false, 'https://toolbox.example'), 'https://files.example')
    assert.throws(
      /** @returns 缺少生产配置的解析结果，预期抛出异常。 */
      () => resolveTransferOrigin(undefined, false, 'https://toolbox.example'), /尚未开通/)
    assert.throws(
      /** @returns HTTPS 页面使用 HTTP 服务的解析结果，预期抛出异常。 */
      () => resolveTransferOrigin('http://files.example', false, 'https://toolbox.example'), /HTTPS/)
    assert.throws(
      /** @returns 包含路径的无效服务配置，预期抛出异常。 */
      () => resolveTransferOrigin('https://files.example/private', false, 'https://toolbox.example'), /服务地址/)
    assert.throws(
      /** @returns 包含用户凭证的无效服务配置，预期抛出异常。 */
      () => resolveTransferOrigin('https://user:password@files.example', false, 'https://toolbox.example'), /服务地址/)
  })
