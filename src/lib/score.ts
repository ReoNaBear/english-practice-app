import type { ExamRecord, UserProgress } from '../types'
import { allVocab } from './data'
import { isWeak } from './srs'

// 預估多益分數:看「實力」而不是刷題量。
// 實力分 = 300 + 560 × (單字穩定度 40% + 文法正確率 30% + 閱讀正確率 30%)
// 在通過段考之前,分數有上限(預設 450);通過段考才會依段考成績重新估計上限。

export const SCORE_FLOOR = 300
export const SCORE_SPAN = 560
export const DEFAULT_CAP = 450
export const EXAM_PASS_ACC = 0.6
/** 段考過了之後,上限 = 段考分數 + 這個空間 */
export const CAP_HEADROOM = 60
/** 沒過關的話幾天後可再考;過關後隔幾天可再考 */
export const RETAKE_DAYS_AFTER_FAIL = 2
export const RETAKE_DAYS_AFTER_PASS = 7

const round5 = (n: number) => Math.round(n / 5) * 5

export interface AbilityParts {
  vocab: number // 0~1:穩定記住的單字 / 題庫單字數
  grammar: number // 0~1:文法正確率(樣本不足會打折)
  reading: number // 0~1:閱讀正確率(關卡不足會打折)
}

/** 穩定:複習成功 3 次以上,且不是高錯誤率字 */
export function stableWordCount(p: Pick<UserProgress, 'srs'>): number {
  return Object.values(p.srs).filter((s) => s.reps >= 3 && !isWeak(s)).length
}

export function abilityParts(
  p: Pick<UserProgress, 'srs' | 'part5Stats' | 'readingDone'>,
  vocabTotal: number = allVocab.length,
): AbilityParts {
  const vocab = vocabTotal > 0 ? Math.min(1, stableWordCount(p) / vocabTotal) : 0

  const { answered, correct } = p.part5Stats
  const grammar = answered > 0 ? (correct / answered) * Math.min(1, answered / 50) : 0

  const done = Object.values(p.readingDone)
  const best = done.reduce((s, d) => s + d.best, 0)
  const total = done.reduce((s, d) => s + d.total, 0)
  const reading = total > 0 ? (best / total) * Math.min(1, done.length / 5) : 0

  return { vocab, grammar, reading }
}

/** 不看段考上限的原始實力分(300~860) */
export function abilityScore(p: Pick<UserProgress, 'srs' | 'part5Stats' | 'readingDone'>, vocabTotal?: number): number {
  const a = abilityParts(p, vocabTotal)
  return SCORE_FLOOR + SCORE_SPAN * (0.4 * a.vocab + 0.3 * a.grammar + 0.3 * a.reading)
}

export function scoreCap(p: Pick<UserProgress, 'exam'>): number {
  return p.exam?.cap ?? DEFAULT_CAP
}

/** 目前預估分數 = min(實力分, 段考上限),四捨五入到 5 的倍數 */
export function computeEstScore(
  p: Pick<UserProgress, 'srs' | 'part5Stats' | 'readingDone' | 'exam'>,
  vocabTotal?: number,
): number {
  return round5(Math.min(abilityScore(p, vocabTotal), scoreCap(p)))
}

/** 段考成績換算:答對率扣掉四選一的瞎猜成分 */
export function examScoreFromAccuracy(acc: number): number {
  const p = Math.max(0, (acc - 0.25) / 0.75)
  return round5(SCORE_FLOOR + SCORE_SPAN * p)
}

/** 套用一次段考結果:過關才重新估計上限,沒過關只記錄 */
export function applyExam(p: UserProgress, correct: number, total: number, today: string): UserProgress {
  const acc = total > 0 ? correct / total : 0
  const passed = acc >= EXAM_PASS_ACC
  const score = examScoreFromAccuracy(acc)
  const record: ExamRecord = {
    date: today,
    acc: Math.round(acc * 1000) / 1000,
    score,
    passed,
    cap: passed ? Math.min(990, score + CAP_HEADROOM) : scoreCap(p),
    count: (p.exam?.count ?? 0) + 1,
  }
  const next = { ...p, exam: record }
  return { ...next, estScore: computeEstScore(next) }
}

function dayIndex(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86_400_000
}

/** 還要幾天才能考下一次段考;0 代表現在就能考 */
export function daysUntilExam(p: Pick<UserProgress, 'exam'>, today: string): number {
  if (!p.exam) return 0
  const wait = p.exam.passed ? RETAKE_DAYS_AFTER_PASS : RETAKE_DAYS_AFTER_FAIL
  return Math.max(0, wait - (dayIndex(today) - dayIndex(p.exam.date)))
}
