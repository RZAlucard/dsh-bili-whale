import { renameWithRetry } from '../tools/lib/life-persistence.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'

export class AuthError extends Error {}

/** Preserve the old JSON format; reject header injection before any network request. */
export function parseManualCookie(input = {}) {
  const pick = (raw, key) => {
    const value = String(raw ?? '').trim()
    const match = value.match(new RegExp('(?:^|;)\\s*' + key + '=([^;]+)', 'i'))
    return (match ? match[1] : value.replace(new RegExp('^' + key + '\\s*=', 'i'), ''))
      .replace(/^["'\s]+|["';\s]+$/g, '').trim()
  }
  const credentials = {
    sessdata: pick(input.sessdata, 'SESSDATA'),
    bili_jct: pick(input.bili_jct, 'bili_jct'),
    buvid3: pick(input.buvid3, 'buvid3'),
  }
  if (credentials.sessdata.length < 20 || credentials.sessdata.length > 8192
    || !/^[0-9a-fA-F]{32}$/.test(credentials.bili_jct)
    || Object.values(credentials).some(value => /[\r\n;\x00-\x1f\x7f]/.test(value) || value.length > 8192))
    throw new AuthError('凭据不完整或格式无效，请重新在浏览器登录后复制 Cookie，或检查 SESSDATA 与 bili_jct。')
  return credentials
}

/** 解析浏览器/DevTools 里复制的整段 Cookie 文本（name=value; name=value; …）。 */
export function parseCookieString(text) {
  const out = {}
  for (const part of String(text ?? '').split(';')) {
    const i = part.indexOf('=')
    if (i <= 0) continue
    const name = part.slice(0, i).trim()
    const value = part.slice(i + 1).trim()
    if (!/^[A-Za-z0-9_\-]+$/.test(name) || name.length > 128) continue
    if (!value || value.length > 8192 || /[\r\n;\x00-\x1f\x7f]/.test(value)) continue
    out[name] = value
  }
  return out
}

/**
 * 设置页 Cookie 导入的统一入口。
 * 输入 shape：{ region: 'cn' | 'intl', cookie: '<整段 Cookie 文本>' }
 * 兼容旧格式：{ sessdata, bili_jct, buvid3 }（国内站）/ { region:'intl', cookies:{...} }。
 */
export function buildCredentials(input = {}) {
  const region = input?.region === 'intl' ? 'intl' : 'cn'
  if (region === 'intl') {
    const jar = input?.cookies && typeof input.cookies === 'object' && !Array.isArray(input.cookies)
      ? input.cookies
      : (typeof input?.cookie === 'string' ? parseCookieString(input.cookie) : null)
    if (!jar) throw new AuthError('请粘贴国际服 Cookie 文本（如 SESSDATA=...; bili_jct=...）。')
    return parseCredentials({ region: 'intl', cookies: jar })
  }
  if (typeof input?.cookie === 'string' && input.cookie.trim()) {
    const jar = parseCookieString(input.cookie)
    return parseManualCookie({ sessdata: jar.SESSDATA ?? jar.sessdata ?? '', bili_jct: jar.bili_jct ?? '', buvid3: jar.buvid3 ?? '' })
  }
  return parseManualCookie(input)
}

/** 国际服（bilibili.tv）凭据：cookie jar（名字 → 值）。国内站保持原格式不变。 */
export function parseCredentials(input = {}) {
  const region = input?.region === 'intl' ? 'intl' : 'cn'
  if (region === 'cn') return parseManualCookie(input)
  const raw = input?.cookies && typeof input.cookies === 'object' && !Array.isArray(input.cookies) ? input.cookies : null
  if (!raw) throw new AuthError('国际服凭据不完整，请重新在 www.bilibili.tv 登录后复制 Cookie。')
  const cookies = {}
  for (const [name, value] of Object.entries(raw)) {
    if (!/^[A-Za-z0-9_\-]+$/.test(name) || name.length > 128) continue
    const v = String(value ?? '').trim()
    if (!v || v.length > 8192 || /[\r\n;\x00-\x1f\x7f]/.test(v)) continue
    cookies[name] = v
  }
  if (!Object.keys(cookies).length) throw new AuthError('国际服凭据不完整，请重新在 www.bilibili.tv 登录后复制 Cookie。')
  return {
    region: 'intl',
    sessdata: cookies.SESSDATA ?? cookies.sessdata ?? '',
    bili_jct: cookies.bili_jct ?? '',
    buvid3: cookies.buvid3 ?? '',
    cookies,
  }
}

/** cookie jar → Cookie 请求头（只保留合法名字/值）。 */
export function cookiesToHeader(cookies = {}) {
  return Object.entries(cookies)
    .filter(([name, value]) => /^[A-Za-z0-9_\-]+$/.test(name) && typeof value === 'string' && value && !/[\r\n;]/.test(value))
    .map(([name, value]) => `${name}=${value}`).join('; ')
}

export function protectCredentials(file) {
  if (process.platform !== 'win32') { fs.chmodSync(file, 0o600); return }
  const options = { encoding: 'utf8', windowsHide: true, timeout: 10000 }
  const system = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32')
  const sid = execFileSync(path.join(system, 'whoami.exe'), ['/user', '/fo', 'csv', '/nh'], options).match(/S-1-\d+(?:-\d+)+/)?.[0]
  if (!sid) throw new AuthError('无法确认当前 Windows 用户，未保存凭据。')
  execFileSync(path.join(system, 'icacls.exe'), [file, '/reset', '/Q'], options)
  execFileSync(path.join(system, 'icacls.exe'), [file, '/inheritance:r', '/grant:r', `*${sid}:(F)`, '/Q'], options)
}

function read(file) {
  try { return fs.readFileSync(file, 'utf8') }
  catch (error) { if (error.code === 'ENOENT') return null; throw error }
}

/** One writer for both QR and manual import; old credentials survive every pre-commit failure. */
export function createCredentialStore({ file, pending, verify, protect = protectCredentials }) {
  let tail = Promise.resolve()
  const save = (input, { signal, check = () => {} } = {}) => {
    const task = tail.then(async () => {
      check()
      const credentials = parseCredentials(input)
      const oldText = read(file)
      const account = await verify(credentials, { signal })
      check()
      let items, pendingText
      try {
        pendingText = read(pending)
        items = pendingText === null ? [] : JSON.parse(pendingText).items
        if (!Array.isArray(items)) throw Error()
      } catch { throw new AuthError('无法读取待审草稿，未替换登录态；请先检查待审队列。') }
      if (items.length) {
        let oldAccount
        try { if (oldText) oldAccount = await verify(parseCredentials(JSON.parse(oldText)), { signal }) }
        catch { /* An unverified identity is not permission to transfer old drafts. */ }
        if (!oldAccount || oldAccount.mid !== account.mid)
          throw new AuthError('仍有待审草稿，不能切换账号；请先用原账号处理或拒绝草稿，再重新登录。')
      }
      check()
      if (signal?.aborted) throw new AuthError('登录已取消，未保存。')
      if (read(file) !== oldText) throw new AuthError('登录态已在别处变化，请重新粘贴 Cookie。')
      if (read(pending) !== pendingText) throw new AuthError('待审草稿已变化，未替换登录态；请处理后重试。')
      const temp = `${file}.${randomUUID()}.tmp`
      try {
        if (fs.existsSync(file) && fs.lstatSync(file).isSymbolicLink()) throw Error()
        fs.mkdirSync(path.dirname(file), { recursive: true })
        const fd = fs.openSync(temp, 'wx', 0o600)
        try {
          // Restrict the empty file before it ever contains credentials.
          protect(temp)
          check()
          fs.writeFileSync(fd, JSON.stringify(credentials, null, 2) + '\n')
          fs.fsyncSync(fd)
        } finally { fs.closeSync(fd) }
        renameWithRetry(temp, file)
      } catch (error) {
        if (error instanceof AuthError) throw error
        throw new AuthError('凭据保存失败，旧登录态未替换；请检查文件权限。')
      } finally {
        if (fs.existsSync(temp)) fs.unlinkSync(temp)
      }
      return account
    })
    tail = task.catch(() => {})
    return task
  }
  return { save }
}
