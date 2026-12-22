import { examFromRecord, logExam } from './lab'
import type { ExamRecord, UserProgress } from '../types'
import { isWeak } from './srs'

// 預估多益分數:看「實力」而不是刷題量。
// 實力分 = 0 + 990 × 加權能力值（0～990 分）
// 在通過段考之前,分數有上限(預設 450);通過段考才會依段考成績重新估計上限。

export const SCORE_FLOOR = 0
export const SCORE_SPAN = 990
export const DEFAULT_CAP = 450
/** 多益高分大約需要的單字量;單字能力 = 穩定記住的字 / 這個數字 */
export const VOCAB_TARGET = 6000
/** 樣本要夠多才算數:文法、聽力各 200 題,閱讀 30 篇 */
export const FULL_SAMPLE = 200
export const FULL_READINGS = 30
/** 快速段考沒考聽力和長文、半回題數較少,所以能解鎖的上限較低 */
export const QUICK_MAX_CAP = 600
export const HALF_MAX_CAP = 800
export const EXAM_PASS_ACC = 0.6
/** 段考過了之後,上限 = 段考分數 + 這個空間 */
export const CAP_HEADROOM = 60
/** 沒過關的話幾天後可再考;過關後隔幾天可再考 */
export const RETAKE_DAYS_AFTER_FAIL = 2
export const RETAKE_DAYS_AFTER_PASS = 7

const round5 = (n: number) => Math.round(n / 5) * 5
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export interface AbilityParts {
  vocab: number // 0~1:穩定記住的單字 / VOCAB_TARGET
  grammar: number // 0~1:文法正確率(樣本不足會打折)
  reading: number // 0~1:閱讀正確率(關卡不足會打折)
  listening: number // 0~1:聽力正確率(樣本不足會打折)
}

/** 穩定:複習成功 3 次以上,且不是高錯誤率字 */
export function stableWordCount(p: Pick<UserProgress, 'srs'>): number {
  return Object.values(p.srs).filter((s) => s.reps >= 3 && !isWeak(s)).length
}

export function abilityParts(
  p: Pick<UserProgress, 'srs' | 'part5Stats' | 'readingDone' | 'listeningStats'>,
  vocabTotal: number = VOCAB_TARGET,
): AbilityParts {
  const vocab = vocabTotal > 0 ? Math.min(1, stableWordCount(p) / vocabTotal) : 0

  const { answered, correct } = p.part5Stats
  const grammar = answered > 0 ? (correct / answered) * Math.min(1, answered / FULL_SAMPLE) : 0

  const done = Object.values(p.readingDone)
  const best = done.reduce((s, d) => s + d.best, 0)
  const total = done.reduce((s, d) => s + d.total, 0)
  const reading = total > 0 ? (best / total) * Math.min(1, done.length / FULL_READINGS) : 0

  const lAns = p.listeningStats?.answered ?? 0
  const lCor = p.listeningStats?.correct ?? 0
  const listening = lAns > 0 ? (lCor / lAns) * Math.min(1, lAns / FULL_SAMPLE) : 0

  return { vocab, grammar, reading, listening }
}

/** 不看段考上限的原始實力分(0~990) */
export function abilityScore(
  p: Pick<UserProgress, 'srs' | 'part5Stats' | 'readingDone' | 'listeningStats'>,
  vocabTotal?: number,
): number {
  const a = abilityParts(p, vocabTotal)
  const hasListening = (p.listeningStats?.answered ?? 0) > 0
  const ratio = hasListening
    ? 0.25 * a.vocab + 0.2 * a.grammar + 0.25 * a.reading + 0.3 * a.listening
    : 0.4 * a.vocab + 0.3 * a.grammar + 0.3 * a.reading
  return SCORE_FLOOR + SCORE_SPAN * ratio
}

/** 雙科估分（Listening 0~495 + Reading 0~495），加總對齊 estScore */
export function estimateSectionScores(
  p: Pick<UserProgress, 'srs' | 'part5Stats' | 'readingDone' | 'listeningStats' | 'exam' | 'lab'>,
  vocabTotal?: number,
): { listening: number; reading: number; total: number } {
  const total = computeEstScore(p, vocabTotal)
  if (total <= 0) return { listening: 0, reading: 0, total: 0 }
  const a = abilityParts(p, vocabTotal)
  const rUnit = 0.35 * a.vocab + 0.3 * a.grammar + 0.35 * a.reading
  const lUnit = (p.listeningStats?.answered ?? 0) > 0 ? a.listening : rUnit * 0.9
  const reading = clamp(round5(495 * rUnit), 0, 495)
  const listening = clamp(round5(Math.min(495, Math.max(0, total - reading || 495 * lUnit))), 0, 495)
  return { listening, reading, total: Math.min(990, listening + reading) }
}

export function scoreCap(p: Pick<UserProgress, 'exam'>): number {
  return p.exam?.cap ?? DEFAULT_CAP
}

/** 填寫過正式成績後,用「正式成績 − 當時的實力分」校正之後的預估;沒有就是 0 */
function officialAnchor(p: Pick<UserProgress, 'lab'>): { score: number; offset: number } | null {
  const e = p.lab?.exams.filter((x) => x.source === 'official' && x.base !== undefined).at(-1)
  return e ? { score: e.score, offset: e.score - (e.base ?? 0) } : null
}

/** 目前預估分數 = min(實力分, 段考上限),四捨五入到 5 的倍數 */
export function computeEstScore(
  p: Pick<UserProgress, 'srs' | 'part5Stats' | 'readingDone' | 'listeningStats' | 'exam' | 'lab'>,
  vocabTotal?: number,
): number {
  const anchor = officialAnchor(p)
  if (!anchor) return round5(Math.min(abilityScore(p, vocabTotal), scoreCap(p)))
  // 正式考過的分數就是最好的證明,段考上限不能低於它
  const cap = Math.min(990, Math.max(scoreCap(p), anchor.score + CAP_HEADROOM))
  return round5(clamp(abilityScore(p, vocabTotal) + anchor.offset, 0, cap))
}

/** 段考成績換算:答對率扣掉四選一的瞎猜成分 */
export function examScoreFromAccuracy(acc: number): number {
  const p = Math.max(0, (acc - 0.25) / 0.75)
  return round5(SCORE_FLOOR + SCORE_SPAN * p)
}

/** 套用一次段考/模擬考結果:過關才重新估計上限,沒過關只記錄 */
export function applyExam(
  p: UserProgress,
  correct: number,
  total: number,
  today: string,
  sections?: { listeningScore?: number; readingScore?: number },
  maxCap = 990,
): UserProgress {
  const acc = total > 0 ? correct / total : 0
  const passed = acc >= EXAM_PASS_ACC
  const score =
    sections?.listeningScore !== undefined && sections?.readingScore !== undefined
      ? Math.min(990, sections.listeningScore + sections.readingScore)
      : examScoreFromAccuracy(acc)
  const record: ExamRecord = {
    date: today,
    acc: Math.round(acc * 1000) / 1000,
    score,
    passed,
    cap: passed ? Math.max(scoreCap(p), Math.min(maxCap, score + CAP_HEADROOM)) : scoreCap(p),
    count: (p.exam?.count ?? 0) + 1,
    ...(sections?.listeningScore !== undefined ? { listeningScore: sections.listeningScore } : {}),
    ...(sections?.readingScore !== undefined ? { readingScore: sections.readingScore } : {}),
  }
  const next = logExam({ ...p, exam: record }, examFromRecord(record))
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
