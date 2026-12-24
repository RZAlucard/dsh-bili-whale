/**
 * 统一的路径解析（用户主目录、DSH 内部目录、插件数据根）。
 *
 * 布局（2026-12-24 统一）：
 *   · 插件数据根 WHALE_HOME = ~/.bili-ai/dsh-bili-whale（可用 BILI_WHALE_HOME 覆盖）
 *     —— 配置、whale-life 记忆/日记、调度/会话/投递状态、whale-work 工作目录都在这里。
 *   · 凭据/人设/表情等已有个人数据仍在 ~/.bili-ai。
 *   · DSH_HOME（默认 ~/.dsh）只用于 DSH 自己的运行时、会话记录、工作区等内部数据。
 *
 * 下方 `dshPath` 是历史函数名，现在指向 WHALE_HOME（插件数据根），不再指向 ~/.dsh。
 */
import { resolveHome } from './home.mjs'
import path from 'node:path'

/** 用户主目录（Windows 优先 USERPROFILE，保持与原实现一致）。 */
export const HOME = resolveHome()

/** DSH home：只给 DSH 自己的运行时、会话、工作区等内部数据使用。 */
export const DSH_HOME = process.env.DSH_HOME || path.join(HOME, '.dsh')

/** 拼一个位于用户主目录下的路径（.bili-ai 等目录用）。 */
export const homePath = (...parts) => path.join(HOME, ...parts)

/** 插件自己的全部运行数据根（默认 ~/.bili-ai/dsh-bili-whale；可用 BILI_WHALE_HOME 覆盖）。 */
export const WHALE_HOME = process.env.BILI_WHALE_HOME || homePath('.bili-ai', 'dsh-bili-whale')

/** 拼一个位于插件数据根下的路径。 */
export const whalePath = (...parts) => path.join(WHALE_HOME, ...parts)

/** 运行状态目录：夜间计划、调度器健康、监听游标、投递账本、会话路由等。 */
export const WHALE_STATE_DIR = whalePath('state')
export const whaleStatePath = (...parts) => path.join(WHALE_STATE_DIR, ...parts)

/** 记忆/日记数据目录（原 whale-life；内部仍按账号+主人指纹分目录）。 */
export const WHALE_LIFE_DIR = whalePath('life')

/** 专用会话工作目录。 */
export const WHALE_WORK_DIR = whalePath('work')

/** 可重建缓存与日志目录。 */
export const WHALE_CACHE_DIR = whalePath('cache')
export const WHALE_LOGS_DIR = whalePath('logs')
export const whaleCachePath = (...parts) => path.join(WHALE_CACHE_DIR, ...parts)
export const whaleLogPath = (...parts) => path.join(WHALE_LOGS_DIR, ...parts)

/** 兼容历史调用名：tools 里原有 `dshPath(...)` 都是插件数据，现统一指向 WHALE_HOME。 */
export const dshPath = whalePath

/** 插件配置文件（保留 BILI_WHALE_CONFIG 覆盖）。 */
export const configPath = process.env.BILI_WHALE_CONFIG || whalePath('settings.json')

/** Credentials are per OS user, independent of DSH_HOME. */
export const credentialsPath = homePath('.bili-ai', 'credentials.json')

/** 她专属的人设文件（2026-12-02：允许 BILI_WHALE_PERSONA 覆盖，多实例时各用各的人设）。 */
export const personaPath = process.env.BILI_WHALE_PERSONA || homePath('.bili-ai', 'persona.md')
