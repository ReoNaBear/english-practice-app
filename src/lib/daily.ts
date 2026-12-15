import type { Reading } from '../types'
import { isChapterUnlocked } from '../components/ReadingMap'
import { todayStr } from './storage'

export const DAILY_STEPS = ['vocab', 'listening', 'reading', 'grammar'] as const
export type DailyStep = (typeof DAILY_STEPS)[number]

export const DAILY_LABEL: Record<DailyStep, string> = {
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

const KEY = 'devtoeic_daily'

/** 今天已經走到第幾步(0 起算);超過步數代表全部完成。換日自動歸零。 */
export function loadDailyStep(today: string = todayStr()): number {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { date?: string; step?: number } | null
    if (raw && raw.date === today && typeof raw.step === 'number') return Math.min(raw.step, DAILY_STEPS.length)
  } catch {
    /* 讀不到就從頭開始 */
  }
  return 0
}

export function saveDailyStep(step: number, today: string = todayStr()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ date: today, step }))
  } catch {
    /* 無法儲存時不影響練習 */
  }
}
