import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import { OUTPUT_KINDS, OUTPUT_TASKS } from '../data/output_tasks'
import paraphrase from '../data/paraphrase.json'
import { NOISE_FILES, rateFor } from './ambience'
import { questionBank } from './data'
import { finishOutput, usesWord, wordCount, writingHints } from './output'
import { decodeShareCode, encodeShareCode, exportToJson, parseSave } from './saveCodec'
import { defaultProgress } from './storage'
import { buildDrill } from './weakness'

describe('口說與寫作', () => {
  it('題目 id 不重複、圖片都在，寫作範例自己也通過檢查', () => {
    expect(new Set(OUTPUT_TASKS.map((t) => t.id)).size).toBe(OUTPUT_TASKS.length)
    for (const t of OUTPUT_TASKS) {
      if (t.image) expect(fs.existsSync(`public/${t.image}`), t.id).toBe(true)
      if (t.kind === 'aloud') expect(t.sample).toBe(t.prompt)
      if (OUTPUT_KINDS[t.kind].mode === 'write') expect(writingHints(t.sample, t, OUTPUT_KINDS[t.kind].minWords), t.id).toEqual([])
    }
  })
  it('算字數，也認得規則變化', () => {
    expect(wordCount("I don't know. It's 10 a.m.")).toBe(7)
    expect(usesWord('She is writing.', 'write')).toBe(true)
    expect(usesWord('He pushes it.', 'push')).toBe(true)
    expect(usesWord('He is a human.', 'man')).toBe(false)
  })
  it('指出大小寫、標點、重複和漏用的字', () => {
    const h = writingHints('the the man is here and i sit', { kind: 'sentence', words: ['bench'] }, 20)
    expect(h).toHaveLength(6)
  })
  it('完成會算進今天的練習，不影響答題正確率，備份也帶得走', () => {
    const p = finishOutput(finishOutput(defaultProgress(), 'out_01'), 'out_01')
    expect(p.outputDone).toEqual({ out_01: 2 })
    expect(Object.values(p.heatmap)).toEqual([2])
    expect(p.part5Stats.answered).toBe(0)
    expect(parseSave(JSON.parse(exportToJson(p)))).toMatchObject({ ok: true, progress: { outputDone: { out_01: 2 } } })
    const seen = { ...p, seenSets: { pp_003: 20000, l3_001: 20000 } }
    expect(parseSave(decodeShareCode(encodeShareCode(seen)))).toMatchObject({ ok: true, progress: { outputDone: { out_01: 2 }, seenSets: { pp_003: expect.any(Number) } } })
  })
})

describe('同義詞替換', () => {
  it('題目完整，正解不能靠最長或固定位置猜', () => {
    for (const q of paraphrase) {
      expect(q.text).toContain(q.phrase)
      expect(new Set(q.options).size, q.id).toBe(4)
    }
    for (const i of [0, 1, 2, 3]) expect(paraphrase.filter((q) => q.answer_index === i).length).toBeLessThan(paraphrase.length * 0.4)
  })
  it('沒做過的先出，答錯的優先', () => {
    const p = defaultProgress()
    p.seenSets = Object.fromEntries(paraphrase.slice(0, 70).map((q) => [q.id, 1]))
    p.wrongItems = { pp_001: 2 }
    const ids = buildDrill({ kind: 'type', key: 'paraphrase', label: '', errorRate: 0, total: 0 }, { allVocab: [], allPart5: [], allQuestions: questionBank(), progress: p, count: 11 })
      .map((i) => (i.kind === 'q' ? i.question.id : ''))
    expect(ids.sort()).toEqual(['pp_001', ...paraphrase.slice(70).map((q) => q.id)])
  })
})

describe('聽力環境', () => {
  it('背景音檔都在', () => expect(NOISE_FILES.every((f) => fs.existsSync(`public/${f}`))).toBe(true))
  it('每題不同的語速：同一題固定，整批有五種', () => {
    const sets = Array.from({ length: 30 }, (_, i) => ({ id: `l3_${String(i + 1).padStart(3, '0')}`, part: 3 as const }))
    expect(rateFor(0.85, sets[0])).toBe(0.85)
    expect(rateFor('mix', sets[4])).toBe(rateFor('mix', sets[4]))
    expect(new Set(sets.map((s) => rateFor('mix', s))).size).toBe(5)
  })
})
