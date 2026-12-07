import { describe, expect, it } from 'vitest'
import QRCode from 'qrcode'
import { collectQrPart, decodeShareCode, encodeShareUrls, parseQrPart, parseSave } from './saveCodec'
import { defaultProgress } from './storage'

describe('存檔 QR', () => {
  it('單字全學過(含最壞情況的雜亂資料)最多 2 張 QR,每張都放得進,收齊後能還原', async () => {
    const p = defaultProgress()
    for (let i = 1; i <= 215; i++) {
      p.srs[`vocab_${String(i).padStart(4, '0')}`] = {
        ease: 2.5 + (i % 5) * 0.15, interval: i % 30, reps: 1 + (i % 6), due: 1_790_000_000_000 + i * 3_600_000,
        lapses: i % 3, seen: 2 + (i % 7), lastSeen: 1_789_000_000_000 + i * 7_200_000,
      }
      p.wrongItems[`vocab_${String(i).padStart(4, '0')}`] = i % 4
    }
    const urls = encodeShareUrls(p, 'https://reonabear.github.io/english-practice-app/')
    console.log('QR 張數', urls.length, urls.map((u) => u.length))
    expect(urls.length).toBeLessThanOrEqual(2)
    for (const u of urls) await expect(QRCode.toString(u, { errorCorrectionLevel: 'L' })).resolves.toBeTruthy()
    // 亂序掃描、中途重複掃同一張,收齊後能還原
    let st = null as ReturnType<typeof collectQrPart>['state'] | null
    let complete: string | null = null
    for (const u of [...urls].reverse().concat(urls[0])) {
      const r = collectQrPart(st, parseQrPart(u))
      st = r.state
      complete = r.complete ?? complete
    }
    expect(complete).not.toBeNull()
    expect(parseSave(decodeShareCode(complete!)).ok).toBe(true)
  })
})

describe('常見情況一張 QR 就夠', () => {
  it('學了 150 個單字的進度只要 1 張', () => {
    const p = defaultProgress()
    for (let i = 1; i <= 150; i++) {
      p.srs[`vocab_${String(i).padStart(4, '0')}`] = {
        ease: 2.5 + (i % 5) * 0.15, interval: i % 30, reps: 1 + (i % 6), due: 1_790_000_000_000 + i * 3_600_000,
        lapses: i % 3, seen: 2 + (i % 7),
      }
      p.wrongItems[`vocab_${String(i).padStart(4, '0')}`] = i % 4
    }
    expect(encodeShareUrls(p, 'https://reonabear.github.io/english-practice-app/').length).toBe(1)
  })
})

describe('parseQrPart', () => {
  it('單純存檔碼與單張網址視為完整一份', () => {
    expect(parseQrPart('abcDEF')).toEqual({ code: 'abcDEF', i: 1, n: 1, s: '' })
    expect(parseQrPart('https://x/y/#/save?c=abc').code).toBe('abc')
  })
})
