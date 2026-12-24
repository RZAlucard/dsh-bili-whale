// Both comment and DM sharing must obey the same user settings.
// share.via 支持字符串（旧配置）或数组（多选）：dm = B站私信，comment = 公开评论 @ 我
export function shareChannels(shareOrVia) {
  const via = shareOrVia && !Array.isArray(shareOrVia) && typeof shareOrVia === 'object' ? shareOrVia.via : shareOrVia
  const raw = Array.isArray(via) ? via : [via]
  const picked = ['dm', 'comment'].filter((channel) => raw.includes(channel))
  return picked.length ? picked : ['dm']
}

export function shareViaKey(shareOrVia) {
  return shareChannels(shareOrVia).join('+')
}

/** 已启用且填了昵称的朋友（保持配置顺序、去重；主人昵称不重复 @）。 */
export function shareFriendNames(cfgOrList) {
  const list = Array.isArray(cfgOrList?.friends) ? cfgOrList.friends : Array.isArray(cfgOrList) ? cfgOrList : []
  return [...new Set(list.filter((f) => f && f.enabled !== false).map((f) => String(f.name ?? '').trim()).filter(Boolean))]
}

export function validateShare(cfg, { reason, score, rank = 1 }) {
  if (cfg.share?.enabled === false) throw new Error('分享已关闭（share.enabled=false）')
  if (typeof reason !== 'string' || reason.trim().length < 8) throw new Error('分享需要 --reason（至少 8 字）')
  const n = Number(score), threshold = Number(cfg.share?.minScore ?? 13)
  if (score === undefined || score === '' || typeof score === 'boolean' || !Number.isFinite(n) || n < 0 || n > 20)
    throw new Error('分享需要 --score（0–20）')
  if (!Number.isFinite(threshold) || n < threshold) throw new Error(`评分 ${n} 未达到阈值 ${threshold}`)
  if (typeof rank === 'boolean' || Number(rank) !== 1) throw new Error('分享只允许 --rank 1')
  return { score: n, reason: reason.trim(), rank: 1 }
}
