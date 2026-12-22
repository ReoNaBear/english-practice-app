import type { SrsState, Vocab } from '../types'
import { isWeak } from './srs'

export type WordFilter = 'all' | 'learning' | 'weak' | 'known'

export function wordStatus(s: SrsState | undefined): 'new' | 'learning' | 'weak' | 'known' {
  if (!s || s.seen === 0) return 'new'
  if (isWeak(s)) return 'weak'
  return s.reps >= 3 ? 'known' : 'learning'
}

/** 英文從開頭比對優先、其次包含;中文比對意思。沒輸入時依篩選列出 */
export function searchWords(pool: Vocab[], srs: Record<string, SrsState>, query: string, filter: WordFilter): Vocab[] {
  const q = query.trim().toLowerCase()
  if (!q && filter === 'all') return []
  const ranked: { v: Vocab; rank: number }[] = []
  for (const v of pool) {
    if (filter !== 'all' && wordStatus(srs[v.id]) !== filter) continue
    const w = v.word.toLowerCase()
    const rank = !q ? 0 : w === q ? 0 : w.startsWith(q) ? 1 : v.meaning_zh.includes(q) ? 2 : q.length >= 2 && w.includes(q) ? 3 : -1
    if (rank >= 0) ranked.push({ v, rank })
  }
  return ranked.sort((a, b) => a.rank - b.rank || (a.v.stage ?? 9) - (b.v.stage ?? 9) || a.v.word.length - b.v.word.length).map((x) => x.v)
}
