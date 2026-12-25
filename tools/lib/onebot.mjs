// OneBot v11（NapCat / LLOneBot 等）最小客户端：正向 WebSocket、私聊发送、登录信息、长连接事件。
// 不依赖第三方包，使用 Node 22+ 的全局 WebSocket。token 只放在 URL 查询参数里，不写入日志。
import fs from 'node:fs'

export function oneBotUrl(wsUrl, token = '') {
  const raw = String(wsUrl ?? '').trim()
  if (!/^wss?:\/\//i.test(raw)) throw Error('OneBot WebSocket 地址必须以 ws:// 或 wss:// 开头')
  const url = new URL(raw)
  if (token) url.searchParams.set('access_token', String(token))
  return url.toString()
}

/** 把 OneBot 的私聊 message 事件归一成 QQ 消息；群聊/非消息事件返回 null。 */
export function oneBotQQMessage(event) {
  if (!event || event.post_type !== 'message' || event.message_type !== 'private') return null
  let text = ''
  let imageUrl = null
  if (Array.isArray(event.message)) {
    for (const seg of event.message) {
      if (!seg || typeof seg !== 'object') continue
      if (seg.type === 'text') text += String(seg.data?.text ?? '')
      else if (seg.type === 'image') {
        const url = String(seg.data?.url ?? '')
        if (/^https?:\/\//i.test(url) && !imageUrl) imageUrl = url
        else if (!/\[图片\]/.test(text)) text += '[图片]'
      } else if (seg.type === 'face') text += '[表情]'
    }
  } else {
    text = String(event.raw_message ?? '').replace(/\[CQ:[^\]]+\]/g, '')
    if (/\[CQ:image[,\]]/.test(String(event.raw_message ?? '')) && !/\[图片\]/.test(text)) text += '[图片]'
  }
  return {
    messageId: String(event.message_id ?? event.messageId ?? ''),
    userId: String(event.user_id ?? event.userId ?? ''),
    selfId: String(event.self_id ?? event.selfId ?? ''),
    text: text.trim(),
    imageUrl,
  }
}

function withTimeout(promise, timeoutMs, message) {
  let timer
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(Error(message), { beforeSend: true })), timeoutMs); if (timer.unref) timer.unref() }),
  ]).finally(() => clearTimeout(timer))
}

/** 打开一个短连接，调用 OneBot 动作并等待同 echo 的响应。 */
export function oneBotRequest({ wsUrl, token = '', action, params = {}, timeoutMs = 15000, WebSocketImpl = globalThis.WebSocket }) {
  if (typeof WebSocketImpl !== 'function') return Promise.reject(Error('当前 Node 不支持 WebSocket（需要 Node 22+）'))
  if (!action) return Promise.reject(Error('缺少 OneBot action'))
  let url
  try { url = oneBotUrl(wsUrl, token) } catch (e) { return Promise.reject(e) }
  const echo = 'whale-' + Math.random().toString(36).slice(2) + '-' + Date.now()
  return new Promise((resolve, reject) => {
    let ws = null, done = false, timer = null, sent = false
    const finish = (fn, value) => {
      if (done) return
      done = true
      if (timer) clearTimeout(timer)
      try { ws?.close() } catch {}
      fn(value)
    }
    try { ws = new WebSocketImpl(url) } catch (e) { finish(reject, Object.assign(Error('OneBot 连接失败：' + String(e?.message ?? e)), { beforeSend: true })); return }
    timer = setTimeout(() => finish(reject, Object.assign(Error(`OneBot ${action} 超时`), { beforeSend: !sent })), timeoutMs)
    if (timer.unref) timer.unref()
    ws.addEventListener('open', () => {
      try {
        ws.send(JSON.stringify({ action, params, echo }))
        sent = true
      } catch (e) { finish(reject, Object.assign(Error('OneBot 发送失败：' + String(e?.message ?? e)), { beforeSend: true })) }
    })
    ws.addEventListener('message', (ev) => {
      let data
      try { data = JSON.parse(String(ev.data)) } catch { return }
      if (!data || data.echo !== echo) return
      if (data.status === 'ok' && (data.retcode === undefined || Number(data.retcode) === 0)) finish(resolve, data.data ?? {})
      else finish(reject, Object.assign(Error(String(data.message ?? data.wording ?? `OneBot retcode ${data.retcode}`)), { rejected: true, retcode: data.retcode }))
    })
    ws.addEventListener('error', () => finish(reject, Object.assign(Error('OneBot WebSocket 连接失败，请检查 NapCat 是否运行、地址和 Token'), { beforeSend: !sent })))
    ws.addEventListener('close', (ev) => finish(reject, Object.assign(Error(`OneBot WebSocket 已断开（code ${ev.code ?? '?'}）`), { beforeSend: !sent })))
  })
}

export async function oneBotLoginInfo({ wsUrl, token = '', timeoutMs = 8000, WebSocketImpl } = {}) {
  return oneBotRequest({ wsUrl, token, action: 'get_login_info', params: {}, timeoutMs, WebSocketImpl })
}

export async function oneBotSendPrivate({ wsUrl, token = '', userId, text = '', imagePaths = [], timeoutMs = 20000, WebSocketImpl } = {}) {
  const uid = String(userId ?? '').trim()
  if (!/^\d{1,20}$/.test(uid)) throw Object.assign(Error('QQ 主人号无效（需要纯数字）'), { beforeSend: true })
  const message = []
  const body = String(text ?? '')
  if (body) message.push({ type: 'text', data: { text: body } })
  for (const imagePath of imagePaths ?? []) {
    let b64
    try { b64 = fs.readFileSync(imagePath).toString('base64') } catch (e) { throw Object.assign(Error('QQ 图片无法读取：' + String(imagePath)), { beforeSend: true }) }
    message.push({ type: 'image', data: { file: 'base64://' + b64 } })
  }
  if (!message.length) throw Object.assign(Error('QQ 消息内容为空'), { beforeSend: true })
  const user = Number.isSafeInteger(Number(uid)) ? Number(uid) : uid
  return oneBotRequest({ wsUrl, token, action: 'send_private_msg', params: { user_id: user, message }, timeoutMs, WebSocketImpl })
}

/**
 * 长连接监听 OneBot 事件（自动重连）。只交给 onEvent 原始事件，由调用方做主人 QQ 白名单。
 * stop() 后不再重连，并关闭当前连接。
 */
export function createOneBotListener({ wsUrl, token = '', onEvent = () => {}, onStatus = () => {}, onError = () => {}, WebSocketImpl = globalThis.WebSocket, reconnectMs = 1500, reconnectMaxMs = 30000 } = {}) {
  let stopped = false, ws = null, timer = null, retries = 0
  const status = (state, detail = '') => { try { onStatus({ state, detail, at: Date.now() }) } catch {} }
  const schedule = () => {
    if (stopped) return
    const delay = Math.min(reconnectMaxMs, reconnectMs * (2 ** Math.min(retries++, 5)))
    timer = setTimeout(connect, delay)
    if (timer.unref) timer.unref()
  }
  function connect() {
    if (stopped) return
    status(retries ? 'reconnecting' : 'connecting')
    if (typeof WebSocketImpl !== 'function') { status('error', '当前 Node 不支持 WebSocket'); return }
    let url
    try { url = oneBotUrl(wsUrl, token) } catch (e) { status('error', e.message); try { onError(e) } catch {}; return }
    let socket
    try { socket = new WebSocketImpl(url) } catch (e) { status('error', String(e?.message ?? e)); try { onError(e) } catch {}; schedule(); return }
    ws = socket
    let errored = false
    socket.addEventListener('open', () => {
      if (stopped) { try { socket.close() } catch {}; return }
      retries = 0
      status('connected')
    })
    socket.addEventListener('message', (ev) => {
      let data
      try { data = JSON.parse(String(ev.data)) } catch { return }
      if (!data || !data.post_type) return
      try { onEvent(data) } catch (e) { try { onError(e) } catch {} }
    })
    socket.addEventListener('error', () => {
      if (errored) return
      errored = true
      try { onError(Error('OneBot WebSocket 连接错误')) } catch {}
      if (ws === socket) status('error', 'OneBot WebSocket 连接错误')
    })
    socket.addEventListener('close', (ev) => {
      if (ws !== socket) return
      ws = null
      if (stopped) { status('stopped'); return }
      if (!errored) status('disconnected', `code ${ev.code ?? '?'}`)
      schedule()
    })
  }
  connect()
  return {
    stop() {
      if (stopped) return
      stopped = true
      if (timer) clearTimeout(timer)
      const socket = ws
      ws = null
      try { socket?.close() } catch {}
      status('stopped')
    },
    get connected() { return !!ws },
  }
}
