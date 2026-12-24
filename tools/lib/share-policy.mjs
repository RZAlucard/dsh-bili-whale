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

export function friendKeywords(friend) {
  const raw = Array.isArray(friend?.keywords) ? friend.keywords : String(friend?.keywords ?? '').split(/[,，、\n]/)
  return [...new Set(raw.map((k) => String(k ?? '').trim()).filter(Boolean))]
}

/** 按视频内容（标题/简介/分区/分P标题）匹配：只有关键词命中的已启用朋友才被 @。
 *  关键词 "*" 是通配：任何视频都匹配（即使视频信息读取失败也 @），可和其他关键词同时存在。 */
export function shareMatchedFriendNames(cfg, haystack) {
  const text = String(haystack ?? '').toLowerCase()
  const list = Array.isArray(cfg?.friends) ? cfg.friends : []
  return [...new Set(list
    .filter((f) => f && f.enabled !== false && String(f.name ?? '').trim())
    .filter((f) => {
      const kws = friendKeywords(f)
      return kws.includes('*') || (text.trim() && kws.some((kw) => text.includes(kw.toLowerCase())))
    })
    .map((f) => String(f.name).trim()))]
}

/** 配置里所有填了昵称的朋友名字（用于清掉未命中/已关闭朋友的 @）。 */
export function allFriendNames(cfg) {
  const list = Array.isArray(cfg?.friends) ? cfg.friends : []
  return [...new Set(list.map((f) => String(f?.name ?? '').trim()).filter(Boolean))]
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
