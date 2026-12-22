import type { ListeningSet, Reading, UserProgress } from '../types'
import { isChapterUnlocked } from '../components/ReadingMap'
import { todayStr } from './storage'

export type DailyStep = 'phonics' | 'vocab' | 'lesson' | 'listening' | 'reading' | 'grammar'
export const PHONICS_LESSONS = 4
const GRAMMAR_LESSON_COUNT = 12
/** 上完幾個文法單元後開始加入短文閱讀 */
const READING_AFTER_LESSONS = 4

type PlanInput = Pick<UserProgress, 'phonicsDone' | 'grammarLessonsDone' | 'part5Stats' | 'skipBasics'>

/** 還在打基礎:發音課或文法課沒上完。已經做過很多 Part 5 或表示有基礎的人不用回頭上 */
export function isBeginner(p: PlanInput): boolean {
  if (p.skipBasics || p.part5Stats.answered >= 100) return false
  return (p.phonicsDone ?? 0) < PHONICS_LESSONS || (p.grammarLessonsDone?.length ?? 0) < GRAMMAR_LESSON_COUNT
}

/** 今天的任務安排:發音 → 基礎單字與文法課 → 短文 → 多益題 */
export function dailyPlan(p: PlanInput): DailyStep[] {
  if (!isBeginner(p)) return ['vocab', 'listening', 'reading', 'grammar']
  if ((p.phonicsDone ?? 0) < PHONICS_LESSONS) return ['phonics', 'vocab', 'listening']
  if ((p.grammarLessonsDone?.length ?? 0) < READING_AFTER_LESSONS) return ['vocab', 'lesson', 'listening']
  return ['vocab', 'lesson', 'listening', 'reading']
}

export const DAILY_LABEL: Record<DailyStep, string> = {
  phonics: '發音課',
  lesson: '文法課 1 單元',
  vocab: '單字翻卡',
  listening: '聽力(2 組)',
  reading: '閱讀',
  grammar: '文法',
}

type DoneMap = Record<string, { best: number; total: number }>

/**
 * 今天的閱讀:優先挑「已開放、還沒完成」的最前面一關;全部完成就輪流複習。
 * 沒有任何閱讀資料時回傳 null。
 */
export function pickDailyReading(readings: Reading[], readingDone: DoneMap, today: string = todayStr()): Reading | null {
  if (readings.length === 0) return null
  const sorted = [...readings].sort((a, b) => a.chapter - b.chapter || a.id.localeCompare(b.id))
  const open = sorted.filter((r) => isChapterUnlocked(r.chapter, readings, readingDone))
  const fresh = open.find((r) => !readingDone[r.id])
  if (fresh) return fresh
  const seed = Number(today.replace(/-/g, '')) || 0
  return open[seed % open.length] ?? sorted[0]
}

const HEARD_KEY = 'devtoeic_daily_heard'

/** 今天的聽力:避開最近練過的;打基礎時只出 Part 1/2,之後 Part 2 配 Part 3/4 */
export function pickDailyListening(all: ListeningSet[], beginner: boolean, heard: string[], rng: () => number = Math.random): ListeningSet[] {
  const pickFrom = (parts: number[]): ListeningSet[] => {
    const pool = all.filter((s) => parts.includes(s.part))
    const fresh = pool.filter((s) => !heard.includes(s.id))
    // 全部聽過就從最久以前聽的開始(heard 最新的在最前面)
    if (fresh.length === 0) return [...pool].sort((a, b) => heard.indexOf(b.id) - heard.indexOf(a.id)).slice(0, 1)
    const easiest = Math.min(...fresh.map((s) => s.difficulty))
    const c = beginner ? fresh.filter((s) => s.difficulty === easiest) : fresh
    return [c[Math.min(c.length - 1, Math.floor(rng() * c.length))]]
  }
  return beginner ? [...pickFrom([1]), ...pickFrom([2])] : [...pickFrom([1, 2]), ...pickFrom([3, 4])]
}

export const LISTENING_ROUND = 10
/** 自由練習的順序:沒聽過的先(由易到難),都聽過了就從最久以前聽的開始 */
export function orderListening(sets: ListeningSet[], heard: string[], rng: () => number = Math.random): ListeningSet[] {
  return sets
    .map((s) => ({ s, at: heard.indexOf(s.id), r: rng() }))
    .sort((a, b) => (a.at < 0 && b.at < 0 ? a.s.difficulty - b.s.difficulty || a.r - b.r : a.at < 0 ? -1 : b.at < 0 ? 1 : b.at - a.at))
    .map((x) => x.s)
}

export function loadHeard(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HEARD_KEY) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function pushHeard(id: string): void {
  try {
    localStorage.setItem(HEARD_KEY, JSON.stringify([id, ...loadHeard().filter((x) => x !== id)]))
  } catch {
    /* 無法儲存時不影響練習 */
  }
}

const KEY = 'devtoeic_daily'

/** 今天已經走到第幾步與今天的安排;換日或沒有紀錄時回傳 null。安排當天固定,上完課才不會中途變動。 */
export function loadDaily(today: string = todayStr()): { step: number; plan: DailyStep[] } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { date?: string; step?: number; plan?: DailyStep[] } | null
    if (raw && raw.date === today && typeof raw.step === 'number' && Array.isArray(raw.plan)) {
      return { step: Math.min(raw.step, raw.plan.length), plan: raw.plan }
    }
  } catch {
    /* 讀不到就從頭開始 */
  }
  return null
}

export function saveDaily(step: number, plan: DailyStep[], today: string = todayStr()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ date: today, step, plan }))
  } catch {
    /* 無法儲存時不影響練習 */
  }
}
