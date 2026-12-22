import { describe, expect, it } from 'vitest'
import type { Part5Question, UserProgress, Vocab } from '../types'
import { defaultProgress } from './storage'
import { buildDrill, topWeaknesses, type DrillItem } from './weakness'

function base(overrides: Partial<UserProgress> = {}): UserProgress {
  return { ...defaultProgress(), ...overrides }
}

function p5(id: string, tested: string, domains: Part5Question['domains'] = ['TOEIC_Core']): Part5Question {
  return {
    id,
    sentence: 'The ____ is ready.',
    options: ['a', 'b', 'c', 'd'],
    answer_index: 0,
    tested,
    explanation_zh: '',
    domains,
    difficulty: 2,
  }
}

function vocab(id: string, domains: Vocab['domains']): Vocab {
  return {
    id,
    word: id,
    phonetic: '',
    part_of_speech: 'n.',
    meaning_zh: '',
    domains,
    phase: 1,
    difficulty: 1,
    contexts: {
      toeic_business: { en: '', zh: '' },
      workplace_pro: { en: '', zh: '' },
      local_usage: { us_local: '', uk_local: '', slang_note_zh: '' },
    },
  }
}

/** 固定回傳 0 的 rng:排序平手時結果確定 */
const zeroRng = () => 0

describe('topWeaknesses', () => {
  it('忽略樣本不足(total<5)的領域與題型', () => {
    const p = base({
      domainStats: {
        ...defaultProgress().domainStats,
        Software_Dev: { right: 0, total: 4 },
        Hardware_Mfg: { right: 0, total: 5 },
      },
      typeStats: { 'tested:x': { right: 0, total: 4 } },
    })
    const r = topWeaknesses(p)
    expect(r.map((w) => w.key)).toEqual(['Hardware_Mfg'])
  })

  it('合併領域與題型,依錯誤率由高到低排序,預設取前 3', () => {
    const p = base({
      domainStats: {
        ...defaultProgress().domainStats,
        TOEIC_Core: { right: 9, total: 10 }, // 10%
        Software_Dev: { right: 5, total: 10 }, // 50%
        Hardware_Mfg: { right: 3, total: 10 }, // 70%
        Cyber_CS: { right: 0, total: 10 }, // 100%
      },
      typeStats: {
        詞性判斷: { right: 3, total: 10 }, // 70%
        '介系詞': { right: 6, total: 8 }, // 25%
      },
    })
    const r = topWeaknesses(p)
    expect(r).toHaveLength(3)
    expect(r[0]).toEqual({ kind: 'domain', key: 'Cyber_CS', label: '資安資工', errorRate: 1, total: 10 })
    expect(r[1].errorRate).toBeCloseTo(0.7)
    expect(r[2].errorRate).toBeCloseTo(0.7)
  })

  it('領域使用中文 label,題型 label 為鍵值', () => {
    const p = base({
      domainStats: { ...defaultProgress().domainStats, BioTech: { right: 1, total: 5 } },
      typeStats: { 'tested:詞性': { right: 0, total: 5 } },
    })
    const r = topWeaknesses(p, 5)
    const bio = r.find((w) => w.key === 'BioTech')
    const type = r.find((w) => w.kind === 'type')
    expect(bio?.label).toBe('生物科技')
    expect(bio?.kind).toBe('domain')
    expect(type?.label).toBe('tested:詞性')
    expect(type?.errorRate).toBe(1)
  })

  it('n 可指定數量;沒有樣本充足的項目時回傳空陣列', () => {
    expect(topWeaknesses(base())).toEqual([])
    const p = base({ typeStats: { a: { right: 0, total: 5 }, b: { right: 1, total: 5 } } })
    expect(topWeaknesses(p, 1)).toHaveLength(1)
    expect(topWeaknesses(p, 0)).toEqual([])
  })
})

describe('buildDrill', () => {
  const allPart5 = [
    p5('p5_a', '詞性:名詞', ['Software_Dev']),
    p5('p5_b', '詞性:名詞', ['Software_Dev']),
    p5('p5_c', '時態', ['TOEIC_Core']),
    p5('p5_d', '詞性:名詞', ['Software_Dev']),
  ]
  const allVocab = [vocab('vocab_1', ['Software_Dev']), vocab('vocab_2', ['TOEIC_Core'])]

  it('domain:優先取 wrongItems 次數高的題目,且只含該領域', () => {
    const progress = base({ wrongItems: { p5_d: 3, vocab_1: 1 } })
    const r = buildDrill(
      { kind: 'domain', key: 'Software_Dev', label: '軟體開發', errorRate: 0.5, total: 10 },
      { allVocab, allPart5, progress, count: 2, rng: zeroRng },
    )
    const ids = r.map((x) => (x.kind === 'vocab' ? x.vocab.id : x.question.id)).sort()
    expect(ids).toEqual(['p5_d', 'vocab_1'])
  })

  it('domain:未熟練單字(無 SRS 紀錄)會被納入,且不含其他領域', () => {
    const r = buildDrill(
      { kind: 'domain', key: 'Software_Dev', label: '軟體開發', errorRate: 0.5, total: 10 },
      { allVocab, allPart5, progress: base(), count: 10, rng: zeroRng },
    )
    expect(r.some((x) => x.kind === 'vocab' && x.vocab.id === 'vocab_1')).toBe(true)
    expect(r.some((x) => x.kind === 'vocab' && x.vocab.id === 'vocab_2')).toBe(false)
    expect(r.filter((x) => x.kind === 'p5').every((x) => x.kind === 'p5' && x.question.domains.includes('Software_Dev'))).toBe(true)
  })

  it('type:只回傳該 tested 的 Part5 題', () => {
    const r = buildDrill(
      { kind: 'type', key: '詞性:名詞', label: '詞性:名詞', errorRate: 0.4, total: 10 },
      { allVocab, allPart5, progress: base(), count: 10, rng: zeroRng },
    )
    expect(r.every((x) => x.kind === 'p5' && x.question.tested === '詞性:名詞')).toBe(true)
    expect(r).toHaveLength(3)
  })

  it('count 限制題數(預設 10)', () => {
    const many = Array.from({ length: 15 }, (_, i) => p5(`p5_x${i}`, '時態'))
    const weak = { kind: 'type' as const, key: '時態', label: '時態', errorRate: 0.4, total: 10 }
    expect(buildDrill(weak, { allVocab: [], allPart5: many, progress: base(), rng: zeroRng })).toHaveLength(10)
    expect(buildDrill(weak, { allVocab: [], allPart5: many, progress: base(), count: 4, rng: zeroRng })).toHaveLength(4)
  })

  it('題目不足時回傳現有全部,不會補假題', () => {
    const r = buildDrill(
      { kind: 'type', key: '不存在', label: '不存在', errorRate: 1, total: 5 },
      { allVocab, allPart5, progress: base(), rng: zeroRng },
    )
    expect(r).toEqual([])
  })

  it('不修改輸入的題庫陣列', () => {
    const before = JSON.stringify(allPart5)
    buildDrill(
      { kind: 'domain', key: 'Software_Dev', label: '軟體開發', errorRate: 0.5, total: 10 },
      { allVocab, allPart5, progress: base(), rng: Math.random },
    )
    expect(JSON.stringify(allPart5)).toBe(before)
  })

  it('回傳項目的種類標記正確', () => {
    const r: DrillItem[] = buildDrill(
      { kind: 'domain', key: 'TOEIC_Core', label: '多益核心', errorRate: 0.5, total: 10 },
      { allVocab, allPart5, progress: base(), rng: zeroRng },
    )
    for (const x of r) expect(['p5', 'vocab']).toContain(x.kind)
  })
})
