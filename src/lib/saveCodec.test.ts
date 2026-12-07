import { describe, expect, it } from 'vitest'
import { SAVE_VERSION, type UserProgress } from '../types'
import { defaultProgress } from './storage'
import { compressToEncodedURIComponent } from 'lz-string'
import { decodeShareCode, encodeShareCode, exportToJson, fileName, parseSave, summarize } from './saveCodec'

function sample(): UserProgress {
  const p = defaultProgress()
  return {
    ...p,
    xp: 1234,
    level: 7,
    estScore: 480,
    streak: 5,
    lastActiveDate: '2026-12-06',
    freezeShields: 1,
    srs: {
      vocab_0001: { ease: 2.5, interval: 3, reps: 2, due: 1699999200000, lapses: 0, seen: 2 },
      vocab_0002: { ease: 2.3, interval: 1, reps: 0, due: 1699999200000, lapses: 1, seen: 1 },
      vocab_0003: { ease: 2.6, interval: 6, reps: 1, due: 1699999200000, lapses: 0, seen: 1 },
    },
    readingDone: { read_ch1_01: { best: 2, total: 3 } },
    part5Stats: { answered: 10, correct: 7 },
    heatmap: { '2026-12-06': 12 },
    badges: ['Bug-Free 連續 7 天'],
    typeStats: { '詞性': { right: 3, total: 5 } },
    wrongItems: { p5_001: 2 },
    settings: { theme: 'dark', lockedDomain: 'Software_Dev', speech: { accent: 'en-GB', rate: 0.75 } },
    milestonesShown: [100],
  }
}

describe('exportToJson / parseSave round trip', () => {
  it('匯出後解析回來內容完全一致', () => {
    const p = sample()
    const result = parseSave(JSON.parse(exportToJson(p)))
    expect(result).toEqual({ ok: true, progress: p })
  })
})

describe('encodeShareCode / decodeShareCode round trip', () => {
  it('分享碼編碼後解碼再解析,內容一致', () => {
    const p = sample()
    const code = encodeShareCode(p)
    expect(code).toMatch(/^[A-Za-z0-9+$~_-]+$/)
    const result = parseSave(decodeShareCode(code))
    expect(result).toEqual({ ok: true, progress: p })
  })

  it('精簡格式比舊格式短很多,且舊存檔碼仍可匯入', () => {
    const p = sample()
    for (let i = 1; i <= 200; i++) {
      p.srs[`vocab_${String(i).padStart(4, '0')}`] = { ease: 2.65, interval: 7, reps: 3, due: 1_789_999_200_000, lapses: 1, seen: 4 }
    }
    const oldCode = compressToEncodedURIComponent(exportToJson(p))
    expect(encodeShareCode(p).length).toBeLessThan(oldCode.length * 0.6)
    expect(parseSave(decodeShareCode(oldCode))).toEqual({ ok: true, progress: p })
    const back = parseSave(decodeShareCode(encodeShareCode(p)))
    expect(back.ok && back.progress.srs.vocab_0007.ease).toBe(2.65)
  })

  it('貼上時夾帶空白或換行仍可還原', () => {
    const p = sample()
    const code = encodeShareCode(p)
    const spaced = `  ${code.slice(0, 10)}\n ${code.slice(10)}  `
    expect(parseSave(decodeShareCode(spaced))).toEqual({ ok: true, progress: p })
  })

  it('無法解讀的存檔碼會丟出錯誤', () => {
    expect(() => decodeShareCode('')).toThrow('存檔碼無法解讀')
    expect(() => decodeShareCode('   ')).toThrow('存檔碼無法解讀')
    expect(() => decodeShareCode('!!!not-a-code###')).toThrow()
  })
})

describe('parseSave 錯誤路徑', () => {
  it('非物件輸入會被拒絕', () => {
    for (const raw of [null, undefined, 'text', 42, [], true]) {
      const r = parseSave(raw)
      expect(r.ok).toBe(false)
    }
  })

  it('缺少版本號會被拒絕', () => {
    const r = parseSave({ xp: 1 })
    expect(r).toEqual({ ok: false, error: '存檔缺少有效的版本號' })
  })

  it('版本較新時回傳請更新 App 的訊息', () => {
    const r = parseSave({ ...sample(), version: SAVE_VERSION + 1 })
    expect(r).toEqual({ ok: false, error: '存檔版本較新,請更新 App' })
  })

  it('版本過舊時會被拒絕', () => {
    const r = parseSave({ ...sample(), version: 0 })
    expect(r.ok).toBe(false)
  })

  it('必要欄位型別錯誤會被拒絕並指出欄位', () => {
    const r = parseSave({ ...sample(), xp: 'many' })
    expect(r).toEqual({ ok: false, error: '欄位「xp」格式不正確,無法匯入' })
  })

  it('srs 項目缺數值欄位會被拒絕', () => {
    const r = parseSave({ ...sample(), srs: { vocab_0001: { ease: 2.5 } } })
    expect(r.ok).toBe(false)
  })

  it('lockedDomain 不是合法領域會被拒絕', () => {
    const r = parseSave({ ...sample(), settings: { theme: 'light', lockedDomain: 'Unknown' } })
    expect(r.ok).toBe(false)
  })
})

describe('parseSave 缺欄位補齊', () => {
  it('只有版本號時,其餘欄位以預設值補齊', () => {
    const r = parseSave({ version: SAVE_VERSION })
    expect(r).toEqual({ ok: true, progress: defaultProgress() })
  })

  it('部分缺漏時保留存在的欄位並補上其他預設值', () => {
    const r = parseSave({ version: SAVE_VERSION, xp: 500, level: 3 })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.progress.xp).toBe(500)
    expect(r.progress.level).toBe(3)
    expect(r.progress.estScore).toBe(defaultProgress().estScore)
    expect(r.progress.srs).toEqual({})
    expect(Object.keys(r.progress.domainStats)).toHaveLength(6)
  })

  it('忽略未知欄位', () => {
    const r = parseSave({ ...sample(), unknownField: 1 })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect('unknownField' in r.progress).toBe(false)
  })
})

describe('summarize', () => {
  it('回傳等級、XP、連勝,並以 reps >= 1 計算已學單字數', () => {
    expect(summarize(sample())).toEqual({ level: 7, xp: 1234, learnedWords: 2, streak: 5 })
  })

  it('空進度的摘要為零', () => {
    expect(summarize(defaultProgress())).toEqual({ level: 1, xp: 0, learnedWords: 0, streak: 0 })
  })
})

describe('fileName', () => {
  it('格式為 devtoeic_save_YYYYMMDD.json', () => {
    expect(fileName()).toMatch(/^devtoeic_save_\d{8}\.json$/)
  })
})

describe('舊版存檔向後相容', () => {
  it('缺少 typeStats / wrongItems / speech 的舊存檔以預設值補齊', () => {
    const old = JSON.parse(exportToJson(sample()))
    delete old.typeStats
    delete old.wrongItems
    delete old.settings.speech
    const r = parseSave(old)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.progress.typeStats).toEqual({})
      expect(r.progress.wrongItems).toEqual({})
      expect(r.progress.settings.speech).toEqual({ accent: 'en-US', rate: 1 })
    }
  })
})
