import { describe, expect, it } from 'vitest'
import { paceState } from './PaceTimer'

describe('paceState', () => {
  it('未超過 limit 為 ok', () => {
    expect(paceState(0, 45)).toBe('ok')
    expect(paceState(44, 45)).toBe('ok')
  })

  it('恰好等於 limit 仍為 ok(嚴格大於才算超時)', () => {
    expect(paceState(45, 45)).toBe('ok')
  })

  it('超過 limit 為 over', () => {
    expect(paceState(46, 45)).toBe('over')
    expect(paceState(300, 45)).toBe('over')
  })

  it('預設 limit 行為可由自訂 limit 驗證', () => {
    expect(paceState(10, 5)).toBe('over')
    expect(paceState(5, 5)).toBe('ok')
  })
})
