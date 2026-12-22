import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { pickVocab } from './curriculum'
import { allListening, allPart6, allReading } from './data'
import { dailyPlan, pickDailyListening } from './daily'
import { shuffleQuestion } from './shuffleOptions'
import { newSrs } from './srs'
import { defaultProgress } from './storage'
import type { Vocab } from '../types'

const stage = (n: number): Vocab[] =>
  fs.readdirSync('public/data/vocab').filter((f) => f.startsWith(`stage_${n}_`)).sort()
    .flatMap((f) => JSON.parse(fs.readFileSync(`public/data/vocab/${f}`, 'utf8')) as Vocab[])

describe('選項順序', () => {
  it('打亂後正解內容不變,解析代號跟著更新', () => {
    const q = { options: ['a', 'b', 'c', 'd'], answer_index: 1, explanation_zh: '選 (B),不是 (A)' }
    for (let i = 0; i < 50; i++) {
      const s = shuffleQuestion(q)
      expect(s.options[s.answer_index]).toBe('b')
      const L = (o: string) => 'ABCD'[s.options.indexOf(o)]
      expect(s.explanation_zh).toBe(`選 (${L('b')}),不是 (${L('a')})`)
    }
  })
  it('聽力 Part 3/4、Part 6、閱讀的正解不再集中在 A', () => {
    const qs = [...allListening.filter((s) => s.part >= 3), ...allPart6, ...allReading].flatMap((s) => s.questions as { answer_index: number }[])
    expect(qs.filter((q) => q.answer_index === 0).length / qs.length).toBeLessThan(0.4)
  })
})

describe('新手路線', () => {
  it('發音 → 文法課 → 短文 → 多益題', () => {
    const p = defaultProgress()
    expect(dailyPlan(p)).toEqual(['phonics', 'vocab', 'listening'])
    expect(dailyPlan({ ...p, phonicsDone: 4 })).toEqual(['vocab', 'lesson', 'listening'])
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `gl_${i}`)
    expect(dailyPlan({ ...p, phonicsDone: 4, grammarLessonsDone: ids(4) })).toContain('reading')
    expect(dailyPlan({ ...p, phonicsDone: 4, grammarLessonsDone: ids(12) })).toContain('grammar')
    expect(dailyPlan({ ...p, skipBasics: true })).toContain('grammar')
  })
  it('第一天只出最常用的字,而且都有人工例句', () => {
    const all = [...stage(0), ...stage(1)]
    const out = pickVocab(all, {}, { level: 1, lockedDomain: null, count: 24 })
    expect(out).toHaveLength(24)
    expect(out.every((v) => v.stage === 0 && v.contexts)).toBe(true)
  })
  it('複習很多時仍保留新字', () => {
    const all = stage(0)
    const srs = Object.fromEntries(all.slice(0, 80).map((v) => [v.id, { ...newSrs(), seen: 1, due: 1 }]))
    const out = pickVocab(all, srs, { level: 1, lockedDomain: null, count: 24, maxDue: 50, minNew: 8 })
    expect(out.filter((v) => srs[v.id])).toHaveLength(50)
    expect(out.filter((v) => !srs[v.id])).toHaveLength(8)
  })
  it('每日聽力:新手只出 Part 1/2,連續多天不重複', () => {
    const heard: string[] = []
    for (let d = 0; d < 30; d++) {
      const sets = pickDailyListening(allListening, true, heard)
      expect(sets.map((s) => s.part)).toEqual([1, 2])
      for (const s of sets) { expect(heard).not.toContain(s.id); heard.unshift(s.id) }
    }
    expect(pickDailyListening(allListening, true, heard)).toHaveLength(2)
    expect(pickDailyListening(allListening, false, heard)[1].part).toBeGreaterThanOrEqual(3)
  })
})

describe('字庫品質', () => {
  it('沒有自動套版例句', () => {
    const all = [0, 1, 2, 3, 4].flatMap(stage)
    expect(all.length).toBeGreaterThan(11000)
    const bad = all.filter((v) => /^(Please review the .+ before tomorrow's|Our department plans to .+ the new process|The manager proposed a .+ solution)/.test(v.contexts?.toeic_business.en ?? ''))
    expect(bad).toEqual([])
  })
})
