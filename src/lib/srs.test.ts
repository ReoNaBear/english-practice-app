import { describe, expect, it } from 'vitest'
import { isWeak, newSrs, review } from './srs'

const DAY = 24 * 60 * 60 * 1000
const NOW = 1_000_000_000_000

const REFERENCE: [['ok' | 'easy' | 'forgot', number][], number][] = [
  [[['ok', 0], ['ok', 1], ['ok', 6], ['ok', 20]], 60.26],
  [[['easy', 0], ['ok', 4], ['ok', 30]], 106.27],
  [[['ok', 0], ['forgot', 10], ['ok', 0], ['ok', 2]], 5.98],
  [[['forgot', 0], ['ok', 0], ['ok', 1], ['easy', 5]], 26.05],
]

describe('newSrs', () => {
  it('returns the default initial state', () => {
    expect(newSrs()).toEqual({ ease: 2.5, interval: 0, reps: 0, due: 0, lapses: 0, seen: 0 })
  })

  it('returns a fresh object each call', () => {
    const a = newSrs()
    a.seen = 5
    expect(newSrs().seen).toBe(0)
  })
})

describe('review（FSRS-5）', () => {
  const run = (steps: [grade: 'ok' | 'easy' | 'forgot', afterDays: number][]) => {
    let t = NOW
    return steps.reduce((s, [g, d]) => { t += d * DAY; return review(s, g, t) }, newSrs())
  }

  it('和官方 ts-fsrs 4.7.1 算出來的穩定度一致', () => {
    // 期望值由官方套件以相同順序算出
    for (const [steps, want] of REFERENCE) expect(run(steps).stab! / want, JSON.stringify(steps)).toBeCloseTo(1, 1)
  })

  it('新字答對先隔 1 天,秒懂隔 4 天', () => {
    const ok = run([['ok', 0]])
    expect([ok.interval, ok.reps, ok.seen, ok.due]).toEqual([1, 1, 1, NOW + DAY])
    expect(run([['easy', 0]]).interval).toBe(4)
  })

  it('一直記得,間隔會越拉越長,但最長 180 天', () => {
    let s = newSrs()
    let t = NOW
    const gaps: number[] = []
    for (let i = 0; i < 12; i++) { s = review(s, 'ok', t); gaps.push(s.interval); t = s.due }
    expect(gaps.slice(0, 4)).toEqual([...gaps.slice(0, 4)].sort((a, b) => a - b))
    expect(gaps.at(-1)).toBe(180)
  })

  it('忘了:10 分鐘後再出現、重新累積次數,而且這個字變難', () => {
    const before = run([['ok', 0], ['ok', 1]])
    const f = review(before, 'forgot', NOW + 7 * DAY)
    expect([f.reps, f.interval, f.lapses, f.due]).toEqual([0, 0, 1, NOW + 7 * DAY + 10 * 60 * 1000])
    expect(f.ease).toBeLessThan(before.ease)
    expect(review(f, 'ok', f.due).interval).toBeLessThan(before.interval)
  })

  it('同樣記得,隔越久才複習,之後拉得越長', () => {
    const base = run([['ok', 0], ['ok', 1]])
    expect(review(base, 'ok', NOW + 20 * DAY).interval).toBeGreaterThan(review(base, 'ok', NOW + 3 * DAY).interval)
  })

  it('難度一直在 1.3~3.46 之間', () => {
    let hard = newSrs()
    let easy = newSrs()
    for (let i = 0; i < 30; i++) { hard = review(hard, 'forgot', NOW + i * DAY); easy = review(easy, 'easy', NOW + i * DAY) }
    expect(hard.ease).toBeGreaterThanOrEqual(1.3)
    expect(easy.ease).toBeLessThanOrEqual(3.46)
  })

  it('舊存檔沒有穩定度,用原本的間隔接著算,不會從頭來', () => {
    const old = { ease: 2.5, interval: 20, reps: 4, due: NOW, lapses: 0, seen: 4, lastSeen: NOW - 20 * DAY }
    const s = review(old, 'ok', NOW)
    expect(s.interval).toBeGreaterThan(20)
    expect(s.reps).toBe(5)
  })

  it('does not mutate the input state', () => {
    const s = newSrs()
    review(s, 'ok', NOW)
    review(s, 'forgot', NOW)
    expect(s).toEqual(newSrs())
  })

  it('uses Date.now() when now is omitted', () => {
    const before = Date.now()
    const s = review(newSrs(), 'ok')
    expect(s.due).toBeGreaterThanOrEqual(before + DAY)
  })
})

describe('isWeak', () => {
  it('false when seen < 2 even if all answers were forgotten', () => {
    expect(isWeak({ ...newSrs(), seen: 1, lapses: 1 })).toBe(false)
  })

  it('true when seen >= 2 and lapse rate >= 30%', () => {
    expect(isWeak({ ...newSrs(), seen: 10, lapses: 3 })).toBe(true)
    expect(isWeak({ ...newSrs(), seen: 2, lapses: 1 })).toBe(true)
  })

  it('false when lapse rate is below 30%', () => {
    expect(isWeak({ ...newSrs(), seen: 10, lapses: 2 })).toBe(false)
  })

  it('false for a fresh word', () => {
    expect(isWeak(newSrs())).toBe(false)
  })
})

describe('lastSeen', () => {
  it('每次作答都記錄最近作答時間', () => {
    const t = 1_700_000_000_000
    expect(review(newSrs(), 'ok', t).lastSeen).toBe(t)
    expect(review(newSrs(), 'easy', t).lastSeen).toBe(t)
    expect(review(newSrs(), 'forgot', t).lastSeen).toBe(t)
  })
})
