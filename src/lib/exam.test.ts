import { describe, expect, it } from 'vitest'
import { allListening, allPart5, allPart6, allReading, allVocab, anchors, questionBank } from './data'
import { buildAnchorExam, buildExam, buildMockExam, scoreMockExam } from './exam'

describe('exam & mock exam', () => {
  it('buildExam produces 40 items (20 grammar + 20 vocab)', () => {
    const items = buildExam(allPart5, allVocab, () => 0.5)
    expect(items).toHaveLength(40)
    expect(items.filter((x) => x.kind === 'grammar')).toHaveLength(20)
    expect(items.filter((x) => x.kind === 'vocab')).toHaveLength(20)
  })

  it('buildMockExam full mode builds up to 200 items across Listening & Reading', () => {
    const mock = buildMockExam(
      { listening: allListening, part5: allPart5, part6: allPart6, reading: allReading },
      'full',
      () => 0.5,
    )
    expect(mock.listening.length).toBeGreaterThan(0)
    expect(mock.listening.length).toBeLessThanOrEqual(100)
    expect(mock.reading.length).toBeGreaterThan(0)
    expect(mock.reading.length).toBeLessThanOrEqual(100)
    const n = (part: number) => mock.listening.filter((q) => q.part === part).length
    expect([n(1), n(2), n(3), n(4)]).toEqual([6, 25, 39, 30])
    expect(mock.reading).toHaveLength(100)
    expect(mock.reading.some((q) => q.part === 6)).toBe(true)
  })

  it('scoreMockExam maps accuracy to 5..495 per section and 10..990 total', () => {
    const perfect = scoreMockExam(100, 100, 100, 100)
    expect(perfect).toEqual({ listeningScore: 495, readingScore: 495, total: 990 })

    const floor = scoreMockExam(0, 100, 10, 100)
    expect(floor).toEqual({ listeningScore: 0, readingScore: 0, total: 0 })
  })

  const data = { listening: allListening, part5: allPart5, part6: allPart6, reading: allReading }
  const level = new Map([...allListening, ...allPart5, ...allPart6, ...allReading].map((x) => [x.id, x.difficulty]))

  it('連續考兩回全真模考不會抽到重複的題組', () => {
    for (let t = 0; t < 20; t++) {
      const seen: Record<string, number> = {}
      for (let round = 1; round <= 2; round++) {
        const m = buildMockExam(data, 'full', Math.random, seen)
        expect([m.listening.length, m.reading.length]).toEqual([100, 100])
        expect(m.repeated).toBe(0)
        for (const q of [...m.listening, ...m.reading]) seen[q.setId] = round
      }
    }
  })

  it('難易比例固定,每回的文法都有 9 題難題', () => {
    for (let i = 0; i < 5; i++) {
      const p5 = buildMockExam(data, 'full').reading.filter((q) => q.part === 5)
      expect(p5.filter((q) => level.get(q.id)! >= 4)).toHaveLength(9)
      expect(p5.filter((q) => level.get(q.id)! <= 2)).toHaveLength(9)
    }
  })

  it('全部都做過時,先抽最久以前做的', () => {
    const seen = Object.fromEntries(allPart5.map((q, i) => [q.id, i % 2 ? 200 : 100]))
    const p5 = buildMockExam(data, 'half', Math.random, seen).reading.filter((q) => q.part === 5)
    expect(p5.every((q) => seen[q.id] === 100)).toBe(true)
  })

  it('量尺兩卷各 100 題,不在平常的題庫裡', () => {
    const used = new Set([...questionBank().map((q) => q.id), ...allPart5.map((q) => q.id)])
    for (const form of ['A', 'B'] as const) {
      const m = buildAnchorExam(anchors[form])
      expect([m.listening.length, m.reading.length]).toEqual([50, 50])
      expect([...m.listening, ...m.reading].some((q) => used.has(q.id))).toBe(false)
    }
  })
})
