import { describe, expect, it } from 'vitest'
import { defaultProgress } from './storage'
import {
  CAP_HEADROOM, DEFAULT_CAP, QUICK_MAX_CAP, VOCAB_TARGET, abilityScore, applyExam, computeEstScore, daysUntilExam, estimateSectionScores, examScoreFromAccuracy,
} from './score'
import type { SrsState, UserProgress } from '../types'

const stable = (): SrsState => ({ ease: 2.5, interval: 10, reps: 4, due: 0, lapses: 0, seen: 4 })

function strong(): UserProgress {
  const p = defaultProgress()
  for (let i = 0; i < VOCAB_TARGET; i++) p.srs[`vocab_${i}`] = stable()
  p.part5Stats = { answered: 200, correct: 180 }
  p.readingDone = Object.fromEntries(
    Array.from({ length: 30 }, (_, i) => [`r${i}`, { best: 3, total: 3 }]),
  )
  return p
}

describe('預估分數看實力', () => {
  it('什麼都沒練 = 0;只刷 XP 不會漲分', () => {
    const p = { ...defaultProgress(), xp: 99999, level: 40 }
    expect(computeEstScore(p, 215)).toBe(0)
  })

  it('記一個字只會漲一點點,不是一次漲幾十分', () => {
    const p = defaultProgress()
    p.srs.vocab_1 = stable()
    expect(abilityScore(p, 215)).toBeLessThan(3)
  })

  it('文法題數太少時會打折(答 3 題全對不算高分)', () => {
    const p = defaultProgress()
    p.part5Stats = { answered: 3, correct: 3 }
    expect(abilityScore(p, 215)).toBeLessThan(25)
  })

  it('還沒段考:被上限擋在 450', () => {
    const p = strong()
    expect(abilityScore(p, 215)).toBeGreaterThan(800)
    expect(computeEstScore(p, 215)).toBe(DEFAULT_CAP)
  })

  it('高錯誤率的字不算穩定', () => {
    const p = defaultProgress()
    p.srs.a = { ...stable(), seen: 10, lapses: 5 }
    expect(abilityScore(p, 215)).toBe(0)
  })
  it('通過段考後上限可達 990,不再被鎖死在 860', () => {
    const p = strong()
    p.listeningStats = { answered: 200, correct: 190 }
    const r = applyExam(p, 40, 40, '2026-12-07')
    expect(r.exam?.score).toBe(990)
    expect(r.exam?.cap).toBe(990)
    expect(r.estScore).toBeGreaterThan(900)
    const sec = estimateSectionScores(r, 215)
    expect(sec.listening).toBeLessThanOrEqual(495)
    expect(sec.reading).toBeLessThanOrEqual(495)
  })
})

describe('預估分數不灌水', () => {
  it('只背 215 字、每種題目練一點點,全對段考也不會顯示高分', () => {
    const p = defaultProgress()
    for (let i = 0; i < 215; i++) p.srs[`vocab_${i}`] = stable()
    p.part5Stats = { answered: 50, correct: 50 }
    p.listeningStats = { answered: 50, correct: 50 }
    p.readingDone = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`r${i}`, { best: 3, total: 3 }]))
    expect(applyExam(p, 40, 40, '2026-12-22').estScore).toBeLessThan(300)
  })
  it('快速段考的上限有封頂,而且不會把已經解鎖的上限拉低', () => {
    expect(applyExam(strong(), 40, 40, '2026-12-22', undefined, QUICK_MAX_CAP).exam?.cap).toBe(QUICK_MAX_CAP)
    const full = applyExam(strong(), 200, 200, '2026-12-01')
    expect(applyExam(full, 40, 40, '2026-12-22', undefined, QUICK_MAX_CAP).exam?.cap).toBe(990)
  })
})

describe('段考', () => {
  it('換算分數:瞎猜(25%)= 0、全對 = 990', () => {
    expect(examScoreFromAccuracy(0.25)).toBe(0)
    expect(examScoreFromAccuracy(0.1)).toBe(0)
    expect(examScoreFromAccuracy(1)).toBe(990)
  })

  it('通過:重新估計上限並提高預估分數', () => {
    const p = strong()
    const r = applyExam(p, 32, 40, '2026-12-07') // 80%
    expect(r.exam?.passed).toBe(true)
    expect(r.exam?.cap).toBe(r.exam!.score + CAP_HEADROOM)
    expect(r.estScore).toBe(r.exam!.cap)
    expect(r.estScore).toBeGreaterThan(DEFAULT_CAP)
  })

  it('沒通過:上限不變,只記錄', () => {
    const r = applyExam(strong(), 20, 40, '2026-12-07') // 50%
    expect(r.exam?.passed).toBe(false)
    expect(r.exam?.cap).toBe(DEFAULT_CAP)
    expect(r.estScore).toBe(DEFAULT_CAP)
  })

  it('下一次段考的等待天數', () => {
    const none = defaultProgress()
    expect(daysUntilExam(none, '2026-12-07')).toBe(0)
    const failed = applyExam(none, 10, 40, '2026-12-07')
    expect(daysUntilExam(failed, '2026-12-07')).toBe(2)
    expect(daysUntilExam(failed, '2026-12-09')).toBe(0)
    const passed = applyExam(none, 36, 40, '2026-12-07')
    expect(daysUntilExam(passed, '2026-12-13')).toBe(1)
    expect(daysUntilExam(passed, '2026-12-14')).toBe(0)
  })
})
