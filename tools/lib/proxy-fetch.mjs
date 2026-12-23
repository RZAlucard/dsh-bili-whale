// 2026-12-23：国际服（bilibili.tv）支持 —— 带代理的 fetch
//
// 为什么需要：Node 自带的 fetch（undici）不读取 Windows 系统代理；本机直连
// api.bilibili.tv / passport.bilibili.tv 会被判 AreaLimit（10003003）或直接 404，
// 走系统代理 127.0.0.1:31415 才正常。这里用 HTTP CONNECT 隧道实现一个最小
// fetch 兼容层（status / ok / headers / json / text / arrayBuffer / body 流），
// 只处理 https（国际站全部是 https）。
import https from 'node:https'
import net from 'node:net'
import tls from 'node:tls'
import { Readable } from 'node:stream'
import { execFileSync } from 'node:child_process'

function normalizeProxyUrl(raw) {
  if (!raw) return null
  let p = String(raw).trim()
  if (!p) return null
  // 旧式 Windows 代理字符串：http=host:port;https=host:port
  if (p.includes('=') && !/^[a-z]+:\/\//i.test(p)) {
    const map = Object.fromEntries(p.split(';').map((kv) => kv.split('=', 2)).filter((x) => x.length === 2).map(([k, v]) => [k.trim().toLowerCase(), v.trim()]))
    p = map.https || map.http || map.socks || ''
    if (!p) return null
  }
  if (!/^[a-z]+:\/\//i.test(p)) p = 'http://' + p
  try {
    const u = new URL(p)
    if (u.protocol !== 'http:') return null // 仅支持 HTTP 代理（CONNECT）
    if (!u.hostname) return null
    return u
  } catch { return null }
}

/** 读取代理地址：环境变量优先，其次 Windows 系统代理注册表。返回 URL 或 null。 */
export function detectProxyUrl({ env = process.env } = {}) {
  const fromEnv = env.HTTPS_PROXY || env.https_proxy || env.ALL_PROXY || env.all_proxy || env.HTTP_PROXY || env.http_proxy
  const envUrl = normalizeProxyUrl(fromEnv)
  if (envUrl) return envUrl
  if (process.platform === 'win32') {
    try {
      const out = execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'], { encoding: 'utf8', windowsHide: true, timeout: 4000 })
      const enabled = /ProxyEnable\s+REG_DWORD\s+0x1\b/i.test(out)
      const m = out.match(/ProxyServer\s+REG_SZ\s+([^\r\n]+)/i)
      if (enabled && m) return normalizeProxyUrl(m[1])
    } catch { /* 读不到就当没有代理 */ }
  }
  return null
}

function abortReason(signal) {
  if (signal?.reason instanceof Error) return signal.reason
  const e = new Error('This operation was aborted')
  e.name = 'AbortError'
  return e
}

function buildHeaders(src, extra = {}) {
  const out = {}
  if (src instanceof Headers) { for (const [k, v] of src) out[k] = v }
  else if (Array.isArray(src)) { for (const [k, v] of src) out[String(k).toLowerCase()] = String(v) }
  else if (src && typeof src === 'object') { for (const [k, v] of Object.entries(src)) if (v !== undefined && v !== null) out[String(k).toLowerCase()] = String(v) }
  for (const [k, v] of Object.entries(extra)) if (!(k.toLowerCase() in out) && v !== undefined) out[k.toLowerCase()] = String(v)
  return out
}

export function createProxyFetch(proxyInput, { connectTimeoutMs = 15000 } = {}) {
  const proxy = proxyInput instanceof URL ? proxyInput : normalizeProxyUrl(proxyInput)
  if (!proxy) return null
  const proxyHost = proxy.hostname
  const proxyPort = Number(proxy.port) || 80
  const proxyAuth = proxy.username
    ? 'Proxy-Authorization: Basic ' + Buffer.from(decodeURIComponent(proxy.username) + ':' + decodeURIComponent(proxy.password)).toString('base64') + '\r\n'
    : ''

  function tunnel(host, port, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) { reject(abortReason(signal)); return }
      const sock = net.connect({ host: proxyHost, port: proxyPort })
      let buf = Buffer.alloc(0)
      let settled = false
      const finish = (fn, value) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        signal?.removeEventListener?.('abort', onAbort)
        fn(value)
      }
      const onAbort = () => { sock.destroy(); finish(reject, abortReason(signal)) }
      const timer = setTimeout(() => { sock.destroy(); finish(reject, new Error('代理连接超时')) }, connectTimeoutMs)
      signal?.addEventListener?.('abort', onAbort, { once: true })
      sock.once('error', (e) => finish(reject, e))
      sock.once('connect', () => {
        sock.write(`CONNECT ${host}:${port} HTTP/1.1\r\nHost: ${host}:${port}\r\n${proxyAuth}\r\n`)
      })
      const onData = (chunk) => {
        buf = Buffer.concat([buf, chunk])
        const idx = buf.indexOf('\r\n\r\n')
        if (idx < 0) {
          if (buf.length > 16384) { sock.destroy(); finish(reject, new Error('代理响应过大')) }
          return
        }
        const head = buf.subarray(0, idx).toString('latin1')
        const status = Number((head.match(/^HTTP\/\d(?:\.\d)?\s+(\d+)/) || [])[1])
        if (status !== 200) { sock.destroy(); finish(reject, new Error(`代理 CONNECT 失败：HTTP ${status}`)); return }
        sock.removeListener('data', onData)
        // 代理响应头之后可能已经带着目标服务器的数据？CONNECT 成功时不会。
        finish(resolve, sock)
      }
      sock.on('data', onData)
    })
  }

  function tlsOverTunnel(host, rawSocket, signal) {
    return new Promise((resolve, reject) => {
      const sock = tls.connect({ socket: rawSocket, servername: host, ALPNProtocols: ['http/1.1'] })
      let settled = false
      const done = (fn, v) => { if (settled) return; settled = true; signal?.removeEventListener?.('abort', onAbort); fn(v) }
      const onAbort = () => { sock.destroy(); done(reject, abortReason(signal)) }
      signal?.addEventListener?.('abort', onAbort, { once: true })
      sock.once('secureConnect', () => done(resolve, sock))
      sock.once('error', (e) => done(reject, e))
    })
  }

  async function requestOnce(url, method, headers, body, signal, redirect) {
    const host = url.hostname
    const port = Number(url.port) || 443
    const raw = await tunnel(host, port, signal)
    let sock
    try { sock = await tlsOverTunnel(host, raw, signal) }
    catch (e) { try { raw.destroy() } catch {} throw e }
    const path = url.pathname + url.search
    const h = { ...headers }
    if (!h.host) h.host = url.host
    if (body !== undefined && body !== null && !('content-length' in h) && typeof body !== 'string') h['content-length'] = String(Buffer.byteLength(body))
    const response = await new Promise((resolve, reject) => {
      // 自定义 Agent 确保 Node 用我们建好的隧道 socket（`agent:false` + createConnection 会被忽略）
      const agent = new https.Agent({ keepAlive: false, maxSockets: 1 })
      agent.createConnection = () => sock
      const req = https.request({ host, servername: host, port, path, method, headers: h, agent }, resolve)
      req.once('error', reject)
      if (signal) {
        if (signal.aborted) { req.destroy(abortReason(signal)); return }
        signal.addEventListener('abort', () => req.destroy(abortReason(signal)), { once: true })
      }
      if (body !== undefined && body !== null) req.end(body)
      else req.end()
    })
    return response
  }

  async function fetchThroughProxy(input, options = {}) {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
    if (url.protocol !== 'https:') throw new TypeError('proxyFetch 只支持 https')
    const method = String(options.method ?? 'GET').toUpperCase()
    const signal = options.signal
    if (signal?.aborted) throw abortReason(signal)
    let headers = buildHeaders(options.headers)
    let body = options.body
    if (body instanceof URLSearchParams) {
      body = body.toString()
      if (!('content-type' in headers)) headers['content-type'] = 'application/x-www-form-urlencoded;charset=UTF-8'
    } else if (body instanceof ArrayBuffer) body = Buffer.from(body)
    else if (ArrayBuffer.isView(body)) body = Buffer.from(body.buffer, body.byteOffset, body.byteLength)
    else if (body !== undefined && body !== null && typeof body !== 'string') throw new TypeError('proxyFetch 暂不支持该请求体类型')
    if (typeof body === 'string') headers['content-length'] = String(Buffer.byteLength(body))
    const redirect = options.redirect ?? 'follow'
    let currentUrl = url
    let currentMethod = method
    let currentBody = body
    for (let hop = 0; hop <= 20; hop += 1) {
      const res = await requestOnce(currentUrl, currentMethod, headers, currentBody, signal, redirect)
      const status = res.statusCode ?? 0
      if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
        res.resume()
        if (redirect === 'error') throw new TypeError('fetch failed: unexpected redirect')
        if (redirect === 'manual') {
          return wrapResponse(res, status)
        }
        if (hop === 20) throw new TypeError('fetch failed: too many redirects')
        const next = new URL(res.headers.location, currentUrl)
        if (status === 303 || ((status === 301 || status === 302) && currentMethod === 'POST')) {
          currentMethod = 'GET'
          currentBody = undefined
          delete headers['content-length']; delete headers['content-type']
        }
        currentUrl = next
        continue
      }
      return wrapResponse(res, status)
    }
    throw new TypeError('fetch failed: too many redirects')
  }
  return fetchThroughProxy
}

function wrapResponse(nodeRes, status) {
  const headers = new Headers()
  const raw = nodeRes.rawHeaders || []
  for (let i = 0; i + 1 < raw.length; i += 2) {
    try { headers.append(raw[i], raw[i + 1]) } catch { /* ignore invalid header */ }
  }
  const body = Readable.toWeb(nodeRes)
  return new Response(body, { status, statusText: nodeRes.statusMessage || '', headers })
}
