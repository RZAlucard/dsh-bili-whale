import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { qrDataUrl } from './qr.js'
import { AuthError, parseManualCookie, parseCredentials, cookiesToHeader } from './credentials.js'
import { createProxyFetch, detectProxyUrl } from '../tools/lib/proxy-fetch.mjs'
import { HOME } from '../tools/lib/paths.mjs'

// 国际服登录诊断日志：只记录步骤、code、cookie 名字（不记录值），方便排查登录失败。
let intlLogFile = null
function intlLog(event, extra = {}) {
  try {
    if (!intlLogFile) {
      const dir = path.join(HOME, '.bili-ai')
      fs.mkdirSync(dir, { recursive: true })
      intlLogFile = path.join(dir, 'intl-login.log')
    }
    fs.appendFileSync(intlLogFile, JSON.stringify({ at: new Date().toISOString(), event, ...extra }) + '\n')
  } catch { /* 诊断日志失败不影响登录 */ }
}

export async function renderQr(url, {encoder, signal}={}) {
  if (signal?.aborted) throw new AuthError('登录已取消。')
  try {
    return typeof encoder?.toDataURL === 'function'
      ? await encoder.toDataURL(url, {width:220, margin:2})
      : qrDataUrl(url, {width:220, margin:2})
  } catch { throw new AuthError('二维码绘制失败。') }
}

const PASSPORT = 'https://passport.bilibili.com'
const INTL_QR = 'https://passport.bilibili.tv/x/intl/passport-login/qrcode'
const INTL_USER = 'https://api.bilibili.tv/intl/gateway/web/v2/user'
const INTL_HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  referer: 'https://www.bilibili.tv/',
  origin: 'https://www.bilibili.tv',
  accept: 'application/json, text/plain, */*',
}
const INTERVAL = 2000
const TTL = 180000
const terminal = new Set(['success', 'expired', 'cancelled', 'error'])

// 2026-12-23：国际服（bilibili.tv）—— Node 的 fetch 不走 Windows 系统代理，直连会被判
// AreaLimit（10003003），所以有代理时用自带的 CONNECT 隧道实现。没有代理（或代理不可用）
// 时退回全局 fetch。会话期间只探测一次，避免反复读注册表。
let intlTransportCache = null
function intlTransport() {
  if (!intlTransportCache) {
    const proxy = detectProxyUrl()
    intlTransportCache = proxy ? (createProxyFetch(proxy) ?? globalThis.fetch) : globalThis.fetch
  }
  return intlTransportCache
}

function cookiesFromResponse(response, jar) {
  let list = []
  try { list = response.headers?.getSetCookie?.() ?? [] } catch { return }
  for (const raw of list) {
    const pair = String(raw).split(';', 1)[0]
    const i = pair.indexOf('=')
    if (i <= 0) continue
    const name = pair.slice(0, i).trim()
    const value = pair.slice(i + 1).trim()
    if (!/^[A-Za-z0-9_\-]+$/.test(name) || name.length > 128) continue
    if (!value || value.length > 8192 || /[\r\n;\x00-\x1f\x7f]/.test(value)) continue
    jar[name] = value
  }
}

async function intlJson(url, { signal, cookie, transport } = {}) {
  const f = transport ?? intlTransport()
  let response
  try {
    response = await f(url, {
      redirect: 'error',
      signal: AbortSignal.any([AbortSignal.timeout(20000), ...(signal ? [signal] : [])]),
      headers: { ...INTL_HEADERS, ...(cookie ? { cookie } : {}) },
    })
  } catch {
    throw new AuthError(signal?.aborted ? '登录已取消。' : 'B 站国际服登录请求失败，请检查网络或代理设置后重试。')
  }
  if (!response.ok) throw new AuthError(`B 站国际服登录接口返回 HTTP ${response.status}，请稍后重试。`)
  let body
  try { body = await response.json() } catch { throw new AuthError('B 站国际服登录响应无法解析，请稍后重试。') }
  if (!body || typeof body !== 'object') throw new AuthError('B 站国际服登录响应无效，请稍后重试。')
  return { body, response }
}

async function request(fetcher, url, { signal, credentials } = {}) {
  try {
    const response = await fetcher(url, {
      redirect: 'error',
      signal: AbortSignal.any([AbortSignal.timeout(15000), ...(signal ? [signal] : [])]),
      headers: {
        'user-agent': 'Mozilla/5.0', referer: PASSPORT + '/login',
        ...(credentials ? { cookie: `SESSDATA=${credentials.sessdata}; bili_jct=${credentials.bili_jct}${credentials.buvid3 ? '; buvid3=' + credentials.buvid3 : ''}` } : {}),
      },
    })
    if (!response.ok) throw Error()
    const reader = response.body.getReader()
    const chunks = []; let size = 0
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        size += value.length
        if (size > 128 * 1024) throw Error()
        chunks.push(Buffer.from(value))
      }
    } finally { await reader.cancel().catch(() => {}) }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (body.code !== 0) throw Error()
    return { data: body.data, response }
  } catch {
    throw new AuthError(signal?.aborted ? '登录已取消。' : 'B 站登录请求失败，请稍后重试。')
  }
}

export async function verifyAccount(input, { fetch: fetcher = globalThis.fetch, signal, transport } = {}) {
  if (input?.region === 'intl') {
    const credentials = parseCredentials(input)
    const { body } = await intlJson(INTL_USER, {
      signal, cookie: cookiesToHeader(credentials.cookies),
      transport: transport ?? (fetcher === globalThis.fetch ? intlTransport() : fetcher),
    })
    const data = body?.data
    const mid = String(data?.mid ?? '')
    intlLog('verify', { code: body.code, is_login: data?.is_login === true, hasMid: /^[1-9]\d{0,19}$/.test(mid) })
    if (body.code !== 0 || data?.is_login !== true || !/^[1-9]\d{0,19}$/.test(mid)
      || (typeof data.mid === 'number' && !Number.isSafeInteger(data.mid)))
      throw new AuthError('登录验证失败，国际服会话无效，旧登录态未替换。')
    return { mid, name: typeof data.nickname === 'string' ? data.nickname.slice(0, 200) : '', region: 'intl' }
  }
  const credentials = parseManualCookie(input)
  const { data } = await request(fetcher, 'https://api.bilibili.com/x/web-interface/nav', { credentials, signal })
  if (data?.isLogin !== true || !/^[1-9]\d{0,19}$/.test(String(data?.mid ?? ''))
    || (typeof data.mid === 'number' && !Number.isSafeInteger(data.mid)))
    throw new AuthError('登录验证失败，旧登录态未替换。')
  let name = typeof data.uname === 'string' ? data.uname.slice(0, 200) : ''
  for (const secret of Object.values(credentials)) if (secret) name = name.split(secret).join('[redacted]')
  return { mid: String(data.mid), name }
}

/** One short-lived challenge per plugin instance. No Cookie, key or refresh token reaches the UI. */
export class QrAuth {
  constructor({ save, fetch = globalThis.fetch, now = Date.now, render = (url, signal) => renderQr(url, {signal}), intlFetch } = {}) {
    this.save = save; this.fetch = fetch; this.now = now; this.render = render
    this.intlFetch = intlFetch ?? (fetch === globalThis.fetch ? intlTransport() : fetch)
    this.current = null; this.nextStart = 0; this.disposed = false
  }
  state(session) {
    return { id: session.id, region: session.region ?? 'cn', status: session.status, expiresAt: session.expiresAt,
      ...(session.status === 'waiting' || session.status === 'scanned' ? { image: session.image } : {}),
      ...(session.account ? { account: session.account } : {}),
      ...(session.error ? { error: session.error } : {}) }
  }
  check(session) {
    if (this.disposed || this.current !== session || session.controller.signal.aborted)
      throw new AuthError('登录流程已失效，请重新扫码。')
    if (this.now() >= session.expiresAt) { session.status = 'expired'; throw new AuthError('二维码已过期，请重新生成。') }
  }
  async start({ region } = {}) {
    if (this.disposed) throw new AuthError('登录服务已关闭。')
    if (this.now() < this.nextStart) throw new AuthError('请稍等两秒后再生成二维码。')
    this.nextStart = this.now() + INTERVAL
    this.cancel()
    const site = region === 'intl' ? 'intl' : 'cn'
    const session = { id: randomUUID(), region: site, status: 'waiting', controller: new AbortController(), expiresAt: this.now() + TTL, nextPoll: this.now() + INTERVAL, cookies: {} }
    this.current = session
    try {
      let url
      if (site === 'intl') {
        const { body, response } = await intlJson(
          `${INTL_QR}/auth/url?platform=web&sLocale=en&go_url=${encodeURIComponent('https://www.bilibili.tv/')}`,
          { signal: session.controller.signal, transport: this.intlFetch })
        this.check(session)
        cookiesFromResponse(response, session.cookies)
        intlLog('start', { code: body.code, cookies: Object.keys(session.cookies) })
        if (body.code !== 0) throw new AuthError('无法获取国际服登录二维码，请稍后重试。')
        let parsed
        try { parsed = new URL(body.data?.qr_url) } catch { throw new AuthError('二维码响应无效，请稍后重试。') }
        if (!(parsed.hostname === 'biliintl.com' || parsed.hostname.endsWith('.biliintl.com')
          || parsed.hostname === 'bilibili.tv' || parsed.hostname.endsWith('.bilibili.tv'))
          || parsed.username || parsed.password) throw new AuthError('二维码响应无效，请稍后重试。')
        const ticket = parsed.searchParams.get('ticket')
        if (typeof ticket !== 'string' || !/^[A-Za-z0-9_-]{1,256}$/.test(ticket)) throw new AuthError('二维码响应无效，请稍后重试。')
        session.key = ticket
        url = parsed.href
      } else {
        const { data } = await request(this.fetch, PASSPORT + '/x/passport-login/web/qrcode/generate', { signal: session.controller.signal })
        this.check(session)
        let parsed
        try { parsed = new URL(data?.url) } catch { throw new AuthError('二维码响应无效，请稍后重试。') }
        if (![PASSPORT, 'https://account.bilibili.com'].includes(parsed.origin) || parsed.username || parsed.password
          || typeof data?.qrcode_key !== 'string' || !/^[A-Za-z0-9_-]{1,256}$/.test(data.qrcode_key))
          throw new AuthError('二维码响应无效，请稍后重试。')
        session.key = data.qrcode_key
        url = parsed.href
      }
      session.image = await this.render(url, session.controller.signal)
      this.check(session)
      return this.state(session)
    } catch (error) {
      session.status = session.controller.signal.aborted ? 'cancelled' : 'error'
      delete session.key; delete session.image
      throw error instanceof AuthError ? error : new AuthError(site === 'intl' ? '国际服二维码生成失败，请重试。' : '二维码生成失败，请重试。')
    }
  }
  async poll(id) {
    const session = this.current
    if (!session || session.id !== id) throw new AuthError('登录流程已失效，请重新扫码。')
    if (terminal.has(session.status)) return this.state(session)
    if (this.now() >= session.expiresAt) {
      session.status = 'expired'; session.controller.abort(); delete session.key; delete session.image
      return this.state(session)
    }
    if (session.flight) return session.flight
    if (this.now() < session.nextPoll) return this.state(session)
    session.nextPoll = this.now() + INTERVAL
    session.flight = this.pollOnce(session).finally(() => { session.flight = null })
    return session.flight
  }
  async pollOnce(session) {
    if (session.region === 'intl') return this.pollOnceIntl(session)
    try {
      const url = new URL('/x/passport-login/web/qrcode/poll', PASSPORT)
      url.searchParams.set('qrcode_key', session.key)
      const { data, response } = await request(this.fetch, url, { signal: session.controller.signal })
      this.check(session)
      if (data?.code === 86101) session.status = 'waiting'
      else if (data?.code === 86090) session.status = 'scanned'
      else if (data?.code === 86038) session.status = 'expired'
      else if (data?.code === 0) {
        const values = {}
        for (const cookie of response.headers.getSetCookie()) {
          const pair = cookie.split(';', 1)[0], split = pair.indexOf('=')
          const name = pair.slice(0, split).trim()
          if (['SESSDATA', 'bili_jct', 'buvid3'].includes(name)) values[name] = pair.slice(split + 1).trim()
        }
        const credentials = parseManualCookie({ sessdata: values.SESSDATA, bili_jct: values.bili_jct, buvid3: values.buvid3 })
        session.account = await this.save(credentials, { signal: session.controller.signal, check: () => this.check(session) })
        session.status = 'success'
      } else throw new AuthError('无法识别登录状态，请重新扫码。')
    } catch (error) {
      if (!terminal.has(session.status)) {
        session.status = session.controller.signal.aborted ? 'cancelled' : 'error'
        session.error = error instanceof AuthError ? error.message : '登录未保存，请重新扫码。'
      }
    }
    if (terminal.has(session.status)) { delete session.key; delete session.image }
    return this.state(session)
  }
  async pollOnceIntl(session) {
    try {
      const { body, response } = await intlJson(
        `${INTL_QR}/auth/fetch?platform=web&sLocale=en&ticket=${encodeURIComponent(session.key)}`,
        { signal: session.controller.signal, transport: this.intlFetch, cookie: cookiesToHeader(session.cookies) })
      this.check(session)
      cookiesFromResponse(response, session.cookies)
      const code = Number(body?.code)
      if (session.lastPollCode !== code) {
        session.lastPollCode = code
        intlLog('poll', { code, cookies: Object.keys(session.cookies) })
      }
      if (code === 10018101) session.status = 'waiting'
      else if (code === 10018102) session.status = 'scanned'
      else if (code === 10018100) session.status = 'expired'
      else if (code === 0) {
        intlLog('success-detected', { cookies: Object.keys(session.cookies) })
        const credentials = parseCredentials({ region: 'intl', cookies: session.cookies })
        session.account = await this.save(credentials, { signal: session.controller.signal, check: () => this.check(session) })
        intlLog('save-result', { region: session.account?.region ?? null, hasMid: !!session.account?.mid })
        session.status = 'success'
      } else throw new AuthError('无法识别登录状态，请重新扫码。')
    } catch (error) {
      if (!terminal.has(session.status)) {
        session.status = session.controller.signal.aborted ? 'cancelled' : 'error'
        session.error = error instanceof AuthError ? error.message : '登录未保存，请重新扫码。'
      }
      intlLog('poll-error', { status: session.status, error: String(error?.message ?? error) })
    }
    if (terminal.has(session.status)) { delete session.key; delete session.image }
    return this.state(session)
  }
  cancel(id) {
    const session = this.current
    if (!session || (id && session.id !== id)) return { status: 'cancelled' }
    if (!terminal.has(session.status)) session.status = 'cancelled'
    session.controller.abort(); delete session.key; delete session.image
    return this.state(session)
  }
  dispose() { this.disposed = true; this.cancel() }
}
