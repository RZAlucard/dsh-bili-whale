// 当 qq.enabled=true 时，dm 命令的真实运输层改为 QQ 官方机器人单聊。
// 语义仍是原插件的「dm」：只给主人、私密、「--share」占分享额度，草稿/心情计划/社交任务/守卫全部照旧。
import fs from 'node:fs'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { config } from './config.mjs'
import { guardSend, lifeStore } from './life-runtime.mjs'
import { gate } from './quota-gate.mjs'
import { validateDmPicture } from './video-frames.mjs'
import { atomicWriteJson } from './life-persistence.mjs'
import { whaleCachePath } from './paths.mjs'
import { qqOfficialSendC2C, qqOfficialBotInfo } from './qq-official.mjs'
import { NODE_EXE } from './nodebin.mjs'

const REPLY_FILE = () => whaleCachePath('qq-official-reply.json')
function readReplyState() { try { return JSON.parse(fs.readFileSync(REPLY_FILE(), 'utf8')) } catch { return {} } }
function pickPassiveReply(state, openId, now = Date.now()) {
  const last = state.lastInbound
  if (!last || String(last.openid) !== String(openId) || now - Number(last.at ?? 0) > 60 * 60 * 1000) return {}
  const used = Number(state.seqByMsg?.[last.msgId]?.count ?? 0)
  if (!last.msgId || used >= 4) return {}
  return { msgId: String(last.msgId), msgSeq: used + 1 }
}
function markPassiveReply(state, msgId, msgSeq, now = Date.now()) {
  const seqByMsg = { ...(state.seqByMsg ?? {}), [msgId]: { count: msgSeq, at: now } }
  for (const [id, row] of Object.entries(seqByMsg)) if (now - Number(row?.at ?? 0) > 2 * 60 * 60 * 1000) delete seqByMsg[id]
  atomicWriteJson(REPLY_FILE(), { ...state, seqByMsg })
}

export async function runQQDm({ opt = {}, SHARE = false, AFFECT_PLAN = '', BV = '', MSG = '', PIC = '', DRY = false, GO = false, STATUS = false } = {}) {
  const cfg = config()
  const q = cfg.qq ?? {}
  const OWNER = String(cfg.owner?.mid ?? '').trim()
  const OWNER_NAME = String(cfg.owner?.name ?? '主人')
  const appId = String(q.appId ?? '').trim()
  const appSecret = String(q.appSecret ?? '').trim()
  const openId = String(q.ownerOpenId ?? '').trim()
  const qqReady = q.enabled === true && !!appId && !!appSecret

  if (STATUS) {
    console.log('QQ 官方机器人（单聊）: ' + (q.enabled === true ? '已启用' : '未启用'))
    console.log(`  AppID: ${appId || '未配置'}`)
    console.log(`  AppSecret: ${appSecret ? '已填写（不回显）' : '未配置'}`)
    console.log(`  主人 OpenID: ${openId || '未配置（先在 QQ 里私聊机器人，再到设置里点「读取最近私聊」）'}`)
    console.log(`  dm 语义目标仍是主人 B站 UID: ${OWNER || '未配置'}`)
    if (!qqReady) { console.error('✗ QQ 官方机器人未启用或 AppID/AppSecret 不完整'); process.exit(2) }
    try {
      const info = await qqOfficialBotInfo({ appId, appSecret })
      console.log(`  ✓ 机器人连接正常：${info?.username ?? info?.nickname ?? '（无昵称）'}（${info?.id ?? '未知 ID'}）`)
      process.exit(0)
    } catch (e) { console.error('  ✗ QQ 官方接口连接失败：' + String(e?.message ?? e)); process.exit(3) }
  }

  const targetBV = BV || (String(opt.target ?? '').match(/^(?:BV:)?(BV[0-9A-Za-z]{10})$/) ?? [])[1]
  const SHARE_TARGET = AFFECT_PLAN ? 'affect:' + AFFECT_PLAN : targetBV ? 'BV:' + targetBV : 'dm:' + (OWNER || openId)

  if (!MSG && !PIC) { console.error('用法: node dm.mjs --msg "…" --dry|--go（启用 QQ 官方机器人后走它的单聊）'); process.exit(2) }
  if (!OWNER) { console.error('✗ 配置里 owner.mid（B站主人 UID）为空；QQ 通道仍用它作为内部私信目标/记忆绑定，请先补上'); process.exit(2) }
  if (!qqReady) { console.error('✗ QQ 官方机器人配置不完整：需要 qq.enabled=true、qq.appId、qq.appSecret'); process.exit(2) }
  if (!openId) { console.error('✗ 还没有主人 OpenID：先用 QQ 私聊机器人，然后在设置 → QQ 官方机器人点「读取最近私聊」填入并保存'); process.exit(2) }
  if (PIC) { console.error('✗ QQ 官方机器人当前版本只发送文字，暂不支持 --pic/--asset 图片'); process.exit(2) }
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

  const request = {
    channel: 'dm', scene: SHARE ? 'private-recommendation' : 'private-reply', target: String(OWNER),
    text: MSG, auto: SHARE || !!AFFECT_PLAN || !!opt.auto, share: SHARE || !!AFFECT_PLAN,
    video: SHARE_TARGET, draftId: opt.draft, affectPlanId: AFFECT_PLAN || undefined,
    socialJobId: opt['social-job'],
  }
  try { await guardSend(request, { dry: true }) }
  catch (e) { console.error('  ✗ ' + e.message); process.exit(4) }

  const passive = pickPassiveReply(readReplyState(), openId)
  console.log(`[QQ 官方机器人单聊] ${OWNER_NAME}（OpenID ${openId.slice(0, 8)}…）`)
  console.log(`  正文 ${messagePoints.length} 字：${messagePoints.slice(0, 80).join('')}${messagePoints.length > 80 ? '…' : ''}${passive.msgId ? `  · 被动回复 ${passive.msgSeq}/4` : '  · 主动消息'}`)
  if (DRY) {
    console.log('  [dry] 将通过 QQ 官方 API 发送单聊消息；不会请求或发送')
    console.log('  [dry] 预检通过，未发送；正式发送会重新检查额度与守卫')
    process.exit(0)
  }

  let activeGuard
  try { activeGuard = await guardSend(request) }
  catch (e) { console.error('  ✗ ' + e.message); process.exit(4) }
  let receipt = ''
  try {
    const data = await activeGuard.store.dispatch(activeGuard.token, () => qqOfficialSendC2C({
      appId, appSecret, openId, text: MSG, msgId: passive.msgId, msgSeq: passive.msgSeq,
    }))
    const id = data?.id ?? data?.message_id ?? data?.messageId
    if (!id) throw Error('QQ 官方接口接受但未返回消息 ID，保留未知发送占位（请勿重发）')
    receipt = String(id)
    await activeGuard.store.settle(activeGuard.token, { status: 'sent', receipt })
    if (passive.msgId) {
      try { markPassiveReply(readReplyState(), passive.msgId, passive.msgSeq) } catch {}
    }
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
    } catch { console.error('[qq-dm] QQ 官方机器人已发送，分享额度记账失败；请核查，勿重发') }
  }
  console.log('  ✓ QQ 官方机器人单聊已发送，回执 ' + receipt)
  process.exit(0)
}
