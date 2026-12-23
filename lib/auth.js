import { AuthError, parseManualCookie, parseCredentials, cookiesToHeader } from './credentials.js'
import { createProxyFetch, detectProxyUrl } from '../tools/lib/proxy-fetch.mjs'

// 2026-12-23：扫码登录已移除，只保留 Cookie 导入。
// 这里只剩「验证 Cookie 属于哪个账号」：
//   国内站：api.bilibili.com/x/web-interface/nav
//   国际服：api.bilibili.tv/intl/gateway/web/v2/user
const INTL_USER = 'https://api.bilibili.tv/intl/gateway/web/v2/user'
const INTL_HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  referer: 'https://www.bilibili.tv/',
  origin: 'https://www.bilibili.tv',
  accept: 'application/json, text/plain, */*',
}

// 国际服（bilibili.tv）在部分网络下需要走系统代理（Node 自带 fetch 不读系统代理）。
let intlTransportCache = null
function intlTransport() {
  if (!intlTransportCache) {
    const proxy = detectProxyUrl()
    intlTransportCache = proxy ? (createProxyFetch(proxy) ?? globalThis.fetch) : globalThis.fetch
  }
  return intlTransportCache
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
    throw new AuthError(signal?.aborted ? '登录已取消。' : 'B 站国际服请求失败，请检查网络或代理设置后重试。')
  }
  if (!response.ok) throw new AuthError(`B 站国际服接口返回 HTTP ${response.status}，请稍后重试。`)
  let body
  try { body = await response.json() } catch { throw new AuthError('B 站国际服响应无法解析，请稍后重试。') }
  if (!body || typeof body !== 'object') throw new AuthError('B 站国际服响应无效，请稍后重试。')
  return { body, response }
}

async function request(fetcher, url, { signal, credentials } = {}) {
  try {
    const response = await fetcher(url, {
      redirect: 'error',
      signal: AbortSignal.any([AbortSignal.timeout(15000), ...(signal ? [signal] : [])]),
      headers: {
        'user-agent': 'Mozilla/5.0', referer: 'https://passport.bilibili.com/login',
        ...(credentials ? { cookie: `SESSDATA=${credentials.sessdata}; bili_jct=${credentials.bili_jct}${credentials.buvid3 ? '; buvid3=' + credentials.buvid3 : ''}` } : {}),
      },
    })
    if (!response.ok) throw Error()
    const body = await response.json()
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
