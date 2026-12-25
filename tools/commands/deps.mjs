import { HOME } from '../lib/paths.mjs'
import { guardedFetch as fetch, trafficGuard } from '../lib/traffic.mjs'
import { dshPath, whaleStatePath, WHALE_HOME } from '../lib/paths.mjs'
// 依赖体检（2026-10-17 加）：装完之后让 agent 自己跑一次，确认"能不能用"
//
// 用法：
//   node deps.mjs            人读版（每项 ✓/✗ + 怎么修）
//   node deps.mjs --json     机器读版（agent 判断用）
//
// 退出码：0 = 全可用；3 = 有缺的（缺的那项会写明补救办法）
import fs from 'node:fs'
import { deliveryStatus } from '../../lib/delivery-state.js'
import { readSchedulerHealth } from '../../lib/scheduler-health.js'
import path from 'node:path'
import { ffmpegInfo } from '../lib/ffmpeg.mjs'
import { apiState } from '../lib/bili-api.mjs'
import { cookiesToHeader } from '../../lib/credentials.js'
import { createProxyFetch, detectProxyUrl } from '../lib/proxy-fetch.mjs'
import { oneBotLoginInfo } from '../lib/onebot.mjs'

const cred = path.join(HOME, '.bili-ai', 'credentials.json')
const asJson = process.argv.includes('--json')
let bootCfg = {}
try { bootCfg = JSON.parse(fs.readFileSync(process.env.BILI_WHALE_CONFIG || dshPath('settings.json'), 'utf8')) } catch {}
const qqEnabled = bootCfg.qq?.enabled === true

const items = []

// ① 凭据（cookie）：**真去请求一次 nav** —— 只查"字段齐不齐"是不够的（cookie 会过期 ✗）
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
let credOk = false, credNote = ''
let mobileVerified = null
try {
  const c = JSON.parse(fs.readFileSync(cred, 'utf8'))
  if (c.region === 'intl') {
    // 国际服（bilibili.tv）账号校验：走系统代理（Node fetch 不读系统代理）
    const proxy = detectProxyUrl()
    const intlFetch = proxy ? (createProxyFetch(proxy) ?? fetch) : fetch
    const cookie = cookiesToHeader(c.cookies ?? {})
    const user = await (await intlFetch('https://api.bilibili.tv/intl/gateway/web/v2/user', {
      headers: { 'user-agent': UA, referer: 'https://www.bilibili.tv/', origin: 'https://www.bilibili.tv', accept: 'application/json', ...(cookie ? { cookie } : {}) },
    })).json()
    credOk = user.code === 0 && user.data?.is_login === true
    if (credOk) {
      const mv = user.data?.mobile_verified
      mobileVerified = mv === true || Number(mv) === 1 ? true : mv === false || Number(mv) === 0 ? false : null
    }
    credNote = credOk
      ? `已登录：${user.data.nickname}（UID ${user.data.mid}）`
      : `cookie 无效：code=${user.code} ${user.message ?? ''} —— 重新在 www.bilibili.tv 登录后复制一次`
  } else {
    const miss = ['sessdata', 'bili_jct'].filter((k) => !c[k] || !String(c[k]).trim())
    if (miss.length) { credNote = `缺字段：${miss.join(', ')}` }
    else {
      const nav = await (await fetch('https://api.bilibili.com/x/web-interface/nav', {
        headers: { 'user-agent': UA, referer: 'https://www.bilibili.com/', cookie: `SESSDATA=${c.sessdata}; bili_jct=${c.bili_jct}; buvid3=${c.buvid3}` },
      })).json()
      credOk = nav.code === 0 && !!nav.data?.isLogin
      if (credOk) mobileVerified = nav.data?.mobile_verified === true || Number(nav.data?.mobile_verified) === 1
      credNote = credOk
        ? `已登录：${nav.data.uname}（UID ${nav.data.mid}）`
        : `cookie 无效：code=${nav.code} ${nav.message ?? ''} —— 重新复制一次（选"长期/记住我"）`
    }
  }
} catch (e) { credNote = e.code === 'BILI_TRAFFIC_PAUSED' ? e.message : `无法验证凭据：${e.message}` }
items.push({
  name: 'B站 cookie',
  ok: credOk,
  detail: credNote,
  fix: '请求保护暂停时等待恢复；只有明确登录失效时才重新填写凭据。体检无需在每次写操作前重复执行。',
})
items.push({
  name: '手机号绑定（评论/私信）',
  ok: credOk && (mobileVerified === true || qqEnabled),
  detail: !credOk
    ? '未登录或 B站 cookie 无效，无法检查手机号绑定'
    : mobileVerified === true
      ? '当前账号已绑定手机号 ✓ 可以评论/发私信'
      : mobileVerified === false
        ? (qqEnabled
          ? '当前 B站账号未绑定手机号（B站评论/私信不可用）；已启用 QQ 通道，发言走 QQ，不影响使用'
          : '当前账号未绑定手机号 → B站会拒绝评论（61001）和私信（21015）')
        : '登录接口没有返回手机绑定状态，无法确认；请到 B站账号安全页核对',
  fix: mobileVerified === true
    ? ''
    : (qqEnabled
      ? '已启用 QQ 通道：B站只读、发言走 QQ 即可；若还想 B站评论/私信，用当前鱼账号登录 B站 → 账号安全 → 绑定手机号。'
      : '用当前鱼账号登录 B站 → 账号安全 → 手机号，绑定后重新体检；鱼只能用独立小号，不能改用主人账号当鱼。'),
})
if (qqEnabled) {
  const qq = bootCfg.qq ?? {}
  let ok = false, detail = '', fix = ''
  if (!/^wss?:\/\//i.test(String(qq.wsUrl ?? '')) || !/^\d{1,20}$/.test(String(qq.ownerId ?? ''))) {
    detail = 'QQ 配置不完整：需要 ws:// 或 wss:// 地址和纯数字主人 QQ 号'
    fix = '设置 → QQ 通道（OneBot）：填 wsUrl、主人 QQ 号（和可选鱼鱼 QQ），保存后重新体检'
  } else {
    try {
      const info = await oneBotLoginInfo({ wsUrl: qq.wsUrl, token: qq.token ?? '', timeoutMs: 6000 })
      const uid = String(info?.user_id ?? info?.userId ?? '')
      const mismatch = qq.selfId && uid && String(qq.selfId) !== uid
      ok = !!uid && !mismatch
      detail = `OneBot 已连接：${info?.nickname || '（无昵称）'}（QQ ${uid || '未知'}）` + (mismatch ? `；与设置的鱼鱼 QQ ${qq.selfId} 不一致` : '')
      fix = ok ? '' : '检查 NapCat 登录的是不是鱼鱼 QQ，或更正设置里的鱼鱼 QQ（自检号）'
    } catch (e) {
      detail = 'QQ OneBot 连接失败：' + String(e?.message ?? e).slice(0, 160)
      fix = '确认 NapCat/QQ 小号已登录并开启正向 WebSocket（OneBot v11）；检查地址、Token、主人 QQ 和防火墙'
    }
  }
  items.push({ name: 'QQ 通道（OneBot）', ok, detail, fix })
}

// ② ffmpeg（抽帧看画面）
const ff = ffmpegInfo()
items.push({
  name: 'ffmpeg（抽帧看画面）',
  ok: ff.ok,
  detail: ff.ok ? `${ff.version}\n  路径：${ff.path}` : (ff.path ? `找到了但跑不起来：${ff.version ?? ff.error}` : '没找到'),
  fix: '① winget install ffmpeg  ② 或设环境变量 FFMPEG=路径  ③ 或放进 <仓库>/bin/ 或 ~/.dsh/bili-whale/bin/',
})

// ③ Node 版本（按插件的 engines.node 检查）
const [major, minor] = process.versions.node.split('.').map(Number)
items.push({
  name: 'Node.js',
  ok: major > 23 || major === 23 && minor >= 4 || major === 22 && minor >= 13,
  detail: `v${process.versions.node}`,
  fix: '使用 Node.js 22.13+（22.x）或 23.4+，推荐 Node.js 24 LTS',
})

// ④ 可写的家目录（放 cookie/配额/日记）
let dirOk = false
try {
  const d = WHALE_HOME
  fs.mkdirSync(d, { recursive: true })
  const probe = path.join(d, '.write-probe')
  fs.writeFileSync(probe, 'ok'); fs.unlinkSync(probe)
  dirOk = true
} catch {}
// 2026-10-21 加（Issue #8-3）：没有 node 运行时 → 生物钟/监听/直播间全部停用，
//   但以前体检不报这一项 ✗ 表面全绿、其实永远不会醒 ✗
try {
  const { NODE_EXE, isRealNode } = await import('../lib/nodebin.mjs')
  const real = isRealNode()
  items.push({
    name: 'node 运行时',
    ok: real,
    detail: real ? NODE_EXE : ('这个不是 node：' + NODE_EXE + '（会静默返回空输出）'),
    fix: '设置环境变量 DSH_NODE 指向 node 可执行文件的绝对路径，然后重启 DSH',
  })
} catch (e) {
  items.push({ name: 'node 运行时', ok: false, detail: '检查失败：' + String(e?.message ?? e).slice(0, 80), fix: '设置 DSH_NODE' })
}

items.push({ name: '数据目录可写', ok: dirOk, detail: WHALE_HOME, fix: '检查该目录权限' })
// 2026-10-22：把「接口缓存 / 熔断」现状也列出来 ——
//   被 412 限流时最想知道的就是「还要等多久」和「缓存里还有多少能撑」
try {
  const st = apiState()
  items.push({
    name: 'B站 限流',
    ok: !st.banned,
    detail: st.banned
      ? `熔断中，约 ${st.banMinutesLeft} 分钟后恢复（原因 ${st.banWhy ?? '-'}）；缓存里 ${st.cacheEntries} 条可撑`
      : `正常 · 元信息缓存 ${st.cacheEntries} 条`,
    fix: '等它自己恢复（5→10→20→30 分钟退避）；期间只读缓存，别手动狂点',
  })
} catch {}

// 2026-10-22 加：把「生物钟」也报出来 —— 主人很早以前提过，一直没做 ✗
//   以前 deps 只看 cookie / ffmpeg / node ✗ → 调度器死了她看不出来 ✗
//   → 「体检全绿，但今晚根本不会醒」是最难发现的失败 ✓
//   ⚠️ deps.mjs 是独立进程，读不到插件内存里的 SCHED_STATUS
//   → 只能从【配置 + 状态文件】推断 ✓
try {
  // 2026-10-23 修（issue #27，@Schumchanvi 报的）：自定义 DSH_HOME 时这里读错目录 ✗
  //   以前写死 path.join(HOME, '.dsh', ...) ✗ → 体检误报「配置里没有任何作息窗口」✗
  const cfgPath = process.env.BILI_WHALE_CONFIG || dshPath('settings.json')
  const statePath = whaleStatePath('whale-night.json')
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'))
  const night = cfg.night ?? {}
  const windows = Array.isArray(night.windows) ? night.windows : []
  const maxW = Number(night.maxWakesPerDay ?? 1) || 1
  if (!windows.length) {
    items.push({ name: '生物钟', ok: false, detail: '配置里没有任何作息窗口 → 永远不醒 ✗', fix: '设置页「作息」加一个窗口（例如 20:00–24:00，醒 1 次）' })
  } else {
    let st = null
    try { st = JSON.parse(fs.readFileSync(statePath, 'utf8')) } catch {}
    const now = Date.now()
    const woke = Number(st?.wakes ?? 0)
    const atMs = Number(st?.atMs ?? 0)
    const action = String(st?.action ?? '')
    let ok = true, detail = '', fix = ''
    const delivery = deliveryStatus(path.dirname(statePath)),runtime=readSchedulerHealth(path.dirname(statePath))
    if(!runtime){
      ok=false;detail='没有调度运行诊断，计划文件不能证明宿主正在运行'
      fix='更新并重启插件，等待首次 tick，再查看 night status 和运行概览'
    }else if(runtime.error||runtime.lastError){
      ok=false;detail='调度循环异常：'+(runtime.error??runtime.lastError.message)
      fix='运行 night status 查看阶段、宿主 Node/Electron 版本与最近诊断；检查运行概览，不要只看计划文件'
    }else if(runtime&&(runtime.status==='stopped'||!runtime.lastTickAt||now-runtime.lastTickAt>150_000)){
      ok=false;detail='调度循环尚未开始、已停止或超过 150 秒没有心跳'
      fix='启动或重启宿主后检查运行概览；等待首次 tick'
    }else if(runtime?.lastReason==='sessionController-missing'||runtime?.lastReason==='life-paused'){
      ok=false;detail='最近调度被阻止：'+runtime.lastReason;fix='检查宿主会话接口或恢复主动活动设置'
    }else if(delivery.lastWake && ['dispatching','unconfirmed','failed'].includes(delivery.lastWake.status)){
      ok=false
      detail=`上次唤醒投递${delivery.lastWake.status==='failed'?'失败':'未确认'}；${delivery.unconfirmed} 条投递待核查，不能据此认定 agent 已醒`
      fix='设置页「运行概览」查看结果；检查 DSH 会话是否运行、权限和宿主日志，不要直接重发未确认任务'
    } else if (!st) {
      ok = false
      detail = '还没有计划文件（调度器可能刚起、或根本没起来）✗'
      fix = '等一分钟再看；还是这样就看设置页「依赖体检」里调度器那行的原因'
    } else if (action === 'wake' && atMs) {
      const mins = Math.round((atMs - now) / 60000)
      // Today's wake count does not establish that this particular plan ran.
      if (st.fired === true || st.woke === true) {
        detail = st.deliveryRequestId
          ? `每 60 秒 tick · 今日机会已用 ${woke}/${maxW} · 计划 ${st.atText ?? ''} 已投递给宿主，尚未核验 agent 执行`
          : `每 60 秒 tick · 今日机会已用 ${woke}/${maxW} · 计划 ${st.atText ?? ''} 已执行 ✓`
      } else if (atMs < now - 15 * 60000) {
        ok = false
        detail = `计划 ${st.atText ?? ''} 已经过去 ${Math.abs(mins)} 分钟还没执行 → 调度器可能没在跑 ✗`
        fix = '重启 DSH；起来后看设置页「依赖体检」里调度器那行'
      } else {
        detail = `每 60 秒 tick · 下次 ${st.atText ?? new Date(atMs).toLocaleString('zh-CN')}${mins > 0 ? `（${mins} 分钟后）` : '（马上）'} · 今日机会已用 ${woke}/${maxW}`
      }
    } else if (action === 'done') {
      detail = `今日机会已用 ${woke}/${maxW} · 今晚不再安排（${st.reason ?? '窗口已用完'}）`
    } else if (action === 'skip') {
      detail = `这趟是「不看」· 今日机会已用 ${woke}/${maxW}（${st.window ?? ''}）`
    } else {
      detail = `状态 ${action || '(空)'} · 今日机会已用 ${woke}/${maxW}`
    }
    items.push({ name: '生物钟', ok, detail, fix })
  }
} catch (e) {
  items.push({ name: '生物钟', ok: false, detail: '检查失败：' + String(e?.message ?? e).slice(0, 80), fix: '看设置页「养鱼」里生物钟那行；或 node bili.mjs night plan' })
}

try {
  const state = trafficGuard().status()
  const manual=Object.keys(state.manual??{}).length
  let currentPause
  try { const c=JSON.parse(fs.readFileSync(cred,'utf8'));currentPause=trafficGuard().pauseReason({cookie:`SESSDATA=${c.sessdata}`}) } catch {}
  const pending=Object.values(state.operations??{}).filter(x=>['pending','unknown'].includes(x.status)).length
  const paused=Number(state.until??0)>Date.now()
  items.push({name:'全局请求保护',ok:!currentPause&&!pending,detail:`${currentPause??'当前账号可请求'}；${manual} 个会话凭据曾需人工处理，${pending} 条发送结果待核查`,fix:'运行 node tools/bili.mjs traffic status 查看。人工核查前不要重发或解除暂停。'})
} catch(e) {items.push({name:'全局请求保护',ok:false,detail:e.message,fix:'检查请求保护状态文件，不要删除状态来绕过限制'})}
const bad = items.filter((i) => !i.ok)

if (asJson) {
  console.log(JSON.stringify({ ok: bad.length === 0, node: process.versions.node, items }, null, 2))
} else {
  console.log('== 依赖体检 ==')
  for (const i of items) {
    console.log(`${i.ok ? '✓' : '✗'} ${i.name}  ${i.detail ? '— ' + i.detail : ''}`)
    if (!i.ok) console.log(`    修：${i.fix}`)
  }
  console.log(bad.length ? `\n✗ ${bad.length} 项不可用 —— 先用上面的"修"处理，再重跑一次。` : '\n✓ 全部可用')
}
process.exit(bad.length ? 3 : 0)
