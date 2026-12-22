import { describe, expect, it } from 'vitest'
import { examFromRecord, getLab, insights, lastDays, logExam, logRecall, mergeLab, newWordFactor, skillOf, toCsv, weekly } from './lab'
import { recordAnswer } from './gamify'
import { decodeShareCode, encodeShareCode, parseSave } from './saveCodec'
import { newSrs } from './srs'
import { defaultProgress } from './storage'
import type { LabDay, UserProgress } from '../types'

const at = (d: number, h = 9, m = 0) => new Date(2026, 11, d, h, m)
const answer = (p: UserProgress, itemId: string, correct: boolean, now: Date) => recordAnswer(p, { itemId, correct, domains: [], combo: 0 }, now)
const day = (ret: [number, number], extra: Partial<LabDay> = {}): LabDay => ({ q: {}, ret: [ret, [0, 0], [0, 0], [0, 0]], sec: 600, last: 1, est: 300, words: 50, ...extra })

describe('學習實驗紀錄', () => {
  it('題目 id 對應到正確的題型', () => {
    expect([skillOf('l3_005_q1'), skillOf('p5_080'), skillOf('p6_009_1'), skillOf('read_ch1_01:q1'), skillOf('vocab_0001'), skillOf(undefined)])
      .toEqual(['listening', 'grammar', 'part6', 'reading', null, null])
  })

  it('作答會記下題型答對率與學習時間,離開太久不算進去', () => {
    let p = answer(defaultProgress(), 'p5_080', true, at(10, 9, 0))
    p = answer(p, 'p5_081', false, at(10, 9, 1))
    p = answer(p, 'l1_005_q1', true, at(10, 14, 0))
    const d = getLab(p).days['2026-12-10']
    expect(d.q).toEqual({ grammar: [1, 2], listening: [1, 1] })
    expect(d.sec).toBe(15 + 60 + 15)
  })

  it('記得率只算隔了大半天以上、之前答對過的字', () => {
    const p = defaultProgress()
    const now = at(20)
    const s = (days: number, reps = 1) => ({ ...newSrs(), reps, seen: 1, lastSeen: now.getTime() - days * 86_400_000 })
    expect(logRecall(p, s(0.1), true, now)).toBe(p)
    expect(logRecall(p, s(5, 0), true, now)).toBe(p)
    expect(getLab(logRecall(p, s(5), false, now)).days['2026-12-20'].ret).toEqual([[0, 0], [0, 1], [0, 0], [0, 0]])
    // 從 QR 還原的字沒有 lastSeen
    const restored = { ...newSrs(), reps: 3, interval: 12, due: now.getTime(), seen: 3 }
    expect(getLab(logRecall(p, restored, true, now)).days['2026-12-20'].ret[2]).toEqual([1, 1])
  })

  it('依記得率調整新字量,資料不夠就不動', () => {
    const f = (r: number, t: number) => newWordFactor({ ...getLab({}), days: { '2026-12-20': day([r, t]) } }, '2026-12-21')
    expect([f(5, 10), f(20, 40), f(30, 40), f(35, 40), f(39, 40)]).toEqual([1, 0.5, 0.75, 1, 1.25])
  })

  it('每週統計與期間邊界正確', () => {
    const lab = { ...getLab({}), days: { '2026-12-14': day([1, 1]), '2026-12-15': day([1, 2]), '2026-12-21': day([2, 2], { est: 420 }) } }
    const [a, b] = weekly(lab, 2, '2026-12-21')
    expect([a.sum.activeDays, b.sum.activeDays, b.sum.est, b.from]).toEqual([1, 2, 420, '2026-12-15'])
    expect(lastDays(lab, 7, '2026-12-21').recall).toEqual({ right: 3, total: 4 })
  })

  it('正式成績會和當時的預估比較', () => {
    const p = logExam({ ...defaultProgress(), lab: { ...getLab({}), days: { '2026-12-20': day([0, 0], { est: 500 }) } } }, { date: '2026-12-21', score: 400, source: 'official' })
    expect(insights(getLab(p), '2026-12-21').join()).toContain('估得太高')
    expect(examFromRecord({ date: '2026-12-01', acc: 0.5, score: 400, passed: false, cap: 400, count: 1 })).toEqual({ date: '2026-12-01', score: 400, source: 'app' })
  })

  it('題數太少的差距不會說成進步', () => {
    const lab = (k: number) => ({ ...getLab({}), days: { '2026-11-01': day([0, 0], { q: { grammar: [6 * k, 10 * k] } }), '2026-12-20': day([0, 0], { q: { grammar: [7 * k, 10 * k] } }) } })
    expect(insights(lab(3), '2026-12-21').join()).not.toContain('比前四週')
    expect(insights(lab(40), '2026-12-21').join()).toContain('進步 10 個百分點')
  })

  it('存檔碼只帶最近 30 天,合併回來不會少掉舊紀錄;備份檔保留全部', () => {
    const days = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`2026-${i < 20 ? '10' : '11'}-${String((i % 20) + 1).padStart(2, '0')}`, day([1, 1])]))
    const p = { ...defaultProgress(), lab: { ...getLab({}), days, notes: { '2026-10-01': '開始實驗' } } }
    const r = parseSave(decodeShareCode(encodeShareCode(p)))
    if (!r.ok) throw new Error(r.error)
    expect(Object.keys(r.progress.lab!.days)).toHaveLength(30)
    expect(Object.keys(mergeLab(p.lab, r.progress.lab)!.days)).toHaveLength(40)
    const full = parseSave(JSON.parse(JSON.stringify(p)))
    expect(full.ok && full.progress.lab).toEqual(p.lab)
    expect(parseSave({ ...p, lab: { ...p.lab, days: { x: { sec: 'a' } } } }).ok).toBe(false)
  })

  it('CSV 欄數一致,筆記不會被當成公式', () => {
    const csv = toCsv({ ...getLab({}), days: { '2026-12-20': day([1, 2]) }, notes: { '2026-12-21': '=1+1 "好"' } })
    const rows = csv.trim().split('\r\n')
    expect(new Set(rows.map((r) => r.split(',').length)).size).toBe(1)
    expect(rows[2]).toContain(`"'=1+1 ""好"""`)
  })
})
