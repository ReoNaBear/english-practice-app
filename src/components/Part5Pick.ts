import type { Part5Question } from '../types'

// Part 5 選題邏輯(純函式,無 React 相依)

export const LETTERS = ['A', 'B', 'C', 'D'] as const
export const ROUND_SIZE = 10
const RECENT_KEY = 'devtoeic.part5.recent'
const RECENT_MAX = 40

/** 依等級決定偏好的難度區間:Lv1-10 偏 1-2,Lv11-25 偏 2-4,Lv26+ 偏 3-5 */
export function targetBand(level: number): [number, number] {
  if (level <= 10) return [1, 2]
  if (level <= 25) return [2, 4]
  return [3, 5]
}

/** 單題抽選權重:區間內 4、相鄰區間 2、其餘 1;近期答過的降為 0.2 */
export function weightOf(q: Part5Question, level: number, recent: Set<string>): number {
  const [lo, hi] = targetBand(level)
  let w = 1
  if (q.difficulty >= lo && q.difficulty <= hi) w = 4
  else if (q.difficulty === lo - 1 || q.difficulty === hi + 1) w = 2
  if (recent.has(q.id)) w *= 0.2
  return w
}

/** 不重複的加權隨機抽題;題庫不足 count 時回傳全部 */
export function pickPart5(
  all: Part5Question[],
  level: number,
  recentIds: string[],
  count: number = ROUND_SIZE,
  rng: () => number = Math.random,
): Part5Question[] {
  const recent = new Set(recentIds)
  const pool = all.map((q) => ({ q, w: weightOf(q, level, recent) }))
  const out: Part5Question[] = []
  while (out.length < count && pool.length > 0) {
    const total = pool.reduce((s, x) => s + x.w, 0)
    let r = rng() * total
    let idx = pool.length - 1
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].w
      if (r < 0) {
        idx = i
        break
      }
    }
    out.push(pool[idx].q)
    pool.splice(idx, 1)
  }
  return out
}

export function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    const arr = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** 把題號移到最前面並截斷,供下次抽題時降權 */
export function pushRecent(id: string): void {
  try {
    const next = [id, ...readRecent().filter((x) => x !== id)].slice(0, RECENT_MAX)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    // 無法存取 localStorage 時略過即可
  }
}
