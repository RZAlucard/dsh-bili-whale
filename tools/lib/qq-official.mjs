// QQ 官方机器人（QQ 开放平台）最小客户端：AppID/AppSecret → access_token、单聊发送、Gateway WebSocket。
// 官方接口统一在 https://api.bot.qq.com；测试可用 QQ_OFFICIAL_API_BASE 指向本地模拟服务。
import fs from 'node:fs'
import path from 'node:path'
import { whaleCachePath } from './paths.mjs'
import { atomicWriteJson } from './life-persistence.mjs'

const API_BASE = () => String(process.env.QQ_OFFICIAL_API_BASE || 'https://api.bot.qq.com').replace(/\/+$/, '')
const TOKEN_FILE = () => whaleCachePath('qq-official-token.json')

export class QQOfficialError extends Error {
  constructor(message, code = 0, extra = {}) {
    super(message)
    this.name = 'QQOfficialError'
    this.code = code
    Object.assign(this, extra)
  }
}

function errorFromBody(body, fallback = 'QQ 官方接口调用失败') {
  const code = Number(body?.err_code ?? body?.code ?? 0)
  const message = String(body?.message ?? body?.msg ?? fallback)
  return new QQOfficialError(message + (code ? `（${code}）` : ''), code, { rejected: code !== 0, officialCode: code })
}

/** AppID/AppSecret 换 access_token；缓存在本地文件（不存 secret），过期前刷新。 */
export async function getQQAccessToken({ appId, appSecret, fetchImpl = globalThis.fetch, now = Date.now, force = false } = {}) {
  const id = String(appId ?? '').trim(), secret = String(appSecret ?? '').trim()
  const clockNow = typeof now === 'function' ? now : () => Number(now)
  if (!id || !secret) throw new QQOfficialError('QQ 官方机器人缺少 AppID 或 AppSecret', 0, { beforeSend: true })
  if (!force) {
    try {
      const cached = JSON.parse(fs.readFileSync(TOKEN_FILE(), 'utf8'))
      if (cached.appId === id && cached.accessToken && Number(cached.expiresAt) > clockNow() + 60000) return String(cached.accessToken)
    } catch {}
  }
  let response, body
  try {
    response = await fetchImpl(API_BASE() + '/app/getAppAccessToken', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ appId: id, clientSecret: secret }) })
    body = await response.json().catch(() => null)
  } catch (e) { throw new QQOfficialError('获取 QQ access_token 失败：' + String(e?.message ?? e), 0, { beforeSend: true }) }
  if (!body || typeof body.access_token !== 'string' || !body.access_token) throw errorFromBody(body, 'QQ access_token 获取失败')
  const expiresAt = clockNow() + Math.max(60, Number(body.expires_in) || 7200) * 1000
  try { atomicWriteJson(TOKEN_FILE(), { appId: id, accessToken: body.access_token, expiresAt }) } catch {}
  return body.access_token
}

async function apiFetch({ appId, appSecret, method = 'GET', apiPath, body, fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  let token = await getQQAccessToken({ appId, appSecret, fetchImpl, now })
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response, data
    try {
      response = await fetchImpl(API_BASE() + apiPath, {
        method,
        headers: { Authorization: `QQBot ${token}`, 'content-type': 'application/json', accept: 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      })
      data = await response.json().catch(() => null)
    } catch (e) { throw new QQOfficialError('QQ 官方接口网络失败：' + String(e?.message ?? e), 0, { beforeSend: true }) }
    if (data && Number(data.err_code || data.code || 0) !== 0) {
      const error = errorFromBody(data)
      if (Number(error.officialCode) === 40011027 && attempt === 0) { token = await getQQAccessToken({ appId, appSecret, fetchImpl, now, force: true }); continue }
      throw error
    }
    if (!response.ok) throw new QQOfficialError(`QQ 官方接口 HTTP ${response.status}`, response.status, { rejected: response.status >= 400 && response.status < 500 })
    return data ?? {}
  }
  throw new QQOfficialError('QQ 官方接口 token 刷新失败')
}

export async function qqOfficialBotInfo({ appId, appSecret, fetchImpl, now } = {}) {
  return apiFetch({ appId, appSecret, method: 'GET', apiPath: '/users/@me', fetchImpl, now })
}

export async function qqOfficialGatewayInfo({ appId, appSecret, fetchImpl, now } = {}) {
  return apiFetch({ appId, appSecret, method: 'GET', apiPath: '/gateway/bot', fetchImpl, now })
}

/** 单聊发送：msgId + msgSeq 为被动回复（同一 msg_id 最多 4 次）；不传 msgId 就是主动消息。 */
export async function qqOfficialSendC2C({ appId, appSecret, openId, text, msgId, msgSeq, fetchImpl, now } = {}) {
  const id = String(openId ?? '').trim()
  if (!id) throw new QQOfficialError('QQ 官方机器人还没有配置主人 OpenID', 0, { beforeSend: true })
  const content = String(text ?? '')
  if (!content.trim()) throw new QQOfficialError('QQ 官方机器人消息内容不能为空', 0, { beforeSend: true })
  const body = { msg_type: 0, content }
  if (msgId) { body.msg_id = String(msgId); if (msgSeq) body.msg_seq = Number(msgSeq) }
  return apiFetch({ appId, appSecret, method: 'POST', apiPath: `/v2/users/${encodeURIComponent(id)}/messages`, body, fetchImpl, now })
}

/** 从 C2C_MESSAGE_CREATE 事件提取单聊字段。 */
export function qqOfficialC2CMessage(payload) {
  if (!payload || payload.t !== 'C2C_MESSAGE_CREATE') return null
  const d = payload.d ?? {}
  const userId = String(d.author?.user_openid ?? d.author?.id ?? d.author?.openid ?? '')
  const messageId = String(d.id ?? payload.id ?? '')
  if (!userId || !messageId) return null
  return { messageId, userId, text: String(d.content ?? '').trim(), timestamp: d.timestamp ?? null }
}

/**
 * QQ 官方机器人 Gateway 长连接：op10 Hello → op2 Identify / op6 Resume；op1 心跳；op0 分发事件。
 * 收到 READY/RESUMED 才视为 connected；断线自动重连（优先 Resume）。
 */
export function createQQOfficialListener({ appId, appSecret, onEvent = () => {}, onStatus = () => {}, onError = () => {}, WebSocketImpl = globalThis.WebSocket, fetchImpl = globalThis.fetch, reconnectMs = 1500, reconnectMaxMs = 60000 } = {}) {
  let stopped = false, ws = null, reconnectTimer = null, heartbeatTimer = null, retries = 0
  let token = '', sessionId = '', lastSeq = 0, heartbeatMs = 45000
  const status = (state, detail = '') => { try { onStatus({ state, detail, at: Date.now() }) } catch {} }
  const clearHeartbeat = () => { if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null } }
  const send = (obj) => { try { ws?.send(JSON.stringify(obj)); return true } catch { return false } }
  const schedule = () => {
    if (stopped) return
    const delay = Math.min(reconnectMaxMs, reconnectMs * (2 ** Math.min(retries++, 5)))
    reconnectTimer = setTimeout(connect, delay)
    if (reconnectTimer.unref) reconnectTimer.unref()
  }
  async function connect() {
    if (stopped) return
    status(retries ? 'reconnecting' : 'connecting')
    try {
      token = await getQQAccessToken({ appId, appSecret, fetchImpl })
      const gw = await qqOfficialGatewayInfo({ appId, appSecret, fetchImpl })
      if (!gw?.url) throw Error('QQ 网关地址为空')
      if (stopped) return
      if (typeof WebSocketImpl !== 'function') throw Error('当前 Node 不支持 WebSocket（需要 Node 22+）')
      const socket = new WebSocketImpl(gw.url)
      ws = socket
      let errored = false
      socket.addEventListener('open', () => { if (stopped) { try { socket.close() } catch {} } })
      socket.addEventListener('message', (ev) => {
        if (ws !== socket) return
        let payload
        try { payload = JSON.parse(String(ev.data)) } catch { return }
        handlePayload(socket, payload)
      })
      socket.addEventListener('error', () => {
        if (errored) return
        errored = true
        try { onError(QQOfficialError('QQ Gateway 连接错误')) } catch {}
      })
      socket.addEventListener('close', (ev) => {
        if (ws !== socket) return
        ws = null; clearHeartbeat()
        if (stopped) { status('stopped'); return }
        if ([4006, 4007, 4008, 4010, 4011, 4012, 4013, 4014, 4914, 4915].includes(ev.code)) { sessionId = ''; lastSeq = 0 }
        status('disconnected', `code ${ev.code ?? '?'}`)
        schedule()
      })
    } catch (e) {
      status('error', String(e?.message ?? e).slice(0, 200))
      try { onError(e) } catch {}
      schedule()
    }
  }
  function startHeartbeat(socket) {
    clearHeartbeat()
    const beat = () => { if (ws === socket && !stopped) send({ op: 1, d: lastSeq || null }) }
    heartbeatTimer = setInterval(beat, Math.max(5000, Number(heartbeatMs) || 45000))
    if (heartbeatTimer.unref) heartbeatTimer.unref()
  }
  function handlePayload(socket, p) {
    if (typeof p?.s === 'number') lastSeq = p.s
    if (p?.op === 10) {
      heartbeatMs = Number(p.d?.heartbeat_interval) || 45000
      if (sessionId && lastSeq) send({ op: 6, d: { token: `QQBot ${token}`, session_id: sessionId, seq: lastSeq } })
      else send({ op: 2, d: { token: `QQBot ${token}`, intents: 1 << 25, shard: [0, 1], properties: { $os: process.platform, $browser: 'dsh-bili-whale', $device: 'dsh-bili-whale' } } })
      startHeartbeat(socket)
      return
    }
    if (p?.op === 0) {
      if (p.t === 'READY') { sessionId = String(p.d?.session_id ?? sessionId); retries = 0; status('connected') }
      else if (p.t === 'RESUMED') { retries = 0; status('connected') }
      try { onEvent(p) } catch (e) { try { onError(e) } catch {} }
      return
    }
    if (p?.op === 7) { try { socket.close() } catch {}; return }
    if (p?.op === 9) { sessionId = ''; lastSeq = 0; try { socket.close() } catch {}; return }
  }
  connect()
  return {
    stop() {
      if (stopped) return
      stopped = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      clearHeartbeat()
      const socket = ws
      ws = null
      try { socket?.close() } catch {}
      status('stopped')
    },
  }
}
