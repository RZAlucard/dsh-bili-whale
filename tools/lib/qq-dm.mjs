// 当 qq.enabled=true 时，dm 命令的真实运输层改为 OneBot v11 QQ 私信。
// 语义仍是原 plug-in 的「dm」：只给主人、私密、「--share」占分享额度，草稿/心情计划/社交任务/守卫全部照旧。
import fs from 'node:fs'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { config } from './config.mjs'
import { guardSend, lifeStore } from './life-runtime.mjs'
import { gate } from './quota-gate.mjs'
import { validateDmPicture } from './video-frames.mjs'
import { oneBotSendPrivate, oneBotLoginInfo } from './onebot.mjs'
import { NODE_EXE } from './nodebin.mjs'

export async function runQQDm({ opt = {}, SHARE = false, AFFECT_PLAN = '', BV = '', MSG = '', PIC = '', DRY = false, GO = false, STATUS = false } = {}) {
  const cfg = config()
  const q = cfg.qq ?? {}
  const OWNER = String(cfg.owner?.mid ?? '').trim()
  const OWNER_NAME = String(cfg.owner?.name ?? '主人')
  const qqOwner = String(q.ownerId ?? '').trim()
  const qqWs = String(q.wsUrl ?? '').trim()
  const qqToken = String(q.token ?? '').trim()
  const qqSelf = String(q.selfId ?? '').trim()
  const qqReady = q.enabled === true && /^wss?:\/\//i.test(qqWs) && /^\d{1,20}$/.test(qqOwner)

  if (STATUS) {
    console.log(`QQ 通道（OneBot）: ${q.enabled === true ? '已启用' : '未启用'}`)
    console.log(`  WebSocket: ${qqWs || '未配置'}`)
    console.log(`  主人 QQ: ${qqOwner || '未配置'}${OWNER_NAME ? `（${OWNER_NAME}）` : ''}`)
    console.log(`  鱼鱼 QQ（可选校验）: ${qqSelf || '未填写'}`)
    console.log(`  dm 语义目标仍是主人 B站 UID: ${OWNER || '未配置'}`)
    if (!qqReady) { console.error('✗ QQ 通道未启用或配置不完整'); process.exit(2) }
    try {
      const info = await oneBotLoginInfo({ wsUrl: qqWs, token: qqToken, timeoutMs: 8000 })
      const uid = String(info?.user_id ?? info?.userId ?? '')
      console.log(`  OneBot 登录: ${info?.nickname ?? '（无昵称）'}（QQ ${uid || '未知'}）`)
      if (qqSelf && uid && uid !== qqSelf) { console.error('✗ OneBot 当前登录的 QQ 与 qq.selfId 不一致'); process.exit(3) }
      console.log('  ✓ OneBot 可连接')
      process.exit(0)
    } catch (e) { console.error('  ✗ OneBot 连接失败：' + String(e?.message ?? e)); process.exit(3) }
  }

  const targetBV = BV || (String(opt.target ?? '').match(/^(?:BV:)?(BV[0-9A-Za-z]{10})$/) ?? [])[1]
  const SHARE_TARGET = AFFECT_PLAN ? 'affect:' + AFFECT_PLAN : targetBV ? 'BV:' + targetBV : 'dm:' + (OWNER || qqOwner)

  if (!MSG && !PIC) { console.error('用法: node dm.mjs --msg "…" [--pic 图片路径] --dry|--go（启用 QQ 后走 QQ 私信）'); process.exit(2) }
  if (!OWNER) { console.error('✗ 配置里 owner.mid（B站主人 UID）为空；QQ 通道仍用它作为内部私信目标/记忆绑定，请先补上'); process.exit(2) }
  if (!qqReady) {
    console.error('✗ QQ 通道配置不完整：需要 qq.enabled=true、ws:// 或 wss:// 的 qq.wsUrl、纯数字 qq.ownerId')
    process.exit(2)
  }
  const messagePoints = Array.from(MSG)
  if (messagePoints.length > 300) { console.error(`✗ 私信太长（${messagePoints.length} > 300 字），退化成刷屏了 ✗`); process.exit(2) }
  if (!GO && !DRY) { console.error('✗ 必须给 --dry 或 --go'); process.exit(2) }
  if (SHARE && !targetBV) { console.error('分享需要正文或 --target 中的有效 BV 号'); process.exit(2) }
  if (SHARE && !gate({ type: 'dm', target: SHARE_TARGET, share: true })) {
    console.error('✗ 分享额度不允许（见上面的 [限额闸] 输出）'); process.exit(4)
  }

  if (AFFECT_PLAN) {
    try { lifeStore().validateAffectPlanRequest(AFFECT_PLAN, String(opt.draft), MSG, cfg) }
    catch (e) { console.error('✗ ' + e.message); process.exit(2) }
    if (!gate({ type: 'dm', target: SHARE_TARGET, share: true })) {
      console.error('✗ 分享额度不允许（见上面的 [限额闸] 输出）'); process.exit(4)
    }
  }

  let imageHash = ''
  if (PIC) {
    try {
      const checked = validateDmPicture(PIC)
      PIC = checked.path
      imageHash = crypto.createHash('sha256').update(fs.readFileSync(PIC)).digest('hex')
    } catch (error) { console.error('--pic 无法读取：' + error.message); process.exit(2) }
  }
  const imageText = imageHash ? '[图片 sha256:' + imageHash + ']' : ''
  const request = {
    channel: 'dm', scene: SHARE ? 'private-recommendation' : 'private-reply', target: String(OWNER),
    text: MSG || imageText, auto: SHARE || !!AFFECT_PLAN || !!opt.auto, share: SHARE || !!AFFECT_PLAN,
    video: SHARE_TARGET, draftId: opt.draft, affectPlanId: AFFECT_PLAN || undefined,
    socialJobId: opt['social-job'],
    ...(PIC ? { dmImageHash: imageHash, dmImageOnly: !MSG } : {}),
  }
  try { await guardSend(request, { dry: true }) }
  catch (e) { console.error('  ✗ ' + e.message); process.exit(4) }

  console.log(`[QQ 私信] ${OWNER_NAME}（QQ ${qqOwner}）`)
  console.log(`  正文 ${messagePoints.length} 字：${messagePoints.slice(0, 80).join('')}${messagePoints.length > 80 ? '…' : ''}`)
  if (DRY) {
    console.log('  [dry] 将通过 OneBot 私聊发送到主人 QQ；不会连接/发送')
    console.log('  [dry] 预检通过，未发送；正式发送会重新检查额度与守卫')
    process.exit(0)
  }

  let activeGuard
  try { activeGuard = await guardSend(request) }
  catch (e) { console.error('  ✗ ' + e.message); process.exit(4) }
  let receipt = ''
  try {
    const data = await activeGuard.store.dispatch(activeGuard.token, () => oneBotSendPrivate({
      wsUrl: qqWs, token: qqToken, userId: qqOwner, text: MSG,
      imagePaths: PIC ? [PIC] : [],
      timeoutMs: 30000,
    }))
    const messageId = data?.message_id ?? data?.messageId
    if (messageId === undefined || messageId === null || String(messageId) === '') {
      throw Error('QQ 平台接受但未返回消息回执，保留未知发送占位（请勿重发）')
    }
    receipt = String(messageId)
    await activeGuard.store.settle(activeGuard.token, { status: 'sent', receipt })
  } catch (error) {
    let pending = null
    try { pending = activeGuard.store.read().pending[activeGuard.token] } catch {}
    if (pending?.phase === 'dispatching' && (error?.beforeSend === true || error?.rejected === true)) {
      try { await activeGuard.store.settle(activeGuard.token, { status: 'rejected' }) } catch {}
    }
    console.error('  ✗ ' + String(error?.message ?? error))
    process.exit(1)
  }

  if (SHARE || AFFECT_PLAN) {
    try {
      execFileSync(NODE_EXE, [fileURLToPath(new URL('../commands/quota.mjs', import.meta.url)), 'record', '--type', 'dm', '--target', SHARE_TARGET, '--note', MSG.slice(0, 40), '--share'], { stdio: 'inherit', windowsHide: true, timeout: 30000 })
    } catch { console.error('[qq-dm] QQ 私信已发送，分享额度记账失败；请核查，勿重发') }
  }
  console.log('  ✓ QQ 私信已发送，回执 ' + receipt)
  process.exit(0)
}
