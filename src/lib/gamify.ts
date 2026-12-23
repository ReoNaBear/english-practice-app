import type { MockQuestion } from './exam'
import { getLab, logAnswer, skillOf, setDaySeconds } from './lab'
import { dayNumber, setIdOf } from './seen'
import type { Domain, UserProgress } from '../types'
import { todayStr } from './storage'
import { computeEstScore } from './score'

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

/** 加 XP 並重算等級。等級只升不降(以曾達最高為準)。預估分數看實力(單字穩定度與正確率),不是看 XP。 */
export function addXp(p: UserProgress, amount: number): { progress: UserProgress; leveledUp: boolean } {
  const xp = p.xp + Math.max(0, amount)
  const level = Math.max(p.level, levelFromXp(xp))
  return {
    progress: { ...p, xp, level, estScore: computeEstScore(p) },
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
  let wrongWhy = p.wrongWhy
  if (input.itemId) {
    const id = input.itemId
    const prev = p.wrongItems[id] ?? 0
    if (!input.correct) {
      wrongItems = { ...p.wrongItems, [id]: prev + 1 }
    } else if (prev > 0) {
      wrongItems = { ...p.wrongItems }
      if (prev - 1 > 0) wrongItems[id] = prev - 1
      else {
        delete wrongItems[id]
        if (wrongWhy?.[id]) wrongWhy = Object.fromEntries(Object.entries(wrongWhy).filter(([k]) => k !== id))
      }
    }
  }

  const today = todayStr(now)
  const heatmap = { ...p.heatmap, [today]: (p.heatmap[today] ?? 0) + 1 }

  const seenSets = skillOf(input.itemId) ? { ...p.seenSets, [setIdOf(input.itemId!)]: dayNumber(now) } : p.seenSets
  const withStats = logAnswer({ ...p, ...(seenSets ? { seenSets } : {}), domainStats, typeStats, wrongItems, ...(wrongWhy ? { wrongWhy } : {}), heatmap }, input.itemId, input.correct, now)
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
  if (combo >= 10) return `連擊 ${combo}!超穩的,繼續保持`
  if (combo >= 5) return `連擊 ${combo}!手感很好喔`
  if (combo >= 3) return `連擊 ${combo}!越來越順了`
  return '答對了!'
}

export function wrongMessage(): string {
  return '這題很多人都會錯,現在遇到就賺到了。看一下解析,下次就會了。'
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

// ---------- 特訓與模考共用的記錄 ----------

type AnyQuestion = Pick<MockQuestion, 'id' | 'domains' | 'typeKey' | 'part'>

/** 記錄一題,並更新 Part 5 / 聽力的累計統計 */
export function recordQuestion(p: UserProgress, q: AnyQuestion, correct: boolean, combo = 0, now: Date = new Date()): UserProgress {
  const r = recordAnswer(p, { correct, domains: q.domains, combo, itemId: q.id, typeKey: q.typeKey }, now)
  const add = (s: { answered: number; correct: number } | undefined) => ({
    answered: (s?.answered ?? 0) + 1, correct: (s?.correct ?? 0) + (correct ? 1 : 0),
  })
  if (q.part === 5) return { ...r, part5Stats: add(p.part5Stats) }
  if (q.part <= 4) return { ...r, listeningStats: add(p.listeningStats) }
  return r
}

/** 考完一次把每題都記進弱點、錯題與實驗紀錄;沒作答的題目不算 */
export function recordExamAnswers(
  p: UserProgress, questions: AnyQuestion[], answers: (number | null)[], isRight: (i: number) => boolean, spentSec: number, now: Date = new Date(),
): UserProgress {
  const before = getLab(p).days[todayStr(now)]?.sec ?? 0
  let next = p
  questions.forEach((q, i) => {
    if (answers[i] === null || answers[i] === undefined) return
    next = recordQuestion(next, q, isRight(i), 0, now)
  })
  if (next === p) return p
  return checkBadges(setDaySeconds(next, before + spentSec, now))
}
