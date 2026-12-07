import { describe, expect, it } from 'vitest'
import { isWeak, newSrs, review } from './srs'

const DAY = 24 * 60 * 60 * 1000
const NOW = 1_000_000_000_000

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

describe('review', () => {
  it('ok: first correct gives 1 day, second gives 3 days', () => {
    const s1 = review(newSrs(), 'ok', NOW)
    expect(s1.interval).toBe(1)
    expect(s1.reps).toBe(1)
    expect(s1.due).toBe(NOW + DAY)
    expect(s1.seen).toBe(1)

    const s2 = review(s1, 'ok', NOW)
    expect(s2.interval).toBe(3)
    expect(s2.reps).toBe(2)
    expect(s2.due).toBe(NOW + 3 * DAY)
  })

  it('ok: after the second review interval grows by round(interval * ease) and ease is unchanged', () => {
    let s = newSrs()
    s = review(s, 'ok', NOW) // 1
    s = review(s, 'ok', NOW) // 3
    s = review(s, 'ok', NOW) // round(3 * 2.5) = 8
    expect(s.interval).toBe(8)
    expect(s.ease).toBe(2.5)
    s = review(s, 'ok', NOW) // round(8 * 2.5) = 20
    expect(s.interval).toBe(20)
    expect(s.due).toBe(NOW + 20 * DAY)
    expect(s.seen).toBe(4)
  })

  it('forgot: resets reps and interval, retries in 10 minutes, counts a lapse, lowers ease', () => {
    let s = newSrs()
    s = review(s, 'ok', NOW)
    s = review(s, 'ok', NOW)
    const f = review(s, 'forgot', NOW)
    expect(f.reps).toBe(0)
    expect(f.interval).toBe(0)
    expect(f.due).toBe(NOW + 10 * 60 * 1000)
    expect(f.lapses).toBe(1)
    expect(f.ease).toBeCloseTo(2.3)
    expect(f.seen).toBe(3)
  })

  it('forgot: ease never drops below 1.3', () => {
    let s = { ...newSrs(), ease: 1.35 }
    s = review(s, 'forgot', NOW)
    expect(s.ease).toBe(1.3)
    s = review(s, 'forgot', NOW)
    expect(s.ease).toBe(1.3)
  })

  it('after forgot, the next ok starts the schedule again at 1 day', () => {
    let s = review(newSrs(), 'forgot', NOW)
    s = review(s, 'ok', NOW)
    expect(s.interval).toBe(1)
    expect(s.reps).toBe(1)
  })

  it('easy: first review interval is round(1 * 1.3) = 1, ease +0.15', () => {
    const s = review(newSrs(), 'easy', NOW)
    expect(s.interval).toBe(1)
    expect(s.ease).toBeCloseTo(2.65)
    expect(s.due).toBe(NOW + DAY)
  })

  it('easy: interval is ok-interval multiplied by 1.3', () => {
    let s = newSrs()
    s = review(s, 'ok', NOW)
    s = review(s, 'ok', NOW) // interval 3
    const e = review(s, 'easy', NOW) // ok would be round(3*2.5)=8, easy 8*1.3=10.4 -> 10
    expect(e.interval).toBe(Math.round(8 * 1.3))
    expect(e.ease).toBeCloseTo(2.65)
    expect(e.due).toBe(NOW + e.interval * DAY)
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
