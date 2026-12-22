import { describe, expect, it } from 'vitest'
import { unfinishedPaths } from './keep'
import { recordQuestion } from './gamify'
import { getLab, logExam } from './lab'
import { weekPlan, weekReport, weekStart } from './plan'
import { abilityScore, computeEstScore } from './score'
import { decodeShareCode, encodeShareCode, parseSave } from './saveCodec'
import { defaultProgress } from './storage'
import { listMistakes } from './weakness'
import { allPart5, questionBank } from './data'
import { whyOptions } from './why'
import type { LabDay, UserProgress } from '../types'

const day = (q: LabDay['q'], words = 0): LabDay => ({ q, ret: [[0, 0], [0, 0], [0, 0], [0, 0]], sec: 600, last: 0, est: 0, words })
const withLab = (lab: Partial<UserProgress['lab'] & object>, more: Partial<UserProgress> = {}): UserProgress =>
  ({ ...defaultProgress(), skipBasics: true, ...more, lab: { ...getLab({}), ...lab } })

describe('每週計畫', () => {
  it('一週從星期一開始', () => {
    expect([weekStart('2026-12-22'), weekStart('2026-12-21'), weekStart('2026-12-27')]).toEqual(['2026-12-21', '2026-12-21', '2026-12-21'])
  })
  it('考試越近,每週份量越多,最後四週加模擬考', () => {
    const far = weekPlan(withLab({ examDate: '2027-12-31' }), '2026-12-22')
    const near = weekPlan(withLab({ examDate: '2027-01-15' }), '2026-12-22')
    const q = (p: typeof far) => p.goals.filter((g) => g.unit === '題').reduce((s, g) => s + g.goal, 0)
    expect(q(near)).toBeGreaterThan(q(far))
    expect([far, near].map((p) => p.goals.some((g) => g.key === 'mock'))).toEqual([false, true])
    expect(near.daysLeft).toBe(24)
  })
  it('考試日過了就當作沒填;做過的會扣掉,剩下的平均分到每天', () => {
    const p = weekPlan(withLab({ examDate: '2026-12-01', days: { '2026-12-21': day({ listening: [10, 20] }) } }), '2026-12-22')
    expect(p.daysLeft).toBeNull()
    const l = p.goals.find((g) => g.key === 'listening')!
    expect(l.done).toBe(20)
    expect(l.today).toBe(Math.ceil((l.goal - 20) / 6))
  })
  it('題數夠才比較兩週', () => {
    const days = { '2026-12-15': day({ listening: [10, 20], grammar: [1, 2] }), '2026-12-22': day({ listening: [16, 20], grammar: [2, 2] }) }
    const r = weekReport(withLab({ days }), '2026-12-22')
    expect(r.changes).toEqual([{ label: '聽力', from: 50, to: 80 }])
    expect(r.focus?.label).toBe('聽力')
  })
})

describe('正式成績校正', () => {
  const p = { ...defaultProgress(), part5Stats: { answered: 200, correct: 100 } }
  it('填寫後預估就等於正式成績,之後進步照樣往上加', () => {
    const base = Math.round(abilityScore(p))
    const after = logExam(p, { date: '2026-12-20', score: 600, source: 'official', base })
    expect(Math.abs(computeEstScore(after) - 600)).toBeLessThanOrEqual(5)
    expect(computeEstScore({ ...after, part5Stats: { answered: 200, correct: 130 } })).toBeGreaterThan(computeEstScore(after))
  })
  it('沒有填寫當時實力的舊成績不影響預估', () => {
    expect(computeEstScore(logExam(p, { date: '2020-01-01', score: 900, source: 'official' }))).toBe(computeEstScore(p))
  })
})

describe('錯題原因', () => {
  const q = questionBank().find((x) => x.part === 7)!
  it('記在錯題上,題目補起來後一起移除,存檔碼帶得走', () => {
    const wrong = { ...recordQuestion(defaultProgress(), q, false), wrongWhy: { [q.id]: 'vocab' as const } }
    expect(listMistakes(wrong, [], allPart5, questionBank())[0].why).toBe('vocab')
    const back = parseSave(decodeShareCode(encodeShareCode(wrong)))
    expect(back.ok && back.progress.wrongWhy).toEqual({ [q.id]: 'vocab' })
    expect(recordQuestion(wrong, q, true).wrongWhy).toEqual({})
  })
  it('有音檔的題目才問有沒有聽清楚', () => {
    expect(whyOptions(true)).toContain('listen')
    expect(whyOptions(false)).not.toContain('listen')
  })
})

it('字體大小跟著存檔走,亂填的會被擋下', () => {
  const p = defaultProgress()
  const ok = parseSave({ ...p, settings: { ...p.settings, fontSize: 'xl' } })
  expect(ok.ok && ok.progress.settings.fontSize).toBe('xl')
  expect(parseSave({ ...p, settings: { ...p.settings, fontSize: 'huge' } }).ok).toBe(false)
})

it('沒有做到一半的練習時,選單不標示', () => {
  expect(unfinishedPaths().size).toBe(0)
})
