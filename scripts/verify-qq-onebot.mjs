#!/usr/bin/env node
// 离线验证 OneBot v11 客户端：URL/事件解析、私聊发送、登录信息、错误响应、长连接事件与重连状态。
import assert from 'node:assert/strict'
import { oneBotUrl, oneBotQQMessage, oneBotRequest, oneBotSendPrivate, oneBotLoginInfo, createOneBotListener } from '../tools/lib/onebot.mjs'

class FakeWebSocket {
  static instances = []
  static mode = 'ok'
  constructor(url) {
    this.url = url
    this.listeners = new Map()
    FakeWebSocket.instances.push(this)
    setTimeout(() => this.emit('open', {}), 0)
  }
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn) }
  emit(type, ev) { for (const fn of this.listeners.get(type) ?? []) fn(ev) }
  send(raw) {
    const req = JSON.parse(raw)
    const data = req.action === 'send_private_msg'
      ? { message_id: 42 }
      : req.action === 'get_login_info' ? { user_id: 10001, nickname: '鱼鱼' } : {}
    setTimeout(() => {
      if (FakeWebSocket.mode === 'reject') this.emit('message', { data: JSON.stringify({ status: 'failed', retcode: 1400, message: 'bad request', echo: req.echo }) })
      else this.emit('message', { data: JSON.stringify({ status: 'ok', retcode: 0, data, echo: req.echo }) })
    }, 0)
  }
  close() { this.emit('close', { code: 1000 }) }
}

assert.equal(oneBotUrl('ws://127.0.0.1:3001', 'tok en'), 'ws://127.0.0.1:3001/?access_token=tok+en')
assert.throws(() => oneBotUrl('http://127.0.0.1:3001'))

assert.equal(oneBotQQMessage({ post_type: 'message', message_type: 'group', message_id: 1 }), null)
assert.deepEqual(oneBotQQMessage({ post_type: 'message', message_type: 'private', self_id: 10001, user_id: 20002, message_id: 7, message: [{ type: 'text', data: { text: '你好 ' } }, { type: 'image', data: { url: 'https://example.test/a.png' } }, { type: 'text', data: { text: '鱼' } }] }), { messageId: '7', userId: '20002', selfId: '10001', text: '你好 鱼', imageUrl: 'https://example.test/a.png' })
assert.equal(oneBotQQMessage({ post_type: 'message', message_type: 'private', message_id: 8, user_id: 1, raw_message: '看图[CQ:image,file=a.png]' }).text, '看图[图片]')

FakeWebSocket.mode = 'ok'
const info = await oneBotLoginInfo({ wsUrl: 'ws://127.0.0.1:3001', token: 'x', WebSocketImpl: FakeWebSocket })
assert.equal(info.user_id, 10001)
const sent = await oneBotSendPrivate({ wsUrl: 'ws://127.0.0.1:3001', token: 'x', userId: '20002', text: '在吗', WebSocketImpl: FakeWebSocket })
assert.equal(sent.message_id, 42)

FakeWebSocket.mode = 'reject'
await assert.rejects(() => oneBotRequest({ wsUrl: 'ws://127.0.0.1:3001', action: 'send_private_msg', params: {}, WebSocketImpl: FakeWebSocket }), (error) => error.rejected === true && error.retcode === 1400)
FakeWebSocket.mode = 'ok'

const states = []
const events = []
const listener = createOneBotListener({ wsUrl: 'ws://127.0.0.1:3001', WebSocketImpl: FakeWebSocket, onStatus: (s) => states.push(s.state), onEvent: (e) => events.push(e) })
await new Promise((r) => setTimeout(r, 20))
assert.ok(states.includes('connected'))
const ws = FakeWebSocket.instances.at(-1)
ws.emit('message', { data: JSON.stringify({ post_type: 'message', message_type: 'private', message_id: 9, user_id: 20002, text: 'x' }) })
assert.equal(events.length, 1)
listener.stop()
assert.ok(states.includes('stopped'))
console.log('QQ ONEBOT PASS: url/event parsing/send/login/reject/listener')
