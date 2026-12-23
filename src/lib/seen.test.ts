import { describe, expect, it } from 'vitest'
import { anchorStatus } from './anchor'
import { recordAnswer } from './gamify'
import { decodeShareCode, encodeShareCode, parseSave } from './saveCodec'
import { dayNumber, seenMap } from './seen'
import { defaultProgress } from './storage'

const now = new Date('2026-12-23T04:00:00Z')

describe('做過的題組', () => {
  it('作答時記住題組與日期,單字不記', () => {
    let p = defaultProgress()
    for (const id of ['l3_005_q2', 'read_ch4_01:q1', 'p5_455', 'vocab_0001']) p = recordAnswer(p, { correct: true, domains: [], combo: 0, itemId: id }, now)
    const d = dayNumber(now)
    expect(p.seenSets).toEqual({ l3_005: d, read_ch4_01: d, p5_455: d })
  })

  it('舊存檔沒有這個欄位時,從完成紀錄和錯題推回來', () => {
    const p = { ...defaultProgress(), readingDone: { read_ch1_01: { best: 1, total: 2 } }, wrongItems: { p6_009_q1: 1 } }
    expect(seenMap(p)).toEqual({ read_ch1_01: 1, p6_009: 1 })
  })

  it('存檔碼會帶著做過哪些題組', () => {
    const seenSets = { l3_005: 20000, l3_052: 20001, read_ch4_21: 20002, p5_557: 20003 }
    const r = parseSave(decodeShareCode(encodeShareCode({ ...defaultProgress(), seenSets })))
    expect(r.ok && Object.keys(r.progress.seenSets ?? {}).sort()).toEqual(Object.keys(seenSets).sort())
  })
})

it('量尺:考完 A 卷後建議等滿 90 天', () => {
  const a = { date: '2026-12-23', score: 300, source: 'app' as const, form: 'A' as const }
  expect(anchorStatus([], '2026-12-23').wait).toBe(0)
  expect(anchorStatus([a], '2026-12-23').wait).toBe(90)
  expect(anchorStatus([a], '2027-03-23').wait).toBe(0)
})
