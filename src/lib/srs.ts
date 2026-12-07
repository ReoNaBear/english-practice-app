import type { SrsState } from '../types'

const DAY_MS = 24 * 60 * 60 * 1000
const FORGOT_RETRY_MS = 10 * 60 * 1000
const EASE_MIN = 1.3
const EASE_DEFAULT = 2.5

export type Grade = 'easy' | 'ok' | 'forgot'

/** 新單字的初始 SRS 狀態 */
export function newSrs(): SrsState {
  return { ease: EASE_DEFAULT, interval: 0, reps: 0, due: 0, lapses: 0, seen: 0 }
}

/**
 * 簡化 SM-2 排程。
 * - forgot: reps 歸零、10 分鐘後再現、lapses+1、ease 降低 (下限 1.3)
 * - ok: 第 1 次 1 天、第 2 次 3 天、之後 round(interval * ease)，ease 不變
 * - easy: 同 ok 的間隔再乘 1.3，ease +0.15
 * 每次作答 seen+1。
 */
export function review(s: SrsState, grade: Grade, now: number = Date.now()): SrsState {
  const seen = s.seen + 1

  if (grade === 'forgot') {
    return {
      ...s,
      reps: 0,
      interval: 0,
      due: now + FORGOT_RETRY_MS,
      lapses: s.lapses + 1,
      ease: Math.max(EASE_MIN, s.ease - 0.2),
      seen,
      lastSeen: now,
    }
  }

  const reps = s.reps + 1
  let interval: number
  if (reps === 1) interval = 1
  else if (reps === 2) interval = 3
  else interval = Math.round(s.interval * s.ease)

  let ease = s.ease
  if (grade === 'easy') {
    interval = Math.round(interval * 1.3)
    ease = s.ease + 0.15
  }

  return { ...s, reps, interval, due: now + interval * DAY_MS, ease, seen, lastSeen: now }
}

/** 高錯誤率字：至少作答 2 次且忘記率 >= 30% */
export function isWeak(s: SrsState): boolean {
  return s.seen >= 2 && s.lapses / s.seen >= 0.3
}
