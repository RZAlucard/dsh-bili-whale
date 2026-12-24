import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { atomicWriteJson } from '../tools/lib/life-persistence.mjs'

/** 与 life-store 使用同一个分桶规则：sha256(account|owner) 的前 24 位。 */
export function lifeDirKey(account, owner) {
  return crypto.createHash('sha256').update(`${String(account ?? '')}|${String(owner ?? '')}`).digest('hex').slice(0, 24)
}

/**
 * 把 life 数据从旧账号复制到新账号目录，旧目录原样保留作备份。
 * 只改目标目录 checkpoint 的 account 绑定（state 内容与 digest 不变）。
 * 失败时清理目标目录并恢复原先已有的目标备份。
 */
export function migrateLifeData({ home, fromMid, toMid, ownerMid, toOwnerMid = ownerMid, now = Date.now() }) {
  const from = String(fromMid ?? '').trim(), to = String(toMid ?? '').trim(), owner = String(ownerMid ?? '').trim()
  const toOwner = String(toOwnerMid ?? ownerMid ?? '').trim()
  if (!home || !from || !to || !owner || !toOwner) throw Error('迁移需要完整的主目录、旧账号、新账号和主人 UID')
  if (from === to && owner === toOwner) return { migrated: false, sameAccount: true, oldDir: path.join(home, 'life', lifeDirKey(from, owner)), newDir: path.join(home, 'life', lifeDirKey(to, toOwner)) }
  const oldDir = path.join(home, 'life', lifeDirKey(from, owner))
  const newDir = path.join(home, 'life', lifeDirKey(to, toOwner))
  if (!fs.existsSync(oldDir)) return { migrated: false, missingOld: true, oldDir, newDir }
  fs.mkdirSync(path.dirname(newDir), { recursive: true })
  let backupNew = null
  if (fs.existsSync(newDir)) {
    const stamp = new Date(now).toISOString().replace(/[:.]/g, '-')
    backupNew = `${newDir}.pre-migrate-${stamp}`
    for (let n = 1; fs.existsSync(backupNew); n += 1) backupNew = `${newDir}.pre-migrate-${stamp}-${n}`
    fs.renameSync(newDir, backupNew)
  }
  try {
    fs.cpSync(oldDir, newDir, { recursive: true, force: false, errorOnExist: true, preserveTimestamps: true })
    const cpFile = path.join(newDir, 'checkpoint.json')
    if (fs.existsSync(cpFile)) {
      const cp = JSON.parse(fs.readFileSync(cpFile, 'utf8'))
      if (cp.schema !== 1 || String(cp.owner) !== owner || String(cp.account) !== from) throw Error('生活数据检查点的账号/主人绑定不匹配，未迁移')
      cp.account = to; cp.owner = toOwner
      atomicWriteJson(cpFile, cp)
    }
    return { migrated: true, oldDir, newDir, backupNew, fromKey: lifeDirKey(from, owner), toKey: lifeDirKey(to, toOwner), toOwner }
  } catch (error) {
    try { fs.rmSync(newDir, { recursive: true, force: true }) } catch {}
    if (backupNew) { try { fs.renameSync(backupNew, newDir) } catch {} }
    throw error
  }
}

/** 凭据保存失败时把目录恢复到迁移前状态；旧账号目录从未被改动。 */
export function rollbackLifeMigration(result) {
  if (!result?.migrated || !result.newDir) return
  if (fs.existsSync(result.newDir)) fs.rmSync(result.newDir, { recursive: true, force: true })
  if (result.backupNew && fs.existsSync(result.backupNew)) fs.renameSync(result.backupNew, result.newDir)
}
