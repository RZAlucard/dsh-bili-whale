#!/usr/bin/env node
// 离线验证 QQ 官方机器人客户端：token 缓存、API 鉴权/错误码、单聊 JSON、Gateway Identify/C2C 事件。
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'whale-qq-official-'))
process.env.BILI_WHALE_HOME = home
const { getQQAccessToken, qqOfficialBotInfo, qqOfficialSendC2C, qqOfficialC2CMessage, createQQOfficialListener } = await import('../tools/lib/qq-official.mjs')

const calls = []
const jsonResponse = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body })
const fakeFetch = async (url, options = {}) => {
  calls.push({ url, options })
  if (url.endsWith('/app/getAppAccessToken')) return jsonResponse({ access_token: 'tok', expires_in: 7200 })
  if (url.endsWith('/users/@me')) return jsonResponse({ id: 'bot-1', username: '鱼鱼官方' })
  if (url.endsWith('/gateway/bot')) return jsonResponse({ url: 'wss://gateway.test/ws' })
  if (url.includes('/v2/users/')) {
    const body = JSON.parse(options.body)
    if (body.content === '拒收') return jsonResponse({ err_code: 40054013, message: '用户拒收' })
    return jsonResponse({ id: 'out-1' })
  }
  return jsonResponse({ message: 'not found' }, 404)
}

try {
  assert.equal(await getQQAccessToken({ appId: 'app1', appSecret: 'sec1', fetchImpl: fakeFetch, now: 1000 }), 'tok')
  assert.equal(await getQQAccessToken({ appId: 'app1', appSecret: 'sec1', fetchImpl: fakeFetch, now: 2000 }), 'tok')
  assert.equal(calls.filter((c) => c.url.endsWith('/app/getAppAccessToken')).length, 1, 'token 在有效期内应走缓存')
  const info = await qqOfficialBotInfo({ appId: 'app1', appSecret: 'sec1', fetchImpl: fakeFetch })
  assert.equal(info.username, '鱼鱼官方')
  const authCall = calls.find((c) => c.url.endsWith('/users/@me'))
  assert.equal(authCall.options.headers.Authorization, 'QQBot tok')
  const sent = await qqOfficialSendC2C({ appId: 'app1', appSecret: 'sec1', openId: 'OPENID1', text: '你好', msgId: 'in-1', msgSeq: 2, fetchImpl: fakeFetch })
  assert.equal(sent.id, 'out-1')
  const sendCall = calls.at(-1)
  assert.ok(sendCall.url.endsWith('/v2/users/OPENID1/messages'))
  assert.deepEqual(JSON.parse(sendCall.options.body), { msg_type: 0, content: '你好', msg_id: 'in-1', msg_seq: 2 })
  await assert.rejects(() => qqOfficialSendC2C({ appId: 'app1', appSecret: 'sec1', openId: 'OPENID1', text: '拒收', fetchImpl: fakeFetch }), (e) => e.rejected === true && e.officialCode === 40054013)
  assert.deepEqual(qqOfficialC2CMessage({ t: 'C2C_MESSAGE_CREATE', d: { id: 'm1', content: '在吗', author: { user_openid: 'OPENID1' } } }), { messageId: 'm1', userId: 'OPENID1', text: '在吗', timestamp: null })
  assert.equal(qqOfficialC2CMessage({ t: 'GROUP_AT_MESSAGE_CREATE', d: {} }), null)

  class FakeWebSocket {
    static instances = []
    constructor(url) { this.url = url; this.listeners = new Map(); this.sent = []; FakeWebSocket.instances.push(this) }
    addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn) }
    emit(type, ev) { for (const fn of this.listeners.get(type) ?? []) fn(ev) }
    send(raw) { this.sent.push(JSON.parse(raw)) }
    close() { this.emit('close', { code: 1000 }) }
  }
  const statuses = [], events = []
  const listener = createQQOfficialListener({ appId: 'app1', appSecret: 'sec1', fetchImpl: fakeFetch, WebSocketImpl: FakeWebSocket, onStatus: (s) => statuses.push(s.state), onEvent: (e) => events.push(e) })
  await new Promise((r) => setTimeout(r, 20))
  const ws = FakeWebSocket.instances.at(-1)
  assert.ok(ws && ws.url === 'wss://gateway.test/ws')
  ws.emit('message', { data: JSON.stringify({ op: 10, d: { heartbeat_interval: 45000 } }) })
  const identify = ws.sent.find((x) => x.op === 2)
  assert.ok(identify)
  assert.equal(identify.d.token, 'QQBot tok')
  assert.equal(identify.d.intents, 1 << 25)
  assert.deepEqual(identify.d.shard, [0, 1])
  ws.emit('message', { data: JSON.stringify({ op: 0, s: 1, t: 'READY', d: { session_id: 'sess-1' } }) })
  assert.ok(statuses.includes('connected'))
  ws.emit('message', { data: JSON.stringify({ op: 0, s: 2, t: 'C2C_MESSAGE_CREATE', d: { id: 'm2', content: '在吗', author: { user_openid: 'OPENID1' } } }) })
  assert.equal(events.filter((e) => e.t === 'C2C_MESSAGE_CREATE').length, 1)
  listener.stop()
  assert.ok(statuses.includes('stopped'))
  console.log('QQ OFFICIAL CLIENT PASS: token cache/auth/c2c JSON/error code/gateway identify/event/stop')
} finally {
  fs.rmSync(home, { recursive: true, force: true })
}
