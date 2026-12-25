import {withoutRetiredListening,LISTEN_DEFAULTS} from '../tools/lib/config.mjs'
import {CHAT_DEFAULTS,chatConfig} from '../tools/lib/chat-config.mjs'
import {diagnose} from '../tools/lib/diagnostics.mjs'
import {corpusFor} from '../tools/lib/corpus-runtime.mjs'
import { migrateLegacy } from '../tools/lib/life-migration.mjs'
import { LIFE_DEFAULTS, lifeConfig } from '../tools/lib/life-config.mjs'
import { windowIssues } from '../tools/lib/night-plan.mjs'
import { lifeStore } from '../tools/lib/life-runtime.mjs'
import { buildFootprints } from './footprints.js'
import { resolveFrameAsset } from '../tools/lib/video-frames.mjs'
import { atomicWriteJson } from '../tools/lib/life-persistence.mjs'
import { AuthError, createCredentialStore, buildCredentials } from './credentials.js'
import { verifyAccount } from './auth.js'
import { guardedFetch as fetch, RISK_DEFAULTS } from '../tools/lib/traffic.mjs'
/**
 * dsh-bili-whale —— 宿主侧插件（设置壳）
 *
 * 职责只有三件：
 *   1. 设置页：DSH 客户端 section「设置 → 养鱼」（lib/client.js）
 *   2. 配置读写：GET/POST /dsh-bili/api/settings → 读写 ~/.bili-ai/dsh-bili-whale/bili-whale.config.json
 *      （与 bilibili-tools 里的 lib/config.mjs 共用同一份文件 —— 不搞两套配置）
 *   3. 依赖体检：GET /dsh-bili/api/deps → 跑 `node <tools>/bili.mjs deps --json`
 *      （这就是"装完之后让 agent/用户自己确认依赖能不能用"）
 *
 * 凭据（cookie）**单独写**到 ~/.bili-ai/credentials.json，且**永远不回显**。
 *
 * 所有路由统一检查访问来源，优先使用宿主 connection.requestRejection：DSH 的 Web 端口是回环地址，
 * 但浏览器里任何一个网页都能向回环发请求 —— 不加栅栏等于把配置与账号凭据开放给任意页面。
 */
import { isIP } from 'node:net'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { startScheduler } from './scheduler.js'
import { deliveryStatus } from './delivery-state.js'
import { readSchedulerHealth } from './scheduler-health.js'
import { resolveWorkDir } from './work-dir.js'
import { resolveNodeRuntime, nodeEnv } from './node-runtime.js'
import { migrateLifeData, rollbackLifeMigration } from './account-migration.js'
import { qqOfficialBotInfo } from '../tools/lib/qq-official.mjs'
import { HOME, DSH_HOME, WHALE_HOME, configPath, credentialsPath, personaPath} from '../tools/lib/paths.mjs'

/** 生物钟状态：{ ok, reason, at } —— 设置页/体检用它回答「时钟是不是活的」 */
let SCHED_STATUS = { ok: false, reason: "未初始化", at: null }
/** P5.7-B：把 GPT 的 freshness 与 Kimi 设置页消费的字段/单位对齐（缺字段降级为 null → UI 显示 —） */
function learningView(base, worker) {
  const src = base ?? {}
  const fresh = src.freshness ?? {}
  const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))
  const w = worker ?? { status: 'unavailable' }
  const freshness = {
    ...fresh,
    newestUnprocessedAgeMs: num(fresh.newestUnprocessedAgeMs) ?? num(fresh.newestPendingAgeMs),
    oldestUnprocessedAgeMs: num(fresh.oldestUnprocessedAgeMs) ?? (Number.isFinite(Number(fresh.oldestPendingAgeMin)) ? Number(fresh.oldestPendingAgeMin) * 60000 : null),
    currentStage: fresh.currentStage ?? fresh.stage ?? w.stage ?? w.status ?? null,
    lastFailureCode: fresh.lastFailureCode ?? fresh.lastErrorCode ?? null,
    lastSuccessAt: fresh.lastSuccessAt ?? fresh.lastCommittedAt ?? null,
  }
  return { ...src, freshness, stage: freshness.currentStage, worker: { ...w, stage: w.stage ?? null, currentStage: w.stage ?? null } }
}



/**
 * execFile 的安全包装：NODE_EXE 解析失败时不让 execFile(null, …) 抛 TypeError，
 * 而是把原因通过回调交给调用方（设置页就能显示真因，而不是一个空 stdout）。
 */
function execNode(args, options, cb) {
  if (!NODE_EXE) {
    const msg = globalThis.__biliWhaleNodeError || '未找到可用的 node 运行时'
    cb?.(new Error(msg), '', msg)
    return null
  }
  return execFile(NODE_EXE, args, { maxBuffer: 16 * 1024 * 1024, ...options, env: { ...nodeEnv(DSH_HOME), ...options?.env } }, cb)
}


// 2026-10-19：真 node 路径（Electron 的 process.execPath 是 Harness.exe ✗ 跑不了 node 脚本）
const NODE_EXE = (() => {
  const dshHome = DSH_HOME
  try {
    return resolveNodeRuntime(dshHome)
  } catch (e) {
    // 不静默回退：process.execPath 在桌面端是 Electron 主程序，跑不了脚本。
    // 这里只记录，具体失败由各调用点按自身语义报出（设置页体检会显示原因）。
    globalThis.__biliWhaleNodeError = String(e?.message ?? e)
    return null
  }
})()

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CFG_FILE = configPath
const CRED_FILE = credentialsPath
// 2026-10-21 修 Issue #6：她的会话工作目录必须是**专用小目录**，不能用用户主目录 ✗
//   原因：DSH 的 Windows 沙箱会把会话 cwd 当"工作区"，主目录当工作区会让权限/完整性标签
//   影响到主目录下的其它程序（实测有人 DSH / VS Code 起不来）✗
//   放在 ~/.bili-ai/dsh-bili-whale/work 里，范围最小，也不会碰任何别的东西 ✓
const WORK_DIR = path.join(WHALE_HOME, 'work')


/** 默认配置（与 lib/config.mjs 的中性默认对齐；这里多一个 toolsPath） */
const DEFAULTS = {
  chat: CHAT_DEFAULTS,
  life: LIFE_DEFAULTS,
  sessionRotateDays: 0,
  personaOncePerSession: true,
  risk: RISK_DEFAULTS,
  owner: { mid: '', name: '' },
  friends: [],   // 朋友名单（UID + 昵称）：分享评论可以在 @主人 之后继续 @ 他们
  herModel: { provider: '', model: '' },   // 她用的模型（空 = 跟随 DSH 默认模型）
  night: {
    windows: [{ start: '20:00', end: '24:00', wakes: 1 }],
    skipChance: 0.3,
    minGapMin: 10, maxVideos: 5,
  },
  preferences: {
    like: ['DSH/AI 工具与插件', '鬼畜与怀旧向剪辑', '猫咪', 'Live2D/模型', 'B站生态八卦'],
    dislike: ['带货', '擦边', '标题党', '纯搬运'],
    keywords: [],
  },
  quota: { shareDaily: 3 },
  diary: { push: true, enabled: true },   // 2026-10-20：写日记不可关；只留"要不要推送"一个开关
  // ④ 2026-10-18：补上 persona / self（和 tools/lib/config.mjs 对齐 ✓ 否则设置页首次打开是空的 ✗）
  persona: { name: '', ownerTitle: '主人', selfClaim: '我' },
  self: { mid: '', name: '' },
  notify: { type: 'none', url: '', template: 'text', cmd: '' },
  qq: { enabled: false, appId: '', appSecret: '', ownerOpenId: '' },
  listen: { ...LISTEN_DEFAULTS },
  share: { aiCommentGuard: false, aiThreshold: 30, enabled: true, via: ['dm'], minScore: 13, silentAfterDays: 3, },
  toolsPath: '',
}

const clone = (o) => JSON.parse(JSON.stringify(o))
const merge = (base, over) => {
  const out = { ...base }
  for (const [k, v] of Object.entries(over || {})) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge(base[k] ?? {}, v) : v
  }
  return out
}

/** 工具链里 bili.mjs 的位置：① 设置里的 toolsPath ② 插件自带的 tools/ ③ 开发目录 */
function resolveBiliMjs() {
  const cfg = readConfig()
  // 2026-10-18：去掉"作者机器"回退 ✗（换机器就是静默失效）→ 只有两个候选：设置里的 toolsPath / 插件自带 tools/ ✓
  return cfg.toolsPath || path.join(HERE, '..', 'tools', 'bili.mjs')
}

function readConfig() {
  let user = {}
  try { user = JSON.parse(fs.readFileSync(CFG_FILE, 'utf8'));if(!user||Array.isArray(user)||typeof user!=='object')throw Error('config schema') } catch(e) { if(e.code!=='ENOENT'){diagnose('settings-config-read',e);throw Error('配置文件损坏或不可读取，未使用默认值覆盖')} }
  return withoutRetiredListening({ ...merge(DEFAULTS, user), __hasUserFile: Object.keys(user).length > 0 })
}

function writeConfig(next) {
  next=withoutRetiredListening(next)
  atomicWriteJson(CFG_FILE, next)
}

/** 只回"能不能用"，不回显任何凭据内容 */
function credState() {
  try {
    const c = JSON.parse(fs.readFileSync(CRED_FILE, 'utf8'))
    return { present: true, hasSess: !!c.sessdata, hasJct: !!c.bili_jct, hasBuvid: !!c.buvid3 }
  } catch { return { present: false, hasSess: false, hasJct: false, hasBuvid: false } }
}

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(obj))
}

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > limit) { reject(new Error('body too large')); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

export default {
  name: 'dsh-bili-whale',
  // ⚠️ 2026-10-18 踩的坑：这里以前**写了两个 inject 键** ✗ —— 对象字面量后者覆盖前者 →
  //   `sessionController` 没被注入 → 生物钟每 60 秒静默 `return`（不报错、也不干活 ✗）
  // 当前 DSH 使用数组式依赖声明；工作区服务在调用处检测，缺失时退回 cwd。
  inject: ['sessionController', 'webServer', 'connection'],
  apply(ctx) {

/** 回环快速通道：Host 是 127.0.0.1/localhost/[::1] 时直接算可信。
 *  非回环不能在这里一刀切 —— DSH 允许 `--host <局域网地址>` 部署，
 *  合法浏览器访问时 Host 必然非回环。完整信任判定见 isTrustedReq。 */
function isLoopbackReq(req) {
  const host = String(req.headers?.host ?? '').toLowerCase()
  const h = host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.split(':')[0]
  return h === '127.0.0.1' || h === 'localhost' || h === '[::1]' || h === '::1'
}

/** 信任判定沿用 DSH 的 Host/Origin 栅栏：回环、监听绑定地址、trustedHosts 都放行；
 *  连接服务不可用时退回"仅回环"（fail-closed）。放行 Host 不等于放行请求 ——
 *  后面的 requestRejection 仍会校验登录态（未认证返回 401）。 */
function isTrustedReq(req) {
  if (isLoopbackReq(req)) return true
  try {
    const conn = ctx.get('connection') || ctx.connection
    if (conn && typeof conn.isTrusted === 'function') return conn.isTrusted(req) === true
  } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
  return false
}

    // 没有宿主鉴权接口时，Host 只能说明访问目标，还需确认实际连接和浏览器来源。
    function localConnectionRequest(req) {
      const host = req.headers?.host
      if (!isLoopbackReq(req) || !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)) return false
      const peer = req.socket?.remoteAddress?.replace(/^::ffff:/i, '')
      if (peer !== '::1' && !(isIP(peer ?? '') === 4 && peer.startsWith('127.'))) return false
      if (req.headers['sec-fetch-site'] === 'cross-site') return false
      const origin = req.headers.origin
      if (origin === undefined) return true
      return origin === new URL((req.socket.encrypted ? 'https://' : 'http://') + host).origin
    }

    // P1-1（Kimi 评审 #8）：这条路以前是 fail-open —— connection 缺失/抛错就**放行** ✗
    // 安全组件的默认值必须是"关"：栅栏不可用 → 拒绝（写操作尤其），只对静态页面留一条活路。
    function rejected(req, res, { strict = true } = {}) {
      if (isTrustedReq(req) === false) {
        json(res, 403, { ok: false, error: '不受信任的访问来源' })
        return true
      }
      try {
        const conn = ctx.get('connection') || ctx.connection
        if (conn && typeof conn.requestRejection !== 'function') {
          if (!localConnectionRequest(req)) {
            json(res, 403, { ok: false, error: '当前宿主仅允许回环访问' })
            return true
          }
          diagnose('connection.requestRejection 缺失，启用回环兼容模式', { code: 'DSH_LOOPBACK_FALLBACK' })
          return false
        }
        if (!conn) {
          if (!rejected.warned) {
            rejected.warned = true
            console.warn('[bili-whale] 信任栅栏不可用：connection 服务缺失 → 按 fail-closed 处理')
          }
          if (strict) { json(res, 503, { ok: false, error: '信任栅栏不可用，拒绝访问（fail-closed）' }); return true }
          return false
        }
        const code = conn.requestRejection(req)
        if (code === undefined || code === null || code === false) return false
        res.statusCode = typeof code === 'number' ? code : 403
        res.end()
        return true
      } catch (e) {
        if (strict) { json(res, 503, { ok: false, error: '信任栅栏异常，拒绝访问（fail-closed）' }); return true }
        return false
      }
    }

    const disposers = []
    function route(kind, pathname, handler) {
      disposers.push(ctx.webServer.register({
        kind,
        path: pathname,
        handler: async (req, res) => {
          if (rejected(req, res)) return
          try { await handler(req, res) } catch (err) {
            try { json(res, 500, { ok: false, error: String(err?.message ?? err) }) } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
          }
        },
      }))
    }

    // 旧的独立设置页已下线（2026-10-18）：DSH 的信任栅栏不认插件路径，这个页面在浏览器里永远 403 ✗
    // 设置页唯一的入口是「设置 → 养鱼」（lib/client.js）。旧的 lib/settings.html 已删除（2026-10-22）✓
    // 需要本地直开时：把该文件拷到桌面双击（它的 API 调用会被栅栏拒，只作静态预览 ✓）

    // 她用的模型：列出 DSH 当前已注册 provider 的模型目录（供设置页下拉选择），并附当前 DSH 默认模型。
    route('exact', '/dsh-bili/api/models', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'GET') { json(res, 405, { ok: false }); return }
      let llm = null, def = null
      try { llm = ctx.get?.('llm') ?? ctx.llm } catch {}
      try { def = (ctx.get?.('agentDefaultModel') ?? ctx.agentDefaultModel)?.currentSelection?.() ?? null } catch {}
      const models = [], seen = new Set()
      try {
        for (const p of (llm?.listProviders?.() ?? [])) {
          try {
            const list = await llm.listModels(p.id)
            for (const m of (list ?? [])) {
              const key = p.id + '\u0000' + m.id
              if (!m?.id || seen.has(key)) continue
              seen.add(key)
              models.push({ provider: p.id, providerName: p.name || p.id, model: m.id, name: m.name || m.id, description: m.description || '' })
            }
          } catch (e) { diagnose('models-list-provider', e) }
        }
      } catch (e) { json(res, 500, { ok: false, error: '读取模型列表失败：' + String(e?.message ?? e) }); return }
      json(res, 200, { ok: true, models, default: def && def.provider && def.model ? { provider: def.provider, model: def.model } : null })
    })

    // 写设置：浅合并，但**只接受已知的顶层字段** ✓（2026-10-18 加白名单，兑现这句注释 ✗ 原来是什么都收）
    // P0-2（Kimi 评审 #2）：读和写**合成一个 handler**（原来同一路径注册两次，
    //   宿主若是"首个匹配即终止"，后注册的 POST 永远收不到请求 ✗）
    route('exact', '/dsh-bili/api/settings', async (req, res) => {
      if (req.method === 'GET') { json(res, 200, { ok: true, config: readConfig(), credentials: credState(), configPath: CFG_FILE }); return }
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'POST') { json(res, 405, { ok: false }); return }
      const body = JSON.parse(await readBody(req) || '{}')
      const cur = readConfig()
      delete cur.__hasUserFile
      // ⚠️ 2026-10-18 修的 bug：客户端发的是**配置本身**，这里却只认 `body.config` ✗
      //   → merge(cur, {}) = 什么都没改 → "保存成功"但值没变（主人实测就是这个 ✗）
      //   现在两种都收：{ config: {...} } 或直接 {...}
      const incoming = (body && typeof body.config === 'object' && body.config) || body || {}
      // 顶层白名单：只合并认识的键（防止被塞任意字段 ✓）
      // 2026-10-21 修（审查 #4）：原来白名单漏了 diary ✗ → 设置页「推送日记摘要」存不进去
      const KNOWN = new Set(['persona', 'preferences', 'notify', 'aliases', 'owner', 'self', 'quota', 'share', 'listen', 'diary', 'night', 'toolsPath', 'home', 'risk', 'sessionRotateDays', 'personaOncePerSession', 'life', 'chat'])
      KNOWN.add('friends')
      KNOWN.add('herModel')
      KNOWN.add('qq')
      const filtered = {}
      for (const [k, v] of Object.entries(incoming)) if (KNOWN.has(k)) filtered[k] = v
      const next = merge(cur, filtered)
      // 朋友名单：UID 只留数字、昵称去首尾空白；最多 50 人，空行丢弃
      const friendsIn = Array.isArray(next.friends) ? next.friends : []
      next.friends = friendsIn.slice(0, 50).map((f) => ({
        mid: String(f?.mid ?? '').replace(/\D/g, '').slice(0, 20),
        name: String(f?.name ?? '').trim().slice(0, 60),
        enabled: f?.enabled !== false,
        keywords: [...new Set((Array.isArray(f?.keywords) ? f.keywords : String(f?.keywords ?? '').split(/[,，、\n]/))
          .map((k) => String(k ?? '').trim().slice(0, 30)).filter(Boolean))].slice(0, 30),
      })).filter((f) => f.mid || f.name)
      // 她用的模型：空 = 跟随 DSH 默认模型；非空必须成对，并在保存前确认当前模型目录里确实有它。
      const hmIn = next.herModel && typeof next.herModel === 'object' ? next.herModel : {}
      const hmProvider = String(hmIn.provider ?? '').trim().slice(0, 120)
      const hmModel = String(hmIn.model ?? '').trim().slice(0, 200)
      next.herModel = hmProvider && hmModel ? { provider: hmProvider, model: hmModel } : { provider: '', model: '' }
      if (next.herModel.provider) {
        let okModel = false, catalogError = ''
        try {
          const llm = ctx.get?.('llm') ?? ctx.llm
          const list = await llm?.listModels?.(hmProvider)
          okModel = Array.isArray(list) && list.some((m) => m && m.id === hmModel)
          if (!Array.isArray(list)) catalogError = '宿主没有返回模型目录'
        } catch (e) { catalogError = String(e?.message ?? e) }
        if (!okModel) {
          json(res, 400, { ok: false, error: catalogError ? `校验模型失败：${catalogError}` : `模型不可用：${hmProvider} / ${hmModel}（请刷新模型列表后重选）` })
          return
        }
      }
      // 分享方式可多选：规范化成 ["dm"] / ["comment"] / ["dm","comment"]；开启主动分享时至少保留一种
      const rawShareVia = next.share?.via
      const shareViaPicked = ['dm', 'comment'].filter((c) => (Array.isArray(rawShareVia) ? rawShareVia : [rawShareVia ?? 'dm']).includes(c))
      if (next.share?.enabled !== false && shareViaPicked.length === 0) {
        json(res, 400, { ok: false, error: '分享方式至少选择一种：B 站私信 或 公开评论 @ 我' })
        return
      }
      if (next.share && typeof next.share === 'object') next.share.via = shareViaPicked.length ? shareViaPicked : ['dm']
      // QQ 官方机器人（QQ 开放平台）单聊通道：默认关闭；启用前必须有 AppID 和 AppSecret。
      const qqIn = next.qq && typeof next.qq === 'object' && !Array.isArray(next.qq) ? next.qq : {}
      const qq = {
        enabled: qqIn.enabled === true,
        appId: String(qqIn.appId ?? '').trim().slice(0, 100),
        appSecret: String(qqIn.appSecret ?? '').trim().slice(0, 300),
        ownerOpenId: String(qqIn.ownerOpenId ?? '').trim().slice(0, 200),
      }
      if (qq.enabled && (!qq.appId || !qq.appSecret)) {
        json(res, 400, { ok: false, error: '启用 QQ 官方机器人需要填写 AppID 和 AppSecret' })
        return
      }
      next.qq = qq
      if (qq.enabled) {
        // QQ 当嘴时 B 站只读：只允许私信分享（dm 会转 QQ），公开评论关掉。
        if (next.share && typeof next.share === 'object') next.share.via = ['dm']
        next.life = { ...lifeConfig(next.life), publicComment: false }
        next.chat = { ...(next.chat ?? {}), dynamic: false }
        next.listen = { ...(next.listen ?? {}), comment: false }
      }
      const rotateDays = Number(next.sessionRotateDays)
      if (!Number.isFinite(rotateDays) || rotateDays < 0 || rotateDays > 365 || typeof next.personaOncePerSession !== 'boolean') {
        json(res, 400, { ok: false, error: '会话轮换天数须为 0–365；人设去重须为布尔值' }); return
      }
      next.sessionRotateDays = rotateDays
      // 基本的范围校验（别让设置页把东西写成负数/离谱值）
      const n = next.night
      if (!Array.isArray(n.windows) || !n.windows.length) { json(res, 400, { ok: false, error: '至少要有一个作息窗口' }); return }
      // 写盘前复用计划器的时间校验：坏窗口要让用户知道是哪一个、哪个字段，而不是整页静默失效。
      // 说明：白天允许先保存一坏一好（历史配置也常这样），调度器会跳过坏的继续排好的。
      const windowProblems = windowIssues({ windows: n.windows })
      if (windowProblems.length && n.windows.every(w => !w || typeof w !== 'object' || !String(w.start ?? '').trim() || !String(w.end ?? '').trim())) {
        json(res, 400, { ok: false, error: windowProblems[0].message, windowIndex: windowProblems[0].index, field: windowProblems[0].field, problems: windowProblems }); return
      }
      n.maxWakesPerDay = Math.min(12, Math.max(0, Number(n.maxWakesPerDay ?? 0) || 0))   // 12 = 与 whale-night 的上限一致 ✓
      n.skipChance = Math.min(0.95, Math.max(0, Number(n.skipChance) || 0))
      n.minGapMin = Number.isFinite(Number(n.minGapMin)) ? Math.max(1, Number(n.minGapMin)) : 10
      n.maxVideos = Math.min(20, Math.max(1, Number(n.maxVideos) || 5))
      // P0-3（Kimi 评审 #3）：Number(0) || 3 === 3 → 用户取消勾选"分享"会被强行改回 3 ✗
      const sd = Number(next.quota.shareDaily)
      next.quota.shareDaily = Number.isFinite(sd) ? Math.min(20, Math.max(0, sd)) : 3
      next.life = lifeConfig(next.life)
      next.chat = chatConfig(next.chat)
      if(cur.self?.mid&&cur.owner?.mid&&(['enabled','learningEnabled','paused'].some(k=>lifeConfig(cur.life)[k]!==next.life[k])||['enabled','shadow'].some(k=>lifeConfig(cur.life).dynamicMemory[k]!==next.life.dynamicMemory[k])))await lifeStore(cur).invalidateFormation()
      writeConfig(next)
      // 改完立刻生效 ✓（主人 2026-10-18 要求）：清掉旧计划，让生物钟按新配置重算
      const schedulingChanged = ['windows', 'skipChance', 'maxVideos', 'minGapMin'].some(key => JSON.stringify(cur.night?.[key]) !== JSON.stringify(next.night?.[key]))
      let reloadWarning=null
      try { sched?.invalidate(schedulingChanged) } catch(e) { diagnose('settings-scheduler-reload',e);reloadWarning='设置已保存，但调度器重载失败，请查看诊断' }
      json(res, 200, { ok: true, config: next, warn: reloadWarning??(next.quota.shareDaily > 3 ? '分享条数 >3：看起来会像刷量，平台可能限流/封号' : null) })
    })

    route('prefix', '/dsh-bili/api/footprints', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'GET') { json(res, 405, { ok: false }); return }
      const u = new URL(req.url, 'http://local')
      const days = Math.min(90, Math.max(1, Number(u.searchParams.get('days') ?? 7) || 7))
      json(res, 200, buildFootprints(lifeStore(readConfig()), { days }))
    })
    route('prefix', '/dsh-bili/api/frames', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'GET') { json(res, 405, { ok: false }); return }
      let assetId = ''
      try { assetId = decodeURIComponent(new URL(req.url, 'http://local').pathname.split('/').pop() || '') } catch { json(res, 400, { ok: false, error: 'assetId 无效' }); return }
      try {
        const store = lifeStore(readConfig())
        const frame = resolveFrameAsset({ root: store.dir, assetId })
        const ext = path.extname(frame.path).toLowerCase()
        res.statusCode = 200
        res.setHeader('content-type', ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.gif' ? 'image/gif' : 'image/jpeg')
        res.setHeader('cache-control', 'private, max-age=3600')
        res.end(fs.readFileSync(frame.path))
      } catch (e) {
        const bad = /格式|越界/.test(String(e.message))
        json(res, bad ? 400 : 404, { ok: false, error: bad ? 'assetId 无效' : '图片不存在' })
      }
    })
    route('exact', '/dsh-bili/api/life', async (req, res) => {
      if (!isTrustedReq(req)) { json(res,403,{ok:false,error:'不受信任的访问来源'}); return }
      const store=lifeStore(readConfig())
      if(req.method==='GET'){json(res,200,{ok:true,state:{...store.status(),affectWorker:sched?.affectStatus()??{status:'unavailable'},socialWorker:sched?.socialStatus()??{status:'unavailable'},formationWorker:sched?.formationStatus()??{status:'unavailable',reason:'调度器未启动'}}});return}
      if(req.method!=='POST'){json(res,405,{ok:false});return}
      const b=JSON.parse(await readBody(req)||'{}')
      let result
      switch(b.action){
        case 'dynamic-status': result=store.dynamicStatus();break
        case 'memory-catalog': result=store.memoryCatalog(b.options??{});break
        case 'memory-history': result=store.memoryHistory(b.options??{});break
        case 'memory-explain': result=store.memoryExplain(String(b.id),'local-management');break
        case 'memory-retention': result=await store.memoryRetention(String(b.id),b);break
        case 'memory-migrate': result=await store.dynamicMigrate({apply:b.apply===true});break
        case 'learning-status': {
          result = learningView(store.learningStatus(), sched?.formationStatus())
          break
        }
        case 'traces': result=store.decisionTraces();break
        case 'maintain': result=await store.maintainCognition();break
        case 'bind-channel': result=await store.bindChannel(b);break
        case 'accept': case 'reject': result=await store.review(String(b.id),b.action,{expectedRevision:b.expectedRevision});break
        case 'revoke': result=await store.revoke(String(b.id));break
        case 'bind-legacy': result=await store.bindLegacy(String(b.name),b.visibility??'private');break
        case 'suppress': result=await store.suppress(String(b.id),b.value!==false);break
        case 'rebuild-index': result=store.rebuildIndex();break
        case 'replay-check': result=store.replayCheck();break
        case 'context-explain': result=store.contextSnapshot(String(b.query??''),b.scene??'private-reply');break
        case 'pause': result=await store.pause(b.value===true);break
        case 'archive': result=await store.archive();break
        case 'export': result=store.export();break
        case 'migrate': result=await migrateLegacy(store,WHALE_HOME,{dryRun:b.apply!==true});break
        case 'sources': result=store.sources(b.ids);break
        case 'search': result=store.search(String(b.query??''),{archives:true});break
        case 'close': result=await store.closeThread(String(b.thread),String(b.reason??'owner'));break
        case 'reopen': result=await store.reopenThread(String(b.thread),String(b.eventId),{approved:true});break
        case 'resolve':
          if(b.confirmed!==true)throw Error('请先回读平台确认发送结果')
          result=await store.settle(String(b.id),{status:b.status,receipt:b.receipt,verified:true});break
        case 'owner-note':
          result=await store.record('observed',{text:String(b.text??''),origin:'owner',actor:String(readConfig().owner?.mid??'')});break
        case 'propose': result=await store.propose(b.proposal);break
        default: throw Error('未知的长期管理操作')
      }
      json(res,200,{ok:true,result,state:store.status()})
    })

    route('exact','/dsh-bili/api/corpus',async(req,res)=>{
      if(!isTrustedReq(req)){json(res,403,{ok:false,error:'不受信任的访问来源'});return}
      const corpus=corpusFor(lifeStore(readConfig()))
      if(req.method==='GET'){json(res,200,{ok:true,state:corpus.status()});return}
      if(req.method!=='POST'){json(res,405,{ok:false});return}
      const b=JSON.parse(await readBody(req)||'{}');let result
      switch(b.action){
        case 'list':result=corpus.list(b);break
        case 'review':result=await corpus.review(String(b.id),b.review);break
        case 'revoke':result=await corpus.revoke(String(b.id));break
        case 'export':result=corpus.export();break
        case 'split':result=corpus.split();break
        default:throw Error('未知语料管理操作')
      }
      json(res,200,{ok:true,result,state:corpus.status()})
    })

    // Both login paths verify first and share one serialized, atomic credential writer.
    const credentialStore = createCredentialStore({
      file: CRED_FILE,
      pending: path.join(HOME, '.bili-ai', 'pending-replies.json'),
      verify: verifyAccount,
    })
    const saveLogin = async (credentials, options) => {
      const account = await credentialStore.save(credentials, options)
      try {
        const current = readConfig()
        delete current.__hasUserFile
        writeConfig({ ...current, self: account })
      } catch {
        // Credentials are already committed. Report success plus the secondary metadata warning.
        return { ...account, warn: '登录态已保存，但账号显示信息未更新；请重新读取或检查配置权限。' }
      }
      return account
    }
    // Cookie 是唯一的登录入口：支持国内站（bilibili.com）与国际服（bilibili.tv）。
    route('exact', '/dsh-bili/api/cookie', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'POST') { json(res, 405, { ok: false }); return }
      try {
        const body = JSON.parse(await readBody(req) || '{}')
        const credentials = buildCredentials(body)
        const account = await saveLogin(credentials)
        json(res, 200, { ok: true, self: { mid: account.mid, name: account.name, region: account.region ?? 'cn' },
          detail: '已登录：' + account.name + '（mid ' + account.mid + '）', warn: account.warn ?? null })
      } catch (error) {
        json(res, 400, { ok: false, error: error instanceof AuthError ? error.message : '登录未保存，请检查输入后重试。' })
      }
    })

    // 换号时保留同一条鱼：复制 life 数据到新 UID 的分桶目录，再切换登录态。
    route('exact', '/dsh-bili/api/account/migrate', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'POST') { json(res, 405, { ok: false }); return }
      try {
        const body = JSON.parse(await readBody(req) || '{}')
        const credentials = buildCredentials(body)
        const cur = readConfig()
        const oldMid = String(cur.self?.mid ?? '').trim()
        const ownerMid = String(cur.owner?.mid ?? '').trim()
        if (!oldMid || !ownerMid) {
          json(res, 400, { ok: false, error: '当前还没有已登录的鱼账号或主人 UID，无法迁移' }); return
        }
        const verified = await verifyAccount(credentials)
        const newMid = String(verified?.mid ?? '').trim()
        if (!/^[1-9]\d{0,19}$/.test(newMid)) throw new AuthError('新账号验证未返回有效 UID')
        if (newMid === ownerMid) {
          json(res, 400, { ok: false, error: '不能用主人自己的账号当鱼的新账号：她无法给自己发私信或 @ 自己。请换一个独立的 B 站账号。' }); return
        }
        if (newMid === oldMid) {
          const account = await saveLogin(credentials)
          json(res, 200, { ok: true, migrated: false, sameAccount: true, self: { mid: account.mid, name: account.name, region: account.region ?? 'cn' }, detail: '还是同一个账号，已更新登录凭据（无需迁移）' })
          return
        }
        const migration = migrateLifeData({ home: WHALE_HOME, fromMid: oldMid, toMid: newMid, ownerMid })
        if (migration.migrated) {
          try {
            lifeStore({ ...cur, self: { ...verified, mid: newMid } }).checkpointStatus()
          } catch (error) {
            try { rollbackLifeMigration(migration) } catch {}
            throw Error('迁移后的生活数据校验失败：' + String(error?.message ?? error))
          }
        }
        let account
        try { account = await saveLogin(credentials) }
        catch (error) { try { rollbackLifeMigration(migration) } catch {}; throw error }
        let warning = account.warn ?? null
        let current = readConfig()
        if (String(current.self?.mid ?? '') !== newMid) {
          try {
            delete current.__hasUserFile
            writeConfig({ ...current, self: { mid: account.mid, name: account.name, ...(account.region === 'intl' ? { region: 'intl' } : {}) } })
            current = readConfig()
          } catch (error) { warning = '登录已切换，但账号显示信息未写入设置：' + String(error?.message ?? error) }
        }
        if (String(current.self?.mid ?? '') !== newMid) {
          json(res, 200, { ok: false, error: warning ?? '登录已切换，但设置中的账号未更新，请重新读取设置' }); return
        }
        let reloadWarning = null
        try { sched?.invalidate(false) } catch (error) { reloadWarning = '账号已迁移，但调度器重载失败：' + String(error?.message ?? error) }
        const warnings = [warning, reloadWarning].filter(Boolean)
        const detail = migration.missingOld
          ? `已切换到新账号 ${account.name}（UID ${newMid}）；没有找到旧账号的生活数据目录，未复制记忆`
          : `已把鱼迁移到新账号 ${account.name}（UID ${newMid}），记忆/日记/情绪/话题都已保留`
        json(res, 200, { ok: true, migrated: migration.migrated, self: { mid: account.mid, name: account.name, region: account.region ?? 'cn' }, detail,
          backup: migration.migrated ? { oldDir: migration.oldDir, replacedNewDir: migration.backupNew ?? null } : null, warnings })
      } catch (error) {
        json(res, 400, { ok: false, error: error instanceof AuthError ? error.message : '迁移失败：' + String(error?.message ?? error) })
      }
    })

    // QQ 官方机器人连接测试：AppID/AppSecret 换 access_token 后读机器人资料，不发送任何 QQ 消息。
    route('exact', '/dsh-bili/api/qq/test', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'POST') { json(res, 405, { ok: false }); return }
      try {
        const q = readConfig().qq ?? {}
        if (q.enabled !== true) { json(res, 200, { ok: false, error: 'QQ 官方机器人尚未启用；请先打开开关并保存设置' }); return }
        if (!String(q.appId ?? '').trim() || !String(q.appSecret ?? '').trim()) {
          json(res, 200, { ok: false, error: '请填写 AppID 和 AppSecret，并先保存' }); return
        }
        const info = await qqOfficialBotInfo({ appId: q.appId, appSecret: q.appSecret })
        const name = String(info?.username ?? info?.nickname ?? '')
        const id = String(info?.id ?? '')
        const note = String(q.ownerOpenId ?? '').trim() ? '' : '；主人 OpenID 还没填：先在 QQ 里私聊机器人一句，再点「读取最近私聊」'
        json(res, 200, { ok: true, detail: `QQ 官方机器人连接正常：${name || '（无昵称）'}${id ? `（ID ${id}）` : ''}${note}` })
      } catch (error) {
        json(res, 200, { ok: false, error: 'QQ 官方接口连接失败：' + String(error?.message ?? error).slice(0, 200) })
      }
    })
    // 最近给机器人发过私聊的 OpenID（QQ 官方拿不到 QQ 号；只记录，不返回消息正文）。
    route('exact', '/dsh-bili/api/qq/recent', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'GET') { json(res, 405, { ok: false }); return }
      try {
        const file = path.join(WHALE_HOME, 'state', 'whale-qq-official-senders.json')
        const data = JSON.parse(fs.readFileSync(file, 'utf8'))
        const items = (Array.isArray(data?.items) ? data.items : []).filter((x) => x && typeof x.openid === 'string' && x.openid).slice(0, 10)
        json(res, 200, { ok: true, items })
      } catch (error) {
        json(res, 200, { ok: true, items: [], note: error?.code === 'ENOENT' ? '还没有收到过 QQ 私聊；先在 QQ 里给机器人发一句' : '读取最近私聊失败：' + String(error?.message ?? error).slice(0, 120) })
      }
    })

    // ── 她专属的人设（2026-10-21 主人要的）：只影响她，不影响别的会话 ✓ ──────────
    //   存在 ~/.bili-ai/persona.md → 换机器时连 .bili-ai 一起拷就带着走 ✓
    const PERSONA_FILE = personaPath
    route('exact', '/dsh-bili/api/persona', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method === 'GET') {
        let text = '', exists = false, updatedAt = null
        try { text = fs.readFileSync(PERSONA_FILE, 'utf8'); exists = true } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
        if (exists) try { updatedAt = fs.statSync(PERSONA_FILE).mtime.toISOString() } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
        json(res, 200, { ok: true, exists, text, bytes: Buffer.byteLength(text, 'utf8'), updatedAt, path: PERSONA_FILE })
        return
      }
      json(res, 405, { ok: false, error: '人设只能直接编辑文件来修改' })
    })

    // 查看人设文件 / 打开文件所在位置（在宿主机器上调用系统默认程序 / 文件管理器）
    route('exact', '/dsh-bili/api/persona/open', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'POST') { json(res, 405, { ok: false }); return }
      let body = {}
      try { body = JSON.parse(await readBody(req) || '{}') } catch {}
      const target = body.target === 'folder' ? 'folder' : 'file'
      try {
        let created = false
        try { fs.mkdirSync(path.dirname(PERSONA_FILE), { recursive: true }) } catch {}
        if (!fs.existsSync(PERSONA_FILE)) { fs.writeFileSync(PERSONA_FILE, '', 'utf8'); created = true }
        let stat = null
        try { stat = fs.statSync(PERSONA_FILE) } catch {}
        const opts = { detached: true, stdio: 'ignore' }
        if (process.platform === 'win32') {
          const args = target === 'folder' ? ['/select,', PERSONA_FILE] : [PERSONA_FILE]
          const child = spawn('explorer.exe', args, opts)
          child.on('error', () => {})
          child.unref()
        } else if (process.platform === 'darwin') {
          const child = spawn('open', target === 'folder' ? ['-R', PERSONA_FILE] : [PERSONA_FILE], opts)
          child.on('error', () => {})
          child.unref()
        } else {
          const child = spawn('xdg-open', [target === 'folder' ? path.dirname(PERSONA_FILE) : PERSONA_FILE], opts)
          child.on('error', () => {})
          child.unref()
        }
        json(res, 200, {
          ok: true, target, path: PERSONA_FILE, created,
          exists: true, bytes: stat?.size ?? 0, updatedAt: stat?.mtime?.toISOString?.() ?? null,
          detail: (created ? '✓ 已创建空人设文件；' : '') + (target === 'folder' ? '已在文件管理器中定位人设文件' : '已用系统默认程序打开人设文件'),
        })
      } catch (e) {
        json(res, 500, { ok: false, error: '打开失败：' + String(e?.message ?? e).slice(0, 140) })
      }
    })

    // 依赖体检：跑 bili.mjs deps --json
    route('exact', '/dsh-bili/api/deps', async (req, res) => {
      const cfg = readConfig()
      // 工具位置（2026-10-18 收敛为两个候选 ✗ 去掉"作者机器"路径）：
      //   ① 设置里的 toolsPath  ② <插件根>/tools/bili.mjs（发布版自带 ✓）
      const tools = cfg.toolsPath || path.join(HERE, "..", "tools", "bili.mjs")
      if (!fs.existsSync(tools)) {
        json(res, 200, { ok: false, error: `找不到 bili.mjs：${tools}（在设置里填「工具目录」）`, items: [], scheduler: SCHED_STATUS })
        return
      }
      execNode([tools, 'deps', '--json'], { timeout: 60_000, windowsHide: true }, (err, stdout, stderr) => {
        try {
          const parsed = JSON.parse(String(stdout || '{}'))
          // 2026-10-19：顺手把"她自己是谁"从 cookie 体检里抠出来写回配置 ✓
          //   以前 self.mid / self.name 只有默认值、没人写 → 设置页永远空 ✗
          let selfNow = null
          try {
            const ck = (parsed.items ?? []).find((it) => it.name === 'B站 cookie')
            const m = String(ck?.detail ?? '').match(/已登录：(.+?)（(?:mid|UID) (\d+)）/)
            if (m) {
              selfNow = { name: m[1], mid: m[2] }
              const cur = readConfig()
              if (String(cur.self?.mid ?? '') !== selfNow.mid || String(cur.self?.name ?? '') !== selfNow.name) writeConfig({ ...cur, self: selfNow })
            }
          } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
          // 2026-10-20：把"跑没跑过启动测试"一起返回 —— 设置页用它决定要不要显示首次安装横幅
          let selftestPassed = false
          try {
            selftestPassed = fs.existsSync(path.join(HOME, ".bili-ai", "selftest-passed.json"))
          } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
          json(res, 200, { ok: !!parsed.ok, items: parsed.items ?? [], node: parsed.node, self: selfNow, selftestPassed, scheduler: SCHED_STATUS })
        } catch {
          json(res, 200, { ok: false, error: String(stderr || err?.message || 'deps 跑失败').slice(0, 300), items: [] })
        }
      })
    })

    // 按 UID 查昵称（设置页「朋友」用；@ 别人前先核准名字）
    route('prefix', '/dsh-bili/api/whois', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'GET') { json(res, 405, { ok: false }); return }
      const u = new URL(req.url, 'http://local')
      const mid = String(u.searchParams.get('mid') ?? '').trim()
      if (!/^\d{1,20}$/.test(mid)) { json(res, 400, { ok: false, error: 'UID 需为纯数字' }); return }
      const tools = resolveBiliMjs()
      if (!fs.existsSync(tools)) { json(res, 200, { ok: false, error: `找不到 bili.mjs：${tools}` }); return }
      execNode([tools, 'whois', mid], { timeout: 30_000, windowsHide: true }, (err, stdout, stderr) => {
        try {
          const text = String(stdout || '')
          const m = text.match(/昵称「(.*?)」/)
          if (m && m[1]) { json(res, 200, { ok: true, mid, name: m[1] }); return }
          const detail = String(stderr || err?.message || text || '查询失败').trim().slice(0, 200)
          json(res, 200, { ok: false, error: detail || '查询失败' })
        } catch { json(res, 200, { ok: false, error: '查询失败' }) }
      })
    })

    // ── 待审回复（2026-10-18 主人选 B 档：**发前审核**）──────────────────────────
    //   她的回复先进 pending-replies.json → 主人在「设置 → 养鱼 → 待审核」里点发才发 ✓
    const PENDING = path.join(HOME, '.bili-ai', 'pending-replies.json')
    route('exact', '/dsh-bili/api/pending', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      let items = []
      try { items = JSON.parse(fs.readFileSync(PENDING, 'utf8')).items ?? [] } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
      json(res, 200, { ok: true, items })
    })
    route('exact', '/dsh-bili/api/pending/reject', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'POST') { json(res, 405, { ok: false }); return }
      const b = JSON.parse(await readBody(req) || '{}')
      const id = String(b.id ?? '')
      if (!id) { json(res, 400, { ok: false, error: '需要 id' }); return }
      execNode([resolveBiliMjs(), 'reply-draft', 'drop', id], { timeout: 20000, windowsHide: true }, (err, stdout) => {
        // 否掉也是一种反馈 → 记事件流（她下次能学到"这种不要" ✓）
        // ⚠️ 只有真的删掉了才记 ✗ —— 以前连点几次会重复记三条（2026-10-18 修 ✓）
        if (!err) {
          try {
            fs.mkdirSync(path.join(WHALE_HOME, 'logs'), { recursive: true })
            fs.appendFileSync(path.join(WHALE_HOME, 'logs', 'whale-log.jsonl'),
              JSON.stringify({ at: new Date().toISOString(), kind: 'reply-rejected', target: null, note: `主人否掉了草稿 ${id}${b.reason ? '：' + String(b.reason).slice(0, 80) : ''}` }) + '\n')
          } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
        }
        json(res, 200, { ok: !err, out: String(stdout ?? '').slice(0, 300) })
      })
    })
    route('exact', '/dsh-bili/api/pending/approve', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'POST') { json(res, 405, { ok: false }); return }
      const b = JSON.parse(await readBody(req) || '{}')
      const id = String(b.id ?? '')
      if (!id) { json(res, 400, { ok: false, error: '需要 id' }); return }
      const bili = resolveBiliMjs()
      // 2026-10-21 修（审查 P1-2）：下面回调里用了 cfg.listen，但本作用域【没有 cfg】✗
      //   → ReferenceError，而草稿已被 take 掉 → 静默丢失 ✗
      let cfgNow = {}
      cfgNow = readConfig()
      // ① 从队列取出（取不到 = 已经发过/删过 ✓）
      execNode([bili, 'reply-draft', 'take', id], { timeout: 20000, windowsHide: true }, (err, stdout) => {
        let item = null
        try { item = JSON.parse(String(stdout ?? '')) } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
        if (!item) { json(res, 400, { ok: false, error: '队列里没有这条（可能已经发过）' }); return }
        // ② 真发（--auto → 自动报备 ✓；--once-per-person → 判重 ✓）
        const args = ['comment', '--oid', item.oid, '--root', item.root, '--parent', item.parent,
          '--message', item.message, '--auto', ...(cfgNow.listen?.oncePerPerson !== false ? ['--once-per-person'] : []), '--go']
        if (item.bvid) args.push('--bvid', item.bvid)
        execNode([bili, ...args], { timeout: 360000, windowsHide: true }, (e2, out2, err2) => {
          const text = String(out2 ?? '')
          const ok = !e2 && /code=0/.test(text)
          const rpid = (text.match(/rpid=(\d+)/) ?? [])[1] ?? null
          try {
            fs.mkdirSync(path.join(WHALE_HOME, 'logs'), { recursive: true })
            fs.appendFileSync(path.join(WHALE_HOME, 'logs', 'whale-log.jsonl'),
              JSON.stringify({ at: new Date().toISOString(), kind: ok ? 'reply-sent' : 'reply-failed', target: item.who || item.parent, note: `${ok ? '主人批准并发出' : '发送失败'} · ${String(item.message).slice(0, 60)}` }) + '\n')
          } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
          // 2026-10-21：发送失败 → 草稿放回队列，别悄悄丢掉 ✗
          if (!ok) {
            try {
              const back = ['reply-draft', 'add', '--oid', item.oid, '--message', item.message]
              if (item.bvid) back.push('--bvid', item.bvid)
              if (item.root) back.push('--root', item.root)
              if (item.parent) back.push('--parent', item.parent)
              if (item.who) back.push('--who', item.who)
              if (item.src) back.push('--src', item.src)
              execNode([bili, ...back], { timeout: 20000, windowsHide: true }, () => {})
              console.error('[pending/approve] 发送失败，草稿已放回队列：' + id)
            } catch (e) { console.error('[pending/approve] 放回草稿也失败：' + e.message) }
          }
          json(res, 200, { ok, rpid, out: text.slice(-600), err: String(err2 ?? '').slice(0, 400) })
        })
      })
    })

    // 「发条测试」：真的跑一次 notify.mjs --test，把结果原样返回（配错了当场能看见 ✓）
    // 2026-10-18 主人要求：必须有这个按钮，不然配错了不知道 ✗
    route('exact', '/dsh-bili/api/notify-test', async (req, res) => {
      if (!isTrustedReq(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
      if (req.method !== 'POST') { json(res, 405, { ok: false }); return }
      const cfg = readConfig()
      const tools = cfg.toolsPath || path.join(HERE, "..", "tools", "bili.mjs")
      const notifyMjs = path.join(path.dirname(tools), 'commands', 'notify.mjs')
      if (!fs.existsSync(notifyMjs)) { json(res, 200, { ok: false, error: `找不到 notify.mjs：${notifyMjs}` }); return }
      execNode([notifyMjs, '--test'], { timeout: 330_000, windowsHide: true }, (err, stdout, stderr) => {
        json(res, 200, {
          ok: !err,
          out: String(stdout ?? '').slice(0, 800),
          err: String(stderr ?? '').slice(0, 800),
          type: cfg.notify?.type ?? 'none',
        })
      })
    })

    // 状态（只读）：今天分享了几条 / 今天的作息计划 / 判重账本里记了几个人
    route('exact', '/dsh-bili/api/status', async (req, res) => {
      const localHome = HOME
      const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return null } }
      const quota = readJson(path.join(localHome, '.bili-ai', 'quota.json')) ?? { log: [] }
      const today = new Date().toLocaleDateString('sv-SE')
      const todays = (quota.log ?? []).filter((x) => new Date(x.at).toLocaleDateString('sv-SE') === today)
      const night = readJson(path.join(WHALE_HOME, 'state', 'whale-night.json'))
      const replied = readJson(path.join(localHome, '.bili-ai', 'replied.json'))
      json(res, 200, {
        ok: true, today, timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,
        shares: todays.filter((x) => x.share).length,
        sharesMax: readConfig().quota?.shareDaily ?? 3,
        commentsToday: todays.length,
        repliedPeople: Object.keys(replied?.byUid ?? {}).length,
        delivery: deliveryStatus(WHALE_HOME),
        scheduler: readSchedulerHealth(WHALE_HOME),
        qq: sched?.qqStatus?.() ?? null,
        affect: lifeStore(readConfig()).affectStatus(),
        affectWorker: sched?.affectStatus()??{status:'unavailable'},
        diary: lifeStore(readConfig()).diaryStatus(),
        diaryWorker: sched?.diaryStatus()??{status:'unavailable'},
        socialWorker: sched?.socialStatus()??{status:'unavailable'},
        formation: sched?.formationStatus()??{status:'unavailable'},
        // P5.6-B：把 learning-status 透传出来；GPT 的 freshness 尚未合入时优雅降级为 null
        learning: learningView(lifeStore(readConfig()).learningStatus?.()??{}, sched?.formationStatus()),
        plan: night ? { date: night.date, action: night.action, atText: night.atText ?? null, wakes: Number(night.wakes ?? 0), windows: night.usedWindows ?? [] } : null,
      })
    })

    // ── 自主生物钟（2026-10-18）：插件自己 tick，到点自己叫醒她（不靠对话框 ✓）────────
    let sched = null
    // 2026-10-21 修（Issue #8-3）：时钟起不来时以前只 console.warn ✗
    //   用户在设置页看不出「它永远不会醒」→ 现在把状态记下来，/deps 带出去 ✓
    try {
      sched = startScheduler(ctx, {
        dshHome: WHALE_HOME,
        dshRoot: DSH_HOME,
        biliMjs: resolveBiliMjs(),
        cwd: resolveWorkDir(readConfig().home, WORK_DIR),
        sessionId: 'bili-whale',
        log: (m) => { try { console.log(m) } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) } },
      })
      SCHED_STATUS = { ok: true, reason: '定时器已注册（每 60 秒）；实际运行情况见调度诊断 lastTickAt', at: new Date().toISOString() }
    } catch (e) {
      SCHED_STATUS = { ok: false, reason: String(e?.message ?? e).slice(0, 300), at: new Date().toISOString() }
      try { console.warn('[bili-whale] 生物钟启动失败：' + e.message) } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
    }

    ctx.effect(() => () => {
      try { sched?.stop() } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
      for (const d of disposers) { try { d() } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) } }
    })

    // P5.6-B/P5.7-B：设置页「立即保鲜」入口 —— 单飞；成功/busy/paused/异常都给 message 与错误码
    route('exact', '/dsh-bili/api/learning/fresh-now', async (req, res) => {
      if (req.method !== 'POST') { json(res, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', message: '只接受 POST', error: 'POST only' }); return }
      if (!sched || typeof sched.triggerFreshNow !== 'function') {
        json(res, 503, { ok: false, code: 'SCHEDULER_NOT_READY', message: '调度器未就绪', error: 'scheduler not ready' }); return
      }
      try {
        const result = await sched.triggerFreshNow()
        const status = result?.status ?? 'idle'
        const code = status === 'busy' ? 'FORMATION_BUSY'
          : status === 'paused' || status === 'disabled' ? 'FORMATION_PAUSED'
            : status === 'failed' ? 'FORMATION_FAILED'
              : status === 'timeout' ? 'FORMATION_TIMEOUT'
                : status === 'unavailable' ? 'FORMATION_UNAVAILABLE'
                  : status === 'stopped' ? 'FORMATION_STOPPED' : null
        const view = learningView(lifeStore(readConfig()).learningStatus?.() ?? {}, sched?.formationStatus?.())
        const quotaUsed = Number(view?.freshness?.todayCommitted ?? 0) >= Number(view?.freshness?.todayDailyLimit ?? Infinity)
        const reason = status === 'idle' && quotaUsed ? 'daily-limit' : null
        const message = status === 'idle' && quotaUsed ? '今日归纳额度已用尽（' + view.freshness.todayCommitted + '/' + view.freshness.todayDailyLimit + '），明天自动继续' : status === 'busy' ? '归纳正在运行，稍后再试'
          : status === 'paused' || status === 'disabled' ? '归纳已暂停，先在设置页恢复'
            : status === 'committed' ? '已保鲜：本轮归纳完成'
              : status === 'idle' ? '当前没有需要归纳的新事件'
                : status === 'review_pending' ? '已保鲜：等待复核'
                  : status === 'failed' ? '立即保鲜失败：' + (result?.code ?? 'FORMATION_FAILED')
                    : '立即保鲜已执行（' + status + '）'
        json(res, 200, { ok: true, result: { ...view, ...result, status, code, reason, message }, message, code, reason })
      } catch (e) {
        json(res, 500, { ok: false, code: 'FORMATION_FRESH_NOW_FAILED', message: '立即保鲜异常：' + String(e?.message ?? e).slice(0, 200), error: String(e?.message ?? e).slice(0, 300) })
      }
    })

    try {
      console.log(`[bili-whale] 设置页已挂载：/dsh-bili/ · 配置 ${CFG_FILE}`)
    } catch(e) { if(e.code!=='ENOENT')diagnose('host-optional-operation',e) }
  },
}
