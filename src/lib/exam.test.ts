import { describe, expect, it } from 'vitest'
import { allListening, allPart5, allPart6, allReading, allVocab } from './data'
import { buildExam, buildMockExam, scoreMockExam } from './exam'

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
    expect(mock.listening.some((q) => q.part === 1)).toBe(true)
    expect(mock.reading.some((q) => q.part === 6)).toBe(true)
  })

  it('scoreMockExam maps accuracy to 5..495 per section and 10..990 total', () => {
    const perfect = scoreMockExam(100, 100, 100, 100)
    expect(perfect).toEqual({ listeningScore: 495, readingScore: 495, total: 990 })

    const floor = scoreMockExam(0, 100, 10, 100)
    expect(floor).toEqual({ listeningScore: 5, readingScore: 5, total: 10 })
  })
})
