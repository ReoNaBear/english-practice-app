import type { SrsState } from '../types'

const DAY_MS = 24 * 60 * 60 * 1000
const FORGOT_RETRY_MS = 10 * 60 * 1000
const EASE_DEFAULT = 2.5
/** 間隔最長半年,準備考試期間不要隔太久都沒看到 */
const MAX_INTERVAL = 180

export type Grade = 'easy' | 'ok' | 'forgot'

/** 新單字的初始 SRS 狀態 */
export function newSrs(): SrsState {
  return { ease: EASE_DEFAULT, interval: 0, reps: 0, due: 0, lapses: 0, seen: 0 }
}

/** FSRS-5 的預設參數(公開研究用大量複習紀錄統計出來的) */
const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621]
const RATING: Record<Grade, 1 | 3 | 4> = { forgot: 1, ok: 3, easy: 4 }
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

// 難度 1~10 存在 ease 欄位(10 → 1.3、1 → 3.46),舊存檔和存檔碼都能直接沿用
const toDifficulty = (ease: number) => clamp(10 - (ease - 1.3) / 0.24, 1, 10)
const toEase = (d: number) => 1.3 + (10 - d) * 0.24
const firstDifficulty = (g: number) => clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1, 1, 10)

/** 隔了 days 天之後還記得的機率 */
export function recallChance(days: number, stability: number): number {
  return (1 + ((19 / 81) * Math.max(0, days)) / stability) ** -0.5
}

/**
 * FSRS-5 排程:依「這個字對你有多難」和「隔了多久還記得」決定下次時間,
 * 目標是在記得率掉到約九成時剛好再出現。
 * - forgot: 10 分鐘後再現、lapses+1,之後的間隔依原本記得多牢重新估
 * - 新字第一次答對先隔 1 天(秒懂隔 4 天)確認,不會一開始就拉很長
 */
export function review(s: SrsState, grade: Grade, now: number = Date.now()): SrsState {
  const g = RATING[grade]
  const old = s.stab ?? s.interval
  const fresh = old <= 0
  let stab: number
  let d: number
  if (fresh) {
    stab = W[g - 1]
    d = firstDifficulty(g)
  } else {
    const prev = toDifficulty(s.ease)
    const moved = prev - W[6] * (g - 3) * ((10 - prev) / 9)
    d = clamp(W[7] * firstDifficulty(4) + (1 - W[7]) * moved, 1, 10)
    const days = Math.max(0, (now - (s.lastSeen ?? s.due - s.interval * DAY_MS)) / DAY_MS)
    const r = recallChance(days, old)
    if (days < 0.5) stab = old * Math.exp(W[17] * (g - 3 + W[18]))
    else if (g === 1) stab = Math.min(old / Math.exp(W[17] * W[18]), W[11] * prev ** -W[12] * ((old + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - r)))
    else stab = old * (1 + Math.exp(W[8]) * (11 - prev) * old ** -W[9] * (Math.exp(W[10] * (1 - r)) - 1) * (g === 4 ? W[16] : 1))
  }
  stab = clamp(Math.round(stab * 100) / 100, 0.1, 3650)
  const next = { ...s, stab, ease: Math.round(toEase(d) * 100) / 100, seen: s.seen + 1, lastSeen: now }
  if (grade === 'forgot') return { ...next, reps: 0, interval: 0, due: now + FORGOT_RETRY_MS, lapses: s.lapses + 1 }

  const interval = fresh ? (grade === 'easy' ? 4 : 1) : clamp(Math.round(stab), 1, MAX_INTERVAL)
  return { ...next, reps: s.reps + 1, interval, due: now + interval * DAY_MS }
}

/** 高錯誤率字：至少作答 2 次且忘記率 >= 30% */
export function isWeak(s: SrsState): boolean {
  return s.seen >= 2 && s.lapses / s.seen >= 0.3
}

/** 使用者說早就會了:先排到 30 天後再確認一次 */
export function markKnown(s: SrsState, now: number = Date.now()): SrsState {
  return { ...s, reps: Math.max(3, s.reps), interval: 30, stab: 30, due: now + 30 * DAY_MS, lapses: 0, seen: Math.max(1, s.seen), lastSeen: now }
}

/** 查單字時加入複習:下一次練單字就會出現 */
export function queueNow(s: SrsState, now: number = Date.now()): SrsState {
  return { ...s, due: now, seen: Math.max(1, s.seen), lastSeen: s.lastSeen ?? now }
}
