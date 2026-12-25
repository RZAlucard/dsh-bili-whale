#!/usr/bin/env node
// 离线端到端验证：qq.enabled=true 时 dm 命令走 QQ 官方机器人单聊 API，不碰 B站 cookie/nav。
// 用本机最小的 HTTP 假服务接住 getAppAccessToken / users/@me / 单聊发消息。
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

const server = http.createServer((req, res) => {
  let raw = ''
  req.on('data', (d) => { raw += String(d) })
  req.on('end', () => {
    let body = null
    try { body = raw ? JSON.parse(raw) : null } catch {}
    calls.push({ method: req.method, url: req.url, auth: req.headers.authorization ?? '', body })
    const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    if (req.url === '/app/getAppAccessToken' && req.method === 'POST') {
      if (body?.appId === 'app1' && body?.clientSecret === 'sec1') return send(200, { access_token: 'tok', expires_in: 7200 })
      return send(200, { code: 100016, message: 'invalid appid or secret' })
    }
    if (req.url === '/users/@me' && req.method === 'GET') {
      if (req.headers.authorization !== 'QQBot tok') return send(200, { err_code: 40011027, message: 'AccessToken无效' })
      return send(200, { id: 'bot-1', username: '鱼鱼官方' })
    }
    if (req.url?.startsWith('/v2/users/') && req.url.endsWith('/messages') && req.method === 'POST') {
      if (req.headers.authorization !== 'QQBot tok') return send(200, { err_code: 40011027, message: 'AccessToken无效' })
      if (mode === 'reject') return send(200, { err_code: 40054013, message: '用户拒收' })
      return send(200, { id: 'out-1', timestamp: '2026-12-25T18:00:00+08:00' })
    }
    return send(404, { message: 'not found' })
  })
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
const cfgPath = path.join(home, 'settings.json')
fs.writeFileSync(cfgPath, JSON.stringify({
  owner: { mid: '999', name: '主人' }, self: { mid: '111', name: '鱼鱼' },
  qq: { enabled: true, appId: 'app1', appSecret: 'sec1', ownerOpenId: 'OPENID1' },
  share: { enabled: true, via: ['dm'] },
}))
const env = { ...process.env, BILI_WHALE_HOME: home, BILI_WHALE_CONFIG: cfgPath, QQ_OFFICIAL_API_BASE: `http://127.0.0.1:${port}` }
const runDm = (args, extraEnv = {}) => new Promise((resolve) => {
  const child = spawn(process.execPath, [path.join(root, 'tools', 'commands', 'dm.mjs'), ...args], { cwd: root, env: { ...env, ...extraEnv }, windowsHide: true })
  let stdout = '', stderr = ''
  child.stdout.on('data', (d) => { stdout += String(d) })
  child.stderr.on('data', (d) => { stderr += String(d) })
  const timer = setTimeout(() => { try { child.kill() } catch {}; resolve({ status: null, signal: 'TIMEOUT', stdout, stderr }) }, 30000)
  child.on('error', (error) => { clearTimeout(timer); resolve({ status: null, signal: null, stdout, stderr, error }) })
  child.on('close', (status, signal) => { clearTimeout(timer); resolve({ status, signal, stdout, stderr }) })
})
const lifeDir = path.join(home, 'life', crypto.createHash('sha256').update('111|999').digest('hex').slice(0, 24))
const readCp = () => JSON.parse(fs.readFileSync(path.join(lifeDir, 'checkpoint.json'), 'utf8'))
const replyFile = path.join(home, 'cache', 'qq-official-reply.json')

try {
  const dry = await runDm(['--msg', '来一条测试', '--dry'])
  assert.equal(dry.status, 0, JSON.stringify({ status: dry.status, signal: dry.signal, stderr: dry.stderr, stdout: dry.stdout }))
  assert.equal(calls.length, 0, 'dry 不能请求或发送')
  assert.match(dry.stdout, /\[dry\] 将通过 QQ 官方 API/)

  const ok = await runDm(['--msg', '来一条测试', '--go'])
  assert.equal(ok.status, 0, JSON.stringify({ status: ok.status, signal: ok.signal, stderr: ok.stderr, stdout: ok.stdout }))
  assert.match(ok.stdout, /QQ 官方机器人单聊已发送/)
  assert.ok(calls.some((c) => c.url === '/app/getAppAccessToken' && c.body.clientSecret === 'sec1'))
  const sentCall = calls.at(-1)
  assert.equal(sentCall.url, '/v2/users/OPENID1/messages')
  assert.equal(sentCall.auth, 'QQBot tok')
  assert.equal(sentCall.body.msg_type, 0)
  assert.equal(sentCall.body.content, '来一条测试')
  assert.equal(sentCall.body.msg_id, undefined, '没有主人来信时是主动消息')
  const sent = readCp().state.events.find((e) => e.kind === 'sent' && e.channel === 'dm' && e.receipt === 'out-1')
  assert.ok(sent, 'QQ 官方发送成功应写入 life sent 事件')

  // 主人刚来消息：60 分钟内应使用 msg_id + 递增 msg_seq 被动回复（最多 4 次）
  fs.writeFileSync(replyFile, JSON.stringify({ lastInbound: { msgId: 'in-1', openid: 'OPENID1', at: Date.now() }, seqByMsg: {} }))
  for (const seq of [1, 2]) {
    const reply = await runDm(['--msg', '回你' + seq, '--go'])
    assert.equal(reply.status, 0, JSON.stringify({ status: reply.status, stderr: reply.stderr, stdout: reply.stdout }))
    const c = calls.at(-1)
    assert.equal(c.body.msg_id, 'in-1')
    assert.equal(c.body.msg_seq, seq)
  }
  assert.equal(JSON.parse(fs.readFileSync(replyFile, 'utf8')).seqByMsg['in-1'].count, 2)

  mode = 'reject'
  const reject = await runDm(['--msg', '这条会被拒绝', '--go'])
  assert.notEqual(reject.status, 0, '被 QQ 官方拒绝应退出非零')
  const cp2 = readCp()
  assert.equal(Object.keys(cp2.state.pending ?? {}).length, 0, '明确拒绝不能留下 pending')
  assert.ok(cp2.state.events.some((e) => e.kind === 'send-rejected'))
  assert.match(reject.stderr, /40054013|用户拒收/)
  mode = 'ok'

  const status = await runDm(['--status'])
  assert.equal(status.status, 0, status.stderr || status.stdout)
  assert.match(status.stdout, /机器人连接正常：鱼鱼官方/)
  console.log('QQ OFFICIAL DM PASS: dry/go/passive msg_seq/active send/reject settle/status')
} finally {
  await new Promise((resolve) => server.close(resolve))
  fs.rmSync(home, { recursive: true, force: true })
}
