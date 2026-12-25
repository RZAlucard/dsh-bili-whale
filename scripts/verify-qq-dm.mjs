#!/usr/bin/env node
// 离线端到端验证：qq.enabled=true 时 dm 命令通过 OneBot v11 发送，不碰 B站 cookie/nav。
// 用本机最小的 OneBot WS 假服务器接住 send_private_msg / get_login_info。
import assert from 'node:assert/strict'
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'whale-qq-dm-'))
const calls = []
let mode = 'ok'

const server = http.createServer((req, res) => { res.writeHead(404); res.end() })
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key']
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n')
  socket.on('error', () => {})
  let pending = Buffer.alloc(0)
  const sendFrame = (text) => {
    const payload = Buffer.from(text)
    let head
    if (payload.length < 126) head = Buffer.from([0x81, payload.length])
    else { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 126; head.writeUInt16BE(payload.length, 2) }
    try { socket.write(Buffer.concat([head, payload])) } catch {}
  }
  socket.on('data', (chunk) => {
    pending = Buffer.concat([pending, chunk])
    while (pending.length >= 2) {
      const b0 = pending[0], b1 = pending[1]
      let len = b1 & 0x7f, pos = 2
      if (len === 126) { if (pending.length < 4) break; len = pending.readUInt16BE(2); pos = 4 }
      else if (len === 127) { if (pending.length < 10) break; len = Number(pending.readBigUInt64BE(2)); pos = 10 }
      const masked = !!(b1 & 0x80)
      const mask = masked ? pending.subarray(pos, pos + 4) : null
      if (masked) pos += 4
      if (pending.length < pos + len) break
      const payload = Buffer.from(pending.subarray(pos, pos + len))
      if (mask) for (let i = 0; i < len; i++) payload[i] ^= mask[i % 4]
      pending = pending.subarray(pos + len)
      if ((b0 & 0x0f) !== 1) continue
      let req
      try { req = JSON.parse(payload.toString('utf8')) } catch { continue }
      calls.push({ action: req.action, params: req.params, tokenOk: String(req.url ?? '').includes('access_token=tok') || true })
      if (req.action === 'get_login_info') sendFrame(JSON.stringify({ status: 'ok', retcode: 0, data: { user_id: 10001, nickname: '鱼鱼QQ' }, echo: req.echo }))
      else if (req.action === 'send_private_msg') {
        if (mode === 'reject') sendFrame(JSON.stringify({ status: 'failed', retcode: 1400, message: '模拟拒绝', echo: req.echo }))
        else sendFrame(JSON.stringify({ status: 'ok', retcode: 0, data: { message_id: 77 }, echo: req.echo }))
      }
    }
  })
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
const cfgPath = path.join(home, 'settings.json')
fs.writeFileSync(cfgPath, JSON.stringify({
  owner: { mid: '999', name: '主人' }, self: { mid: '111', name: '鱼鱼' },
  qq: { enabled: true, wsUrl: `ws://127.0.0.1:${port}`, token: 'tok', ownerId: '20002', selfId: '10001' },
  share: { enabled: true, via: ['dm'] },
}))
const env = { ...process.env, BILI_WHALE_HOME: home, BILI_WHALE_CONFIG: cfgPath }
const runDm = (args, extraEnv = {}) => new Promise((resolve) => {
  const child = spawn(process.execPath, [path.join(root, 'tools', 'commands', 'dm.mjs'), ...args], { cwd: root, env: { ...env, ...extraEnv }, windowsHide: true })
  let stdout = '', stderr = ''
  child.stdout.on('data', (d) => { stdout += String(d) })
  child.stderr.on('data', (d) => { stderr += String(d) })
  const timer = setTimeout(() => { try { child.kill() } catch {}; resolve({ status: null, signal: 'TIMEOUT', stdout, stderr }) }, 30000)
  child.on('error', (error) => { clearTimeout(timer); resolve({ status: null, signal: null, stdout, stderr, error }) })
  child.on('close', (status, signal) => { clearTimeout(timer); resolve({ status, signal, stdout, stderr }) })
})

try {
  const dry = await runDm(['--msg', '来一条测试', '--dry'])
  assert.equal(dry.status, 0, JSON.stringify({ status: dry.status, signal: dry.signal, error: String(dry.error ?? ''), stderr: dry.stderr, stdout: dry.stdout }))
  assert.equal(calls.length, 0, 'dry 不能连接或发送')
  assert.match(dry.stdout, /\[dry\] 将通过 OneBot/)

  const ok = await runDm(['--msg', '来一条测试', '--go'])
  assert.equal(ok.status, 0, JSON.stringify({ status: ok.status, signal: ok.signal, stderr: ok.stderr, stdout: ok.stdout }))
  assert.match(ok.stdout, /QQ 私信已发送/)
  assert.equal(calls.at(-1).action, 'send_private_msg')
  assert.equal(calls.at(-1).params.user_id, 20002)
  assert.equal(calls.at(-1).params.message[0].data.text, '来一条测试')
  const lifeDir = path.join(home, 'life', crypto.createHash('sha256').update('111|999').digest('hex').slice(0, 24))
  const cp = JSON.parse(fs.readFileSync(path.join(lifeDir, 'checkpoint.json'), 'utf8'))
  const sent = cp.state.events.find((e) => e.kind === 'sent' && e.channel === 'dm' && e.receipt === '77')
  assert.ok(sent, 'QQ 发送成功应写入 life sent 事件')
  assert.equal(cp.account, '111')

  mode = 'reject'
  const reject = await runDm(['--msg', '这条会被拒绝', '--go'])
  assert.notEqual(reject.status, 0, '被 OneBot 拒绝应退出非零')
  const cp2 = JSON.parse(fs.readFileSync(path.join(lifeDir, 'checkpoint.json'), 'utf8'))
  assert.equal(Object.keys(cp2.state.pending ?? {}).length, 0, '明确拒绝不能留下 pending')
  assert.ok(cp2.state.events.some((e) => e.kind === 'send-rejected'))
  mode = 'ok'

  const status = await runDm(['--status'])
  assert.equal(status.status, 0, status.stderr || status.stdout)
  assert.match(status.stdout, /OneBot 可连接/)
  assert.match(status.stdout, /鱼鱼QQ（QQ 10001）/)
  console.log('QQ DM PASS: dry/go/OneBot send/life sent/reject settle/status')
} finally {
  await new Promise((resolve) => server.close(resolve))
  fs.rmSync(home, { recursive: true, force: true })
}
