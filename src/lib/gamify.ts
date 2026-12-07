import type { Domain, UserProgress } from '../types'
import { todayStr } from './storage'

// 純邏輯遊戲化模組:所有函式皆不可變更新,回傳新的 UserProgress,不修改輸入。

const MS_PER_DAY = 86_400_000
export const SHIELD_COST = 300
export const SURVIVAL_SIZE = 5

// ---------- 等級 / XP ----------

/** 從當前級升到下一級所需 XP */
export function xpForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level))
  return 100 + (lv - 1) * 40
}

/** 從 Lv1 累積到指定等級所需的總 XP */
function totalXpToReach(level: number): number {
  const n = Math.max(1, Math.floor(level)) - 1
  // 等差數列求和:sum_{k=1..n} (100 + (k-1)*40)
  return 100 * n + 20 * n * (n - 1)
}

/** 依累積 XP 計算等級 */
export function levelFromXp(xp: number): number {
  let level = 1
  while (totalXpToReach(level + 1) <= xp) level++
  return level
}

// 分段線性錨點:Lv1=300、Lv10=550、Lv25=750、Lv40=860
const SCORE_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [1, 300],
  [10, 550],
  [25, 750],
  [40, 860],
]
const SCORE_SLOPE_AFTER_40 = 3 // Lv40 之後每級 +3 分(假設值)
const SCORE_CAP = 990

/** 依等級估算多益分數,四捨五入到 5 的倍數,上限 990 */
export function estScoreFromLevel(level: number): number {
  const lv = Math.max(1, level)
  let raw: number
  if (lv >= 40) {
    raw = 860 + (lv - 40) * SCORE_SLOPE_AFTER_40
  } else {
    raw = SCORE_ANCHORS[0][1]
    for (let i = 0; i < SCORE_ANCHORS.length - 1; i++) {
      const [x0, y0] = SCORE_ANCHORS[i]
      const [x1, y1] = SCORE_ANCHORS[i + 1]
      if (lv >= x0 && lv <= x1) {
        raw = y0 + ((y1 - y0) * (lv - x0)) / (x1 - x0)
        break
      }
    }
  }
  return Math.min(SCORE_CAP, Math.round(raw / 5) * 5)
}

/** 加 XP 並重算等級與預估分數。等級只升不降(以曾達最高為準)。 */
export function addXp(p: UserProgress, amount: number): { progress: UserProgress; leveledUp: boolean } {
  const xp = p.xp + Math.max(0, amount)
  const level = Math.max(p.level, levelFromXp(xp))
  return {
    progress: { ...p, xp, level, estScore: estScoreFromLevel(level) },
    leveledUp: level > p.level,
  }
}

// ---------- 連勝 ----------

function dayIndex(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / MS_PER_DAY
}

/**
 * 更新連勝:
 * - 同日:不變
 * - 昨天有練習:+1
 * - 隔一天且有護盾:消耗 1 護盾並 +1
 * - 其他:重設為 1
 */
export function touchStreak(p: UserProgress, now: Date = new Date()): UserProgress {
  const today = todayStr(now)
  if (p.lastActiveDate === today) return { ...p }
  if (!p.lastActiveDate) return { ...p, streak: 1, lastActiveDate: today }

  const gap = dayIndex(today) - dayIndex(p.lastActiveDate)
  if (gap < 0) return { ...p } // 時鐘倒退等異常情況:保持原狀

  if (gap === 1) {
    return { ...p, streak: p.streak + 1, lastActiveDate: today }
  }
  if (gap === 2 && p.freezeShields > 0) {
    return { ...p, streak: p.streak + 1, freezeShields: p.freezeShields - 1, lastActiveDate: today }
  }
  return { ...p, streak: 1, lastActiveDate: today }
}

// ---------- 答題 ----------

export interface AnswerInput {
  correct: boolean
  domains: Domain[]
  boss?: boolean
  combo: number
  /** 選填:題目 id(vocab / read 題 / p5),答錯時累計到 wrongItems */
  itemId?: string
  /** 選填:題型(Part5 的 tested、閱讀的 question_type),累計到 typeStats */
  typeKey?: string
}

/** 計算單題 XP:答對 10,連擊>=5 加 50%,Boss 答對 x3;答錯 2 */
export function answerXp(input: Pick<AnswerInput, 'correct' | 'boss' | 'combo'>): number {
  if (!input.correct) return 2
  let xp = 10
  if (input.combo >= 5) xp = Math.round(xp * 1.5)
  if (input.boss) xp *= 3
  return xp
}

/** 記錄一題作答:更新領域統計、題型統計、錯題計數、熱力圖、XP、連勝 */
export function recordAnswer(p: UserProgress, input: AnswerInput, now: Date = new Date()): UserProgress {
  const domainStats = { ...p.domainStats }
  for (const d of new Set(input.domains)) {
    const cur = domainStats[d] ?? { right: 0, total: 0 }
    domainStats[d] = { right: cur.right + (input.correct ? 1 : 0), total: cur.total + 1 }
  }

  let typeStats = p.typeStats
  if (input.typeKey) {
    const key = input.typeKey
    const cur = p.typeStats[key] ?? { right: 0, total: 0 }
    typeStats = { ...p.typeStats, [key]: { right: cur.right + (input.correct ? 1 : 0), total: cur.total + 1 } }
  }

  let wrongItems = p.wrongItems
  if (input.itemId) {
    const id = input.itemId
    const prev = p.wrongItems[id] ?? 0
    if (!input.correct) {
      wrongItems = { ...p.wrongItems, [id]: prev + 1 }
    } else if (prev > 0) {
      wrongItems = { ...p.wrongItems }
      if (prev - 1 > 0) wrongItems[id] = prev - 1
      else delete wrongItems[id]
    }
  }

  const today = todayStr(now)
  const heatmap = { ...p.heatmap, [today]: (p.heatmap[today] ?? 0) + 1 }

  const withStats: UserProgress = { ...p, domainStats, typeStats, wrongItems, heatmap }
  const { progress } = addXp(withStats, answerXp(input))
  return touchStreak(progress, now)
}

// ---------- 護盾商店 ----------

/** 花 300 XP 兌換 1 個連勝護盾。XP 不足時 ok=false 且回傳原物件。 */
export function buyShield(p: UserProgress): { progress: UserProgress; ok: boolean } {
  if (p.xp < SHIELD_COST) return { progress: p, ok: false }
  const xp = p.xp - SHIELD_COST
  return {
    progress: {
      ...p,
      xp,
      freezeShields: p.freezeShields + 1,
      level: Math.max(p.level, levelFromXp(xp)), // 等級不因花費而倒退
    },
    ok: true,
  }
}

// ---------- 5 分鐘極簡模式 ----------

/** 取前 5 題作為極簡模式題組(不改動輸入陣列) */
export function survivalSet<T>(items: T[]): T[] {
  return items.slice(0, SURVIVAL_SIZE)
}

// ---------- 鼓勵語錄 ----------

export function comboMessage(combo: number): string {
  if (combo >= 10) return `連擊 ${combo}!節奏已經像熟練的工程師一樣穩了`
  if (combo >= 5) return `連擊 ${combo}!火力全開,繼續保持`
  if (combo >= 3) return `連擊 ${combo}!手感正在上來`
  return '答對了!一步一步累積就是最好的進步'
}

export function wrongMessage(): string {
  return '這題是 750 分級別的高頻陷阱，現在踩雷賺到了！記住它，正式考試就是你的分數。'
}

// ---------- 里程碑 ----------

/** 已學單字數(srs 中 reps>=1) */
export function learnedWordCount(p: UserProgress): number {
  return Object.values(p.srs).filter((s) => s.reps >= 1).length
}

/** 回傳尚未顯示過的最小百位里程碑數;無則 null */
export function milestoneDue(p: UserProgress): number | null {
  const learned = learnedWordCount(p)
  for (let m = 100; m <= learned; m += 100) {
    if (!p.milestonesShown.includes(m)) return m
  }
  return null
}

export function markMilestone(p: UserProgress, n: number): UserProgress {
  if (p.milestonesShown.includes(n)) return { ...p, milestonesShown: [...p.milestonesShown] }
  return { ...p, milestonesShown: [...p.milestonesShown, n].sort((a, b) => a - b) }
}

// ---------- 徽章 ----------

export function checkBadges(p: UserProgress): UserProgress {
  const earned: string[] = []
  if (p.streak >= 7) earned.push('bug-free-7')
  if (p.xp >= 1000) earned.push('xp-1000')
  if (learnedWordCount(p) >= 100) earned.push('word-100')
  if (p.estScore >= 860) earned.push('golden-candidate')
  const badges = [...p.badges]
  for (const b of earned) if (!badges.includes(b)) badges.push(b)
  return { ...p, badges }
}
