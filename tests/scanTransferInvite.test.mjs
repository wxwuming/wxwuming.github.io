/** 分享链接边界验证：允许当前项目的有效配对，拒绝外站、错误路由和残缺字段。 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTransferInviteUrl, parseTransferInviteUrl } from '../src/features/scan-transfer/protocol/invite.ts'
import { TransferInvite, TransferInviteLink } from '../src/features/scan-transfer/types/protocol.ts'
import { TransferRole } from '../src/features/scan-transfer/viewConstants.ts'

/** 当前项目的接收入口地址。 */
const PAGE_URL = 'https://wxwuming.github.io/scan-transfer/#/receive'

test('快传链接：电脑和手机共用的接收链接能完整还原配对信息',
  /** 验证分享链接往返。 @returns 无返回值。 */
  () => {
    const invite = new TransferInvite('sending-device', crypto.randomUUID())
    const link = createTransferInviteUrl(PAGE_URL, invite)
    assert.deepEqual(parseTransferInviteUrl(`  ${link}  `, PAGE_URL), new TransferInviteLink(TransferRole.Receiver, invite))
    assert.deepEqual(parseTransferInviteUrl(link, 'https://wxwuming.github.io/scan-transfer'), new TransferInviteLink(TransferRole.Receiver, invite))
  })

test('快传链接：接收端的二维码邀请打开方发送文件，配对信息仅位于哈希',
  /** 验证反向扫码链接的角色与路径。 @returns 无返回值。 */
  () => {
    const invite = new TransferInvite('receiving-device', crypto.randomUUID())
    const link = createTransferInviteUrl(`${PAGE_URL}?old=value`, invite, TransferRole.Sender)
    const url = new URL(link)
    assert.equal(url.search, '')
    assert.match(url.hash, /^#\/send\?peer=receiving-device&key=/)
    assert.deepEqual(parseTransferInviteUrl(link, PAGE_URL), new TransferInviteLink(TransferRole.Sender, invite))
    assert.throws(
      /** 验证发送邀请也拒绝重复目标。 @returns 解析结果。 */
      () => parseTransferInviteUrl(`${link}&peer=other`, PAGE_URL))
  })

test('快传链接：拒绝外站、错误项目、非网页协议和错误路由',
  /** 验证输入链接的来源和用途。 @returns 无返回值。 */
  () => {
    const invite = new TransferInvite('sending-device', crypto.randomUUID())
    const link = createTransferInviteUrl(PAGE_URL, invite)
    for (const invalid of [
      '',
      '不是链接',
      '/scan-transfer/#/receive',
      link.replace('wxwuming.github.io', 'example.com'),
      link.replace('/scan-transfer/', '/tools/'),
      link.replace('https:', 'javascript:'),
      link.replace('#/receive?', '#/send?'),
    ]) assert.throws(
      /** 尝试解析非法链接。 @returns 解析结果；非法输入必须抛出错误。 */
      () => parseTransferInviteUrl(invalid, PAGE_URL))
  })

test('快传链接：拒绝缺失、重复和非法配对参数',
  /** 验证配对字段必须完整且唯一。 @returns 无返回值。 */
  () => {
    const token = crypto.randomUUID()
    for (const query of [
      '',
      'receive=sending-device',
      `key=${token}`,
      `receive=sending-device&key=${token}&key=${token}`,
      `receive=sending-device&receive=another-device&key=${token}`,
      `receive=sending-device&peer=another-device&key=${token}`,
      `receive=sending-device&key=${token}?extra=invalid`,
      'receive=sending-device&key=invalid',
      `receive=../invalid&key=${token}`,
    ]) assert.throws(
      /** 尝试解析非法配对字段。 @returns 解析结果；非法字段必须抛出错误。 */
      () => parseTransferInviteUrl(`${PAGE_URL}?${query}`, PAGE_URL))
  })
