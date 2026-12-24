import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { lifeDirKey, migrateLifeData, rollbackLifeMigration } from '../lib/account-migration.js'

assert.equal(lifeDirKey('3747593173601208', '6015211'), '08fd5ddf950dcb35f27fbb34', 'life 目录哈希必须和 life-store 一致')

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'bili-whale-migrate-'))
try {
  const owner = '999', oldMid = '111', newMid = '222'
  const oldDir = path.join(home, 'life', lifeDirKey(oldMid, owner))
  const newDir = path.join(home, 'life', lifeDirKey(newMid, owner))
  fs.mkdirSync(oldDir, { recursive: true })
  const state = { version: 1, revision: 7, memories: [{ id: 'm1', text: '鱼还记得' }] }
  fs.writeFileSync(path.join(oldDir, 'state.json'), JSON.stringify(state))
  fs.writeFileSync(path.join(oldDir, 'checkpoint.json'), JSON.stringify({ schema: 1, account: oldMid, owner, digest: 'digest-unchanged', state }))
  fs.writeFileSync(path.join(oldDir, 'whale-diary.md'), '旧账号的日记\n')
  fs.mkdirSync(newDir, { recursive: true })
  fs.writeFileSync(path.join(newDir, 'pre-existing.txt'), '新账号原有数据')

  const result = migrateLifeData({ home, fromMid: oldMid, toMid: newMid, ownerMid: owner, now: Date.UTC(2026, 11, 24, 12, 0, 0) })
  assert.equal(result.migrated, true)
  assert.equal(result.oldDir, oldDir)
  assert.equal(result.newDir, newDir)
  assert.ok(result.backupNew && fs.existsSync(path.join(result.backupNew, 'pre-existing.txt')), '新账号已有数据应先备份')
  assert.equal(JSON.parse(fs.readFileSync(path.join(newDir, 'checkpoint.json'), 'utf8')).account, newMid)
  assert.equal(JSON.parse(fs.readFileSync(path.join(newDir, 'checkpoint.json'), 'utf8')).digest, 'digest-unchanged')
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(newDir, 'state.json'), 'utf8')), state)
  assert.equal(fs.readFileSync(path.join(newDir, 'whale-diary.md'), 'utf8'), '旧账号的日记\n')
  assert.equal(JSON.parse(fs.readFileSync(path.join(oldDir, 'checkpoint.json'), 'utf8')).account, oldMid, '旧账号数据必须原样保留')

  rollbackLifeMigration(result)
  assert.ok(fs.existsSync(path.join(newDir, 'pre-existing.txt')), '回滚要恢复新账号原有数据')
  assert.ok(!fs.existsSync(path.join(newDir, 'state.json')), '回滚要移除迁移副本')
  assert.ok(fs.existsSync(path.join(oldDir, 'state.json')), '回滚不能动旧账号数据')
  assert.ok(!fs.existsSync(result.backupNew), '回滚后备份目录已还原')

  assert.equal(migrateLifeData({ home, fromMid: oldMid, toMid: oldMid, ownerMid: owner }).sameAccount, true)
  assert.equal(migrateLifeData({ home, fromMid: '333', toMid: newMid, ownerMid: owner }).missingOld, true)

  const badHome = fs.mkdtempSync(path.join(os.tmpdir(), 'bili-whale-migrate-bad-'))
  try {
    const badOld = path.join(badHome, 'life', lifeDirKey(oldMid, owner))
    const badNew = path.join(badHome, 'life', lifeDirKey(newMid, owner))
    fs.mkdirSync(badOld, { recursive: true })
    fs.writeFileSync(path.join(badOld, 'state.json'), '{}')
    fs.writeFileSync(path.join(badOld, 'checkpoint.json'), JSON.stringify({ schema: 1, account: 'WRONG', owner, digest: 'd', state: {} }))
    fs.mkdirSync(badNew, { recursive: true })
    fs.writeFileSync(path.join(badNew, 'pre-existing.txt'), 'keep')
    assert.throws(() => migrateLifeData({ home: badHome, fromMid: oldMid, toMid: newMid, ownerMid: owner }), /绑定不匹配/)
    assert.ok(fs.existsSync(path.join(badNew, 'pre-existing.txt')), '失败后恢复原有新账号目录')
    assert.ok(!fs.existsSync(path.join(badNew, 'checkpoint.json')), '失败后不留半成品')
  } finally { fs.rmSync(badHome, { recursive: true, force: true }) }
  console.log('ACCOUNT MIGRATION PASS: copy/checkpoint patch/backup/rollback/missing-old/same-account')
} finally {
  fs.rmSync(home, { recursive: true, force: true })
}
