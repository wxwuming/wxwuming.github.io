/** 扫码即传 HTTP 集成验证：覆盖真实上传、跨设备下载、撤销、持久化与输入边界。 */
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readdir, rm, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { request as httpRequest } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import test from 'node:test'
import { TRANSFER_API_PATH, TRANSFER_FILENAME_HEADER, TRANSFER_REVOKE_HEADER, TransferHttpStatus } from '../shared/scan-transfer/constants.ts'
import { TransferLimits } from '../shared/scan-transfer/types.ts'
import { parseTransferReceipt } from '../shared/scan-transfer/validation.ts'
import { readTransferServerConfig } from '../server/scan-transfer/config.ts'
import { UPLOAD_RATE_LIMIT } from '../server/scan-transfer/constants.ts'
import { createTransferServer } from '../server/scan-transfer/server.ts'
import { TransferServerConfig } from '../server/scan-transfer/types.ts'

/** 测试上传上限，单位：字节；使用小文件检查真实的流限制。 */
const TEST_MAX_FILE_BYTES = 128
/** 普通测试文件的保留时间，单位：毫秒。 */
const TEST_RETENTION_MS = 60_000
/** 到期场景的保留时间，单位：毫秒。 */
const TEST_SHORT_RETENTION_MS = 50
/** 到期场景的等待时间，单位：毫秒，留出调度余量。 */
const TEST_EXPIRY_WAIT_MS = 100
/** 允许使用文件服务的测试网页来源。 */
const TEST_ORIGIN = 'https://toolbox.example'
/** 等待真实文件系统事件处理完成的最大检查次数。 */
const TEST_STORAGE_CHECK_ATTEMPTS = 50
/** 文件系统状态检查间隔，单位：毫秒。 */
const TEST_STORAGE_CHECK_INTERVAL_MS = 20

/** 一次集成测试使用的独立服务与专用目录。 */
class TransferFixture {
  /** 正在监听的 HTTP 服务。 */
  server
  /** 可以供服务重启复用的配置。 */
  config
  /** 文件服务地址。 */
  baseUrl

  /**
   * 保存隔离测试环境。
   * @param server 已开始监听的 HTTP 服务。
   * @param config 独立目录配置。
   * @returns 测试环境实例。
   */
  constructor(server, config) {
    this.server = server
    this.config = config
    this.baseUrl = `http://127.0.0.1:${server.address().port}`
  }

  /**
   * 使用浏览器约定的请求头上传一个文件。
   * @param content 文件正文。
   * @param name 原始文件名。
   * @returns 原始 HTTP 响应。
   */
  upload(content = 'hello phone', name = '中文 文件.txt') {
    return fetch(`${this.baseUrl}${TRANSFER_API_PATH}/files`, {
      method: 'POST',
      headers: { Origin: TEST_ORIGIN, [TRANSFER_FILENAME_HEADER]: encodeURIComponent(name) },
      body: content,
    })
  }
}

/**
 * 启动一个与其他测试隔离的文件服务并登记自动清理。
 * @param context Node.js 测试上下文。
 * @param retentionMs 文件保留毫秒数。
 * @returns 可直接上传和重启的环境。
 */
async function startFixture(context, retentionMs = TEST_RETENTION_MS) {
  const directory = await mkdtemp(join(tmpdir(), 'wuming-transfer-test-'))
  const config = new TransferServerConfig('127.0.0.1', 0, directory, new Set([TEST_ORIGIN]), new TransferLimits(TEST_MAX_FILE_BYTES, retentionMs))
  const server = await createTransferServer(config)
  server.listen(0, config.host)
  await once(server, 'listening')
  const fixture = new TransferFixture(server, config)
  context.after(
    /** @returns 服务和所有测试文件清理完成的 Promise。 */
    async () => {
      await stopServer(fixture.server)
      // 只删除 mkdtemp 创建的专用目录内的单个文件，不执行递归删除。
      for (const name of await readdir(directory)) await rm(join(directory, name))
      await rmdir(directory)
    })
  return fixture
}

/**
 * 关闭测试服务及空闲连接。
 * @param server 当前 HTTP 服务。
 * @returns 关闭完成的 Promise。
 */
async function stopServer(server) {
  const closed = once(server, 'close')
  server.close()
  server.closeIdleConnections()
  await closed
}

/**
 * 等待异步上传创建或清理磁盘文件，超时显式报告实际状态。
 * @param fixture 当前测试环境。
 * @param expectedCount 期望的磁盘文件数。
 * @returns 达到目标状态时结束的 Promise。
 */
async function waitForStoredFileCount(fixture, expectedCount) {
  for (let attempt = 0; attempt < TEST_STORAGE_CHECK_ATTEMPTS; attempt += 1) {
    if ((await readdir(fixture.config.storageDirectory)).length === expectedCount) return
    await delay(TEST_STORAGE_CHECK_INTERVAL_MS)
  }
  assert.equal((await readdir(fixture.config.storageDirectory)).length, expectedCount, '临时目录未在预期时间内完成状态更新')
}

test('扫码即传：上传后无需 Origin 即可按中文原名下载，下载正文与原文件一致',
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await startFixture(context)
    const info = await fetch(`${fixture.baseUrl}${TRANSFER_API_PATH}/info`, { headers: { Origin: TEST_ORIGIN } })
    assert.deepEqual(await info.json(), { maxFileBytes: TEST_MAX_FILE_BYTES, retentionMs: TEST_RETENTION_MS })
    const content = Uint8Array.from([0, 255, 1, 7, 128])
    const uploaded = await fixture.upload(content)
    assert.equal(uploaded.status, TransferHttpStatus.Created)
    assert.equal(uploaded.headers.get('access-control-allow-origin'), TEST_ORIGIN)
    const receipt = parseTransferReceipt(await uploaded.json())
    assert.equal(receipt.fileSize, content.length)
    assert.equal(receipt.expiresAt - receipt.createdAt, TEST_RETENTION_MS)
    assert.ok(!receipt.downloadPath.includes(receipt.revokeToken))
    const download = await fetch(`${fixture.baseUrl}${receipt.downloadPath}`)
    assert.equal(download.status, TransferHttpStatus.Ok)
    assert.deepEqual(new Uint8Array(await download.arrayBuffer()), content)
    assert.equal(download.headers.get('content-type'), 'application/octet-stream')
    assert.match(download.headers.get('content-disposition'), /attachment;.*filename\*=UTF-8''%E4%B8%AD%E6%96%87%20%E6%96%87%E4%BB%B6.txt/)
    assert.equal(download.headers.get('cache-control'), 'no-store')
    assert.equal(download.headers.get('x-content-type-options'), 'nosniff')
    const head = await fetch(`${fixture.baseUrl}${receipt.downloadPath}`, { method: 'HEAD' })
    assert.equal(head.headers.get('content-length'), String(content.length))
    assert.equal(await head.text(), '')
  })

test('扫码即传：下载链接不能撤销文件，发送端独立凭证可以立即撤销',
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await startFixture(context)
    const receipt = await (await fixture.upload()).json()
    const downloadUrl = `${fixture.baseUrl}${receipt.downloadPath}`
    const refused = await fetch(downloadUrl, { method: 'DELETE', headers: { Origin: TEST_ORIGIN } })
    assert.equal(refused.status, TransferHttpStatus.Forbidden)
    const removed = await fetch(downloadUrl, { method: 'DELETE', headers: { Origin: TEST_ORIGIN, [TRANSFER_REVOKE_HEADER]: receipt.revokeToken } })
    assert.equal(removed.status, TransferHttpStatus.NoContent)
    assert.equal((await fetch(downloadUrl)).status, TransferHttpStatus.NotFound)
    assert.deepEqual(await readdir(fixture.config.storageDirectory), [])
  })

test('扫码即传：支持零字节文件，并拒绝超限、非法名称和未授权来源',
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await startFixture(context)
    assert.equal((await fixture.upload('')).status, TransferHttpStatus.Created)
    assert.equal((await fixture.upload('a'.repeat(TEST_MAX_FILE_BYTES + 1))).status, TransferHttpStatus.PayloadTooLarge)
    assert.equal((await fixture.upload('body', '../private.txt')).status, TransferHttpStatus.BadRequest)
    assert.equal((await fixture.upload('body', 'bad\r\nname.txt')).status, TransferHttpStatus.BadRequest)
    const rejected = await fetch(`${fixture.baseUrl}${TRANSFER_API_PATH}/files`, {
      method: 'POST', headers: { Origin: 'https://other.example', [TRANSFER_FILENAME_HEADER]: 'file.txt' }, body: 'body',
    })
    assert.equal(rejected.status, TransferHttpStatus.Forbidden)
    assert.equal(rejected.headers.get('access-control-allow-origin'), null)
    const missingOrigin = await fetch(`${fixture.baseUrl}${TRANSFER_API_PATH}/files`, { method: 'POST', body: 'body' })
    assert.equal(missingOrigin.status, TransferHttpStatus.Forbidden)
  })

test('扫码即传：分块上传超过上限返回明确错误并清理未完成文件',
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await startFixture(context)
    const response = await fetch(`${fixture.baseUrl}${TRANSFER_API_PATH}/files`, {
      method: 'POST',
      headers: { Origin: TEST_ORIGIN, [TRANSFER_FILENAME_HEADER]: 'stream.bin' },
      body: new ReadableStream({
        /** @param controller 上传数据控制器。 @returns 无返回值。 */
        start(controller) {
          controller.enqueue(new Uint8Array(TEST_MAX_FILE_BYTES))
          controller.enqueue(new Uint8Array(TEST_MAX_FILE_BYTES))
          controller.close()
        },
      }),
      duplex: 'half',
    })
    assert.equal(response.status, TransferHttpStatus.PayloadTooLarge)
    assert.match((await response.json()).error, /文件超过/)
    assert.deepEqual(await readdir(fixture.config.storageDirectory), [])
  })

test('扫码即传：跨域预检可用，关闭后重启仍能下载有效文件',
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await startFixture(context)
    const preflight = await fetch(`${fixture.baseUrl}${TRANSFER_API_PATH}/files`, { method: 'OPTIONS', headers: { Origin: TEST_ORIGIN } })
    assert.equal(preflight.status, TransferHttpStatus.NoContent)
    assert.match(preflight.headers.get('access-control-allow-headers'), /X-Transfer-Filename/)
    const receipt = await (await fixture.upload()).json()
    await stopServer(fixture.server)
    fixture.server = await createTransferServer(fixture.config)
    fixture.server.listen(0, fixture.config.host)
    await once(fixture.server, 'listening')
    fixture.baseUrl = `http://127.0.0.1:${fixture.server.address().port}`
    assert.equal(await (await fetch(`${fixture.baseUrl}${receipt.downloadPath}`)).text(), 'hello phone')
  })

test('扫码即传：文件尚未上传完成时取消连接会删除未完成文件',
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await startFixture(context)
    const request = httpRequest(`${fixture.baseUrl}${TRANSFER_API_PATH}/files`, {
      method: 'POST', headers: { Origin: TEST_ORIGIN, [TRANSFER_FILENAME_HEADER]: 'cancel.bin' },
    })
    request.on('error',
      /** @param cause 本地取消触发的连接错误。 @returns 无返回值。 */
      (cause) => { assert.equal(cause.code, 'ECONNRESET') })
    context.after(
      /** @returns 无返回值，确保失败路径也不会遗留上传连接。 */
      () => request.destroy())
    request.write(new Uint8Array(TEST_MAX_FILE_BYTES))
    await waitForStoredFileCount(fixture, 1)
    request.destroy()
    await waitForStoredFileCount(fixture, 0)
  })

test('扫码即传：到期后立即拒绝下载并删除磁盘文件',
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await startFixture(context, TEST_SHORT_RETENTION_MS)
    const receipt = await (await fixture.upload()).json()
    await delay(TEST_EXPIRY_WAIT_MS)
    assert.equal((await fetch(`${fixture.baseUrl}${receipt.downloadPath}`)).status, TransferHttpStatus.NotFound)
    assert.deepEqual(await readdir(fixture.config.storageDirectory), [])
  })

test('扫码即传：限制每个连接地址的上传频率',
  /** @param context 当前测试上下文。 @returns 验证完成的 Promise。 */
  async (context) => {
    const fixture = await startFixture(context)
    for (let count = 0; count < UPLOAD_RATE_LIMIT; count += 1) assert.equal((await fixture.upload()).status, TransferHttpStatus.Created)
    assert.equal((await fixture.upload()).status, TransferHttpStatus.TooManyRequests)
  })

test('扫码即传：非法配置、外部下载跳转和目录穿越均显式拒绝',
  /** @returns 无返回值。 */
  () => {
    assert.throws(() => readTransferServerConfig({ TRANSFER_PORT: 'oops' }), /端口/)
    assert.throws(() => readTransferServerConfig({ TRANSFER_ALLOWED_ORIGINS: 'https://example.com/path' }), /来源/)
    assert.throws(() => parseTransferReceipt({ fileName: 'test', fileSize: 1, createdAt: Date.now(), expiresAt: Date.now() + TEST_RETENTION_MS, downloadPath: 'https://other.example/file', revokeToken: 'a'.repeat(64) }), /下载凭据/)
  })
